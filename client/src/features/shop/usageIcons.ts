import { createElement } from "react";
import { BookIcon, ClapperIcon, CodeIcon, CubeIcon, FamilyHomeIcon, FeatherIcon, GamepadIcon, PaletteIcon, TagIcon, TouchIcon } from "@/components/ui/icons";

// L'icône de chaque usage de départ ; un usage ajouté dans Listes porte l'étiquette.
const ICONS: Record<string, typeof TagIcon> = {
  "web-et-famille": FamilyHomeIcon,
  "etudes-et-bureautique": BookIcon,
  gaming: GamepadIcon,
  "montage-video-et-photo": ClapperIcon,
  "graphisme-et-design": PaletteIcon,
  developpement: CodeIcon,
  "3d-et-architecture": CubeIcon,
  "leger-et-autonome": FeatherIcon,
  "tactile-et-2-en-1": TouchIcon,
};

export const UsageIcon = ({ slug, size }: { slug: string; size: number }) => createElement(ICONS[slug] ?? TagIcon, { size });
