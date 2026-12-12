import type { Metadata } from "next";

import { PageHeader, PageShell } from "@/components/page";
import { Proveedores } from "@/components/proveedores/proveedores";
import { money } from "@/lib/llaves";
import { TIERS } from "@/lib/proveedores";

export const metadata: Metadata = { title: "Proveedores" };

const TIER_DOTS = ["bg-bosque-800", "bg-bosque-600", "bg-bosque-200", "bg-maiz-400"];

export default function ProveedoresPage() {
  return (
    <PageShell>
      <PageHeader
        kicker="Proveedores"
        title="Inscribe y valida un proveedor"
        aside={
          <div className="text-[14px] text-niebla">
            <p className="mb-2 text-[13px] font-semibold text-tinta">Monto máximo según cuándo se inscribe</p>
            <ul className="space-y-1.5">
              {TIERS.map((tier, index) => (
                <li key={tier.cap} className="flex items-center gap-2">
                  <span aria-hidden className={`size-2 shrink-0 rounded-full ${TIER_DOTS[index]}`} />
                  <span className="num font-semibold text-tinta">{money(tier.cap)}</span>
                  <span>{tier.short}</span>
                </li>
              ))}
            </ul>
          </div>
        }
      >
        Antes de que alguien le asigne dinero, la plataforma revisa que la empresa exista, su RUT, quiénes son sus
        dueños, si ya le ha vendido al Estado y si tiene sanciones o deudas. La inscripción sigue abierta durante la
        emergencia, pero quien llega tarde queda con un monto máximo menor.
      </PageHeader>

      <Proveedores />
    </PageShell>
  );
}
