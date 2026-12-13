import type { Metadata } from "next";

import { PlataPage } from "@/components/portal/propias";

export const metadata: Metadata = { title: "Mi plata" };

export default function Page() {
  return <PlataPage />;
}
