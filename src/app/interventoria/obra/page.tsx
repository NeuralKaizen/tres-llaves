import type { Metadata } from "next";

import { ObraInterventor } from "@/components/obra/interventor";

export const metadata: Metadata = { title: "En qué va la obra" };

export default function Page() {
  return <ObraInterventor seccion="obra" />;
}
