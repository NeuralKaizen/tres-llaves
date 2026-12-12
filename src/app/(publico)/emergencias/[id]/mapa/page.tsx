import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MapaPublico } from "@/components/publico/mapa";
import { findEmergencia, isEmergenciaId } from "@/lib/datos";

export async function generateMetadata({ params }: PageProps<"/emergencias/[id]/mapa">): Promise<Metadata> {
  const { id } = await params;
  const emergencia = findEmergencia(id);
  return { title: emergencia ? `Mapa, ${emergencia.name}` : "Mapa" };
}

export default async function Page({ params }: PageProps<"/emergencias/[id]/mapa">) {
  const { id } = await params;
  if (!isEmergenciaId(id)) notFound();
  return <MapaPublico id={id} />;
}
