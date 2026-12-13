import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { container, lead, sectionTitle } from "@/lib/ui";

const QUIEN = [
  { quien: "Quien pone la plata", hace: "El Fondo nacional, la gobernación, las fundaciones, la cooperación y las empresas comprometen su aporte y ven en qué se fue cada peso.", paso: "Hace el total" },
  { quien: "Coordinación de la emergencia", hace: "Reparte el total en porcentajes por rubro y decide los pagos que una regla frenó, con una nota que queda en la bitácora.", paso: "Decide lo frenado" },
  { quien: "Quien compra", hace: "Publica lo que falta, compara las ofertas con el precio del mercado y asigna la compra dentro del cupo del rubro.", paso: "Llave de Cupo" },
  { quien: "El ordenador del gasto", hace: "Firma el cupo de cada asignación. Quien asigna una compra no la aprueba.", paso: "Llave de Cupo" },
  { quien: "El proveedor o contratista", hace: "Se inscribe con su NIT (quien llega tarde tiene un tope menor), se postula y factura. La DIAN y la plataforma revisan su factura.", paso: "Llave de Datos" },
  { quien: "La interventoría", hace: "En las obras, confirma en el sitio lo que reporta el contratista y aprueba el acta parcial de cada parte.", paso: "Confirma la obra" },
  { quien: "La junta de acción comunal", hace: "Confirma con su código lo que llegó de una entrega o que ve hecha una parte de una obra.", paso: "Llave de Recibido" },
  { quien: "Cualquier persona", hace: "Sin cuenta, sigue la plata, comprueba la bitácora sellada y dice si algo de una obra no coincide con lo que ve.", paso: "Mira todo" },
];

const PUERTAS = [
  { href: "/trazabilidad", titulo: "Sigue la plata", texto: "De quién la puso a dónde llegó, y la bitácora sellada de los giros." },
  { href: "/confirmar", titulo: "Confirma lo que llegó", texto: "Si eres de la junta y te llegó un código." },
  { href: "/emergencias", titulo: "Mira las emergencias", texto: "Las activas y las cerradas, con su calificación." },
];

/** Las personas del ciclo y lo que hace cada una; al final, a dónde ir. */
export function Quien() {
  return (
    <>
      <section aria-labelledby="quien-titulo" className="bg-white">
        <div className={`${container} py-28 lg:py-32`}>
          <div className="max-w-[44rem]">
            <h2 id="quien-titulo" className={sectionTitle}>
              Quién hace qué
            </h2>
            <p className={`mt-3 ${lead}`}>Cada paso lo da alguien distinto, y todo queda en la bitácora de la emergencia.</p>
          </div>
          <ul className="mt-14 divide-y divide-linea border-y border-linea">
            {QUIEN.map((item) => (
              <li key={item.quien} className="grid gap-x-10 gap-y-2 py-6 lg:grid-cols-[18rem_minmax(0,1fr)_11rem] lg:items-baseline">
                <p className="font-display text-[21px] leading-tight font-semibold tracking-[-0.02em] text-tinta">{item.quien}</p>
                <p className="text-[16px] leading-relaxed text-niebla">{item.hace}</p>
                <p className="text-[14.5px] font-semibold text-bosque-700 lg:text-right">{item.paso}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-label="A dónde ir" className="bg-piedra">
        <div className={`${container} grid gap-6 py-20 md:grid-cols-3 lg:py-24`}>
          {PUERTAS.map((puerta) => (
            <Link key={puerta.href} href={puerta.href} className="group flex min-h-[13rem] flex-col justify-between rounded-[24px] bg-white p-7 transition-colors hover:bg-bosque-50">
              <ArrowUpRight className="size-6 self-end text-niebla transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-tinta" aria-hidden />
              <span>
                <span className="block font-display text-[28px] leading-tight font-semibold tracking-[-0.03em] text-tinta">{puerta.titulo}</span>
                <span className="mt-2 block text-[15px] leading-snug text-niebla">{puerta.texto}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
