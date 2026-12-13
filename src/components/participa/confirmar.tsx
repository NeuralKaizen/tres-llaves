"use client";

import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

import { KeyRow, StateIcon } from "@/components/base/llaves";
import { WordReveal } from "@/components/motion/reveal";
import { record, useDemo } from "@/lib/demo";
import { CODIGO_DIGITOS, CODIGO_INTENTOS, confirmarRecibido, findByCode } from "@/lib/flujos";
import { useGiros } from "@/lib/giros/flujo";
import { dateLong, KEYS, money, number } from "@/lib/llaves";
import { button, card, field, fieldLabel, lead, pageTitle } from "@/lib/ui";
import { HOY } from "@/lib/datos";
import { vistaObra, type HitoVista } from "@/lib/obras/calculo";
import { OBRAS } from "@/lib/obras/datos";
import { buscarParte, confirmarJunta } from "@/lib/obras/flujo";
import type { Junta, Obra } from "@/lib/obras/tipos";
import { allPagos, type Pago } from "@/lib/vista";

type Step = "codigo" | "entrega" | "menos" | "hecho" | "parte" | "parte-no" | "parte-hecho";

/** La parte de una obra que se está confirmando: se guarda por id para seguirla después de confirmar. */
interface ParteId {
  obra: string;
  hito: string;
}

const NO_EXISTE = "Ese código no corresponde a ninguna entrega ni obra por confirmar. Revisa el SMS.";

const STEPS = [
  "Cuando sale una entrega para tu comunidad, o cuando la interventoría confirma una parte de una obra en tu barrio, a la junta le llega un SMS con un código de seis números.",
  "Con ese código confirmas aquí lo que recibieron, o si ves hecha la parte de la obra.",
  "Si está todo, gira la llave de Recibido y el pago puede salir. Si no, el pago se frena y una persona lo revisa. Todo queda en la bitácora.",
];

/**
 * La junta de acción comunal confirma lo que llegó, o que ve hecha una parte de una obra de su barrio. Pensada para el
 * celular: una cosa por pantalla.
 */
export function Confirmar() {
  const params = useSearchParams();
  const demo = useDemo();
  const pagos = allPagos(demo);
  const initial = (params.get("codigo") ?? "").replace(/\D/g, "").slice(0, CODIGO_DIGITOS);

  const [code, setCode] = useState(initial);
  const [entregaId, setEntregaId] = useState<string | null>(null);
  const [stepState, setStep] = useState<Step>("codigo");
  const [errorState, setError] = useState("");
  // El código que viene en el enlace se busca en cada pintada, no una sola vez: las entregas creadas en la demo
  // llegan del navegador un instante después de abrir la página. Deja de contar cuando la persona escribe.
  const [touched, setTouched] = useState(false);
  const fromLink = !touched && initial.length >= 4;
  const urlPago = fromLink ? findByCode(pagos, initial) : undefined;
  const urlParte = fromLink && !urlPago ? buscarParte(initial, demo.obras) : undefined;
  const step: Step = stepState === "codigo" && urlPago ? "entrega" : stepState === "codigo" && urlParte ? "parte" : stepState;
  const error = errorState || (fromLink && !urlPago && !urlParte ? NO_EXISTE : "");
  const [parteId, setParteId] = useState<ParteId | null>(null);
  const parteDe = (id: ParteId | null) => {
    const obra = id ? OBRAS.find((item) => item.id === id.obra) : undefined;
    const hito = obra ? vistaObra(obra, demo.obras, HOY).hitos.find((item) => item.id === id?.hito) : undefined;
    return obra && hito ? { obra, hito } : undefined;
  };
  const parte = parteDe(parteId) ?? urlParte;
  // Códigos equivocados seguidos. Con tres se bloquea: sin esto, el código se podría adivinar probando.
  // En la demo el bloqueo vive en esta página; en la plataforma real va en el servidor, por teléfono y por entrega.
  const [fallos, setFallos] = useState(0);
  const bloqueado = fallos >= CODIGO_INTENTOS;
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");

  const pago: Pago | undefined = entregaId ? pagos.find((item) => item.entrega.id === entregaId) : urlPago;
  const pending = pagos.filter((item) => item.entrega.code && !item.entrega.received && !item.rejected);
  const partesPendientes = OBRAS.flatMap((obra) =>
    vistaObra(obra, demo.obras, HOY)
      .hitos.filter((hito) => hito.estado === "por-junta" && hito.codigo)
      .map((hito) => ({ obra, hito })),
  );

  /** `quiet`: mientras se escribe, un código que aún no coincide no cuenta como intento. */
  const lookup = (value: string, quiet = false) => {
    if (bloqueado) return;
    const found = findByCode(pagos, value);
    const enObra = found ? undefined : buscarParte(value, demo.obras);
    if (enObra) {
      setFallos(0);
      setError("");
      setParteId({ obra: enObra.obra.id, hito: enObra.hito.id });
      setStep("parte");
      return;
    }
    if (!found) {
      if (quiet) return;
      const next = fallos + 1;
      setFallos(next);
      if (next >= CODIGO_INTENTOS) {
        record(demo.emergencia, "Página de confirmación", `Bloqueó la confirmación tras ${CODIGO_INTENTOS} códigos que no existen: alguien puede estar probando códigos`);
        setError("");
      } else {
        setError(`${NO_EXISTE} Te ${CODIGO_INTENTOS - next === 1 ? "queda 1 intento" : `quedan ${CODIGO_INTENTOS - next} intentos`}.`);
      }
      return;
    }
    setFallos(0);
    setError("");
    setEntregaId(found.entrega.id);
    setStep("entrega");
  };

  const restart = () => {
    setTouched(true);
    setCode("");
    setEntregaId(null);
    setParteId(null);
    setQty("");
    setNote("");
    setError("");
    setStep("codigo");
  };

  const submitCode = (event: FormEvent) => {
    event.preventDefault();
    if (code.length < 4) {
      setError("Escribe el código completo: son seis números.");
      return;
    }
    lookup(code);
  };

  const submitLess = (event: FormEvent) => {
    event.preventDefault();
    if (!pago) return;
    const value = Number(qty.replace(/\D/g, ""));
    if (!value && value !== 0) return;
    if (value >= pago.entrega.qty) {
      setError(`Si llegaron ${number(pago.entrega.qty)} o más, vuelve y confirma que llegó todo.`);
      return;
    }
    setError("");
    confirmarRecibido(pago, value, note.trim() || undefined);
    setStep("hecho");
  };

  return (
    <div className="grid gap-14 py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] lg:gap-20 lg:py-20">
      <div>
        <WordReveal as="h1" when="mount" text="Confirma lo que llegó o se construyó" className={pageTitle} />
        <p className={`mt-5 max-w-[34rem] ${lead}`}>
          Tu confirmación es la tercera llave. Sin ella, el pago no sale, aunque la factura esté en regla: ni el de una entrega ni el de una parte de una obra.
        </p>
        <ol className="mt-12 max-w-[34rem] space-y-6">
          {STEPS.map((text, index) => (
            <li key={text} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-4">
              <span className="num grid size-9 place-items-center rounded-full bg-piedra font-display text-[16px] font-semibold text-tinta">{index + 1}</span>
              <p className="pt-1 text-[16px] leading-relaxed text-tinta">{text}</p>
            </li>
          ))}
        </ol>
      </div>

      <div className={`${card} self-start p-7 md:p-9`} aria-live="polite">
        {step === "codigo" ? (
          <form onSubmit={submitCode} noValidate>
            <label htmlFor="codigo" className="block font-display text-[24px] font-semibold tracking-[-0.025em] text-tinta">
              Escribe el código del SMS
            </label>
            <input
              id="codigo"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={CODIGO_DIGITOS}
              disabled={bloqueado}
              value={code}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "codigo-error" : undefined}
              onChange={(event) => {
                const value = event.target.value.replace(/\D/g, "").slice(0, CODIGO_DIGITOS);
                setTouched(true);
                setCode(value);
                setError("");
                // Los códigos de ejemplo tienen cuatro números: se buscan sin contar intento. Con seis, sí cuenta.
                if (value.length === CODIGO_DIGITOS) lookup(value);
                else if (value.length === 4) lookup(value, true);
              }}
              placeholder="000000"
              className={`${field} num mt-5 h-20 text-center font-display text-[40px] font-semibold tracking-[0.35em] placeholder:tracking-[0.35em] disabled:opacity-50`}
            />
            {bloqueado ? (
              <p role="alert" className="mt-3 text-[14.5px] font-medium text-alerta">
                Van {CODIGO_INTENTOS} códigos que no existen y la confirmación quedó bloqueada. Quedó anotado en la bitácora. Pídele a quien compró que te
                reenvíe el código.
              </p>
            ) : null}
            {error ? (
              <p id="codigo-error" className="mt-3 text-[14.5px] text-alerta">
                {error}
              </p>
            ) : null}
            <button type="submit" disabled={bloqueado} className={`${button({ size: "lg" })} mt-6 w-full`}>
              Buscar
            </button>
            {pending.length > 0 || partesPendientes.length > 0 ? (
              <div className="mt-8 border-t border-linea pt-6">
                <p className="text-[14px] text-niebla">¿Estás probando la demo? Estos códigos tienen entregas u obras por confirmar:</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {partesPendientes.map(({ obra, hito }) => (
                    <button
                      key={`${obra.id}-${hito.id}`}
                      type="button"
                      onClick={() => {
                        setCode(hito.codigo ?? "");
                        lookup(hito.codigo ?? "");
                      }}
                      className="num inline-flex h-10 items-center gap-2 rounded-full bg-bosque-50 px-4 text-[14px] font-semibold text-bosque-800 transition-colors hover:bg-bosque-100"
                      title={`${hito.name} de la obra ${obra.folio}`}
                    >
                      {hito.codigo}
                      <span className="font-normal">obra</span>
                    </button>
                  ))}
                  {pending.slice(0, 5).map((item) => (
                    <button
                      key={item.entrega.id}
                      type="button"
                      onClick={() => {
                        setCode(item.entrega.code ?? "");
                        lookup(item.entrega.code ?? "");
                      }}
                      className="num inline-flex h-10 items-center rounded-full bg-piedra px-4 text-[14px] font-semibold text-tinta transition-colors hover:bg-linea"
                      title={`${item.asignacion.title}, entrega ${item.entrega.n}`}
                    >
                      {item.entrega.code}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </form>
        ) : null}

        {pago && (step === "entrega" || step === "menos") ? (
          <div>
            <button type="button" onClick={restart} className="inline-flex items-center gap-1.5 text-[14px] font-medium text-niebla hover:text-tinta">
              <ArrowLeft className="size-4" aria-hidden /> Otro código
            </button>
            <p className="mt-6 text-[15px] text-niebla">
              Entrega para {pago.municipio?.name ?? "tu comunidad"}, {pago.entrega.folio}
            </p>
            <p className="num mt-2 font-display text-[44px] leading-none font-semibold tracking-[-0.04em] text-tinta">{number(pago.entrega.qty)}</p>
            <p className="mt-1 text-[18px] font-medium text-tinta">{pago.asignacion.unit}</p>
            <dl className="mt-6 space-y-2 border-t border-linea pt-5 text-[15px]">
              <div className="flex justify-between gap-4">
                <dt className="text-niebla">Qué es</dt>
                <dd className="text-right text-tinta">{pago.asignacion.item}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-niebla">Lo entrega</dt>
                <dd className="text-right text-tinta">{pago.provider?.name}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-niebla">Lo compró</dt>
                <dd className="text-right text-tinta">{pago.buyer}</dd>
              </div>
            </dl>

            {pago.entrega.received && step === "entrega" ? (
              <div className="mt-7 rounded-2xl bg-piedra p-5">
                <p className="text-[16px] font-semibold text-tinta">Esta entrega ya se confirmó</p>
                <p className="mt-1 text-[15px] text-niebla">
                  El {dateLong(pago.entrega.received.date)}, {pago.entrega.received.by.charAt(0).toLowerCase() + pago.entrega.received.by.slice(1)} dijo que
                  llegaron {number(pago.entrega.received.qty)}.
                </p>
                <Link href={`/emergencias/${pago.emergencia}/pagos/${pago.entrega.folio}`} className={`${button({ variant: "secondary", size: "sm" })} mt-4`}>
                  Ver el pago
                </Link>
              </div>
            ) : step === "entrega" ? (
              <div className="mt-8">
                <p className="font-display text-[22px] font-semibold tracking-[-0.02em] text-tinta">¿Llegaron las {number(pago.entrega.qty)}?</p>
                <div className="mt-5 grid gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      confirmarRecibido(pago, pago.entrega.qty);
                      setStep("hecho");
                    }}
                    className={`${button({ variant: "go", size: "lg" })} w-full`}
                  >
                    <Check className="size-5" aria-hidden />
                    Sí, llegó todo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setStep("menos");
                    }}
                    className={`${button({ variant: "secondary", size: "lg" })} w-full`}
                  >
                    No, llegó menos
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={submitLess} noValidate className="mt-8">
                <label htmlFor="cantidad" className={fieldLabel}>
                  ¿Cuántos llegaron?
                </label>
                <input
                  id="cantidad"
                  inputMode="numeric"
                  value={qty}
                  aria-invalid={error ? true : undefined}
                  onChange={(event) => {
                    setQty(event.target.value.replace(/\D/g, ""));
                    setError("");
                  }}
                  placeholder={`Menos de ${number(pago.entrega.qty)}`}
                  className={`${field} num`}
                />
                <label htmlFor="nota" className={`${fieldLabel} mt-5`}>
                  ¿Qué pasó? <span className="font-normal text-niebla">(opcional)</span>
                </label>
                <textarea
                  id="nota"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  rows={3}
                  placeholder="Por ejemplo: llegaron cajas rotas, o faltó un viaje de la lancha"
                  className={`${field} h-auto py-3`}
                />
                {error ? <p className="mt-3 text-[14.5px] text-alerta">{error}</p> : null}
                <button type="submit" disabled={!qty} className={`${button({ size: "lg" })} mt-6 w-full`}>
                  Enviar lo que llegó
                </button>
                <button type="button" onClick={() => setStep("entrega")} className={`${button({ variant: "ghost" })} mt-2 w-full`}>
                  Volver
                </button>
              </form>
            )}
          </div>
        ) : null}

        {pago && step === "hecho" ? <Resultado pago={pago} onAgain={restart} /> : null}

        {parte && (step === "parte" || step === "parte-no" || step === "parte-hecho") ? (
          <ParteObra
            parte={parte}
            step={step}
            onVolver={restart}
            onNo={() => setStep("parte-no")}
            onSi={() => setStep("parte")}
            onConfirmar={(estado, nota) => {
              setParteId({ obra: parte.obra.id, hito: parte.hito.id });
              // Si la parte ya no esperaba a la junta (se confirmó en otra pestaña), se muestra que ya se confirmó
              setStep(confirmarJunta(parte.obra, parte.hito.id, estado, nota) ? "parte-hecho" : "parte");
            }}
          />
        ) : null}
      </div>
    </div>
  );
}

function Resultado({ pago, onAgain }: { pago: Pago; onAgain: () => void }) {
  const recibido = pago.keys.recibido.state;
  const paid = pago.phase === "pagada";
  // Con las tres llaves giradas, la plataforma revisa la factura otra vez antes de girar (src/lib/giros).
  const { giros } = useGiros(pago.emergencia);
  const giro = giros.find((item) => item.entrega === pago.entrega.id);
  const allTurned = KEYS.every((key) => pago.keys[key.id].state === "girada");
  const revisando = allTurned && !paid && !giro;
  const retenido = !paid && recibido === "girada" && (giro?.state === "retenido" || giro?.state === "rechazado");
  const title = paid
    ? "Se giró el pago"
    : revisando
      ? "Giraron las tres llaves"
      : retenido
        ? "El giro quedó retenido"
        : recibido === "frenada"
          ? "El pago quedó frenado"
          : "Tu confirmación quedó registrada";
  const text = paid
    ? `Con tu confirmación giraron las tres llaves: ${giro?.payee.name ?? pago.provider?.name ?? "el proveedor"} recibe ${money(giro?.amount ?? pago.entrega.amount)}.`
    : revisando
      ? "La plataforma revisa la factura en la DIAN antes de girar."
      : retenido
        ? `Tu confirmación quedó. Antes de girar se encontró algo: ${giro?.reason ?? "lo revisa una persona"}. Coordinación lo decide y la plata sigue en la caja.`
        : recibido === "frenada"
          ? "Coordinación revisa lo que reportaste antes de pagar. La plata sigue en la caja."
          : "El pago sale cuando las otras llaves giren. Ya no depende de ti.";
  return (
    <div>
      <StateIcon state={paid ? "girada" : recibido === "frenada" || retenido ? "frenada" : "espera"} className="size-12" />
      <p className="mt-5 font-display text-[30px] leading-tight font-semibold tracking-[-0.03em] text-tinta">{title}</p>
      <p className="mt-3 text-[16px] leading-relaxed text-niebla">{text}</p>
      <div className="mt-7 border-t border-linea pt-6">
        <KeyRow keys={pago.keys} />
      </div>
      <div className="mt-8 grid gap-3">
        <Link href={`/emergencias/${pago.emergencia}/pagos/${pago.entrega.folio}`} className={`${button({ size: "lg" })} w-full`}>
          Ver el pago {pago.entrega.folio}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
        <button type="button" onClick={onAgain} className={`${button({ variant: "ghost" })} w-full`}>
          Confirmar otra entrega
        </button>
      </div>
    </div>
  );
}

/** Lo mínimo que la junta tiene que escribir cuando dice que no coincide. */
const MIN_NOTA = 10;

/** La junta confirma con su código que ve hecha una parte de una obra de su barrio, o dice que no coincide. */
function ParteObra({
  parte,
  step,
  onVolver,
  onNo,
  onSi,
  onConfirmar,
}: {
  parte: { obra: Obra; hito: HitoVista };
  step: "parte" | "parte-no" | "parte-hecho";
  onVolver: () => void;
  onNo: () => void;
  onSi: () => void;
  onConfirmar: (estado: Junta["estado"], nota?: string) => void;
}) {
  const { obra, hito } = parte;
  const [nota, setNota] = useState("");
  const cantidad = `${number(hito.qty)} ${hito.qty === 1 && hito.unitOne ? hito.unitOne : hito.unit}`;

  if (step === "parte-hecho") {
    const si = hito.junta?.estado === "confirmado";
    return (
      <div>
        <StateIcon state={si ? "girada" : "frenada"} className="size-12" />
        <p className="mt-5 font-display text-[30px] leading-tight font-semibold tracking-[-0.03em] text-tinta">{si ? "Giraste la llave de Recibido" : "Quedó anotado que no coincide"}</p>
        <p className="mt-3 text-[16px] leading-relaxed text-niebla">
          {si
            ? `Tu confirmación quedó en la bitácora de la obra. La interventoría ya puede aprobar el acta parcial de «${hito.name}» por ${money(hito.valor)}; el giro sale cuando ${obra.contratistaName} presente una factura igual al acta.`
            : `Tu respuesta quedó en la bitácora de la obra y la ve la interventoría. No hay acta ni giro de «${hito.name}» hasta que la junta confirme.`}
        </p>
        <div className="mt-8 grid gap-3">
          <Link href={`/emergencias/${obra.emergencia}/obra`} className={`${button({ size: "lg" })} w-full`}>
            Ver la obra {obra.folio}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
          <button type="button" onClick={onVolver} className={`${button({ variant: "ghost" })} w-full`}>
            Confirmar otra cosa
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <button type="button" onClick={onVolver} className="inline-flex items-center gap-1.5 text-[14px] font-medium text-niebla hover:text-tinta">
        <ArrowLeft className="size-4" aria-hidden /> Otro código
      </button>
      <p className="mt-6 text-[15px] text-niebla">
        Obra en {obra.municipio}, {obra.folio}
      </p>
      <p className="mt-2 font-display text-[40px] leading-none font-semibold tracking-[-0.04em] text-tinta">{hito.name}</p>
      <p className="mt-2 text-[18px] font-medium text-tinta">{cantidad}, confirmadas por la interventoría</p>
      <dl className="mt-6 space-y-2 border-t border-linea pt-5 text-[15px]">
        <div className="flex justify-between gap-4">
          <dt className="text-niebla">Qué obra</dt>
          <dd className="text-right text-tinta">{obra.title}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-niebla">La construye</dt>
          <dd className="text-right text-tinta">{obra.contratistaName}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-niebla">La paga</dt>
          <dd className="text-right text-tinta">{obra.contratante}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-niebla">Vale esta parte</dt>
          <dd className="num text-right text-tinta">{money(hito.valor)}</dd>
        </div>
      </dl>

      {hito.estado !== "por-junta" ? (
        <div className="mt-7 rounded-2xl bg-piedra p-5">
          <p className="text-[16px] font-semibold text-tinta">Esta parte ya se confirmó</p>
          <p className="mt-1 text-[15px] text-niebla">
            {hito.junta ? `El ${dateLong(hito.junta.fecha)} la junta confirmó que «${hito.name}» está hecha.` : `«${hito.name}» ya no espera a la junta.`}
          </p>
          <Link href={`/emergencias/${obra.emergencia}/obra`} className={`${button({ variant: "secondary", size: "sm" })} mt-4`}>
            Ver la obra
          </Link>
        </div>
      ) : null}

      {hito.estado === "por-junta" && hito.junta?.estado === "no-coincide" ? (
        <p className="mt-6 rounded-2xl bg-maiz-50 px-5 py-4 text-[15px] leading-snug text-tinta">
          La junta ya dijo que no coincide{hito.junta.nota ? `: «${hito.junta.nota}»` : ""}. Si ya se arregló, confírmalo.
        </p>
      ) : null}

      {hito.estado !== "por-junta" ? null : step === "parte" ? (
        <div className="mt-8">
          <p className="font-display text-[22px] font-semibold tracking-[-0.02em] text-tinta">¿La ves hecha?</p>
          <p className="mt-1 text-[15px] text-niebla">Desde la calle o entrando a la obra: ¿están las {cantidad}?</p>
          <div className="mt-5 grid gap-3">
            <button type="button" onClick={() => onConfirmar("confirmado")} className={`${button({ variant: "go", size: "lg" })} w-full`}>
              <Check className="size-5" aria-hidden />
              Sí, está hecha
            </button>
            <button type="button" onClick={onNo} className={`${button({ variant: "secondary", size: "lg" })} w-full`}>
              No coincide con lo que veo
            </button>
          </div>
        </div>
      ) : (
        <form
          noValidate
          className="mt-8"
          onSubmit={(event) => {
            event.preventDefault();
            if (nota.trim().length >= MIN_NOTA) onConfirmar("no-coincide", nota.trim());
          }}
        >
          <label htmlFor="nota-obra" className={fieldLabel}>
            ¿Qué ves?
          </label>
          <textarea
            id="nota-obra"
            value={nota}
            onChange={(event) => setNota(event.target.value)}
            rows={3}
            placeholder="Por ejemplo: desde la calle se ven diez zapatas, no catorce"
            className={`${field} h-auto py-3`}
          />
          <button type="submit" disabled={nota.trim().length < MIN_NOTA} className={`${button({ size: "lg" })} mt-6 w-full`}>
            Enviar lo que ves
          </button>
          <button type="button" onClick={onSi} className={`${button({ variant: "ghost" })} mt-2 w-full`}>
            Volver
          </button>
        </form>
      )}
    </div>
  );
}
