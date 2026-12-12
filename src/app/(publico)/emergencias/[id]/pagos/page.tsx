import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PagosPublicos } from "@/components/publico/pagos";
import { findEmergencia, isEmergenciaId } from "@/lib/datos";

export async function generateMetadata({ params }: PageProps<"/emergencias/[id]/pagos">): Promise<Metadata> {
  const { id } = await params;
  const emergencia = findEmergencia(id);
  return { title: emergencia ? `Pagos, ${emergencia.name}` : "Pagos" };
}

export default async function Page({ params }: PageProps<"/emergencias/[id]/pagos">) {
  const { id } = await params;
  if (!isEmergenciaId(id)) notFound();
  return <PagosPublicos id={id} />;
}
