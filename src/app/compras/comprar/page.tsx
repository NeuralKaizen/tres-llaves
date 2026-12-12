import { Suspense } from "react";

import { Comprar } from "@/components/compras/comprar";

export default function Page() {
  return (
    <Suspense>
      <Comprar />
    </Suspense>
  );
}
