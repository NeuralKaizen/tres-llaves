import type { Metadata } from "next";
import { Suspense } from "react";

import { Aportar } from "@/components/participa/aportar";
import { container } from "@/lib/ui";

export const metadata: Metadata = { title: "Aportar" };

export default function Page() {
  return (
    <div className={container}>
      <Suspense>
        <Aportar />
      </Suspense>
    </div>
  );
}
