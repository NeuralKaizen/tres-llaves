import { Suspense } from "react";

import { ProveedorConvocatorias } from "@/components/proveedor/convocatorias";

export default function Page() {
  return (
    <Suspense>
      <ProveedorConvocatorias />
    </Suspense>
  );
}
