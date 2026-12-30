"use client";

import { useEffect, useState, type FormEvent } from "react";
import Field from "@/components/ui/Field";
import { errorMessage } from "@/lib/errors";
import { useDecideRepairMutation, useTrackRepairMutation } from "./ordersApi";
import { type RepairTracking } from "./repairTrack";
import RepairTrackView from "./RepairTrackView";
import StepsPreview from "./StepsPreview";
import TrackNumberInput from "./TrackNumberInput";
import TrackWaiting from "./TrackWaiting";

const STEPS = [
  { title: "Reçu", text: "Votre appareil est déposé au magasin." },
  { title: "Devis", text: "Vous l'acceptez ou le refusez ici." },
  { title: "En réparation", text: "Le technicien travaille dessus." },
  { title: "Prêt", text: "Vous pouvez venir le récupérer." },
  { title: "Rendu", text: "L'appareil est de nouveau chez vous." },
];

// Le suivi d'une réparation sans compte : le numéro et le téléphone laissé au dépôt, dans le corps d'un POST, jamais
// dans l'URL. Même limite d'essais que le suivi de commande côté serveur. Depuis le 21/11, « R- » est écrit d'avance
// devant le champ et ne s'enlève pas (le client tape 061226-01, pas R-061226-01), et le client répond lui-même à son devis.
// `direct` : ouvert par le lien d'un email, le suivi s'affiche seul (30/12). « Autre recherche » ou un échec ramène le formulaire.
export default function RepairTrackForm({
  initialNumber,
  initialPhone,
  direct,
  onDirectChange,
}: {
  initialNumber?: string;
  initialPhone?: string;
  direct: boolean;
  onDirectChange: (direct: boolean) => void;
}) {
  const [track, { error, isLoading }] = useTrackRepairMutation();
  const [decide, decision] = useDecideRepairMutation();
  const [digits, setDigits] = useState(initialNumber?.replace(/^R-/i, "") ?? "");
  const [phone, setPhone] = useState(initialPhone ?? "");
  // Le suivi affiché : celui de la recherche, remplacé par la réponse du serveur quand le client accepte ou refuse.
  const [tracking, setTracking] = useState<RepairTracking | null>(null);
  // Ce qui a servi à trouver la fiche : la réponse au devis les renvoie (le client ne retape rien).
  const [found, setFound] = useState<{ number: string; phone: string } | null>(null);
  // Le serveur relit « R-06122601 » (ou un ancien « R-1003 ») : le client tape seulement les chiffres.
  const parsed = digits ? `R-${digits}` : "";

  // Ouvert par le lien d'un email (29/12) : le numéro et le téléphone sont connus, le suivi s'affiche sans rien saisir.
  useEffect(() => {
    if (!direct || !initialNumber || !initialPhone) return;
    const body = { number: initialNumber, phone: initialPhone };
    track(body)
      .unwrap()
      .then(
        (result) => {
          setTracking(result);
          setFound(body);
        },
        () => onDirectChange(false),
      );
  }, [direct, initialNumber, initialPhone, onDirectChange, track]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!parsed) return;
    const body = { number: parsed, phone: phone.replace(/[\s.-]/g, "") };
    setTracking(null);
    decision.reset();
    try {
      setTracking(await track(body).unwrap());
      setFound(body);
    } catch {
      // L'erreur est affichée sous le formulaire.
    }
  }

  // Accepter envoie le total que le client a LU : si le magasin a corrigé le prix entre-temps, le serveur refuse, et la
  // page relit le suivi pour que le client voie le devis d'aujourd'hui avant de répondre de nouveau.
  async function onDecide(answer: "accept" | "refuse") {
    if (!found || !tracking) return;
    try {
      setTracking(await decide({ ...found, decision: answer, ...(answer === "accept" ? { total: tracking.quote?.total } : {}) }).unwrap());
    } catch {
      // L'erreur est affichée sous le devis ; le suivi est relu (il a pu changer).
      try {
        setTracking(await track(found).unwrap());
      } catch {
        // Si la relecture échoue aussi, l'erreur du suivi s'affiche sous le formulaire.
      }
    }
  }

  const view = tracking ? (
    <RepairTrackView
      tracking={tracking}
      onDecide={onDecide}
      deciding={decision.isLoading}
      decisionError={decision.error ? errorMessage(decision.error, "La réponse n'a pas pu être enregistrée : appelez le magasin.") : null}
    />
  ) : null;

  if (direct) {
    if (!view) return <TrackWaiting />;
    return (
      <div className="track-in space-y-4">
        <div className="flex justify-end">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setTracking(null);
              setDigits("");
              setPhone("");
              onDirectChange(false);
            }}
          >
            Autre recherche
          </button>
        </div>
        {view}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <form onSubmit={onSubmit} className="card neon-deco grid gap-4 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field id="repair-number" label="Numéro de réparation">
          <TrackNumberInput id="repair-number" prefix="R-" value={digits} onChange={setDigits} />
        </Field>
        <Field id="repair-phone" label="Téléphone">
          <input id="repair-phone" className="input" type="tel" required value={phone} onChange={(event) => setPhone(event.target.value)} />
        </Field>
        <button type="submit" className="btn btn-primary" disabled={isLoading || !parsed}>
          {isLoading ? "Recherche…" : "Suivre"}
        </button>
      </form>
      {error ? (
        <p role="alert" className="field-error text-center">
          {errorMessage(error, "Aucune réparation ne correspond à ce numéro et ce téléphone.")}
        </p>
      ) : null}
      {view ?? <StepsPreview title="Les étapes de votre réparation" steps={STEPS} />}
    </div>
  );
}
