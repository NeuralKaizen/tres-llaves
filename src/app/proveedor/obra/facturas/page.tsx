import type { Metadata } from "next";

import { ObraContratista } from "@/components/obra/contratista";

export const metadata: Metadata = { title: "Actas y facturas de la obra" };

export default function Page() {
  return <ObraContratista seccion="facturas" />;
}
