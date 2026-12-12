"use client";

import { ExternalLink } from "lucide-react";
import { useMemo, useState } from "react";

import { Cifra } from "@/components/base/cifra";
import { Empty, PageIntro } from "@/components/base/seccion";
import type { EmergenciaId } from "@/lib/datos";
import { useVista } from "@/lib/flujos";
import { dateLong, number, pesos } from "@/lib/llaves";
import { FUENTE_BASE, referencia, referenciaDeItem, semaforo, TOLERANCIA_VERDE, type PrecioRef, type Referencia, type Semaforo } from "@/lib/motor/precios";
import { usePrecios } from "@/lib/motor/precios-vivos";
import { button, chip, container, field, fieldLabel, rows, type Tone } from "@/lib/ui";

import { Capitulo, Dato, HASTA_EL_PIE } from "./partes";

const NIVEL: Record<Semaforo, { word: string; tone: Tone; what: string }> = {
  verde: { word: "Pasa", tone: "ok", what: "Está dentro de la mediana más 10 %: pasa sin preguntas." },
  amarillo: { word: "Pide justificación", tone: "espera", what: "Está por encima de la mediana más 10 % y por debajo del techo: se puede asignar, pero quien compra tiene que escribir por qué." },
  rojo: { word: "Se frena", tone: "alerta", what: "Está por encima del techo de la base: la regla lo frena y lo decide una persona." },
};

const plano = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** "12 % sobre la mediana", "8 % bajo la mediana". */
function distancia(diff: number): string {
  const pct = Math.round(Math.abs(diff) * 100);
  if (pct === 0) return "igual a la mediana";
  return `${pct} % ${diff > 0 ? "sobre" : "bajo"} la mediana`;
}

/** Dónde cae un precio entre la mediana y el techo: la zona clara pasa, la de maíz pide justificación y la roja frena. */
function Escala({ dato, price }: { dato: Pick<PrecioRef, "precio" | "techo">; price: number }) {
  const verde = dato.precio * (1 + TOLERANCIA_VERDE);
  const desde = dato.precio * 0.6;
  const hasta = Math.max(dato.techo * 1.2, price * 1.06);
  const en = (value: number) => `${Math.min(Math.max(((value - desde) / (hasta - desde)) * 100, 0), 100)}%`;
  const { nivel } = semaforo(dato, price);
  return (
    <div aria-hidden>
      <div className="relative h-3 overflow-hidden rounded-full bg-piedra">
        <div className="absolute inset-y-0 bg-maiz-50" style={{ left: en(verde), right: `calc(100% - ${en(dato.techo)})` }} />
        <div className="absolute inset-y-0 right-0 bg-alerta-50" style={{ left: en(dato.techo) }} />
      </div>
      <div className="relative h-0">
        <span
          className={`absolute -top-[18px] h-6 w-1 -translate-x-1/2 rounded-full ${nivel === "rojo" ? "bg-alerta" : "bg-tinta"}`}
          style={{ left: en(price) }}
        />
      </div>
      <div className="relative mt-3 h-9 text-[13px] text-niebla">
        <span className="absolute -translate-x-1/2 text-center" style={{ left: en(dato.precio) }}>
          Mediana
          <span className="num block font-medium text-tinta">{pesos(dato.precio)}</span>
        </span>
        <span className="absolute -translate-x-1/2 text-center" style={{ left: en(dato.techo) }}>
          Techo
          <span className="num block font-medium text-tinta">{pesos(dato.techo)}</span>
        </span>
      </div>
    </div>
  );
}

/** Revisar un precio suelto contra la base, como lo hace la plataforma antes de asignar y antes de pagar. */
function Revisar({ base, deptos }: { base: PrecioRef[]; deptos: string[] }) {
  const productos = useMemo(() => [...new Set(base.map((row) => row.producto))].sort((a, b) => a.localeCompare(b, "es")), [base]);
  const [producto, setProducto] = useState("Kit de mercado / alimentario familiar");
  const [depto, setDepto] = useState(deptos[0] ?? "Nacional");
  const [texto, setTexto] = useState("");
  const elegido = productos.includes(producto) ? producto : (productos[0] ?? "");
  const ref: Referencia | null = elegido ? referencia(base, elegido, depto) : null;
  const price = Number(texto.replace(/\D/g, ""));
  const resultado = ref && price > 0 ? semaforo(ref, price) : null;

  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-20">
      <form className="grid h-fit gap-x-6 gap-y-6 sm:grid-cols-2" onSubmit={(event) => event.preventDefault()}>
        <div className="sm:col-span-2">
          <label htmlFor="precio-producto" className={fieldLabel}>
            Producto
          </label>
          <select id="precio-producto" className={field} value={elegido} onChange={(event) => setProducto(event.target.value)}>
            {productos.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="precio-depto" className={fieldLabel}>
            Departamento
          </label>
          <select id="precio-depto" className={field} value={depto} onChange={(event) => setDepto(event.target.value)}>
            {deptos.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="precio-valor" className={fieldLabel}>
            Precio por unidad, en pesos
          </label>
          <input
            id="precio-valor"
            inputMode="numeric"
            autoComplete="off"
            className={`${field} num`}
            placeholder={ref ? number(ref.precio) : "0"}
            value={texto}
            onChange={(event) => {
              const digits = event.target.value.replace(/\D/g, "").slice(0, 10);
              setTexto(digits ? number(Number(digits)) : "");
            }}
          />
        </div>
      </form>

      <div aria-live="polite">
        {ref ? (
          <>
            <div className="flex flex-wrap items-center gap-3">
              {resultado ? <span className={chip(NIVEL[resultado.nivel].tone)}>{NIVEL[resultado.nivel].word}</span> : <span className={chip()}>Escribe un precio</span>}
              {resultado ? <span className="text-[15px] text-tinta">{distancia(resultado.diff)}</span> : null}
            </div>
            <p className="mt-4 max-w-[34rem] text-[16px] leading-relaxed text-niebla">
              {resultado
                ? NIVEL[resultado.nivel].what
                : `La mediana de ${ref.producto.toLowerCase()} es ${pesos(ref.precio)} por ${ref.unidad}. Hasta ${pesos(Math.round(ref.precio * (1 + TOLERANCIA_VERDE)))} pasa, hasta ${pesos(ref.techo)} pide justificación y por encima se frena.`}
            </p>
            <div className="mt-9">
              <Escala dato={ref} price={price > 0 ? price : ref.precio} />
            </div>
            <dl className="mt-8 grid gap-x-8 gap-y-5 border-t border-linea pt-6 sm:grid-cols-2">
              <Dato label="De dónde es el dato">{ref.alcance.charAt(0).toUpperCase() + ref.alcance.slice(1)}</Dato>
              <Dato label="Observaciones">{ref.n > 0 ? `${number(ref.n)}, la última del ${dateLong(ref.fecha)}` : "Estimado, sin observaciones propias"}</Dato>
              <Dato label="Fuente" className="sm:col-span-2">
                {ref.fuente}
                {ref.url ? (
                  <a href={ref.url} target="_blank" rel="noreferrer" className="ml-2 inline-flex items-center gap-1 text-[14px] font-medium text-bosque-700 underline-offset-4 hover:underline">
                    Ver la orden de compra
                    <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                ) : null}
              </Dato>
            </dl>
          </>
        ) : (
          <Empty title="La base no tiene ese producto">Lo que la base no cubre se compara con el precio de referencia que escribe quien publica la convocatoria.</Empty>
        )}
      </div>
    </div>
  );
}

const PASO = 24;

/**
 * Los precios de referencia: la base contra la que se compara cada precio antes de asignar y antes de pagar, lo
 * que esta emergencia ya pactó frente a ella y un formulario para revisar un precio suelto.
 */
export function PreciosPublico({ id }: { id: EmergenciaId }) {
  const view = useVista(id);
  const { emergencia } = view;
  const base = usePrecios();
  const [texto, setTexto] = useState("");
  const [depto, setDepto] = useState("");
  const [limite, setLimite] = useState(PASO);

  const productos = useMemo(() => new Set(base.rows.map((row) => row.producto)), [base.rows]);
  const enBase = useMemo(() => [...new Set(base.rows.map((row) => row.depto))], [base.rows]);
  const propias = base.rows.filter((row) => row.real !== false).length;
  // Primero los departamentos de la emergencia, después los que tienen dato en la base.
  const deptos = useMemo(() => [...new Set([...emergencia.municipios.map((municipio) => municipio.department), ...enBase])], [emergencia.municipios, enBase]);

  const pactados = useMemo(
    () =>
      view.asignaciones
        .flatMap((asignacion) => {
          const municipio = emergencia.municipios.find((item) => item.id === asignacion.municipio);
          const ref = referenciaDeItem(base.rows, asignacion.item, municipio?.department ?? "Nacional");
          return ref ? [{ asignacion, municipio, ref, ...semaforo(ref, asignacion.unitPrice) }] : [];
        })
        .sort((a, b) => b.diff - a.diff),
    [view.asignaciones, emergencia.municipios, base.rows],
  );

  const term = plano(texto.trim());
  const filas = base.rows.filter((row) => (!depto || row.depto === depto) && (!term || plano(row.producto).includes(term)));
  const visibles = filas.slice(0, limite);

  return (
    <div className={HASTA_EL_PIE}>
      <div className={container}>
        <PageIntro
          title="Precios de referencia"
          lead="Contra esta base se compara cada oferta antes de asignar. Pasa hasta la mediana más 10 %, pide justificación hasta el techo y se frena por encima. Después, la factura solo puede cobrar lo pactado."
          aside={
            <Cifra
              label="Productos con precio de referencia"
              value={productos.size}
              format={(value) => number(Math.round(value))}
              note={`${FUENTE_BASE[base.origen]}${base.ms !== undefined ? `, leída en ${number(base.ms)} ms` : ""}`}
            />
          }
        />
        <div className="grid gap-10 border-t border-linea pt-10 pb-16 sm:grid-cols-3 lg:pb-20">
          <Cifra size="md" label="Precios en la base" value={base.rows.length} format={(value) => number(Math.round(value))} note="Un precio por producto y departamento" />
          <Cifra size="md" label="Departamentos con dato" value={enBase.filter((item) => item !== "Nacional").length} format={(value) => number(Math.round(value))} note="Donde no hay dato local se usa el nacional" />
          <Cifra
            size="md"
            label="Con observaciones propias"
            value={propias}
            format={(value) => number(Math.round(value))}
            note={`Órdenes de compra y listas oficiales; los otros ${number(base.rows.length - propias)} son estimados`}
          />
        </div>
        {base.aviso ? <p className="-mt-6 mb-12 border-l-4 border-maiz-400 py-1 pl-5 text-[15px] text-tinta">Se usa la copia local de la base: {base.aviso}.</p> : null}
      </div>

      <Capitulo
        id="revisar"
        tone="blanco"
        title="Revisa un precio"
        lead="Elige un producto y un departamento y escribe un precio. Es la misma regla que corre cuando alguien se postula a una convocatoria o sube una factura."
      >
        <Revisar base={base.rows} deptos={deptos} />
      </Capitulo>

      <Capitulo
        id="pactados"
        title="Lo que pactó esta emergencia frente a la base"
        lead={`Los precios de las asignaciones de ${emergencia.name} que la base cubre, del más caro frente a su mediana al más barato.`}
      >
        {pactados.length ? (
          <ul className={rows}>
            {pactados.map((item) => (
              <li key={item.asignacion.id} className="grid gap-x-8 gap-y-3 py-5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto] md:items-center md:px-3">
                <span className="min-w-0">
                  <span className="block text-[16.5px] font-semibold text-tinta">{item.asignacion.item}</span>
                  <span className="block text-[14px] text-niebla">
                    {item.municipio?.name ?? "Sin municipio"}, referencia {item.ref.alcance}
                  </span>
                </span>
                <span className="text-[14.5px] text-niebla">
                  <span className="num font-display text-[20px] font-semibold tracking-[-0.02em] text-tinta">{pesos(item.asignacion.unitPrice)}</span> por unidad
                  <span className="block">
                    Mediana <span className="num">{pesos(item.ref.precio)}</span>, {distancia(item.diff)}
                  </span>
                </span>
                <span className={chip(NIVEL[item.nivel].tone)}>{NIVEL[item.nivel].word}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="Ninguna asignación de esta emergencia está en la base">
            La base cubre mercados, kits de aseo, colchonetas, cobijas y tanques. Lo demás se compara con el precio de referencia de su convocatoria.
          </Empty>
        )}
      </Capitulo>

      <Capitulo id="base" tone="blanco" title="La base completa" lead="La mediana y el techo de cada producto por departamento, con la fuente de cada dato. Precios de 2026, sin flete.">
        <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-4">
          <div className="w-full max-w-[22rem]">
            <label htmlFor="base-buscar" className="sr-only">
              Buscar un producto
            </label>
            <input
              id="base-buscar"
              type="search"
              className={field}
              placeholder="Buscar un producto"
              value={texto}
              onChange={(event) => {
                setTexto(event.target.value);
                setLimite(PASO);
              }}
            />
          </div>
          <div className="w-full max-w-[17rem]">
            <label htmlFor="base-depto" className="sr-only">
              Departamento
            </label>
            <select
              id="base-depto"
              className={field}
              value={depto}
              onChange={(event) => {
                setDepto(event.target.value);
                setLimite(PASO);
              }}
            >
              <option value="">Todos los departamentos</option>
              {enBase.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
          <p className="text-[14px] text-niebla">
            {number(filas.length)} {filas.length === 1 ? "precio" : "precios"}
          </p>
        </div>

        {filas.length ? (
          <>
            <ul className={rows}>
              {visibles.map((row) => (
                <li key={`${row.producto}-${row.depto}`} className="grid grid-cols-2 gap-x-8 gap-y-3 py-5 md:grid-cols-[minmax(0,1.5fr)_8rem_8rem_minmax(0,1.2fr)] md:items-center md:px-3">
                  <span className="col-span-2 min-w-0 md:col-span-1">
                    <span className="block text-[16px] font-semibold text-tinta">{row.producto}</span>
                    <span className="block text-[14px] text-niebla">
                      {row.depto}, por {row.unidad}
                    </span>
                  </span>
                  <span>
                    <span className="block text-[13px] text-niebla">Mediana</span>
                    <span className="num font-display text-[19px] font-semibold tracking-[-0.02em] text-tinta">{pesos(row.precio)}</span>
                  </span>
                  <span>
                    <span className="block text-[13px] text-niebla">Techo</span>
                    <span className="num text-[16px] font-medium text-tinta">{pesos(row.techo)}</span>
                  </span>
                  <span className="col-span-2 min-w-0 text-[13.5px] leading-snug text-niebla md:col-span-1">
                    {row.real === false ? <span className={`${chip()} mb-1.5`}>Estimado</span> : null}
                    <span className="block">{row.fuente}</span>
                    {row.url ? (
                      <a href={row.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 font-medium text-bosque-700 underline-offset-4 hover:underline">
                        Ver la orden de compra
                        <ExternalLink className="size-3.5" aria-hidden />
                      </a>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
            {filas.length > limite ? (
              <div className="mt-8 flex justify-center">
                <button type="button" className={button({ variant: "secondary" })} onClick={() => setLimite((current) => current + PASO)}>
                  Ver más precios
                </button>
              </div>
            ) : null}
          </>
        ) : (
          <Empty title={term ? `Ningún producto coincide con «${texto.trim()}»` : "No hay precios para ese departamento"} />
        )}
      </Capitulo>
    </div>
  );
}
