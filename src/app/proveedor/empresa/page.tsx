import { Suspense } from "react";

import { ProveedorEmpresa } from "@/components/proveedor/empresa";

export default function Page() {
  return (
    <Suspense>
      <ProveedorEmpresa />
    </Suspense>
  );
}
