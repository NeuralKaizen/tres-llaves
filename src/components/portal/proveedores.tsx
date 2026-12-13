"use client";

// Proveedores: a quién le compras y si es confiable. A la izquierda, las empresas que te venden y las que se
// postularon a tus convocatorias. A la derecha, el expediente de la elegida: cuándo se creó frente al desastre,
// lo que dijeron RUES, DIAN, SECOP y los entes de control, con quién comparte dueño, cuánto le queda de tope, a
// qué precio te vende frente a la referencia y cada entrega con sus tres llaves.

import { X } from "lucide-react";
import Link from "next/link";
import { Suspense, useMemo, type ReactNode } from "react";

import { CheckList, StateIcon } from "@/components/base/llaves";
import { dateLong, daysBetween, KEYS, money, pesos, type KeyState, type Provider } from "@/lib/llaves";
import { referenciaDeItem, semaforo, type Semaforo } from "@/lib/motor/precios";
import { usePrecios } from "@/lib/motor/precios-vivos";
import { cerrar, convocatoriasDe, pagosDe } from "@/lib/portal/modelo";
import { card } from "@/lib/ui";
import { providerRoom, type Pago, type Vista } from "@/lib/vista";

import { ColumnaFolio, Encima, useFolio } from "./folio";
import { Tarjeta } from "./piezas";
import { Encabezado, useAncho, usePortal } from "./shell";

/* ---------- Los datos ---------- */

interface Ficha {
  provider: Provider;
  /** Tus pagos con esta empresa, del más nuevo al más viejo. */
  pagos: Pago[];
  /** Lo que le compraste, sin lo anulado. */
  amount: number;
  frenados: number;
  /** Cuántas ofertas tiene en tus convocatorias abiertas. */
  ofertas: number;
  room: ReturnType<typeof providerRoom>;
}

function fichas(view: Vista, pagos: Pago[], conOfertas: Map<string, number>): { venden: Ficha[]; postulan: Ficha[] } {
  const ficha = (provider: Provider): Ficha => {
    const suyos = pagos.filter((pago) => pago.asignacion.provider === provider.nit).sort((a, b) => b.entrega.folio.localeCompare(a.entrega.folio));
    const vivos = suyos.filter((pago) => !pago.rejected);
    return {
      provider,
      pagos: suyos,
      amount: vivos.reduce((sum, pago) => sum + pago.entrega.amount, 0),
      frenados: vivos.filter((pago) => pago.phase === "frenada").length,
      ofertas: conOfertas.get(provider.nit) ?? 0,
      room: providerRoom(provider, view),
    };
  };
  const venden = new Set(pagos.map((pago) => pago.asignacion.provider));
  return {
    venden: view.providers
      .filter((provider) => venden.has(provider.nit))
      .map(ficha)
      .sort((a, b) => b.amount - a.amount),
    postulan: view.providers.filter((provider) => !venden.has(provider.nit) && conOfertas.has(provider.nit)).map(ficha),
  };
}

const ESTADO: Record<Provider["status"], { state: KeyState; text: string; tone: string }> = {
  validado: { state: "girada", text: "Validada", tone: "bg-bosque-50 text-bosque-700" },
  revision: { state: "espera", text: "En revisión", tone: "bg-maiz-50 text-maiz-800" },
  rechazado: { state: "frenada", text: "No pasó", tone: "bg-alerta-50 text-alerta" },
};

/** "15 años", "4 meses", "24 días". */
function lapso(days: number): string {
  const n = Math.abs(days);
  if (n >= 730) return `${Math.floor(n / 365)} años`;
  if (n >= 365) return "un año";
  if (n >= 60) return `${Math.floor(n / 30)} meses`;
  if (n === 1) return "un día";
  if (n === 0) return "el mismo día";
  return `${n} días`;
}

const corto = (name: string) => name.replace(/,?\s+S\.A\.S\.?$/, "");

/* ---------- La lista ---------- */

function Fila({ ficha, selected, onClick, children }: { ficha: Ficha; selected: boolean; onClick: () => void; children: ReactNode }) {
  const estado = ESTADO[ficha.provider.status];
  return (
    <li className="border-b border-linea last:border-0">
      <button
        type="button"
        onClick={onClick}
        aria-current={selected ? "true" : undefined}
        className={`my-1 grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3.5 rounded-[16px] px-3 py-3 text-left transition-colors duration-200 ${
          selected ? "bg-papel ring-1 ring-linea ring-inset" : "hover:bg-papel"
        }`}
      >
        <span title={estado.text}>
          <StateIcon state={estado.state} className="mt-0.5 size-[22px]" />
        </span>
        <span className="min-w-0">
          <span className="block text-[15px] leading-[1.3] font-semibold text-tinta">{corto(ficha.provider.name)}</span>
          <span className="mt-0.5 block text-[13px] leading-[1.4] text-niebla">{children}</span>
        </span>
        <span className="text-right">
          {ficha.amount > 0 ? <span className="num block text-[15px] font-semibold text-tinta">{money(ficha.amount)}</span> : null}
          {ficha.frenados > 0 ? (
            <span className="block text-[12.5px] font-medium text-alerta">{ficha.frenados === 1 ? "Una frenada" : `${ficha.frenados} frenadas`}</span>
          ) : ficha.provider.status !== "validado" ? (
            <span className={`mt-0.5 inline-flex h-6 items-center rounded-full px-2.5 text-[12px] font-semibold ${estado.tone}`}>{estado.text}</span>
          ) : null}
        </span>
      </button>
    </li>
  );
}

/** El tope de una empresa en una barra delgada: lo que ya tiene asignado en toda la emergencia, contra su tope. */
function BarraTope({ ficha }: { ficha: Ficha }) {
  const { room } = ficha;
  const share = room.cap > 0 ? Math.min(room.assigned / room.cap, 1) : 0;
  return (
    <span className="mt-2 flex items-center gap-2.5">
      <span className="h-1 flex-1 overflow-hidden rounded-full bg-piedra">
        <span className={`block h-full rounded-full ${share > 0.85 ? "bg-maiz-400" : "bg-tinta"}`} style={{ width: `${share * 100}%` }} />
      </span>
      <span className="num w-[150px] shrink-0 text-right text-[12px] text-niebla">
        {money(room.assigned)} de {money(room.cap)}
      </span>
    </span>
  );
}

/* ---------- El expediente ---------- */

function Bloque({ title, children, nota }: { title: string; children: ReactNode; nota?: ReactNode }) {
  return (
    <section className="border-t border-linea px-6 py-5">
      <h3 className="text-[14.5px] font-semibold text-tinta">{title}</h3>
      {nota ? <p className="mt-0.5 text-[13px] leading-[1.45] text-niebla">{nota}</p> : null}
      <div className="mt-3.5">{children}</div>
    </section>
  );
}

/** La línea del tiempo: cuándo se creó, cuándo empezó la emergencia y cuándo se inscribió, en su orden. */
function Tiempo({ provider, view }: { provider: Provider; view: Vista }) {
  const start = view.emergencia.start;
  const despues = daysBetween(start, provider.founded) >= 0;
  const hitos = [
    { id: "founded", label: "Se creó", date: provider.founded, alerta: despues },
    { id: "start", label: view.emergencia.kind === "Sismo" ? "El sismo" : "La inundación", date: start, alerta: false },
    { id: "registered", label: "Se inscribió", date: provider.registered, alerta: false },
  ].sort((a, b) => a.date.localeCompare(b.date));
  const dia = daysBetween(start, provider.registered);
  const evento = view.emergencia.kind === "Sismo" ? "sismo" : "inundación";
  const resumen = despues
    ? `Se creó ${lapso(daysBetween(start, provider.founded))} después ${evento === "sismo" ? "del sismo" : "de la inundación"}.`
    : `Existía ${lapso(daysBetween(provider.founded, start))} antes ${evento === "sismo" ? "del sismo" : "de la inundación"}.`;
  const inscripcion = dia <= 0 ? "Ya estaba inscrita cuando empezó." : `Se inscribió el día ${dia}.`;
  return (
    <>
      <ol className="relative grid grid-cols-3 text-center">
        <span className="absolute top-[8px] right-[16.6%] left-[16.6%] h-px bg-linea" aria-hidden />
        {hitos.map((hito, index) => (
          <li key={hito.id} className="relative flex flex-col items-center">
            <span
              className={`relative z-10 size-[17px] rounded-full ring-4 ring-white ${hito.alerta ? "bg-alerta" : hito.id === "start" ? "bg-tinta" : "bg-humo"}`}
              aria-hidden
            />
            {index > 0 ? (
              <span className="absolute -top-[19px] right-1/2 left-[-50%] text-center text-[11.5px] whitespace-nowrap text-niebla">
                {lapso(daysBetween(hitos[index - 1].date, hito.date))}
              </span>
            ) : null}
            <span className={`mt-2 text-[13px] font-semibold ${hito.alerta ? "text-alerta" : "text-tinta"}`}>{hito.label}</span>
            <span className="text-[12px] leading-[1.35] text-niebla">{dateLong(hito.date)}</span>
          </li>
        ))}
      </ol>
      <p className={`mt-4 text-[13.5px] leading-[1.45] ${despues ? "font-medium text-alerta" : "text-niebla"}`}>
        {resumen} {inscripcion}
      </p>
    </>
  );
}

const SEMAFORO: Record<Semaforo, string> = { verde: "text-bosque-700", amarillo: "text-maiz-800", rojo: "font-semibold text-alerta" };

/** A qué precio te vende cada cosa, frente a la referencia de la base de precios o de la convocatoria. */
function Precios({ ficha, view }: { ficha: Ficha; view: Vista }) {
  const base = usePrecios();
  const depto = view.emergencia.municipios[0]?.department ?? "Nacional";
  const items = [...new Map(ficha.pagos.map((pago) => [`${pago.asignacion.item}|${pago.asignacion.unitPrice}`, pago.asignacion])).values()];
  return (
    <ul className="grid gap-3">
      {items.map((asignacion) => {
        const ref = referenciaDeItem(base.rows, asignacion.item, depto);
        const escrita = view.convocatorias.find((convocatoria) => convocatoria.item === asignacion.item)?.refPrice;
        const precio = ref?.precio ?? escrita;
        const nivel = ref ? semaforo(ref, asignacion.unitPrice) : precio ? { nivel: "verde" as Semaforo, diff: asignacion.unitPrice / precio - 1 } : undefined;
        const diff = nivel ? Math.round(nivel.diff * 100) : 0;
        return (
          <li key={`${asignacion.item}-${asignacion.unitPrice}`} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 text-[14px]">
            <span className="text-tinta">{asignacion.item}</span>
            <span className="num text-right font-semibold text-tinta">{pesos(asignacion.unitPrice)}</span>
            <span className="col-span-2 text-[12.5px] leading-[1.4] text-niebla">
              {precio && nivel ? (
                <>
                  <span className={SEMAFORO[nivel.nivel]}>{diff === 0 ? "Igual a" : `${Math.abs(diff)} % ${diff > 0 ? "sobre" : "bajo"}`}</span> la referencia de {pesos(precio)}
                  {ref ? `, mediana de ${ref.alcance}` : ", la que escribió quien compra"}
                </>
              ) : (
                "La base de precios todavía no tiene este producto"
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function Entregas({ ficha, rol }: { ficha: Ficha; rol: string }) {
  return (
    <ul className="-mx-2">
      {ficha.pagos.map((pago) => {
        const frenada = pago.phase === "frenada" && !pago.rejected ? KEYS.map((key) => pago.keys[key.id].checks.find((check) => check.state === "frenada")).find(Boolean) : undefined;
        return (
          <li key={pago.entrega.id}>
            <Link href={`/portal/${rol}/pagos?folio=${pago.entrega.folio}`} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 rounded-[12px] px-2 py-2 transition-colors hover:bg-papel">
              <span className="min-w-0">
                <span className="block truncate text-[14px] text-tinta">{pago.asignacion.title}</span>
                <span className="block text-[12px] text-niebla">
                  <span className="num">{pago.entrega.folio}</span>, entrega {pago.entrega.n}
                </span>
                {frenada ? <span className="block text-[12.5px] leading-[1.4] text-alerta">{cerrar(frenada.text)}</span> : null}
              </span>
              <span className="flex gap-1" aria-label={KEYS.map((key) => `${key.name}: ${pago.keys[key.id].state}`).join(", ")}>
                {KEYS.map((key) => (
                  <StateIcon key={key.id} state={pago.keys[key.id].state} className="size-4" />
                ))}
              </span>
              <span className={`num w-[68px] text-right text-[14px] font-semibold ${pago.rejected ? "text-humo line-through" : "text-tinta"}`}>{money(pago.entrega.amount)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Expediente({ ficha, onClose }: { ficha: Ficha; onClose?: () => void }) {
  const { view, cuenta } = usePortal();
  const { provider, room } = ficha;
  const estado = ESTADO[provider.status];
  const share = room.cap > 0 ? Math.min(room.assigned / room.cap, 1) : 0;
  return (
    <article className={`${card} overflow-hidden`}>
      <header className="px-6 pt-5 pb-5">
        <div className="flex items-center justify-between gap-3">
          <span className="num text-[13.5px] font-medium text-niebla">NIT {provider.nit}</span>
          <span className="flex items-center gap-1.5">
            <span className={`inline-flex h-7 items-center rounded-full px-3 text-[13px] font-semibold ${estado.tone}`}>{estado.text}</span>
            {onClose ? (
              <button type="button" onClick={onClose} aria-label="Cerrar" className="-mr-2 grid size-8 place-items-center rounded-full text-niebla transition-colors hover:bg-piedra hover:text-tinta">
                <X className="size-4" aria-hidden />
              </button>
            ) : null}
          </span>
        </div>
        <h2 className="mt-3 font-display text-[26px] leading-[1.1] font-semibold tracking-[-0.03em] text-tinta">{provider.name}</h2>
        <p className="mt-1 text-[14.5px] text-niebla">{provider.sells}</p>
        {ficha.amount > 0 ? (
          <p className="mt-4 text-[14.5px] text-tinta">
            Le compraste <span className="num font-semibold">{money(ficha.amount)}</span> en {ficha.pagos.length === 1 ? "una entrega" : `${ficha.pagos.length} entregas`}
            {ficha.frenados ? <span className="text-alerta">, {ficha.frenados === 1 ? "una frenada" : `${ficha.frenados} frenadas`}</span> : null}.
          </p>
        ) : ficha.ofertas > 0 ? (
          <p className="mt-4 text-[14.5px] text-tinta">
            {ficha.ofertas === 1 ? "Tiene una oferta" : `Tiene ${ficha.ofertas} ofertas`} en tus convocatorias abiertas.
          </p>
        ) : null}
      </header>

      <Bloque title="Antes del desastre">
        <div className="pt-5">
          <Tiempo provider={provider} view={view} />
        </div>
      </Bloque>

      <Bloque title="Lo que dicen las fuentes" nota={provider.fuente === "croma" ? "Consultadas en fuentes oficiales con Croma." : "RUES y DIAN están simulados en la demo."}>
        <CheckList checks={provider.checks} />
      </Bloque>

      {provider.rep ? (
        <Bloque title="Quién es el dueño">
          <p className="text-[14px] leading-[1.45] text-tinta">
            Representante legal: {provider.rep.nombre}, <span className="num">{provider.rep.doc}</span>.
          </p>
          {room.hermanas.length > 0 ? (
            <p className="mt-2 rounded-[14px] bg-maiz-50 px-3.5 py-2.5 text-[13.5px] leading-[1.45] text-maiz-800">
              También representa a {room.hermanas.map((item) => item.name).join(" y ")}. Para el tope cuentan como una sola empresa.
            </p>
          ) : (
            <p className="mt-1 text-[13px] text-niebla">No representa a ninguna otra empresa inscrita.</p>
          )}
        </Bloque>
      ) : null}

      <Bloque title="Su tope en la emergencia" nota={cerrar(room.rule)}>
        <p className="flex items-baseline justify-between gap-3">
          <span className="num font-display text-[28px] leading-none font-semibold tracking-[-0.03em] text-tinta">{money(room.room)}</span>
          <span className="text-[13.5px] text-niebla">libres de {money(room.cap)}</span>
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-piedra">
          <div className={`h-full rounded-full ${share > 0.85 ? "bg-maiz-400" : "bg-tinta"}`} style={{ width: `${share * 100}%` }} />
        </div>
        <p className="mt-2 text-[12.5px] text-niebla">Asignado en toda la emergencia, con todos los que le compran: {money(room.assigned)}.</p>
      </Bloque>

      {ficha.pagos.length > 0 ? (
        <>
          <Bloque title="Sus precios" nota="Frente a la mediana de la base de precios. Hasta 10 % encima pasa sin preguntas.">
            <Precios ficha={ficha} view={view} />
          </Bloque>
          <Bloque title="Sus entregas" nota="Cada una con sus tres llaves: Cupo, Datos y Recibido.">
            <Entregas ficha={ficha} rol={cuenta.rol} />
          </Bloque>
        </>
      ) : null}
    </article>
  );
}

/* ---------- La página ---------- */

function Lista() {
  const { view, cuenta, nit } = usePortal();
  const { param, poner } = useFolio();
  const ancho = useAncho();
  const pagos = useMemo(() => pagosDe(view, cuenta, nit), [view, cuenta, nit]);
  const conOfertas = useMemo(() => {
    const map = new Map<string, number>();
    if (cuenta.rol !== "ejecutor") return map;
    for (const convocatoria of convocatoriasDe(view, cuenta)) for (const oferta of convocatoria.ofertas) map.set(oferta.provider, (map.get(oferta.provider) ?? 0) + 1);
    return map;
  }, [view, cuenta]);
  const { venden, postulan } = useMemo(() => fichas(view, pagos, conOfertas), [view, pagos, conOfertas]);
  const todas = [...venden, ...postulan];
  const elegido = param("nit");
  const actual = todas.find((ficha) => ficha.provider.nit === elegido) ?? (ancho ? todas[0] : undefined);
  const elegir = (ficha: Ficha) => poner("nit", ficha.provider.nit);

  const limpias = venden.filter((ficha) => ficha.provider.status === "validado").length;
  const lead = [
    `${venden.length === 1 ? "Una empresa te vende" : `${venden.length} empresas te venden`}${postulan.length ? ` y ${postulan.length === 1 ? "otra se postuló" : `${postulan.length} más se postularon`} a tus convocatorias` : ""}.`,
    limpias === venden.length ? "Todas pasaron por RUES, DIAN, SECOP y los entes de control antes de poder cobrar." : null,
  ]
    .filter(Boolean)
    .join(" ");

  const listas = (
    <div className="min-w-0 space-y-5">
      <Tarjeta title="Te venden" count={venden.length}>
        <p className="-mt-1 px-6 pb-2 text-[13px] text-niebla">De la que más le compraste a la que menos. La barra es su tope en toda la emergencia.</p>
        <ul className="px-3 pb-2">
          {venden.map((ficha) => (
            <Fila key={ficha.provider.nit} ficha={ficha} selected={actual?.provider.nit === ficha.provider.nit} onClick={() => elegir(ficha)}>
              {ficha.provider.sells}. {ficha.pagos.length === 1 ? "Una entrega" : `${ficha.pagos.length} entregas`}
              <BarraTope ficha={ficha} />
            </Fila>
          ))}
        </ul>
      </Tarjeta>
      {postulan.length > 0 ? (
        <Tarjeta title="Se postularon a tus convocatorias" count={postulan.length}>
          <p className="-mt-1 px-6 pb-2 text-[13px] text-niebla">Todavía no te venden. Mira su expediente antes de elegir su oferta.</p>
          <ul className="px-3 pb-2">
            {postulan.map((ficha) => (
              <Fila key={ficha.provider.nit} ficha={ficha} selected={actual?.provider.nit === ficha.provider.nit} onClick={() => elegir(ficha)}>
                {ficha.provider.sells}. {cerrar(ficha.room.rule)}
              </Fila>
            ))}
          </ul>
        </Tarjeta>
      ) : null}
    </div>
  );

  return (
    <>
      <Encabezado title="Proveedores" lead={lead} />
      {ancho ? (
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(420px,480px)] items-start gap-5">
          {listas}
          <ColumnaFolio>{actual ? <Expediente key={actual.provider.nit} ficha={actual} /> : null}</ColumnaFolio>
        </div>
      ) : (
        <>
          {listas}
          <Encima abierto={Boolean(actual)} label={`Expediente de ${actual?.provider.name ?? ""}`} onClose={() => poner("nit", null)}>
            {actual ? <Expediente key={actual.provider.nit} ficha={actual} onClose={() => poner("nit", null)} /> : null}
          </Encima>
        </>
      )}
      {todas.length === 0 ? (
        <p className={`${card} mt-5 p-6 text-[14.5px] text-niebla`}>
          Todavía no le compras a nadie. Cuando elijas una oferta en <Link href="/portal/ejecutor/convocatorias" className="font-medium text-tinta underline underline-offset-4">Convocatorias</Link>, la empresa aparece aquí con su expediente.
        </p>
      ) : null}
    </>
  );
}

export function ProveedoresPage() {
  return (
    <Suspense>
      <Lista />
    </Suspense>
  );
}
