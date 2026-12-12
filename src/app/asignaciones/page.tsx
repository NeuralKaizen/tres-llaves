import type { Metadata } from "next";

import { Asignaciones } from "@/components/asignaciones/asignaciones";
import { PageShell } from "@/components/page";

export const metadata: Metadata = { title: "Asignaciones" };

export default function AsignacionesPage() {
  return (
    <PageShell>
      <Asignaciones />
    </PageShell>
  );
}
