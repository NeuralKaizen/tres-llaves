import type { Metadata } from "next";
import { Suspense } from "react";

import { ProveedorEntregas } from "@/components/proveedor/entregas";

export const metadata: Metadata = { title: "Entregas y facturas" };

export default function Page() {
  return (
    <Suspense>
      <ProveedorEntregas />
    </Suspense>
  );
}
