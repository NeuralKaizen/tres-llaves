import type { Metadata } from "next";
import { Suspense } from "react";

import { Entrar } from "@/components/participa/entrar";
import { container } from "@/lib/ui";

export const metadata: Metadata = { title: "Entrar" };

export default function Page() {
  return (
    <div className={container}>
      <Suspense>
        <Entrar />
      </Suspense>
    </div>
  );
}
