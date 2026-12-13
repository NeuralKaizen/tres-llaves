import type { Metadata } from "next";
import { Suspense } from "react";

import { Entrar } from "@/components/participa/entrar";

export const metadata: Metadata = { title: "Entrar" };

export default function Page() {
  return (
    <Suspense>
      <Entrar />
    </Suspense>
  );
}
