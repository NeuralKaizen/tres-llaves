import type { Metadata } from "next";
import { Suspense } from "react";

import { Confirmar } from "@/components/participa/confirmar";
import { container } from "@/lib/ui";

export const metadata: Metadata = { title: "Confirmar una entrega" };

export default function Page() {
  return (
    <div className={container}>
      <Suspense>
        <Confirmar />
      </Suspense>
    </div>
  );
}
