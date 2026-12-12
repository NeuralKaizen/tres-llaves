import type { Metadata } from "next";

import { CoordinacionBitacora } from "@/components/coordinacion/bitacora";

export const metadata: Metadata = { title: "Bitácora" };

export default function Page() {
  return <CoordinacionBitacora />;
}
