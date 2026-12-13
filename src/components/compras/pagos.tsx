"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { Cifra } from "@/components/base/cifra";
import { Empty, PageIntro } from "@/components/base/seccion";
import { pagoDate } from "@/components/emergencia/pago-fila";
import { usePanel } from "@/components/shell/panel-shell";
import { bolsaDe, enEstado, esperaFirma, ESTADOS, isEstado, misPagos, type Estado } from "@/lib/compras";
import { money } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";
import { button, pill, rows } from "@/lib/ui";
import type { Pago } from "@/lib/vista";

import { Capitulo, Franja, MiPagoFila, MiPagoFilaHead, SoloLectura } from "./partes";

/** El estado principal de un pago, para pintarlo en la tira y filtrarlo al tocarlo. */
function estadoDe(pago: Pago): Exclude<Estado, "todos"> {
  if (pago.rejected) return "rechazada";
  if (esperaFirma(pago)) return "firma";
  if (pago.phase === "pagada") return "pagada";
  if (pago.phase === "frenada") return "frenada";
  return "espera";
}

const TIRA: Record<Exclude<Estado, "todos">, string> = {
  pagada: "bg-bosque-700",
  espera: "bg-maiz-400",
  firma: "bg-maiz-400 bg-[repeating-linear-gradient(135deg,var(--color-maiz-800)_0_2px,transparent_2px_7px)]",
  frenada: "bg-alerta",
  rechazada: "bg-humo",
};

// En la tira, como en la barra del saldo: lo girado primero, luego lo que espera, lo frenado y lo rechazado.
const ORDEN: Exclude<Estado, "todos">[] = ["pagada", "espera", "firma", "frenada", "rechazada"];

const href = (estado: Estado) => (estado === "todos" ? "/compras/pagos" : `/compras/pagos?estado=${estado}`);

/**
 * Todos tus pagos en una tira: cada bloque es una entrega, del ancho de su monto y del color de su estado.
 * Al tocar un bloque quedan a la vista los de su estado y los demás se apagan.
 */
function Tira({ pagos, estado }: { pagos: Pago[]; estado: Estado }) {
  const reduce = useReducedMotion();
  const total = pagos.reduce((sum, pago) => sum + pago.entrega.amount, 0) || 1;
  const ordered = [...pagos].sort((a, b) => ORDEN.indexOf(estadoDe(a)) - ORDEN.indexOf(estadoDe(b)) || b.entrega.amount - a.entrega.amount);
  return (
    <div>
      <div className="flex h-20 w-full gap-[3px]">
        {ordered.map((pago) => {
          const own = estadoDe(pago);
          const on = enEstado(pago, estado);
          return (
            <motion.div key={pago.entrega.id} className="min-w-[6px]" style={{ flexGrow: pago.entrega.amount / total, flexBasis: 0 }} initial={false} animate={{ opacity: on ? 1 : 0.18, scaleY: on && estado !== "todos" ? 1 : 0.86 }} transition={reduce ? { duration: 0 } : { duration: 0.5, ease: easeSalida }}>
              <Link
                href={estado === own ? href("todos") : href(own)}
                scroll={false}
                title={`${pago.entrega.folio}: ${money(pago.entrega.amount)}, ${ESTADOS.find((item) => item.id === own)?.label.toLowerCase()}`}
                aria-label={`${pago.entrega.folio}, ${money(pago.entrega.amount)}, ${ESTADOS.find((item) => item.id === own)?.label.toLowerCase()}`}
                className={`block h-full rounded-[8px] transition-transform duration-200 hover:-translate-y-1 ${TIRA[own]}`}
              />
            </motion.div>
          );
        })}
      </div>
      <p className="mt-4 text-[14px] text-niebla">Cada bloque es una entrega, del ancho de lo que cuesta. Toca uno para ver solo los de su estado.</p>
    </div>
  );
}

/** Tus pagos: en qué va cada entrega, con filtros por estado y la firma de los que la esperan. */
export function MisPagos() {
  const params = useSearchParams();
  const raw = params.get("estado");
  const estado = isEstado(raw) ? raw : "todos";
  const { account, view, emergencia } = usePanel();
  const reduce = useReducedMotion();
  const actor = account.actor ?? "";
  const closed = emergencia.status === "cerrada";
  const bolsa = bolsaDe(view, actor);
  const pagos = [...misPagos(view, actor)].sort((a, b) => (pagoDate(b) ?? "").localeCompare(pagoDate(a) ?? "") || b.entrega.folio.localeCompare(a.entrega.folio));
  const firma = pagos.filter(esperaFirma);
  const filters = ESTADOS.map((item) => ({ ...item, count: pagos.filter((pago) => enEstado(pago, item.id)).length })).filter(
    (item) => item.id === "todos" || item.count > 0 || item.id === estado,
  );
  const shown = pagos.filter((pago) => enEstado(pago, estado));
  const current = ESTADOS.find((item) => item.id === estado);
  const shownAmount = shown.reduce((sum, pago) => sum + pago.entrega.amount, 0);

  return (
    <>
      <PageIntro
        title={account.firma ? "Los pagos de tu entidad, uno por uno" : "Tus pagos, uno por uno"}
        lead="Cada entrega se paga cuando giran sus tres llaves: la firma de cupo del ordenador del gasto, la factura validada y el recibido de la junta."
        aside={
          <div className="grid grid-cols-3 gap-8 lg:w-[34rem]">
            <Cifra size="md" tone="ok" label="Girado" value={bolsa.paid} />
            <Cifra size="md" tone="espera" label="Espera una llave" value={bolsa.espera} />
            <Cifra size="md" tone="alerta" label="Frenado" value={bolsa.frenado} />
          </div>
        }
      />

      {closed ? <SoloLectura /> : null}

      {pagos.length > 0 ? (
        <Franja tone="papel" className={`pb-16 lg:pb-20 ${closed ? "pt-10" : ""}`} label="tira-titulo">
          <h2 id="tira-titulo" className="sr-only">
            Tus pagos por estado
          </h2>
          <Tira pagos={pagos} estado={estado} />
        </Franja>
      ) : null}

      {!closed && firma.length > 0 ? (
        <div className="mb-14 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-[20px] bg-maiz-50 px-6 py-5">
          <p className="max-w-[44rem] text-[16px] leading-snug text-tinta">
            {firma.length === 1 ? "Un pago espera" : `${firma.length} pagos esperan`} {account.firma ? "tu firma" : "la firma del ordenador del gasto"}. Sin esa firma no gira la llave de Cupo y el pago no sale.
          </p>
          <Link href="/compras#firma" className={button({ size: "sm" })}>
            {account.firma ? "Ir a firmar" : "Verlos en Hoy"}
          </Link>
        </div>
      ) : null}

      <Capitulo
        tone="white"
        id="pagos"
        title={estado === "todos" ? `Tus ${pagos.length} pagos` : `${current?.label ?? "Pagos"}: ${shown.length}`}
        lead={
          estado === "todos"
            ? "Toca un pago para ver su viaje completo en la página pública. El código de la junta solo se ve aquí."
            : `Suman ${money(shownAmount)}. Toca un pago para ver su viaje completo en la página pública.`
        }
      >
        <nav aria-label="Filtrar por estado" className="mb-8 flex flex-wrap gap-2">
          {filters.map((item) => (
            <Link key={item.id} href={href(item.id)} scroll={false} aria-current={item.id === estado ? "page" : undefined} className={pill(item.id === estado)}>
              {item.id !== "todos" ? <span className={`size-2.5 rounded-full ${TIRA[item.id]}`} aria-hidden /> : null}
              {item.label}
              <span className={`num text-[13px] ${item.id === estado ? "text-white/70" : "text-niebla"}`}>{item.count}</span>
            </Link>
          ))}
        </nav>
        {shown.length === 0 ? (
          <Empty
            title={`No tienes pagos en "${current?.label.toLowerCase()}"`}
            action={
              <Link href="/compras/pagos" scroll={false} className={pill(false)}>
                Ver todos
              </Link>
            }
          >
            Cuando un pago cambie de estado aparecerá aquí.
          </Empty>
        ) : (
          <>
            <MiPagoFilaHead />
            <motion.ul key={estado} className={rows} initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: easeSalida }}>
              {shown.map((pago) => (
                <MiPagoFila key={pago.entrega.id} pago={pago} />
              ))}
            </motion.ul>
          </>
        )}
      </Capitulo>
    </>
  );
}
