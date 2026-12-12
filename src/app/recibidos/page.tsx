import type { Metadata } from "next";

import { PageShell } from "@/components/page";
import { PrivacyNote } from "@/components/recibidos/privacy-note";
import { RecibidosHero } from "@/components/recibidos/recibidos-hero";
import { WhereMoneyWent } from "@/components/recibidos/where-money-went";

export const metadata: Metadata = {
  title: "Recibidos",
  description: "Confirma lo que llegó a tu comunidad y mira a dónde fue la plata de la emergencia en tu municipio.",
};

export default function RecibidosPage() {
  return (
    <PageShell>
      <RecibidosHero />
      <WhereMoneyWent />
      <PrivacyNote />
    </PageShell>
  );
}
