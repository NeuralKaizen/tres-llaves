import type { Metadata } from "next";

import { NecesidadesPage } from "@/components/portal/comprar";

export const metadata: Metadata = { title: "Necesidades" };

export default function Page() {
  return <NecesidadesPage />;
}
