import { Suspense } from "react";

import { Convocatorias } from "@/components/compras/convocatorias";

export default function Page() {
  return (
    <Suspense>
      <Convocatorias />
    </Suspense>
  );
}
