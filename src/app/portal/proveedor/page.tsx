import type { Metadata } from "next";

import { PendientePage } from "@/components/portal/pendiente";

export const metadata: Metadata = { title: "Pendiente" };

export default function Page() {
  return <PendientePage />;
}
