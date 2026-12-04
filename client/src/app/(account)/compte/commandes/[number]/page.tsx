"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMyOrderQuery } from "@/features/auth/authApi";
import OrderDetailView from "@/features/orders/OrderDetailView";

export default function MyOrderPage() {
  const { number } = useParams<{ number: string }>();
  const { data, isError } = useMyOrderQuery(Number(number));

  const back = (
    <Link href="/compte" className="btn btn-secondary">
      Mes commandes
    </Link>
  );

  return (
    <div className="space-y-4">
      {data ? null : back}
      {isError ? (
        <p role="alert">Cette commande est introuvable dans votre compte.</p>
      ) : data ? (
        <OrderDetailView order={data} action={back} />
      ) : (
        <p className="text-ink-muted">Chargement…</p>
      )}
    </div>
  );
}
