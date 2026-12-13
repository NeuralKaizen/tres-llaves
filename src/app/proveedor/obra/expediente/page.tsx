import type { Metadata } from "next";

import { ObraContratista } from "@/components/obra/contratista";

export const metadata: Metadata = { title: "Expediente del contrato" };

export default function Page() {
  return <ObraContratista seccion="expediente" />;
}
