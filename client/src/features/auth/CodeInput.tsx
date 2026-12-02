import type { ComponentProps } from "react";
import Field from "@/components/ui/Field";
import { cleanCode } from "./pendingCode";

// Le champ du code reçu par email : un seul champ (le collage et la proposition automatique du téléphone marchent),
// qui ne garde que les chiffres.
export default function CodeInput({
  value,
  error,
  onValue,
  ...props
}: Omit<ComponentProps<"input">, "value" | "onChange"> & { value: string; error?: string; onValue: (code: string) => void }) {
  return (
    <Field id="code" label="Code reçu par email" error={error}>
      <input
        {...props}
        id="code"
        className="input text-center font-mono text-2xl tracking-[0.5em]"
        inputMode="numeric"
        // Le téléphone propose le code reçu au-dessus du clavier.
        autoComplete="one-time-code"
        value={value}
        onChange={(event) => onValue(cleanCode(event.target.value))}
        aria-invalid={!!error}
        aria-describedby={error ? "code-error" : undefined}
      />
    </Field>
  );
}
