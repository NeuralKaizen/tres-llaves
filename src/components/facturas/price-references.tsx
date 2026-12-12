import { PRICE_REFS, PRICE_TOLERANCE, pesos } from "@/lib/facturas";
import { card, chip, eyebrow, sectionTitle } from "@/lib/ui";

/** Contra qué se compara el precio de cada factura. */
export function PriceReferences() {
  return (
    <section aria-labelledby="referencias" className="mt-24 grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)] lg:gap-12">
      <div>
        <p className={eyebrow}>Precios</p>
        <h2 id="referencias" className={`${sectionTitle} mt-3`}>
          Referencias de precio
        </h2>
        <p className="mt-3 text-[16px] leading-relaxed text-niebla">
          Cada factura se compara con la mediana de lo que cobran otros proveedores en la plataforma y en contratos parecidos de
          SECOP. Si la pasa en más de {Math.round(PRICE_TOLERANCE * 100)} %, la llave de Datos se frena.
        </p>
        <p className="mt-4">
          <span className={chip("example")}>Precios de ejemplo</span>
        </p>
      </div>

      <div className={`${card} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-[14.5px]">
            <caption className="sr-only">Mediana del precio por unidad de cada producto y desde dónde salta la alerta</caption>
            <thead>
              <tr className="border-b border-linea text-[12px] font-semibold tracking-[0.1em] text-niebla uppercase">
                <th scope="col" className="py-4 pr-4 pl-6 font-semibold">
                  Producto
                </th>
                <th scope="col" className="px-4 py-4 text-right font-semibold">
                  Mediana por unidad
                </th>
                <th scope="col" className="px-4 py-4 text-right font-semibold">
                  Alerta desde
                </th>
                <th scope="col" className="px-4 py-4 text-right font-semibold">
                  Proveedores
                </th>
                <th scope="col" className="py-4 pr-6 pl-4 font-semibold">
                  Fuente
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dashed divide-linea">
              {PRICE_REFS.map((ref) => (
                <tr key={ref.id}>
                  <th scope="row" className="py-4 pr-4 pl-6 font-semibold whitespace-nowrap text-tinta">
                    {ref.name}
                  </th>
                  <td className="num px-4 py-4 text-right font-display text-[16px] font-semibold tracking-[-0.01em]">
                    {pesos(ref.median)}
                  </td>
                  <td className="num px-4 py-4 text-right text-maiz-800">{pesos(Math.round(ref.median * (1 + PRICE_TOLERANCE)))}</td>
                  <td className="num px-4 py-4 text-right">{ref.suppliers}</td>
                  <td className="py-4 pr-6 pl-4 text-[13.5px] whitespace-nowrap text-niebla">
                    {ref.invoices} facturas · {ref.contracts} contratos SECOP
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
