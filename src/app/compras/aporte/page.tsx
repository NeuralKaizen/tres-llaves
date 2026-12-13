import type { Metadata } from "next";
import { MiAporte } from "@/components/compras/aporte";

export const metadata: Metadata = { title: "Mi plata" };

export default function Page() {
  return <MiAporte />;
}
