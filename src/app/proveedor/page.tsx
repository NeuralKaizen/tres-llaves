import type { Metadata } from "next";
import { ProveedorHoy } from "@/components/proveedor/hoy";

export const metadata: Metadata = { title: "Proveedor, hoy" };

export default function Page() {
  return <ProveedorHoy />;
}
