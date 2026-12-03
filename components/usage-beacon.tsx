"use client";

import { useEffect } from "react";
import { trackUsage } from "@/lib/usage-client";

// Conta um acesso por sessão da aba (anônimo; veja lib/usage-client.ts)
export function UsageBeacon() {
  useEffect(() => {
    trackUsage("visit");
  }, []);
  return null;
}
