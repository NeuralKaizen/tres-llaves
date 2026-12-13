"use client";

// Pendiente: lo que te toca y lo que espera a otro, en una lista. Al lado, el folio de la fila elegida, con tu
// acción si te toca. Las convocatorias llevan a Comprar.

import { Building2, CircleCheck, Gavel, Inbox, PackageCheck, PenLine, ReceiptText, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { Suspense } from "react";

import { money } from "@/lib/llaves";
import type { Rol } from "@/lib/portal/cuentas";
import { pagosDe, pendientesDe, type Pendiente } from "@/lib/portal/modelo";

import { ConFolio, SinDetalle, useFolioActual } from "./con-folio";
import { useFolio } from "./folio";
import { FilaLista, Tarjeta } from "./piezas";
import { Encabezado, usePortal } from "./shell";

const contar = (n: number, una: string, varias: string) => (n === 1 ? una : `${n} ${varias}`);

/** "Una orden espera tu firma y 2 convocatorias tienen ofertas para elegir." */
function resumen(items: Pendiente[]): string {
  const tuyos = items.filter((item) => item.tuyo);
  if (tuyos.length === 0) return "Nada te espera. Cuando algo necesite tu firma o tu factura, aparece aquí.";
  const partes: string[] = [];
  const firmas = tuyos.filter((item) => item.kind === "orden").length;
  const ofertas = tuyos.filter((item) => item.kind === "convocatoria").length;
  const subir = tuyos.filter((item) => item.accion === "Subir la factura").length;
  const corregir = tuyos.filter((item) => item.accion === "Corregir la factura").length;
  if (firmas) partes.push(contar(firmas, "una orden espera tu firma", "órdenes esperan tu firma"));
  if (ofertas) partes.push(contar(ofertas, "una convocatoria tiene ofertas para elegir", "convocatorias tienen ofertas para elegir"));
  if (subir) partes.push(contar(subir, "una entrega espera tu factura", "entregas esperan tu factura"));
  if (corregir) partes.push(contar(corregir, "una factura tuya quedó frenada", "facturas tuyas quedaron frenadas"));
  if (partes.length === 0) partes.push(tuyos[0].titulo);
  const frase = partes.length > 1 ? `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}` : partes[0];
  return `${frase.charAt(0).toUpperCase()}${frase.slice(1)}.`;
}

/** Lo que espera a otro, según a quién: cada grupo dice qué falta y quién lo hace. */
const GRUPOS: { kind: Pendiente["kind"]; title: (rol: Rol) => string; sub: (rol: Rol) => string }[] = [
  {
    kind: "recibido",
    title: () => "Esperan a la junta",
    sub: () => "La junta de cada municipio confirma con un código lo que llegó. Sin eso no gira la llave de Recibido.",
  },
  {
    kind: "factura",
    title: () => "Esperan al proveedor",
    sub: () => "Facturas por subir o por corregir. Un pago frenado sale solo cuando el proveedor corrige la factura.",
  },
  {
    kind: "orden",
    title: () => "Esperan la firma de la orden",
    sub: (rol) =>
      rol === "proveedor"
        ? "El ordenador del gasto de quien te compra firma la orden. Sin su firma no gira la llave de Cupo."
        : "Las firma el ordenador del gasto de quien compra. Sin su firma no gira la llave de Cupo.",
  },
];

const ICONO: Record<Pendiente["kind"], LucideIcon> = {
  orden: PenLine,
  factura: ReceiptText,
  recibido: PackageCheck,
  convocatoria: Gavel,
  inscripcion: Building2,
};

function Fila({ item, actual }: { item: Pendiente; actual: string | null }) {
  const { abrir } = useFolio();
  const router = useRouter();
  return (
    <li>
      <FilaLista
        icon={ICONO[item.kind]}
        tone={item.tone}
        title={item.titulo}
        sub={item.detalle}
        selected={!!item.folio && item.folio === actual}
        onClick={() => (item.folio ? abrir(item.folio) : item.href ? router.push(item.href) : undefined)}
        right={
          <>
            {item.monto !== undefined ? <span className="num block text-[15px] font-semibold text-tinta">{money(item.monto)}</span> : null}
            {item.tuyo && item.accion ? (
              <span className={`mt-0.5 block text-[13px] font-medium ${item.tone === "alerta" ? "text-alerta" : item.tone === "espera" ? "text-maiz-800" : "text-niebla"}`}>
                {item.accion}
              </span>
            ) : item.folio ? (
              <span className="num mt-0.5 block text-[13px] text-niebla">{item.folio}</span>
            ) : null}
          </>
        }
      />
    </li>
  );
}

function Lista() {
  const { view, cuenta, nit } = usePortal();
  const items = pendientesDe(view, cuenta, nit);
  const tuyos = items.filter((item) => item.tuyo);
  const otros = items.filter((item) => !item.tuyo);
  const actual = useFolioActual(items.find((item) => item.folio)?.folio);

  return (
    <>
      <Encabezado title="Pendiente" lead={resumen(items)} />
      <ConFolio
        pagos={pagosDe(view, cuenta, nit)}
        actual={actual}
        vacio={
          cuenta.rol === "proveedor" && !nit ? (
            <SinDetalle icon={Building2} title="Primero inscribe tu empresa">
              Con el NIT, el RUT y el representante legal. Después te postulas a las convocatorias y aquí ves cada pago.
            </SinDetalle>
          ) : (
            <SinDetalle icon={Inbox} title="Nada abierto">
              Elige una fila para ver su orden, su factura y su recibido lado a lado.
            </SinDetalle>
          )
        }
      >
        <Tarjeta title="Te toca" count={tuyos.length}>
          {tuyos.length === 0 ? (
            <p className="flex items-center gap-3 px-6 pb-6 text-[15px] text-niebla">
              <CircleCheck className="size-5 text-bosque-700" aria-hidden />
              Estás al día.
            </p>
          ) : (
            <ul className="px-3 pb-3">
              {tuyos.map((item) => (
                <Fila key={item.id} item={item} actual={actual} />
              ))}
            </ul>
          )}
        </Tarjeta>

        {otros.length > 0 ? (
          <Tarjeta title="Esperas a otro" count={otros.length}>
            {GRUPOS.map((grupo) => {
              const items = otros.filter((item) => item.kind === grupo.kind);
              if (items.length === 0) return null;
              return (
                <section key={grupo.kind} className="border-t border-linea pt-3.5 first:border-0 first:pt-0">
                  <h3 className="px-6 text-[14px] font-semibold text-tinta">
                    {grupo.title(cuenta.rol)} <span className="num font-normal text-niebla">{items.length}</span>
                  </h3>
                  <p className="px-6 text-[13px] leading-[1.45] text-niebla">{grupo.sub(cuenta.rol)}</p>
                  <ul className="px-3 pt-1 pb-3">
                    {items.map((item) => (
                      <Fila key={item.id} item={item} actual={actual} />
                    ))}
                  </ul>
                </section>
              );
            })}
          </Tarjeta>
        ) : null}
      </ConFolio>
    </>
  );
}

export function PendientePage() {
  return (
    <Suspense>
      <Lista />
    </Suspense>
  );
}
