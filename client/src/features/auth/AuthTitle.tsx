import PageTitle from "@/components/ui/PageTitle";
import RisingSubtitle from "@/features/home/RisingSubtitle";

// Le titre au-dessus de la carte, sur téléphone et tablette debout (31/12, demande de Mehdi) : le même que sur les autres pages. Ailleurs,
// il est dans la carte.
export default function AuthTitle({ title, text }: { title: string; text: string }) {
  return (
    <header className="mb-5 space-y-2 text-center landscape:hidden">
      <PageTitle title={title} />
      <RisingSubtitle className="text-ink-muted" text={text} />
    </header>
  );
}
