import { redirect } from "next/navigation";

// Comprar se partió en dos, como en el menú de quien compra: Necesidades y Convocatorias.
export default async function Page({ searchParams }: { searchParams: Promise<{ convocatoria?: string }> }) {
  const { convocatoria } = await searchParams;
  redirect(convocatoria ? `/portal/ejecutor/convocatorias?convocatoria=${encodeURIComponent(convocatoria)}` : "/portal/ejecutor/necesidades");
}
