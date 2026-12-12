import type { Metadata } from "next";

import { CoordinacionCaja } from "@/components/coordinacion/caja";

export const metadata: Metadata = { title: "Caja" };

export default function Page() {
  return <CoordinacionCaja />;
}
