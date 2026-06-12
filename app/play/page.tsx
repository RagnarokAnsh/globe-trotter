import { Suspense } from "react";
import PlayClient from "./PlayClient";

export default function PlayPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center text-white/50">
          Preparing your boarding pass…
        </div>
      }
    >
      <PlayClient />
    </Suspense>
  );
}
