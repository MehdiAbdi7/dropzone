"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMyOrderQuery } from "@/features/auth/authApi";
import { useMyOrderPhotosQuery, useSendMyReceiptMutation } from "@/features/orders/ordersApi";
import OrderDetailView from "@/features/orders/OrderDetailView";

export default function MyOrderPage() {
  const { number } = useParams<{ number: string }>();
  const { data, isError } = useMyOrderQuery(Number(number));
  const [sendReceipt] = useSendMyReceiptMutation();
  const { data: photos } = useMyOrderPhotosQuery(Number(number), { skip: !data?.photos?.length });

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
        <OrderDetailView order={data} photos={data.photos?.length ? photos : []} action={back} sendReceipt={(photo) => sendReceipt({ number: Number(number), photo }).unwrap()} />
      ) : (
        <p className="text-ink-muted">Chargement…</p>
      )}
    </div>
  );
}
