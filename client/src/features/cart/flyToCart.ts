// L'animation d'ajout au panier (06/12, demande de Mehdi : « 0 animation, il faut un truc qui montre bien qu'on a ajouté »).
// Une pastille part du bouton, monte en arc jusqu'à l'icône du panier (l'en-tête sur ordinateur, la barre du bas sur
// téléphone), puis l'icône rebondit. Dessinée avec l'API d'animation du navigateur (`element.animate`) : rien à installer.

// Le lien du panier le plus petit qui se voit à l'écran : l'icône de l'en-tête ou celle de la barre du bas, pas la grande
// barre « Voir mon panier » (qui est aussi un lien vers /panier).
function cartTarget(): HTMLElement | null {
  const links = [...document.querySelectorAll<HTMLElement>('a[href="/panier"]')];
  const visible = links
    .map((link) => ({ link, box: link.getBoundingClientRect() }))
    .filter(({ box }) => box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < window.innerHeight);
  visible.sort((a, b) => a.box.width * a.box.height - b.box.width * b.box.height);
  return visible[0]?.link ?? null;
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function flyToCart(from: HTMLElement) {
  const target = cartTarget();
  if (!target || reducedMotion()) return;

  const start = from.getBoundingClientRect();
  const end = target.getBoundingClientRect();
  const size = 28;
  const x0 = start.left + start.width / 2 - size / 2;
  const y0 = start.top + start.height / 2 - size / 2;
  const dx = end.left + end.width / 2 - size / 2 - x0;
  const dy = end.top + end.height / 2 - size / 2 - y0;

  const dot = document.createElement("div");
  dot.setAttribute("aria-hidden", "true");
  Object.assign(dot.style, {
    position: "fixed",
    left: `${x0}px`,
    top: `${y0}px`,
    width: `${size}px`,
    height: `${size}px`,
    borderRadius: "9999px",
    background: "var(--green)",
    boxShadow: "0 0 0 4px rgb(255 255 255 / 0.35), 0 8px 20px -4px rgb(0 0 0 / 0.5)",
    zIndex: "100",
    pointerEvents: "none",
  });
  document.body.append(dot);

  // Un arc : à mi-chemin, la pastille est plus haute que la ligne droite (le `-60px`), et elle rapetisse à l'arrivée.
  const fly = dot.animate(
    [
      { transform: "translate(0, 0) scale(1)", opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 60}px) scale(1.15)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.35)`, opacity: 0.9 },
    ],
    { duration: 650, easing: "cubic-bezier(0.4, 0, 0.2, 1)" },
  );
  fly.onfinish = () => {
    dot.remove();
    // L'icône du panier rebondit : on relance l'animation même si elle venait de jouer.
    target.classList.remove("cart-bump");
    void target.offsetWidth;
    target.classList.add("cart-bump");
    target.addEventListener("animationend", () => target.classList.remove("cart-bump"), { once: true });
  };
}
