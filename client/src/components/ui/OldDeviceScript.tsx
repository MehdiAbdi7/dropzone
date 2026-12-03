import { OLD_DEVICE_SCRIPT } from "@/lib/oldDevice";

// Lancé avant tout le reste : un appareil trop ancien part vers la page de secours (lib/oldDevice.ts).
export default function OldDeviceScript() {
  return <script dangerouslySetInnerHTML={{ __html: OLD_DEVICE_SCRIPT }} />;
}
