"use client";

import { Check, TriangleAlert, X } from "lucide-react";
import { useState } from "react";

import { RUBRO_ICONS } from "@/components/rubro-icon";
import {
  ACTORS,
  isBlocked,
  money,
  round10,
  RUBROS,
  rubroName,
  topes,
  type Assignment,
  type KeyState,
  type RubroId,
} from "@/lib/llaves";
import { addAssignment, assignmentsOf, pctsOf, providersOf, rubrosOf, totalOf, useDemo } from "@/lib/store";
import { button, card, eyebrow, fieldBox, sectionTitle } from "@/lib/ui";

const MUNICIPALITIES = ["Tadó", "Istmina", "San José del Palmar", "Nóvita", "Condoto", "Quibdó"];

interface Result {
  checks: { text: string; state: KeyState }[];
  ok: boolean;
  summary: string;
}

export function NuevaAsignacion() {
  const demo = useDemo();
  const providers = providersOf(demo);
  const rubros = rubrosOf(demo);
  const current = topes(totalOf(demo), pctsOf(demo), rubros);

  const [actor, setActor] = useState(ACTORS[0].id);
  const [nit, setNit] = useState(providers[0]?.nit ?? "");
  const [rubro, setRubro] = useState<RubroId>("agua");
  const [municipality, setMunicipality] = useState("Condoto");
  const [what, setWhat] = useState("Kits de agua");
  const [amount, setAmount] = useState("120");
  const [deliveries, setDeliveries] = useState(3);
  const [result, setResult] = useState<Result | null>(null);

  const provider = providers.find((item) => item.nit === nit);
  const target = rubros.find((item) => item.id === rubro)!;
  const free = Math.max(0, current[rubro] - target.assigned);
  const value = Number(amount.replace(",", "."));

  function validate() {
    if (!provider || !Number.isFinite(value) || value <= 0) {
      setResult({ ok: false, checks: [], summary: "Elige un proveedor y escribe un monto mayor que cero, en millones." });
      return;
    }
    const checks: Result["checks"] = [];
    const validated = provider.status === "validado";
    checks.push({
      state: validated ? "girada" : "frenada",
      text: validated
        ? `${provider.name} está validado`
        : provider.status === "revision"
          ? `${provider.name} está en revisión: no puede recibir asignaciones hasta que una persona lo apruebe`
          : `${provider.name} fue rechazado en la validación`,
    });
    const underCap = value <= provider.cap;
    checks.push({
      state: underCap ? "girada" : "frenada",
      text: underCap
        ? `${money(value)} está dentro de su tope de ${money(provider.cap)} como proveedor`
        : `${money(value)} supera su tope de ${money(provider.cap)} como proveedor`,
    });
    const blocked = isBlocked(current[rubro], target);
    const fits = !blocked && value <= free;
    checks.push({
      state: fits ? "girada" : "frenada",
      text: blocked
        ? `${target.name} está bloqueado: llegó a su tope de ${money(round10(current[rubro]))}`
        : fits
          ? `Hay cupo en ${target.name.toLowerCase()}: quedan ${money(round10(free))} libres`
          : `No cabe en ${target.name.toLowerCase()}: solo quedan ${money(round10(free))} libres`,
    });
    const overlap = assignmentsOf(demo).find(
      (item) => item.rubro === rubro && item.municipality === municipality && item.actor !== actor,
    );
    if (overlap) {
      const other = ACTORS.find((item) => item.id === overlap.actor)?.name ?? "Otro actor";
      checks.push({
        state: "espera",
        text: `${other} ya tiene “${overlap.title}”. Revisa que no se esté comprando lo mismo dos veces.`,
      });
    }
    const ok = checks.every((check) => check.state !== "frenada");
    if (ok) {
      const n = Math.max(1, Math.min(6, deliveries));
      const each = Math.round((value / n) * 10) / 10;
      const id = `nueva-${demo.assignments.length + 1}`;
      const assignment: Assignment = {
        id,
        title: `${what.trim() || rubroName(rubro)} para ${municipality}`,
        actor,
        municipality,
        rubro,
        provider: provider.nit,
        unit: what.trim().toLowerCase() || "entregas",
        unitPrice: 0,
        deliveries: Array.from({ length: n }, (_, index) => ({
          id: `${id}-${index + 1}`,
          n: index + 1,
          qty: 0,
          amount: index === n - 1 ? Math.round((value - each * (n - 1)) * 10) / 10 : each,
          keys: {
            cupo: {
              state: "girada",
              checks: [
                { text: `Hay cupo en ${target.name.toLowerCase()}`, source: "Cupos del fondo", state: "girada" },
                { text: "Asignación aprobada hoy", source: "Firma del ordenador del gasto", state: "girada" },
              ],
            },
            datos: {
              state: "espera",
              checks: [
                { text: "Proveedor validado", source: "RUES, DIAN y SECOP", state: "girada" },
                { text: "La factura electrónica no ha llegado", state: "espera" },
              ],
            },
            recibido: { state: "espera", checks: [{ text: "La entrega no ha llegado", state: "espera" }] },
          },
        })),
      };
      const actorName = ACTORS.find((item) => item.id === actor)?.name ?? "Coordinación";
      addAssignment(assignment, actorName, `Asignó ${money(value)} a ${provider.name} en ${target.name.toLowerCase()} para ${municipality}`);
      setResult({
        ok: true,
        checks,
        summary: `Asignación aprobada: giró la llave del cupo. Quedan ${money(round10(free - value))} libres en ${target.name.toLowerCase()}.`,
      });
    } else {
      setResult({ ok: false, checks, summary: "La asignación no se registró. Corrige lo que está en rojo e inténtalo otra vez." });
    }
  }

  return (
    <section id="nueva" aria-labelledby="nueva-titulo" className="scroll-mt-28">
      <p className={eyebrow}>Nueva asignación</p>
      <h2 id="nueva-titulo" className={`${sectionTitle} mt-2`}>
        Asigna plata a un proveedor sin pasarte del cupo
      </h2>
      <div className="mt-6 grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <div className={`${card} p-6 md:p-7`}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Quién compra" htmlFor="n-actor">
              <select id="n-actor" value={actor} onChange={(event) => setActor(event.target.value)} className={`${fieldBox} h-12`}>
                {ACTORS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Proveedor" htmlFor="n-proveedor">
              <select id="n-proveedor" value={nit} onChange={(event) => setNit(event.target.value)} className={`${fieldBox} h-12`}>
                {providers.map((item) => (
                  <option key={item.nit} value={item.nit}>
                    {item.name}
                    {item.status === "validado" ? "" : item.status === "revision" ? " (en revisión)" : " (rechazado)"}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Rubro" htmlFor="n-rubro">
              <select id="n-rubro" value={rubro} onChange={(event) => setRubro(event.target.value as RubroId)} className={`${fieldBox} h-12`}>
                {RUBROS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Municipio" htmlFor="n-municipio">
              <select id="n-municipio" value={municipality} onChange={(event) => setMunicipality(event.target.value)} className={`${fieldBox} h-12`}>
                {MUNICIPALITIES.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </Field>
            <Field label="Qué compra" htmlFor="n-que">
              <input id="n-que" value={what} onChange={(event) => setWhat(event.target.value)} className={`${fieldBox} h-12`} />
            </Field>
            <div className="grid grid-cols-[1fr_7rem] gap-3">
              <Field label="Monto, en millones" htmlFor="n-monto">
                <input
                  id="n-monto"
                  inputMode="decimal"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  className={`${fieldBox} num h-12`}
                />
              </Field>
              <Field label="Entregas" htmlFor="n-entregas">
                <input
                  id="n-entregas"
                  type="number"
                  min={1}
                  max={6}
                  value={deliveries}
                  onChange={(event) => setDeliveries(Number(event.target.value))}
                  className={`${fieldBox} num h-12`}
                />
              </Field>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button onClick={validate} className={button({ variant: "primary" })}>
              Validar y asignar
            </button>
            <p className="text-[14px] text-niebla">
              Prueba con Albergue para ver un rubro bloqueado, o con Carpas y Toldos del Pacífico.
            </p>
          </div>
        </div>

        <div className={`${card} flex flex-col p-6 md:p-7`} aria-live="polite">
          {result ? (
            <>
              <p className={`font-display text-[20px] font-semibold tracking-[-0.02em] ${result.ok ? "text-bosque-800" : "text-alerta"}`}>
                {result.ok ? "Asignación aprobada" : "No se puede asignar"}
              </p>
              <ul className="mt-4 space-y-3">
                {result.checks.map((check) => (
                  <li key={check.text} className="flex gap-3 text-[15px] leading-snug">
                    <span
                      className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full ${
                        check.state === "girada"
                          ? "bg-bosque-50 text-bosque-700"
                          : check.state === "frenada"
                            ? "bg-alerta-50 text-alerta"
                            : "bg-maiz-50 text-maiz-800"
                      }`}
                    >
                      {check.state === "girada" ? (
                        <Check className="size-3.5" strokeWidth={3} />
                      ) : check.state === "frenada" ? (
                        <X className="size-3.5" strokeWidth={3} />
                      ) : (
                        <TriangleAlert className="size-3.5" strokeWidth={2.4} />
                      )}
                    </span>
                    <span className={check.state === "frenada" ? "text-alerta" : ""}>{check.text}</span>
                  </li>
                ))}
              </ul>
              <p className={`mt-5 rounded-2xl px-4 py-3 text-[15px] ${result.ok ? "bg-bosque-50 text-bosque-800" : "bg-alerta-50 text-alerta"}`}>
                {result.summary}
              </p>
            </>
          ) : (
            <>
              <p className="font-display text-[20px] font-semibold tracking-[-0.02em]">Qué se revisa antes de asignar</p>
              <ul className="mt-4 space-y-3 text-[15px] text-niebla">
                <li>El proveedor está validado y la asignación no supera su tope como proveedor.</li>
                <li>Hay cupo en el rubro: si no cabe, el sistema no deja asignar.</li>
                <li>Ningún otro actor está comprando lo mismo para el mismo municipio.</li>
              </ul>
              <div className="mt-auto pt-6">
                <p className="text-[13px] text-niebla">Cupo libre en {target.name.toLowerCase()}</p>
                <p className="mt-1 flex items-center gap-2.5">
                  <span className="grid size-9 place-items-center rounded-xl bg-bosque-50 text-bosque-800">
                    {(() => {
                      const Icon = RUBRO_ICONS[rubro];
                      return <Icon className="size-[17px]" aria-hidden />;
                    })()}
                  </span>
                  <span className="num font-display text-[26px] font-semibold tracking-[-0.03em]">
                    {isBlocked(current[rubro], target) ? "Bloqueado" : money(round10(free))}
                  </span>
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-2 block text-[14px] font-medium">
        {label}
      </label>
      {children}
    </div>
  );
}
