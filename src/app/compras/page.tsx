import type { Metadata } from "next";
import { ComprasHoy } from "@/components/compras/hoy";

export const metadata: Metadata = { title: "Compras, hoy" };

export default function Page() {
  return <ComprasHoy />;
}
