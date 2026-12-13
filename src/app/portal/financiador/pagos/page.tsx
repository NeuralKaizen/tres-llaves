import type { Metadata } from "next";

import { PagosPage } from "@/components/portal/paginas";

export const metadata: Metadata = { title: "Pagos" };

export default function Page() {
  return <PagosPage />;
}
