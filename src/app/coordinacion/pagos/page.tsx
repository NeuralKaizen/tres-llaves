import type { Metadata } from "next";
import { Suspense } from "react";

import { CoordinacionPagos } from "@/components/coordinacion/pagos";

export const metadata: Metadata = { title: "Pagos de la emergencia" };

export default function Page() {
  // Los filtros viven en la URL (?estado=frenada&rubro=agua): así Hoy puede enlazar a los frenados.
  return (
    <Suspense fallback={null}>
      <CoordinacionPagos />
    </Suspense>
  );
}
