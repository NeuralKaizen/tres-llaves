import type { Metadata } from "next";

import { Giros } from "@/components/giros/giros";
import { PageShell } from "@/components/page";

export const metadata: Metadata = { title: "Giros" };

export default function GirosPage() {
  return (
    <PageShell>
      <Giros />
    </PageShell>
  );
}
