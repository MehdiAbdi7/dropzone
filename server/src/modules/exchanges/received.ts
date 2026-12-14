import type { Prisma } from "../../generated/prisma/client.js";

// La reprise telle que le client l'a rendue (14/12) : figée à l'échange, elle s'imprime sur le ticket et la facture.
export type ReceivedDevice = { color: string; options?: Record<string, string> } & Record<string, unknown>;

// `received` manque seulement pour une reprise écrite pendant la mise en ligne : on montre alors sa fiche actuelle.
export function receivedDevice(row: { received: Prisma.JsonValue; sheet: Prisma.JsonValue; color: string }): ReceivedDevice {
  return (row.received ?? { ...(row.sheet as object), color: row.color }) as ReceivedDevice;
}
