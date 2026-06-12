"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useToasts } from "@/lib/store";

export function Toasts() {
  const { toasts, dismiss } = useToasts();
  return (
    <div className="pointer-events-none fixed left-1/2 top-4 z-[100] flex w-full max-w-sm -translate-x-1/2 flex-col gap-2 px-4">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.button
            key={t.id}
            initial={{ opacity: 0, y: -16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            onClick={() => dismiss(t.id)}
            className="glass-bright pointer-events-auto flex items-center gap-3 rounded-2xl px-4 py-3 text-left"
          >
            <span className="text-2xl">{t.icon}</span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-white">{t.title}</span>
              {t.sub && <span className="block truncate text-xs text-white/60">{t.sub}</span>}
            </span>
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}
