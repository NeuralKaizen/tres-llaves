import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ObraPublica } from "@/components/obra/publica";
import { findEmergencia, isEmergenciaId } from "@/lib/datos";

export async function generateMetadata({ params }: PageProps<"/emergencias/[id]/obra">): Promise<Metadata> {
  const { id } = await params;
  const emergencia = findEmergencia(id);
  return { title: emergencia ? `Obras, ${emergencia.name}` : "Obras" };
}

export default async function Page({ params }: PageProps<"/emergencias/[id]/obra">) {
  const { id } = await params;
  if (!isEmergenciaId(id)) notFound();
  return <ObraPublica id={id} />;
}
