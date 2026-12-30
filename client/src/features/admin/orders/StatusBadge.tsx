import StepBadge from "@/features/admin/ui/StepBadge";
import type { OrderStatus, OrderType } from "@/types/api";
import { STAGE_TONES, orderTone, stepPosition } from "./orderSteps";
import { unlimitedStage, unlimitedStageLabel } from "./reservationStage";

// Où en est une commande, dans une liste : le nom de son étape et le rail du circuit (StepBadge).
export default function StatusBadge({
  type,
  status,
  reservation,
}: {
  type: OrderType;
  status: OrderStatus;
  // La réservation avec avance (18/11) : son badge dit où en est l'avance, pas « Réservée ».
  reservation?: Parameters<typeof unlimitedStage>[0];
}) {
  const stage = type === "pickup" && status === "reserved" && reservation ? unlimitedStage(reservation) : null;
  if (stage) {
    const { at, total } = stepPosition(type, status, { unlimited: true, confirmed: stage === "confirmed" });
    return <StepBadge label={unlimitedStageLabel(stage)} tone={STAGE_TONES[stage]} at={at} total={total} />;
  }
  return <StepBadge {...stepPosition(type, status)} tone={orderTone(status)} />;
}
