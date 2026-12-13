import type { Metadata } from "next";
import { Suspense } from "react";

import { Comprar } from "@/components/compras/comprar";

export const metadata: Metadata = { title: "Necesidades por comprar" };

export default function Page() {
  return (
    <Suspense>
      <Comprar />
    </Suspense>
  );
}
