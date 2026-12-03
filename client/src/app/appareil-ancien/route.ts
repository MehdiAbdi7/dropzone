import { oldDevicePage } from "@/lib/oldDevice";

// Une route qui renvoie du HTML brut, et non une page : une page passerait par la mise en page du site (React, Tailwind),
// justement ce que ces appareils ne savent pas lire. Préparée à la compilation.
export const dynamic = "force-static";

export function GET() {
  return new Response(oldDevicePage(), { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
