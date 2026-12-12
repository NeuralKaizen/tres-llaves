import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PagoPublico } from "@/components/publico/pago";
import { findEmergencia, isEmergenciaId } from "@/lib/datos";

export async function generateMetadata({ params }: PageProps<"/emergencias/[id]/pagos/[folio]">): Promise<Metadata> {
  const { id, folio } = await params;
  const emergencia = findEmergencia(id);
  const code = decodeURIComponent(folio).toUpperCase();
  return { title: emergencia ? `Pago ${code}, ${emergencia.name}` : `Pago ${code}` };
}

export default async function Page({ params }: PageProps<"/emergencias/[id]/pagos/[folio]">) {
  const { id, folio } = await params;
  if (!isEmergenciaId(id)) notFound();
  return <PagoPublico id={id} folio={decodeURIComponent(folio).toUpperCase()} />;
}
