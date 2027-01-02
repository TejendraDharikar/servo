import { useSyncExternalStore } from "react";
import { serverStatus, type ServerStatus } from "@/lib/server-wake";

/** Whether the API is up, waking, or not answering (lib/server-wake.ts). */
export function useServerStatus(): ServerStatus {
  return useSyncExternalStore(serverStatus.subscribe, serverStatus.current, () => "awake");
}
