import { session } from "../app/services";
import { useSessionSelector } from "../hooks/useSessionSelector";
import { Button } from "./Button";

// Shown on the pairing screens when another PC is already paired, to go back to it.
export function CancelAdding() {
  const hasPcs = useSessionSelector((s) => s.pcs.length > 0);
  return hasPcs ? <Button label="Cancel" variant="ghost" onPress={() => session.cancelAdding()} /> : null;
}
