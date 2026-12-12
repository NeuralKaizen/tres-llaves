import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { TerritorioPublico } from "@/components/publico/territorio";
import { findEmergencia, isEmergenciaId } from "@/lib/datos";

export async function generateMetadata({ params }: PageProps<"/emergencias/[id]/territorio">): Promise<Metadata> {
  const { id } = await params;
  const emergencia = findEmergencia(id);
  return { title: emergencia ? `Territorio, ${emergencia.name}` : "Territorio" };
}

export default async function Page({ params }: PageProps<"/emergencias/[id]/territorio">) {
  const { id } = await params;
  if (!isEmergenciaId(id)) notFound();
  return <TerritorioPublico id={id} />;
}
