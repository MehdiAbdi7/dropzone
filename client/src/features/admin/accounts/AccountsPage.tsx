"use client";

import { useAccountsQuery } from "@/features/admin/api/accountsApi";
import Loading from "@/features/admin/ui/Loading";
import { useMeQuery } from "@/features/auth/authApi";
import { errorMessage } from "@/lib/errors";
import AccountForm from "./AccountForm";
import AccountRow from "./AccountRow";

// La page Comptes (lot 7), réservée à l'admin : qui a accès au back-office, avec quel rôle. Une tuile par personne (23/12) ;
// ce qu'on peut faire du compte est dans sa fenêtre.
export default function AccountsPage() {
  const { data: accounts, error, isLoading } = useAccountsQuery();
  const { data: me } = useMeQuery();

  return (
    <div className="space-y-4">
      <AccountForm />
      <p className="text-sm text-ink-muted">Un compte désactivé est coupé tout de suite. Il reste dans la liste, car ses ventes gardent son nom.</p>
      {isLoading ? <Loading /> : null}
      {error ? (
        <p role="alert" className="field-error">
          {errorMessage(error)}
        </p>
      ) : null}
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
        {accounts?.map((account) => (
          <li key={account.id}>
            <AccountRow account={account} selfId={me?.id} />
          </li>
        ))}
      </ul>
    </div>
  );
}
