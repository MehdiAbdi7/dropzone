// Le nom Cloudinary d'une photo envoyée par le site, lu dans son adresse : les logos et les affiches de séries n'ont que leur
// adresse en base. Null pour le reste (un logo de la bibliothèque, une image d'ailleurs) : il n'y a rien à y supprimer.
export function uploadedPhotoId(url: string | null | undefined): string | null {
  return url?.match(/^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/(?:v\d+\/)?(dropzone\/.+)\.\w+$/)?.[1] ?? null;
}
