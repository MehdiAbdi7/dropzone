import { createElement } from "react";
import { DocumentIcon, GlobeIcon, LaptopIcon, PencilIcon, PhoneIcon, SettingsIcon, TagIcon, ZapIcon, CameraIcon, HomeIcon } from "@/components/ui/icons";

// L'icône de chaque usage de départ ; un usage ajouté dans Listes porte l'étiquette.
const ICONS: Record<string, typeof TagIcon> = {
  "web-et-famille": HomeIcon,
  "etudes-et-bureautique": DocumentIcon,
  gaming: ZapIcon,
  "montage-video-et-photo": CameraIcon,
  "graphisme-et-design": PencilIcon,
  developpement: SettingsIcon,
  "3d-et-architecture": GlobeIcon,
  "leger-et-autonome": LaptopIcon,
  "tactile-et-2-en-1": PhoneIcon,
};

export const UsageIcon = ({ slug, size }: { slug: string; size: number }) => createElement(ICONS[slug] ?? TagIcon, { size });
