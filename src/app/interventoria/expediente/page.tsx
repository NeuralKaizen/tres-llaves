import type { Metadata } from "next";

import { ObraInterventor } from "@/components/obra/interventor";

export const metadata: Metadata = { title: "Expediente del contrato" };

export default function Page() {
  return <ObraInterventor seccion="expediente" />;
}
