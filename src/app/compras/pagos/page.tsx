import type { Metadata } from "next";
import { Suspense } from "react";

import { MisPagos } from "@/components/compras/pagos";

export const metadata: Metadata = { title: "Pagos" };

export default function Page() {
  return (
    <Suspense>
      <MisPagos />
    </Suspense>
  );
}
