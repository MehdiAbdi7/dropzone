// Le numéro lu dans l'adresse : « 101226-01 » depuis le 06/12, ou l'ancien « 1042 ». Tout autre texte est ignoré.
export function orderNumberFrom(value: string | null): string | undefined {
  return value && /^(\d{6}-)?\d+$/.test(value) ? value : undefined;
}
