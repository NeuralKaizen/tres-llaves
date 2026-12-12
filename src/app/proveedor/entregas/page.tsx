import { Suspense } from "react";

import { ProveedorEntregas } from "@/components/proveedor/entregas";

export default function Page() {
  return (
    <Suspense>
      <ProveedorEntregas />
    </Suspense>
  );
}
