import ModelsSection from "@/features/admin/catalog/ModelsSection";

export const metadata = { title: "Tous les modèles" };

// Tous les modèles d'appareils, rangés ou non : recherche, année, ajout, suppression.
export default function AllModelsPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl sm:text-xl">Tous les modèles</h1>
      <ModelsSection />
    </div>
  );
}
