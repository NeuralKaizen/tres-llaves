import type { Metadata } from "next";

import { ConvocatoriasPage } from "@/components/portal/comprar";

export const metadata: Metadata = { title: "Convocatorias" };

export default function Page() {
  return <ConvocatoriasPage />;
}
