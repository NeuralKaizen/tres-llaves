import type { Metadata } from "next";

import { ObraEntidad } from "@/components/obra/entidad";

export const metadata: Metadata = { title: "Expediente del contrato" };

export default function Page() {
  return <ObraEntidad seccion="expediente" />;
}
