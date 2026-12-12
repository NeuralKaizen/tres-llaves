"use client";

import { ChevronDown, Plus } from "lucide-react";
import { useMemo, useState } from "react";

import { Cifra } from "@/components/base/cifra";
import { Empty, PageIntro, Section } from "@/components/base/seccion";
import { Inscripcion } from "@/components/proveedor/empresa";
import { Barra, Dato } from "@/components/publico/partes";
import { usePanel } from "@/components/shell/panel-shell";
import { useSession } from "@/lib/flujos";
import { dateLong, money, number, rubroName, type KeyState, type Provider, type ProviderStatus } from "@/lib/llaves";
import { digitsOf, formatNit, sameNit } from "@/lib/proveedor/inscripcion";
import { button, chip, dot, field, pill, rows, type Tone } from "@/lib/ui";
import { providerRoom, providersOf } from "@/lib/vista";

const ESTADO: Record<ProviderStatus, { one: string; many: string; tone: Tone }> = {
  validado: { one: "Validada", many: "Validadas", tone: "ok" },
  revision: { one: "En revisión", many: "En revisión", tone: "espera" },
  rechazado: { one: "Rechazada", many: "Rechazadas", tone: "alerta" },
};

const ORDEN: ProviderStatus[] = ["validado", "revision", "rechazado"];

const TONO_DE: Record<KeyState, Tone> = { girada: "ok", espera: "espera", frenada: "alerta" };

const plano = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

const joinY = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} y ${items.at(-1)}`);

interface Fila {
  provider: Provider;
  cap: number;
  rule: string;
  assigned: number;
  room: number;
  /** Quiénes le compran en esta emergencia. */
  compradores: string[];
  entregas: number;
  pagadas: number;
  frenadas: number;
}

/** Lo que se sabe de una empresa: sus revisiones con la fuente de cada una, su tope y lo que tiene asignado. */
function Ficha({ fila }: { fila: Fila }) {
  const { provider } = fila;
  return (
    <div className="grid gap-x-16 gap-y-8 pb-9 md:px-3 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div>
        <p className="text-[14px] font-medium text-niebla">
          {provider.fuente === "croma" ? "Lo que respondieron las fuentes oficiales" : "Sus revisiones, con datos de ejemplo"}
        </p>
        <ul className="mt-3 space-y-3">
          {provider.checks.map((check) => (
            <li key={`${check.source}-${check.text}`} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
              <span className={`mt-[7px] size-2 rounded-full ${dot[TONO_DE[check.state]]}`} aria-hidden />
              <span className="text-[15px] leading-snug text-tinta">
                {check.text}
                {check.source ? <span className="block text-[13.5px] text-niebla">{check.source}</span> : null}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <dl className="grid h-fit gap-x-8 gap-y-5 sm:grid-cols-2">
        <Dato label="Tope en esta emergencia" className="sm:col-span-2">
          {fila.rule}.
        </Dato>
        <Dato label="Inscrita">{dateLong(provider.registered)}</Dato>
        <Dato label="Constituida">{dateLong(provider.founded)}</Dato>
        <Dato label="Rubros">{provider.rubros.map(rubroName).join(", ")}</Dato>
        <Dato label="Entregas en esta emergencia">
          {fila.entregas
            ? `${number(fila.entregas)}: ${number(fila.pagadas)} pagadas${fila.frenadas ? `, ${number(fila.frenadas)} frenadas alguna vez` : ""}`
            : "Ninguna todavía"}
        </Dato>
        <Dato label="Quién le compra" className="sm:col-span-2">
          {fila.compradores.length ? joinY(fila.compradores) : "Nadie le ha asignado en esta emergencia"}
        </Dato>
      </dl>
    </div>
  );
}

/**
 * El registro de proveedores, para quien compra y para la coordinación: todas las empresas inscritas con el
 * resultado de sus revisiones, su tope y lo que ya tienen asignado, y el formulario para inscribir una más.
 */
export function RegistroProveedores() {
  const { account, emergencia, view } = usePanel();
  const { demo } = useSession();
  const [texto, setTexto] = useState("");
  const [estado, setEstado] = useState<ProviderStatus | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [nueva, setNueva] = useState<Provider | null>(null);

  const filas = useMemo<Fila[]>(
    () =>
      providersOf(demo).map((provider) => {
        const pagos = view.pagos.filter((pago) => !pago.rejected && pago.asignacion.provider === provider.nit);
        const historial = view.calificacion.proveedores.find((row) => sameNit(row.provider.nit, provider.nit));
        return {
          provider,
          ...providerRoom(provider, view),
          compradores: [...new Set(pagos.map((pago) => pago.buyer))],
          entregas: historial?.entregas ?? 0,
          pagadas: historial?.pagadas ?? 0,
          frenadas: historial?.frenadas ?? 0,
        };
      }),
    [demo, view],
  );

  const cuenta = (status: ProviderStatus) => filas.filter((fila) => fila.provider.status === status).length;
  const vivas = filas.filter((fila) => fila.provider.fuente === "croma").length;
  const asignado = filas.reduce((sum, fila) => sum + fila.assigned, 0);
  const queda = filas.reduce((sum, fila) => sum + fila.room, 0);
  const term = plano(texto.trim());
  const visibles = filas.filter(
    (fila) =>
      (!estado || fila.provider.status === estado) &&
      (!term || plano(fila.provider.name).includes(term) || (digitsOf(term).length > 2 && digitsOf(fila.provider.nit).includes(digitsOf(term)))),
  );

  return (
    <div>
      <PageIntro
        title="Registro de proveedores"
        lead="La inscripción está siempre abierta. Cada empresa se revisa al inscribirse en el RUES, SECOP, la Procuraduría, la Contaduría y la Contraloría, y su tope cuenta lo que tiene asignado con todos los que compran."
        aside={
          <a href="#inscribir" className={button({ size: "lg" })}>
            <Plus className="size-4" aria-hidden />
            Inscribir un proveedor
          </a>
        }
      />

      <div className="grid gap-10 border-t border-linea pt-10 sm:grid-cols-3">
        <Cifra
          label="Empresas inscritas"
          value={filas.length}
          format={(value) => number(Math.round(value))}
          note={vivas ? `${number(vivas)} revisadas en vivo en las fuentes oficiales` : "Las de ejemplo traen revisiones simuladas"}
        />
        <Cifra label="Asignado a proveedores" value={asignado} note={`En ${emergencia.name}`} />
        <Cifra label="Les queda por recibir" value={queda} note="Lo que cabe en el tope de cada una" />
      </div>

      <Section id="inscritas" title="Empresas inscritas" lead="Abre una empresa para ver qué respondió cada fuente, su tope y quién le compra.">
        {nueva ? (
          <p className="mb-7 border-l-4 border-bosque-700 py-1 pl-5 text-[16px] text-tinta">
            {nueva.name} quedó en el registro: {ESTADO[nueva.status].one.toLowerCase()}.
          </p>
        ) : null}
        <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-4">
          <div className="w-full max-w-[22rem]">
            <label htmlFor="registro-buscar" className="sr-only">
              Buscar por razón social o NIT
            </label>
            <input
              id="registro-buscar"
              type="search"
              className={field}
              placeholder="Buscar por razón social o NIT"
              value={texto}
              onChange={(event) => setTexto(event.target.value)}
            />
          </div>
          <div role="group" aria-label="Filtrar por resultado" className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={!estado} className={pill(!estado)} onClick={() => setEstado(null)}>
              Todas
              <span className="num opacity-60">{number(filas.length)}</span>
            </button>
            {ORDEN.map((status) => (
              <button key={status} type="button" aria-pressed={estado === status} className={pill(estado === status)} onClick={() => setEstado(status)}>
                {ESTADO[status].many}
                <span className="num opacity-60">{number(cuenta(status))}</span>
              </button>
            ))}
          </div>
        </div>

        {visibles.length ? (
          <ul className={rows}>
            {visibles.map((fila) => {
              const { provider } = fila;
              const open = abierta === provider.nit;
              return (
                <li key={provider.nit} id={`p-${digitsOf(provider.nit)}`} className="scroll-mt-44">
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setAbierta(open ? null : provider.nit)}
                    className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 py-5 text-left transition-colors hover:bg-white/60 md:grid-cols-[minmax(0,1.4fr)_8.5rem_minmax(0,1fr)_auto] md:px-3"
                  >
                    <span className="min-w-0">
                      <span className="block text-[16.5px] font-semibold text-tinta">{provider.name}</span>
                      <span className="block truncate text-[14px] text-niebla">
                        NIT <span className="num">{formatNit(provider.nit)}</span>. {provider.sells}
                      </span>
                    </span>
                    <span className="justify-self-end md:justify-self-start">
                      <span className={chip(ESTADO[provider.status].tone)}>{ESTADO[provider.status].one}</span>
                    </span>
                    <span className="col-span-2 min-w-0 md:col-span-1">
                      <Barra
                        className="h-2 rounded-full"
                        total={Math.max(fila.cap, fila.assigned, 1)}
                        label={`${money(fila.assigned)} asignados de un tope de ${money(fila.cap)}`}
                        segments={[{ id: "asignado", value: fila.assigned, className: "bg-tinta", label: "Asignado" }]}
                      />
                      <span className="mt-2 block text-[13.5px] text-niebla">
                        <span className="num font-medium text-tinta">{money(fila.assigned)}</span> de {money(fila.cap)}
                      </span>
                    </span>
                    <ChevronDown className={`hidden size-5 text-niebla transition-transform md:block ${open ? "rotate-180" : ""}`} aria-hidden />
                  </button>
                  {open ? <Ficha fila={fila} /> : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty title={term ? `Ninguna empresa coincide con «${texto.trim()}»` : "No hay empresas en este estado"}>
            Si la empresa todavía no está en el registro, la puedes inscribir más abajo.
          </Empty>
        )}
      </Section>

      <Inscripcion
        entidad={account.name}
        onSaved={(provider) => {
          setNueva(provider);
          setEstado(null);
          setTexto("");
          setAbierta(provider.nit);
          document.getElementById("inscritas")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }}
      />
    </div>
  );
}
