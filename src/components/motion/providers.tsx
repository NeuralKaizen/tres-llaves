"use client";

import { ReactLenis } from "lenis/react";
import type { ReactNode } from "react";

/** Scroll suave en toda la plataforma. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <ReactLenis root options={{ lerp: 0.12, wheelMultiplier: 0.95 }}>
      {children}
    </ReactLenis>
  );
}
