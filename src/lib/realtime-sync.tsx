import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

const REALTIME_QUERY_KEYS = [
  ["today"],
  ["last7"],
  ["notifications"],
  ["proactive-briefing"],
  ["tasks"],
  ["workflow-status"],
  ["assistant-readiness"],
  ["conversations"],
  ["personal-context"],
  ["episodes-summary"],
  ["memories"],
] as const;

function isVisible() {
  return typeof document === "undefined" || document.visibilityState === "visible";
}

export function RealtimeSync() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let lastSync = 0;

    const syncNow = () => {
      if (!isVisible()) return;
      const now = Date.now();
      if (now - lastSync < 1500) return;
      lastSync = now;

      for (const queryKey of REALTIME_QUERY_KEYS) {
        queryClient.invalidateQueries({ queryKey });
      }
    };

    const syncOnVisible = () => {
      if (document.visibilityState === "visible") syncNow();
    };

    window.addEventListener("focus", syncNow);
    window.addEventListener("online", syncNow);
    document.addEventListener("visibilitychange", syncOnVisible);

    const interval = window.setInterval(syncNow, 10_000);
    syncNow();

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", syncNow);
      window.removeEventListener("online", syncNow);
      document.removeEventListener("visibilitychange", syncOnVisible);
    };
  }, [queryClient]);

  return null;
}
