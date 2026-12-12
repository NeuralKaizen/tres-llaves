import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CalificacionPublica } from "@/components/publico/calificacion";
import { findEmergencia, isEmergenciaId } from "@/lib/datos";

export async function generateMetadata({ params }: PageProps<"/emergencias/[id]/calificacion">): Promise<Metadata> {
  const { id } = await params;
  const emergencia = findEmergencia(id);
  return { title: emergencia ? `Calificación, ${emergencia.name}` : "Calificación" };
}

export default async function Page({ params }: PageProps<"/emergencias/[id]/calificacion">) {
  const { id } = await params;
  if (!isEmergenciaId(id)) notFound();
  return <CalificacionPublica id={id} />;
}
