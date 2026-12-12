import { PRICE_TOLERANCE, pesos, type PriceDetail } from "@/lib/facturas";

/** El precio de la factura frente a la mediana, con la marca desde donde salta la alerta. */
export function PriceBar({ price }: { price: PriceDetail }) {
  const limit = price.median * (1 + PRICE_TOLERANCE);
  const max = Math.max(price.unitPrice, limit) * 1.06;
  const over = price.unitPrice > limit;
  const width = (value: number) => `${Math.max(4, (value / max) * 100)}%`;
  const rows = [
    { label: `Mediana de ${price.suppliers} proveedores`, value: price.median, fill: "bg-bosque-200", alert: false },
    { label: "Esta factura", value: price.unitPrice, fill: over ? "bg-alerta" : "bg-bosque-700", alert: over },
  ];

  return (
    <figure className="max-w-[460px]">
      <div className="space-y-2.5">
        {rows.map((row) => (
          <div key={row.label}>
            <p className="flex items-baseline justify-between gap-3 text-[12.5px]">
              <span className="text-niebla">{row.label}</span>
              <span className={`num font-semibold ${row.alert ? "text-alerta" : "text-tinta"}`}>
                {pesos(row.value)} <span className="font-normal text-niebla">por {price.per}</span>
              </span>
            </p>
            <div className="relative mt-1 h-2 rounded-full bg-papel ring-1 ring-inset ring-linea/60">
              <div className={`h-full rounded-full ${row.fill}`} style={{ width: width(row.value) }} />
              <span
                aria-hidden
                className="absolute -top-[3px] -bottom-[3px] w-[2px] -translate-x-1/2 rounded-full bg-maiz-400"
                style={{ left: width(limit) }}
              />
            </div>
          </div>
        ))}
      </div>
      <figcaption className="mt-2 flex items-center gap-1.5 text-[12px] text-niebla">
        <span aria-hidden className="h-2.5 w-[2px] rounded-full bg-maiz-400" />
        <span>
          Alerta desde <span className="num font-medium text-tinta">{pesos(Math.round(limit))}</span>, 15 % sobre la mediana
        </span>
      </figcaption>
    </figure>
  );
}
