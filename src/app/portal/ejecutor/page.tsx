import type { Metadata } from "next";

import { PortadaEjecutor } from "@/components/portal/por-firmar";

export const metadata: Metadata = { title: "Hoy" };

export default function Page() {
  return <PortadaEjecutor />;
}
