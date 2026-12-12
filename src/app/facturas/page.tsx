import type { Metadata } from "next";

import { InvoiceDesk } from "@/components/facturas/invoice-desk";
import { PriceReferences } from "@/components/facturas/price-references";
import { RecentAlerts } from "@/components/facturas/recent-alerts";
import { PageHeader, PageShell } from "@/components/page";
import { dot } from "@/lib/ui";

export const metadata: Metadata = {
  title: "Facturas",
  description:
    "Carga una factura electrónica con su recibido. Antes de girar la llave de Datos se revisa el CUFE, que no se haya cobrado antes, el proveedor, el precio y el cuadre con lo asignado.",
};

export default function FacturasPage() {
  return (
    <PageShell>
      <PageHeader
        kicker="Facturas"
        title="Carga una factura con su recibido"
        aside={
          <ul className="space-y-2 text-[14px] text-niebla">
            <li className="flex items-center gap-2.5">
              <span className={dot("ok")} />
              <span>
                <span className="font-semibold text-tinta">Sin alertas</span> gira la llave de Datos
              </span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className={dot("alert")} />
              <span>
                <span className="font-semibold text-tinta">Con alertas</span> el pago se frena
              </span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className={dot("warn")} />
              <span>
                <span className="font-semibold text-tinta">Precio</span> alerta desde 15 % sobre la mediana
              </span>
            </li>
          </ul>
        }
      >
        <p>
          Antes de que gire la llave de Datos, cada factura electrónica se revisa: que su CUFE sea válido ante la DIAN y no se
          haya cobrado antes, que el proveedor esté validado, que el precio esté cerca de la mediana de otros proveedores y de
          contratos parecidos en SECOP, y que lo facturado no pase de lo asignado.
        </p>
      </PageHeader>

      <InvoiceDesk />
      <RecentAlerts />
      <PriceReferences />
    </PageShell>
  );
}
