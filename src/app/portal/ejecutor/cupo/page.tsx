import type { Metadata } from "next";

import { CupoPage } from "@/components/portal/propias";

export const metadata: Metadata = { title: "Cupo" };

export default function Page() {
  return <CupoPage />;
}
