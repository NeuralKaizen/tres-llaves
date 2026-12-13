import type { Metadata } from "next";

import { ObraEntidad } from "@/components/obra/entidad";

export const metadata: Metadata = { title: "Bitácora día a día" };

export default function Page() {
  return <ObraEntidad seccion="bitacora" />;
}
