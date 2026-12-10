import { Suspense } from "react";
import ComptoirPage from "@/features/admin/counter/ComptoirPage";

// Le mode est lu dans l'adresse (`?mode=`) : useSearchParams exige un Suspense.
export default function Page() {
  return (
    <Suspense>
      <ComptoirPage />
    </Suspense>
  );
}
