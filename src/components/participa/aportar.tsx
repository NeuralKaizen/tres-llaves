"use client";

import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { PageIntro } from "@/components/base/seccion";
import { RUBRO_ICONS } from "@/components/rubro-icon";
import { EMERGENCIAS, actorName, isEmergenciaId, type EmergenciaId } from "@/lib/datos";
import { addDonation, nowIso } from "@/lib/demo";
import { useVista } from "@/lib/flujos";
import { money, number, pesos, rubroName } from "@/lib/llaves";
import { button, card, field, fieldLabel, pill, sectionTitle } from "@/lib/ui";

const AMOUNTS = [20000, 50000, 100000, 200000];
const ACTIVE = EMERGENCIAS.filter((emergencia) => emergencia.status === "activa");

const newCode = () => `AP-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

function Paso({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-linea py-10">
      <h2 className="flex items-baseline gap-4 font-display text-[26px] font-semibold tracking-[-0.03em] text-tinta">
        <span className="num text-[16px] text-humo">{n}</span>
        {title}
      </h2>
      <div className="mt-6">{children}</div>
    </section>
  );
}

/** Una persona aporta a una necesidad concreta y se lleva un código para seguir su plata. */
export function Aportar() {
  const params = useSearchParams();
  const presetEmergencia = params.get("emergencia");
  const [emergenciaId, setEmergenciaId] = useState<EmergenciaId>(
    presetEmergencia && isEmergenciaId(presetEmergencia) && ACTIVE.some((item) => item.id === presetEmergencia) ? presetEmergencia : ACTIVE[0].id,
  );
  const view = useVista(emergenciaId);
  const [necesidadId, setNecesidadId] = useState<string | null>(params.get("necesidad"));
  const [amount, setAmount] = useState<number>(50000);
  const [other, setOther] = useState("");
  const [name, setName] = useState("");
  const [done, setDone] = useState<{ code: string; pesos: number } | null>(null);
  const [all, setAll] = useState(false);

  const needs = view.necesidades.filter((necesidad) => necesidad.pending > 0).sort((a, b) => b.pending / b.qty - a.pending / a.qty);
  const necesidad = needs.find((item) => item.id === necesidadId);
  const value = other ? Number(other.replace(/\D/g, "")) : amount;
  const personas = view.emergencia.aportes.find((aporte) => aporte.actor === "personas");
  const executor = personas?.via ? actorName(personas.via) : "La coordinación de la emergencia";
  const personasNow = view.aportes.filter((aporte) => aporte.actor === "personas").reduce((total, aporte) => total + aporte.amount, 0);
  const target = necesidad ? `${rubroName(necesidad.rubro).toLowerCase()} en ${necesidad.municipioName}` : "donde más falte";

  if (done) {
    return (
      <div className="grid gap-14 py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:gap-20 lg:py-20">
        <div>
          <span className="grid size-14 place-items-center rounded-full bg-bosque-700 text-white">
            <Check className="size-7" strokeWidth={2.4} aria-hidden />
          </span>
          <h1 className={`mt-8 ${sectionTitle} text-[clamp(2.4rem,4vw,3.6rem)]`}>Tu aporte ya está en la caja</h1>
          <p className="mt-5 max-w-[36rem] text-[18px] leading-relaxed text-niebla">
            Aportaste {pesos(done.pesos)} a {target}. Ya cuenta en Donaciones de personas, que ahora suma {money(personasNow)} en esta emergencia. {executor} lo
            ejecuta, y cada peso que salga de ahí pasa por las tres llaves, como cualquier otro.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href={`/emergencias/${emergenciaId}/plata`} className={button({ size: "lg" })}>
              Ver la caja de la emergencia
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link href={`/emergencias/${emergenciaId}/territorio`} className={button({ variant: "secondary", size: "lg" })}>
              Ver lo que falta
            </Link>
          </div>
        </div>
        <div className={`${card} self-start p-9`}>
          <p className="text-[15px] text-niebla">Tu código para seguir el aporte</p>
          <p className="num mt-3 font-display text-[52px] leading-none font-semibold tracking-[-0.03em] text-tinta">{done.code}</p>
          <p className="mt-5 text-[15px] leading-relaxed text-niebla">Guárdalo. Queda en la bitácora pública de la emergencia con la fecha y el monto, sin tu nombre si no lo diste.</p>
          <button type="button" onClick={() => setDone(null)} className={`${button({ variant: "ghost" })} mt-6`}>
            Aportar otra vez
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <PageIntro
        title="Aporta a lo que falta"
        lead="Elige una necesidad concreta de un municipio. Tu aporte entra a la caja de la emergencia con un código, y de ahí sale solo con sus tres llaves."
      />
      <div className="grid gap-12 pb-10 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-16">
        <div>
          <Paso n={1} title="¿A qué emergencia?">
            <div className="flex flex-wrap gap-2">
              {ACTIVE.map((emergencia) => (
                <button
                  key={emergencia.id}
                  type="button"
                  aria-pressed={emergencia.id === emergenciaId}
                  onClick={() => {
                    setEmergenciaId(emergencia.id);
                    setNecesidadId(null);
                    setAll(false);
                  }}
                  className={pill(emergencia.id === emergenciaId)}
                >
                  {emergencia.name}
                </button>
              ))}
            </div>
          </Paso>

          <Paso n={2} title="¿A qué necesidad?">
            <div role="radiogroup" aria-label="Necesidad" className="divide-y divide-linea border-y border-linea">
              <Opcion active={!necesidad} onClick={() => setNecesidadId(null)} title="Donde más falte" text="La fundación lo asigna a la necesidad con menos cobertura." />
              {needs.filter((item, index) => all || index < 6 || item.id === necesidadId).map((item) => {
                const Icon = RUBRO_ICONS[item.rubro];
                return (
                  <Opcion
                    key={item.id}
                    active={item.id === necesidad?.id}
                    onClick={() => setNecesidadId(item.id)}
                    icon={<Icon className="size-5" strokeWidth={1.8} aria-hidden />}
                    title={`${rubroName(item.rubro)} en ${item.municipioName}`}
                    text={`Faltan ${number(item.pending)} ${item.unit} de ${number(item.qty)}, para ${number(item.families)} familias`}
                    share={(item.qty - item.pending) / item.qty}
                  />
                );
              })}
            </div>
            {!all && needs.length > 6 ? (
              <button type="button" onClick={() => setAll(true)} className={`${button({ variant: "ghost", size: "sm" })} mt-4`}>
                Ver las {needs.length} necesidades con faltante
              </button>
            ) : null}
          </Paso>

          <Paso n={3} title="¿Cuánto?">
            <div className="flex flex-wrap gap-2">
              {AMOUNTS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={!other && amount === option}
                  onClick={() => {
                    setAmount(option);
                    setOther("");
                  }}
                  className={`${pill(!other && amount === option)} num`}
                >
                  {pesos(option)}
                </button>
              ))}
            </div>
            <label htmlFor="otro" className={`${fieldLabel} mt-6`}>
              Otro valor en pesos
            </label>
            <input id="otro" inputMode="numeric" value={other} onChange={(event) => setOther(event.target.value.replace(/\D/g, ""))} placeholder="Por ejemplo 35000" className={`${field} num max-w-[18rem]`} />
          </Paso>

          <Paso n={4} title="¿Con qué nombre?">
            <label htmlFor="nombre" className={fieldLabel}>
              Tu nombre <span className="font-normal text-niebla">(opcional: si lo dejas vacío, aparece como anónimo)</span>
            </label>
            <input id="nombre" value={name} onChange={(event) => setName(event.target.value)} className={`${field} max-w-[26rem]`} />
          </Paso>
        </div>

        <aside className="lg:pt-10">
          <div className={`${card} p-8 lg:sticky lg:top-28`}>
            <p className="text-[15px] text-niebla">Vas a aportar</p>
            <p className="num mt-2 font-display text-[44px] leading-none font-semibold tracking-[-0.04em] text-tinta">{value > 0 ? pesos(value) : "$0"}</p>
            <p className="mt-3 text-[16px] text-tinta">a {target}</p>
            <dl className="mt-6 space-y-3 border-t border-linea pt-5 text-[14.5px]">
              <div>
                <dt className="text-niebla">Emergencia</dt>
                <dd className="text-tinta">{view.emergencia.name}</dd>
              </div>
              <div>
                <dt className="text-niebla">Lo ejecuta</dt>
                <dd className="text-tinta">{executor}</dd>
              </div>
            </dl>
            <button
              type="button"
              disabled={value < 1000}
              onClick={() => {
                const code = newCode();
                addDonation({ code, emergencia: emergenciaId, necesidad: necesidad?.id, pesos: value, name: name.trim() || undefined, at: nowIso() });
                setDone({ code, pesos: value });
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`${button({ size: "lg" })} mt-7 w-full`}
            >
              Aportar {value > 0 ? pesos(value) : ""}
            </button>
            <p className="mt-4 text-[13px] leading-relaxed text-niebla">En la demo no se cobra nada. En la versión real pagarías por PSE y recibirías el certificado de donación.</p>
          </div>
        </aside>
      </div>
    </>
  );
}

function Opcion({
  active,
  onClick,
  title,
  text,
  icon,
  share,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  text: string;
  icon?: React.ReactNode;
  share?: number;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={`grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-5 px-3 py-5 text-left transition-colors ${active ? "bg-white" : "hover:bg-white/60"}`}
    >
      <span className={`grid size-11 place-items-center rounded-2xl ${active ? "bg-tinta text-white" : "bg-piedra text-tinta"}`}>{icon ?? <Check className="size-5" aria-hidden />}</span>
      <span className="min-w-0">
        <span className="block text-[16px] font-semibold text-tinta">{title}</span>
        <span className="block text-[14px] text-niebla">{text}</span>
        {share !== undefined ? (
          <span className="mt-2 block h-1.5 max-w-[20rem] overflow-hidden rounded-full bg-piedra" aria-hidden>
            <span className="block h-full rounded-full bg-tinta" style={{ width: `${share * 100}%` }} />
          </span>
        ) : null}
      </span>
      <span className={`grid size-6 place-items-center rounded-full ring-2 ring-inset ${active ? "bg-tinta ring-tinta" : "ring-linea"}`} aria-hidden>
        {active ? <span className="size-2 rounded-full bg-white" /> : null}
      </span>
    </button>
  );
}
