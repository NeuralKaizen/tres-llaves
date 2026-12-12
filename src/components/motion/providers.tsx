"use client";

import { ReactLenis } from "lenis/react";
import type { ReactNode } from "react";

import { CurtainProvider } from "@/components/motion/curtain";

/** Scroll suave en toda la plataforma y telón entre secciones. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <ReactLenis root options={{ lerp: 0.11, wheelMultiplier: 0.95 }}>
      <CurtainProvider>{children}</CurtainProvider>
    </ReactLenis>
  );
}
