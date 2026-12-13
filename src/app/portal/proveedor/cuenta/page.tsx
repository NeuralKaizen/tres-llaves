import type { Metadata } from "next";

import { CuentaPage } from "@/components/portal/paginas";

export const metadata: Metadata = { title: "Configuración" };

export default function Page() {
  return <CuentaPage />;
}
