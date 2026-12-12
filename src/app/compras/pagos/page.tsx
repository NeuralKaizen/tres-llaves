import { Suspense } from "react";

import { MisPagos } from "@/components/compras/pagos";

export default function Page() {
  return (
    <Suspense>
      <MisPagos />
    </Suspense>
  );
}
