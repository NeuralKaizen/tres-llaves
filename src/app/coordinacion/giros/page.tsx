import type { Metadata } from "next";

import { CoordinacionGiros } from "@/components/coordinacion/giros";

export const metadata: Metadata = { title: "Giros" };

export default function Page() {
  return <CoordinacionGiros />;
}
