import type { Metadata } from "next";
import { ProveedorPostulaciones } from "@/components/proveedor/postulaciones";

export const metadata: Metadata = { title: "Mis ofertas" };

export default function Page() {
  return <ProveedorPostulaciones />;
}
