import type { Metadata } from "next";
import { Suspense } from "react";

import { EntrarPortal } from "@/components/portal/entrar";

export const metadata: Metadata = { title: "Entra al portal" };

export default function PortalPage() {
  return (
    <Suspense fallback={<div className="min-h-svh bg-papel" />}>
      <EntrarPortal />
    </Suspense>
  );
}
