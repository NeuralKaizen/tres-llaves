import type { Metadata } from "next";
import { Suspense } from "react";

import { ProveedorConvocatorias } from "@/components/proveedor/convocatorias";

export const metadata: Metadata = { title: "Convocatorias abiertas" };

export default function Page() {
  return (
    <Suspense>
      <ProveedorConvocatorias />
    </Suspense>
  );
}
