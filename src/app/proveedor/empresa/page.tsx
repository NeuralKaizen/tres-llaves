import type { Metadata } from "next";
import { Suspense } from "react";

import { ProveedorEmpresa } from "@/components/proveedor/empresa";

export const metadata: Metadata = { title: "Mi empresa" };

export default function Page() {
  return (
    <Suspense>
      <ProveedorEmpresa />
    </Suspense>
  );
}
