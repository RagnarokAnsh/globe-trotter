"use client";

import { useEffect } from "react";
import { useSave } from "@/lib/store";
import { Toasts } from "./Toasts";
import { ConfettiLayer } from "./Confetti";

/** Client wrapper: rehydrates the localStorage save after mount and hosts
 *  global overlays (toasts, confetti). */
export function AppShell({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    Promise.resolve(useSave.persist.rehydrate()).catch((err: unknown) => {
      console.error("[Globe Trotter] Save rehydration failed:", err);
    });
  }, []);

  return (
    <div className="relative z-10 min-h-dvh">
      {children}
      <Toasts />
      <ConfettiLayer />
    </div>
  );
}
