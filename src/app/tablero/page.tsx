import type { Metadata } from "next";

import { PageShell } from "@/components/page";
import { Tablero } from "@/components/tablero/tablero";

export const metadata: Metadata = { title: "Tablero" };

export default function TableroPage() {
  return (
    <PageShell>
      <Tablero />
    </PageShell>
  );
}
