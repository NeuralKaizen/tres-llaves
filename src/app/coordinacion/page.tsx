import type { Metadata } from "next";

import { CoordinacionHoy } from "@/components/coordinacion/hoy";

export const metadata: Metadata = { title: "Coordinación, hoy" };

export default function Page() {
  return <CoordinacionHoy />;
}
