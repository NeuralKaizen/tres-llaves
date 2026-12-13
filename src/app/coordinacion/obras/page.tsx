import type { Metadata } from "next";

import { CoordinacionObras } from "@/components/coordinacion/obras";

export const metadata: Metadata = { title: "Obras de reconstrucción" };

export default function Page() {
  return <CoordinacionObras />;
}
