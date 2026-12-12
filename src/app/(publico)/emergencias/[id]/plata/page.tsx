import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PlataPublica } from "@/components/publico/plata";
import { findEmergencia, isEmergenciaId } from "@/lib/datos";

export async function generateMetadata({ params }: PageProps<"/emergencias/[id]/plata">): Promise<Metadata> {
  const { id } = await params;
  const emergencia = findEmergencia(id);
  return { title: emergencia ? `La plata, ${emergencia.name}` : "La plata" };
}

export default async function Page({ params }: PageProps<"/emergencias/[id]/plata">) {
  const { id } = await params;
  if (!isEmergenciaId(id)) notFound();
  return <PlataPublica id={id} />;
}
