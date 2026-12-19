"use client";

import Image from "next/image";
import { type MouseEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Stand } from "@/components/ui/StandPhoto";
import NeonLines from "@/features/home/NeonLines";
import type { VariantMedia } from "@/types/api";
import { useSwipe } from "./useSwipe";
import { type GalleryItem, isInstagramLink, loupePlace, mediaSummary } from "./variantMediaRules";

// Les photos et la vidéo de la variante choisie, sous le téléphone (26/11, demande de Mehdi : la story Instagram d'un
// téléphone, à revoir, et d'autres photos du même exemplaire). Depuis le 05/12 (« les blocs sont trop grands ») : deux
// pastilles basses au lieu d'une rangée de tuiles. La première montre des aperçus superposés et ouvre les photos en grand.
// La vidéo est la story Instagram (27/11 : le lecteur d'Instagram ne lit pas la vidéo dans la page sur téléphone) : sa
// pastille est un lien qui l'ouvre dans un nouvel onglet. Sans médias, rien n'est rendu.
const PREVIEWS = 3;

// La fenêtre en grand est ouverte par la page (`onOpen`) : la grande photo et la pastille ouvrent la même (18/12).
export default function VariantMediaStrip({ media, label, placeholder, onOpen }: { media: VariantMedia[]; label: string; placeholder: boolean; onOpen: () => void }) {
  if (media.length === 0) {
    // Page finale d'un appareil sans média (06/12) : trois cases photo et une case story, vides, montrent que d'autres
    // photos et la story peuvent venir s'y mettre. Avant (choix des couleurs) : rien. Décoratif : rien à lire pour un
    // lecteur d'écran.
    return placeholder ? (
      <div className="viewer-media-empty neon-deco" aria-hidden="true">
        <span />
        <span />
        <span />
        <span data-story="" />
        <p>Les photos et la story de cet appareil s&apos;afficheront ici</p>
      </div>
    ) : null;
  }
  // Ce qui s'ouvre dans la fenêtre : tout sauf la story (un lien).
  const viewable = media.filter((item) => !isInstagramLink(item.url));
  const stories = media.filter((item) => isInstagramLink(item.url));
  return (
    <ul className="viewer-media neon-deco" aria-label={`Photos et vidéo : ${label}`}>
        <li className="viewer-media-title" aria-hidden="true">
          Photos et story de cet appareil
        </li>
        {viewable.length > 0 ? (
          <li className="viewer-media-item">
            <button type="button" className="viewer-chip" aria-label={`Voir ${mediaSummary(viewable)}`} onClick={onOpen}>
              <span className="viewer-chip-stack" aria-hidden="true">
                {viewable.slice(0, PREVIEWS).map((item) => (
                  <span key={item.url}>
                    <Image src={item.posterUrl ?? item.url} alt="" fill unoptimized sizes="36px" />
                  </span>
                ))}
              </span>
              <span className="viewer-chip-text" aria-hidden="true">
                <strong>{mediaSummary(viewable)}</strong>
                <small>Voir en grand</small>
              </span>
            </button>
          </li>
        ) : null}
        {stories.map((item) => (
          <li key={item.url} className="viewer-media-item">
            <a className="viewer-chip" href={item.url} target="_blank" rel="noopener noreferrer" aria-label="Voir la story sur Instagram (nouvel onglet)">
              <span className="viewer-chip-ring" aria-hidden="true">
                ▶
              </span>
              <span className="viewer-chip-text" aria-hidden="true">
                <strong>Story</strong>
                <small>Sur Instagram</small>
              </span>
            </a>
          </li>
        ))}
    </ul>
  );
}

// Le bouton posé sur la grande photo : un clic l'ouvre en grand. Un glissement (plus de 10 px) reste un glissement : il change
// de variante. `detail` vaut 0 pour un clic venu du clavier, qui n'a pas de position.
export function ZoomButton({ src, onZoom }: { src: string; onZoom: () => void }) {
  const startX = useRef(0);
  const ref = useRef<HTMLButtonElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number }>();

  // La loupe suit la photo affichée : ses dimensions sont lues sur la photo elle-même, les marges sur sa case.
  useEffect(() => {
    const button = ref.current;
    const image = button?.parentElement?.querySelector(".viewer-layer img");
    if (!button || !image) return;
    const photo = new window.Image();
    function update() {
      if (!button || !image || !photo.naturalWidth) return;
      const style = getComputedStyle(image);
      const pad = { top: parseFloat(style.paddingTop), right: parseFloat(style.paddingRight), bottom: parseFloat(style.paddingBottom), left: parseFloat(style.paddingLeft) };
      setPlace(loupePlace({ width: button.clientWidth, height: button.clientHeight }, pad, { width: photo.naturalWidth, height: photo.naturalHeight }));
    }
    photo.onload = update;
    photo.src = src;
    const observer = new ResizeObserver(update);
    observer.observe(button);
    return () => {
      photo.onload = null;
      observer.disconnect();
    };
  }, [src]);

  return (
    <button
      ref={ref}
      type="button"
      className="viewer-zoom"
      aria-label="Voir la photo en grand"
      onPointerDown={(event: PointerEvent) => {
        startX.current = event.clientX;
      }}
      onClick={(event: MouseEvent) => {
        if (event.detail === 0 || Math.abs(event.clientX - startX.current) <= 10) onZoom();
      }}
    >
      <span className="viewer-zoom-icon" aria-hidden="true" style={place} />
    </button>
  );
}

// Le média en grand : on glisse du doigt ou on touche ‹ › pour passer au suivant. Échap, la croix ou un clic à côté referment.
export function MediaLightbox({ media, start, label, onClose }: { media: GalleryItem[]; start: number; label: string; onClose: () => void }) {
  const [index, setIndex] = useState(start);
  const startSwipe = useSwipe((delta) => setIndex((current) => (current + delta + media.length) % media.length));
  const closeRef = useRef<HTMLButtonElement>(null);
  // La dernière fonction de fermeture : le parent en recrée une à chaque rendu, la mettre dans les dépendances de
  // l'effet remettrait le focus sur la croix à chaque rendu.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });
  const item = media[index];

  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Ce qui avait le focus (la pastille cliquée) le retrouve à la fermeture ; la page ne défile plus derrière.
    const opener = document.activeElement as HTMLElement | null;
    const scroll = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onCloseRef.current();
      if (event.key === "ArrowLeft") setIndex((current) => (current - 1 + media.length) % media.length);
      if (event.key === "ArrowRight") setIndex((current) => (current + 1) % media.length);
      if (event.key === "Tab") {
        // Le focus reste dans la fenêtre : Tab après le dernier bouton revient au premier, Maj+Tab fait l'inverse.
        const buttons = [...(dialogRef.current?.querySelectorAll<HTMLElement>("button") ?? [])];
        if (buttons.length === 0) return;
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        const active = document.activeElement;
        if (!dialogRef.current?.contains(active) || (event.shiftKey && active === first)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = scroll;
      opener?.focus();
    };
  }, [media.length]);

  const step = (delta: 1 | -1) => setIndex((current) => (current + delta + media.length) % media.length);
  const photo = (
    <Image key={item.url} src={item.url} alt={`${label}, photo ${index + 1}`} fill unoptimized draggable={false} sizes="544px" className="object-contain" />
  );

  // Rendue dans `document.body` : la page de la boutique est dans un bloc `relative z-10`, donc sans cela l'en-tête
  // collant (z-30) passerait par-dessus la fenêtre et cacherait la croix.
  return createPortal(
    <div ref={dialogRef} className="media-lightbox" role="dialog" aria-modal="true" aria-label={label} onClick={onClose}>
      <div className="media-window neon-deco" onClick={(event) => event.stopPropagation()}>
        <p className="media-title">{label}</p>
        <div className="media-stage" onPointerDown={startSwipe}>
          {/* `key` : changer de média repart d'un lecteur neuf (la vidéo précédente ne continue pas en fond). */}
          {item.kind === "video" ? (
            <StoryVideo key={item.url} item={item} />
          ) : item.main ? (
            // La photo principale sur le socle, avec les néons de la visionneuse.
            <div className="stand">
              <div className="viewer-neon">
                <NeonLines id="grand" halo />
              </div>
              <Stand />
              <div className="stand-photo">{photo}</div>
            </div>
          ) : (
            photo
          )}
        </div>
        {media.length > 1 ? (
          <div className="media-bar">
            <button type="button" className="media-nav" aria-label="Média précédent" onClick={() => step(-1)}>
              ‹
            </button>
            {/* Où l'on en est (06/12) : avec 8 photos, on ne sait plus laquelle on regarde. */}
            <p className="media-count" aria-live="polite">
              {index + 1} / {media.length}
            </p>
            <button type="button" className="media-nav" aria-label="Média suivant" onClick={() => step(1)}>
              ›
            </button>
          </div>
        ) : null}
        <button ref={closeRef} type="button" className="media-close" aria-label="Fermer" onClick={onClose}>
          {/* Dessinée et non un caractère « ✕ » : elle reste au centre du rond avec toutes les polices. */}
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
            <path d="M3 3l10 10M13 3L3 13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </div>,
    document.body,
  );
}

// Une ancienne vidéo, hébergée chez Cloudinary (avant le 27/11) : elle démarre sans le son (comme une story, et les navigateurs l'exigent), en boucle. Le client
// la met en pause et la relance quand il veut (un clic sur la vidéo ou le bouton), et active ou coupe le son (décision de
// Mehdi du 26/11).
function StoryVideo({ item }: { item: VariantMedia }) {
  const video = useRef<HTMLVideoElement>(null);
  // Faux au départ : c'est le lecteur qui dit s'il joue (`onPlay`). Si le navigateur refuse la lecture automatique
  // (économie d'énergie sur iPhone), le bouton affiche « Lecture » et non un « Pause » qui mentirait.
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);

  function toggle() {
    const element = video.current;
    if (!element) return;
    if (element.paused) {
      element.play().catch(() => setPlaying(false));
    } else {
      element.pause();
    }
  }

  return (
    <div className="story-video">
      <video
        ref={video}
        src={item.url}
        poster={item.posterUrl ?? undefined}
        autoPlay
        loop
        muted={muted}
        playsInline
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onClick={toggle}
      />
      <div className="story-video-bar">
        <button type="button" onClick={toggle} aria-label={playing ? "Mettre la vidéo en pause" : "Relancer la vidéo"}>
          {playing ? "⏸ Pause" : "▶ Lecture"}
        </button>
        <button type="button" aria-pressed={!muted} onClick={() => setMuted((current) => !current)} aria-label={muted ? "Activer le son" : "Couper le son"}>
          {muted ? "Son coupé" : "Son activé"}
        </button>
      </div>
    </div>
  );
}
