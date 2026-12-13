import type { Metadata } from "next";

import { ObraInterventor } from "@/components/obra/interventor";

export const metadata: Metadata = { title: "Actas parciales" };

export default function Page() {
  return <ObraInterventor seccion="actas" />;
}
