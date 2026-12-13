"use client";

// El folio de un pago. En pantallas anchas vive fijo a la derecha de la lista; en las angostas se abre encima.
// Arriba, a quién le toca y quién es quién. Abajo, el cruce de los tres documentos: la orden, la factura y el
// recibido tienen que decir lo mismo para que el pago gire.

import { CircleCheck, Clock3, X, type LucideIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { CheckList, StateIcon, STATE_WORD } from "@/components/base/llaves";
import { dateShort, dateTiny, KEYS, money, number, pesos, when, type KeyId, type KeyState } from "@/lib/llaves";
import type { Rol } from "@/lib/portal/cuentas";
import { cerrar as cerrarFrase, esTuTurno, firmaDe, juntaDe, LLAVE_DE, minuscula, proveedorDe, recibidas, turnoDe, unidadesFacturadas } from "@/lib/portal/modelo";
import { card } from "@/lib/ui";
import type { Pago } from "@/lib/vista";

import { pozo, tarjetaAlta } from "./piezas";
import { Recibo } from "./recibo";
import { usePortal } from "./shell";

/** El folio abierto vive en la URL (?folio=TL-TER-0104): se puede compartir y el botón de atrás lo cierra. */
export function useFolio() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const go = (key: string, value: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };
  return {
    folio: params.get("folio"),
    abrir: (folio: string) => go("folio", folio),
    cerrar: () => go("folio", null),
    param: (key: string) => params.get(key),
    poner: go,
  };
}

/* ---------- A quién le toca ---------- */

/** A quién le toca, cuando no es a quien mira. */
export function Turno({ pago }: { pago: Pago }) {
  let tone = "bg-maiz-50 text-maiz-800";
  let Icon: LucideIcon = Clock3;
  let text: string;
  if (pago.rejected) {
    tone = "bg-piedra text-niebla";
    text = "Se anuló esta entrega. La plata volvió al cupo.";
  } else if (pago.phase === "pagada") {
    tone = "bg-bosque-50 text-bosque-800";
    Icon = CircleCheck;
    text = cerrarFrase(`Giró${pago.entrega.paid ? ` el ${dateShort(pago.entrega.paid)}` : ""}: la plata salió de la caja a ${proveedorDe(pago)}`);
  } else {
    const turno = turnoDe(pago);
    if (turno === "ejecutor") text = `Le toca al ${minuscula(firmaDe(pago))}: firmar la orden.`;
    else if (turno === "proveedor") {
      const frenada = pago.keys.datos.state === "frenada";
      if (frenada) tone = "bg-alerta-50 text-alerta";
      text = `Le toca a ${proveedorDe(pago)}: ${frenada ? "corregir la factura, que no cuadra con la orden" : "subir la factura"}.`;
    } else if (turno === "junta") text = `Le toca a ${juntaDe(pago).charAt(0).toLowerCase()}${juntaDe(pago).slice(1)}: confirmar lo que llegó.`;
    else text = "Las tres llaves giraron: la plataforma está girando el pago.";
  }
  return (
    <p className={`flex items-start gap-3 rounded-[16px] px-4 py-3 text-[14px] leading-[1.45] font-medium ${tone}`}>
      <Icon className="mt-px size-[18px] shrink-0" aria-hidden />
      {text}
    </p>
  );
}

/* ---------- El cruce ---------- */

type Celda = { text: string; tone?: "alerta" | "espera" | "muted" };
interface Documento {
  key: KeyId;
  name: string;
  cells: Celda[];
}

const FILAS = ["Cantidad", "Precio", "Total", "Fecha"];

function documentos(pago: Pago): Documento[] {
  const { asignacion, entrega } = pago;
  const invoice = entrega.invoice;
  const facturadas = unidadesFacturadas(pago);
  const llegaron = recibidas(pago);
  const dash: Celda = { text: "—", tone: "muted" };
  return [
    {
      key: "cupo",
      name: "Orden",
      cells: [
        { text: number(entrega.qty) },
        { text: pesos(asignacion.unitPrice) },
        { text: money(entrega.amount) },
        pago.keys.cupo.state === "girada" ? { text: dateTiny(asignacion.date) } : { text: "Sin firmar", tone: "espera" },
      ],
    },
    {
      key: "datos",
      name: "Factura",
      cells: invoice
        ? [
            { text: number(facturadas), tone: facturadas > entrega.qty ? "alerta" : undefined },
            { text: pesos(invoice.unitPrice), tone: invoice.unitPrice !== asignacion.unitPrice ? "alerta" : undefined },
            { text: money(invoice.total), tone: invoice.total > entrega.amount + 0.05 ? "alerta" : undefined },
            { text: dateTiny(invoice.date) },
          ]
        : [dash, dash, dash, { text: "No ha llegado", tone: "espera" }],
    },
    {
      key: "recibido",
      name: "Recibido",
      cells: entrega.received
        ? [{ text: number(llegaron), tone: llegaron < entrega.qty ? "espera" : undefined }, dash, dash, { text: dateTiny(entrega.received.date) }]
        : [dash, dash, dash, { text: "Sin confirmar", tone: "espera" }],
    },
  ];
}

/** Si una fila cuadra entre los documentos que ya llegaron. */
function estadoFila(docs: Documento[], row: number): KeyState {
  const cells = docs.map((doc) => doc.cells[row]);
  if (cells.some((cell) => cell.tone === "alerta")) return "frenada";
  if (cells.some((cell) => cell.tone === "espera")) return "espera";
  if (row === 0 || row === 3) return cells.some((cell) => cell.tone === "muted") ? "espera" : "girada";
  return cells[1].tone === "muted" ? "espera" : "girada";
}

const toneText = { alerta: "font-semibold text-alerta", espera: "text-maiz-800", muted: "text-humo" } as const;
const celda = "flex h-[46px] items-center border-t border-linea px-3";

function Cruce({ pago, rol }: { pago: Pago; rol: Rol }) {
  const docs = documentos(pago);
  const mia = LLAVE_DE[rol];
  return (
    <div className={`${pozo} overflow-x-auto p-1.5`} data-lenis-prevent>
      <div className="flex min-w-[440px]">
        <div className="w-[104px] shrink-0">
          <div className="h-[62px]" />
          {FILAS.map((fila, row) => (
            <div key={fila} className={`${celda} gap-2 text-[13.5px] text-niebla`}>
              <StateIcon state={estadoFila(docs, row)} className="size-4" />
              {fila}
            </div>
          ))}
        </div>
        {docs.map((doc) => {
          const marcada = doc.key === mia;
          const state = pago.keys[doc.key].state;
          return (
            <div
              key={doc.key}
              className={`min-w-0 flex-1 rounded-[14px] ${marcada ? "bg-white shadow-[0_1px_2px_rgba(23,33,31,0.06),0_10px_24px_-16px_rgba(23,33,31,0.35)]" : ""}`}
            >
              <div className="flex h-[62px] flex-col justify-center px-3">
                <span className="flex items-center gap-2 text-[14.5px] font-semibold text-tinta">
                  <StateIcon state={state} className="size-[18px]" />
                  {doc.name}
                </span>
                <span className={`mt-0.5 text-[12.5px] ${marcada ? "font-medium text-tinta" : "text-niebla"}`}>
                  {marcada ? "Tu llave" : KEYS.find((key) => key.id === doc.key)?.name}
                  <span className="sr-only">, {STATE_WORD[state].toLowerCase()}</span>
                </span>
              </div>
              {doc.cells.map((cell, row) => (
                <div key={row} className={`${celda} ${row === 0 && marcada ? "border-linea/70" : ""}`}>
                  <span className={`num truncate text-[14px] ${cell.tone ? toneText[cell.tone] : "text-tinta"}`}>
                    {cell.tone === "alerta" ? <X className="mr-1 inline size-3.5 -translate-y-px" strokeWidth={3} aria-label="No cuadra:" /> : null}
                    {cell.text}
                  </span>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Revisiones e historia ---------- */

function Revisiones({ pago, rol }: { pago: Pago; rol: Rol }) {
  const mia = LLAVE_DE[rol];
  const orden = [mia, ...KEYS.map((key) => key.id).filter((id) => id !== mia)];
  return (
    <div className="space-y-6">
      {orden.map((id) => (
        <section key={id}>
          <h3 className="mb-3 text-[14px] font-semibold text-tinta">
            {KEYS.find((key) => key.id === id)?.name}
            {id === mia ? <span className="ml-2 font-normal text-niebla">tu llave</span> : null}
          </h3>
          <CheckList checks={pago.keys[id].checks} />
        </section>
      ))}
    </div>
  );
}

function Historia({ pago }: { pago: Pago }) {
  const { view } = usePortal();
  const lines = view.log.filter((entry) => entry.what.includes(pago.entrega.folio)).sort((a, b) => b.at.localeCompare(a.at));
  if (lines.length === 0) return <p className="py-2 text-[14.5px] text-niebla">Este pago todavía no tiene movimientos en la bitácora.</p>;
  return (
    <ol className="relative space-y-5 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-px before:bg-linea">
      {lines.map((line, index) => (
        <li key={index} className="relative pl-7">
          <span className={`absolute top-1.5 left-0 size-[11px] rounded-full ring-4 ring-white ${index === 0 ? "bg-tinta" : "bg-humo"}`} aria-hidden />
          <p className="num text-[12.5px] text-niebla">{line.at.length > 10 ? when(line.at) : dateShort(line.at)}</p>
          <p className="mt-0.5 text-[14.5px] leading-snug text-tinta">
            <span className="font-medium">{line.who}</span>
            <span className="text-niebla">. {line.what}</span>
          </p>
        </li>
      ))}
    </ol>
  );
}

/* ---------- El folio ---------- */

const TABS = [
  { id: "cruce", label: "Cruce" },
  { id: "revisiones", label: "Revisiones" },
  { id: "historia", label: "Historia" },
] as const;

/** El folio de un pago: el recibo, con lo que te toca hacer, y debajo los tres documentos lado a lado. */
export function FolioDetalle({ pago, accion, onClose }: { pago: Pago; accion?: ReactNode; onClose?: () => void }) {
  const { cuenta } = usePortal();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("cruce");

  return (
    <div className="space-y-3">
      <Recibo pago={pago} rol={cuenta.rol} tuTurno={esTuTurno(pago, cuenta)} onClose={onClose}>
        {accion ?? <Turno pago={pago} />}
      </Recibo>
      <section className={`${card} p-5`}>
        <div role="tablist" aria-label="Qué ver del pago" className="flex gap-1">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`h-9 rounded-full px-4 text-[14px] font-medium transition-colors ${tab === item.id ? "bg-tinta text-white" : "text-niebla hover:bg-piedra hover:text-tinta"}`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="mt-4">
          {tab === "cruce" ? <Cruce pago={pago} rol={cuenta.rol} /> : tab === "revisiones" ? <Revisiones pago={pago} rol={cuenta.rol} /> : <Historia pago={pago} />}
        </div>
      </section>
    </div>
  );
}

/** La columna del folio al lado de la lista, en pantallas anchas: fija mientras bajas, sin tarjeta propia porque
 * el recibo ya es una. El margen negativo deja ver las sombras. */
export function ColumnaFolio({ children }: { children: ReactNode }) {
  return (
    <aside className="sticky top-5 -m-3 max-h-[calc(100svh-40px)] overflow-y-auto overscroll-contain p-3 [scrollbar-width:none]" data-lenis-prevent>
      {children}
    </aside>
  );
}

/** El folio fijo al lado de la lista, en pantallas anchas. */
export function FolioFijo({ children }: { children: ReactNode }) {
  return (
    <aside className={`${tarjetaAlta} sticky top-7 max-h-[calc(100svh-56px)] overflow-y-auto overscroll-contain`} data-lenis-prevent>
      {children}
    </aside>
  );
}

/** Una hoja encima de todo, en pantallas angostas: el fondo se oscurece y Escape o un toque afuera la cierran. */
export function Encima({ abierto, label, onClose, children }: { abierto: boolean; label: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!abierto) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  return (
    <AnimatePresence>
      {abierto ? (
        <div key="encima" className="fixed inset-0 z-50">
          <motion.div className="absolute inset-0 bg-noche/25" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={onClose} aria-hidden />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={label}
            data-lenis-prevent
            initial={{ y: 32, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 32, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-x-2 top-2 bottom-2 overflow-y-auto overscroll-contain rounded-[28px] bg-papel p-2.5 shadow-[0_30px_70px_-30px_rgba(23,33,31,0.45)] sm:right-4 sm:left-auto sm:w-[540px] sm:p-3"
          >
            {children}
          </motion.aside>
        </div>
      ) : null}
    </AnimatePresence>
  );
}

/** El folio encima de todo, en pantallas angostas. Si el folio de la URL no está en la lista, no abre nada. */
export function FolioEncima({ pago, accion }: { pago: Pago | undefined; accion?: ReactNode }) {
  const { cerrar } = useFolio();
  return (
    <Encima abierto={Boolean(pago)} label={`Folio ${pago?.entrega.folio ?? ""}`} onClose={cerrar}>
      {pago ? <FolioDetalle key={pago.entrega.id} pago={pago} accion={accion} onClose={cerrar} /> : null}
    </Encima>
  );
}
