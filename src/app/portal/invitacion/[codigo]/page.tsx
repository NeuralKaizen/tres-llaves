import type { Metadata } from "next";

import { AceptarInvitacion } from "@/components/portal/invitacion";

export const metadata: Metadata = { title: "Tu invitación" };

export default async function Page({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  return <AceptarInvitacion codigo={codigo} />;
}
