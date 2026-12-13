import type { Metadata } from "next";

import { EntrarPortal } from "@/components/portal/entrar";

export const metadata: Metadata = { title: "Entra al portal" };

export default function PortalPage() {
  return (
    <div className="min-h-svh bg-piedra">
      <EntrarPortal />
    </div>
  );
}
