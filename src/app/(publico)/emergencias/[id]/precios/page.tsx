import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PreciosPublico } from "@/components/publico/precios";
import { findEmergencia, isEmergenciaId } from "@/lib/datos";

export async function generateMetadata({ params }: PageProps<"/emergencias/[id]/precios">): Promise<Metadata> {
  const { id } = await params;
  const emergencia = findEmergencia(id);
  return { title: emergencia ? `Precios de referencia, ${emergencia.name}` : "Precios de referencia" };
}

export default async function Page({ params }: PageProps<"/emergencias/[id]/precios">) {
  const { id } = await params;
  if (!isEmergenciaId(id)) notFound();
  return <PreciosPublico id={id} />;
}
