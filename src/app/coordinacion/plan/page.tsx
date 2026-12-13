import type { Metadata } from "next";
import { Suspense } from "react";

import { CoordinacionPlan } from "@/components/coordinacion/plan";

export const metadata: Metadata = { title: "El reparto por rubros" };

export default function Page() {
  // El plan lee ?ajustar= para llegar con un reparto listo desde Hoy.
  return (
    <Suspense fallback={null}>
      <CoordinacionPlan />
    </Suspense>
  );
}
