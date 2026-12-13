import type { Metadata } from "next";

import { ProveedoresPage } from "@/components/portal/proveedores";

export const metadata: Metadata = { title: "Proveedores" };

export default function Page() {
  return <ProveedoresPage />;
}
