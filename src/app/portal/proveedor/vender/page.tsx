import type { Metadata } from "next";

import { VenderPage } from "@/components/portal/propias";

export const metadata: Metadata = { title: "Vender" };

export default function Page() {
  return <VenderPage />;
}
