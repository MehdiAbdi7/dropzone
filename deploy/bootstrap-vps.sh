#!/usr/bin/env bash
# Prépare un VPS neuf (Ubuntu 24.04) pour la boutique. À lancer UNE SEULE FOIS, en root, juste après l'achat :
#   scp deploy/bootstrap-vps.sh root@ADRESSE_IP:/root/
#   ssh root@ADRESSE_IP
#   bash /root/bootstrap-vps.sh "ssh-ed25519 AAAA... (la clé publique de DÉPLOIEMENT de GitHub Actions)"
# Ce que le script fait :
#   - met le système à jour, et active les mises à jour de sécurité automatiques ;
#   - ajoute 4 Go de swap (le filet quand la mémoire est pleine) ;
#   - installe Docker ;
#   - crée l'utilisateur « deploy » (sans mot de passe, connexion par clé seulement) qui possède /opt/dropzone ;
#   - durcit SSH : plus de mot de passe, plus de connexion root directe ;
#   - ouvre seulement les ports 22 (SSH), 80 et 443 (pare-feu), et installe fail2ban (bannit les essais de connexion répétés).
# Rejouable : chaque étape vérifie d'abord si elle est déjà faite.
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "Lance ce script en root (ssh root@...)." >&2
  exit 1
fi

DEPLOY_KEY="${1:-}"
APP_DIR=/opt/dropzone

echo "==> Mises à jour du système"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get upgrade -y
apt-get install -y ca-certificates curl ufw fail2ban unattended-upgrades

echo "==> Mises à jour de sécurité automatiques"
dpkg-reconfigure -f noninteractive unattended-upgrades

echo "==> Swap de 4 Go"
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 4G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >>/etc/fstab
  # Le swap ne sert qu'en dernier recours : le système garde la mémoire vive pour les applications.
  echo 'vm.swappiness=10' >/etc/sysctl.d/99-dropzone.conf
  sysctl -p /etc/sysctl.d/99-dropzone.conf
fi

echo "==> Docker"
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
fi
# Les journaux des conteneurs ne dépassent jamais 50 Mo chacun (sinon ils remplissent le disque).
mkdir -p /etc/docker
if [ ! -f /etc/docker/daemon.json ]; then
  cat >/etc/docker/daemon.json <<'JSON'
{
  "log-driver": "json-file",
  "log-opts": { "max-size": "10m", "max-file": "5" }
}
JSON
  systemctl restart docker
fi
systemctl enable --now docker

echo "==> Utilisateur deploy"
if ! id deploy >/dev/null 2>&1; then
  adduser --disabled-password --gecos "" deploy
fi
usermod -aG docker deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
touch /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys
chmod 600 /home/deploy/.ssh/authorized_keys
# Ta propre clé (celle de l'achat) : copiée de root, pour que tu puisses te connecter en deploy.
if [ -f /root/.ssh/authorized_keys ]; then
  while IFS= read -r line; do
    [ -n "$line" ] && ! grep -qxF "$line" /home/deploy/.ssh/authorized_keys && echo "$line" >>/home/deploy/.ssh/authorized_keys
  done </root/.ssh/authorized_keys
fi
# La clé de déploiement de GitHub Actions, passée en argument.
if [ -n "$DEPLOY_KEY" ] && ! grep -qxF "$DEPLOY_KEY" /home/deploy/.ssh/authorized_keys; then
  echo "$DEPLOY_KEY" >>/home/deploy/.ssh/authorized_keys
fi
install -d -m 755 -o deploy -g deploy "$APP_DIR" "$APP_DIR/backups"

echo "==> SSH : clé seulement, pas de root direct"
# La connexion root n'est coupée que si deploy a au moins une clé : sinon on s'enfermerait dehors.
if [ -s /home/deploy/.ssh/authorized_keys ]; then
  cat >/etc/ssh/sshd_config.d/99-dropzone.conf <<'SSH'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
SSH
  sshd -t && systemctl reload ssh
else
  echo "!! deploy n'a aucune clé : SSH n'est PAS durci. Ajoute une clé puis relance ce script." >&2
fi

echo "==> Pare-feu"
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

echo "==> fail2ban"
systemctl enable --now fail2ban

echo
echo "Terminé. Ouvre une NOUVELLE fenêtre et vérifie que tu te connectes :  ssh deploy@ADRESSE_IP"
echo "Ne ferme la session root qu'après ce test."
echo
echo "L'empreinte de ce serveur (à comparer avec celle que tu relèves depuis ton PC, deploy/README.md étape 6) :"
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
