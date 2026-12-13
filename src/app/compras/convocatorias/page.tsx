import type { Metadata } from "next";
import { Suspense } from "react";

import { Convocatorias } from "@/components/compras/convocatorias";

export const metadata: Metadata = { title: "Convocatorias" };

export default function Page() {
  return (
    <Suspense>
      <Convocatorias />
    </Suspense>
  );
}
