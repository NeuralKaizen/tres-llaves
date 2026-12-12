"use client";

import { ArrowLeft, ArrowRight, LoaderCircle, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";

import { addProvider } from "@/lib/store";
import {
  draftOf,
  EMPTY_DRAFT,
  findExample,
  formatNit,
  isValidNit,
  outcomeFor,
  todayIso,
  type Draft,
  type Example,
} from "@/lib/proveedores";
import { button } from "@/lib/ui";

import { Sheet } from "./sheet";
import { StepChecks } from "./step-checks";
import { StepCompany, type CompanyErrors } from "./step-company";
import { StepDocuments, type DocKind, type Docs } from "./step-documents";
import { StepResult } from "./step-result";
import { Stepper } from "./stepper";

const CHECK_EVERY = 350;
const READ_FOR = 900;
const NO_DOCS: Docs = { camara: null, rut: null };

const noop = () => () => {};
/** La fecha de hoy solo se conoce en el navegador. */
const useToday = () => useSyncExternalStore(noop, todayIso, () => null);

type Errors = CompanyErrors & { docs?: string };

function validate(step: number, draft: Draft, docs: Docs): Errors {
  const errors: Errors = {};
  if (step === 0) {
    if (!draft.nit.trim()) errors.nit = "Escribe el NIT de la empresa.";
    else if (!isValidNit(draft.nit)) errors.nit = "Debe tener 9 dígitos y el de verificación, como 900.123.456-7.";
    if (!draft.name.trim()) errors.name = "Escribe la razón social como aparece en la cámara de comercio.";
    if (!draft.sells) errors.sells = "Elige qué vende. Si no está en la lista, elige «Otra cosa».";
    else if (draft.sells === "otro" && !draft.detail.trim()) errors.detail = "Cuenta en pocas palabras qué vende.";
  }
  if (step === 1) {
    if (!docs.camara || !docs.rut) errors.docs = "Sube los dos documentos para seguir, o usa los de ejemplo.";
    else if (!docs.camara.read || !docs.rut.read) errors.docs = "Espera un momento: todavía estamos leyendo los documentos.";
  }
  return errors;
}

export function Registration({ onShow }: { onShow: (nit: string) => void }) {
  const today = useToday();
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [docs, setDocs] = useState<Docs>(NO_DOCS);
  const [step, setStep] = useState(0);
  const [furthest, setFurthest] = useState(0);
  const [navigated, setNavigated] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [shown, setShown] = useState(0);
  const [saved, setSaved] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const checkTimer = useRef<number | null>(null);
  const readTimers = useRef(new Set<number>());

  useEffect(() => {
    const timers = readTimers.current;
    return () => {
      if (checkTimer.current) window.clearInterval(checkTimer.current);
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, []);

  const ready = today && isValidNit(draft.nit) && draft.name.trim() && draft.sells;
  const outcome = ready ? outcomeFor(draft, today) : null;
  const checks = outcome?.provider.checks ?? [];
  const checking = furthest >= 2 && checks.length > 0;
  const done = checking && shown >= checks.length;

  /** Si cambia algo de un paso ya validado, lo que venía después deja de valer. */
  function invalidate(from: number) {
    if (checkTimer.current) window.clearInterval(checkTimer.current);
    checkTimer.current = null;
    setFurthest((current) => Math.min(current, from));
    setShown(0);
    setSaved(false);
  }

  function change(patch: Partial<Draft>) {
    setDraft((current) => {
      const next = { ...current, ...patch };
      // Si escriben el NIT de un ejemplo, se llena el resto
      const example = patch.nit !== undefined ? findExample(patch.nit) : undefined;
      if (example && !current.name.trim()) return draftOf(example);
      return next;
    });
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(patch)) delete next[key as keyof Errors];
      if (patch.sells) delete next.detail;
      return next;
    });
    invalidate(0);
  }

  function pickExample(example: Example) {
    setDraft(draftOf(example));
    setErrors({});
    invalidate(0);
  }

  function readDoc(kind: DocKind, name: string) {
    setDocs((current) => ({ ...current, [kind]: { name, read: false } }));
    setErrors((current) => ({ ...current, docs: undefined }));
    invalidate(1);
    const timer = window.setTimeout(() => {
      readTimers.current.delete(timer);
      setDocs((current) => (current[kind]?.name === name ? { ...current, [kind]: { name, read: true } } : current));
    }, READ_FOR);
    readTimers.current.add(timer);
  }

  function sampleDocs() {
    if (!docs.camara) readDoc("camara", "camara-de-comercio.pdf");
    if (!docs.rut) readDoc("rut", "rut.pdf");
  }

  /** Lleva la tarjeta a la vista si quedó arriba, sin saltos si ya se ve. */
  function reveal() {
    const form = formRef.current;
    if (form && form.getBoundingClientRect().top < 72) form.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  function goTo(next: number) {
    setStep(next);
    setFurthest((current) => Math.max(current, next));
    setNavigated(true);
    setErrors({});
    reveal();
  }

  function runChecks(total: number) {
    if (checkTimer.current) window.clearInterval(checkTimer.current);
    checkTimer.current = null;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(total);
      return;
    }
    setShown(0);
    let count = 0;
    checkTimer.current = window.setInterval(() => {
      count += 1;
      setShown(count);
      if (count >= total && checkTimer.current) {
        window.clearInterval(checkTimer.current);
        checkTimer.current = null;
      }
    }, CHECK_EVERY);
  }

  function check(current: number) {
    const found = validate(current, draft, docs);
    setErrors(found);
    if (Object.keys(found).length === 0) return true;
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
    return false;
  }

  function save() {
    if (!outcome || saved) return;
    addProvider(outcome.provider);
    setSaved(true);
  }

  function restart() {
    invalidate(0);
    setDraft(EMPTY_DRAFT);
    setDocs(NO_DOCS);
    setFurthest(0);
    goTo(0);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 0 && check(0)) goTo(1);
    else if (step === 1 && check(1)) {
      // Pasar por la validación otra vez solo si algo cambió
      if (furthest < 2) runChecks(checks.length);
      goTo(2);
    } else if (step === 2 && done) goTo(3);
    else if (step === 3) save();
  }

  const status = outcome?.provider.status;
  const saveLabel = status === "revision" ? "Enviar a revisión" : status === "rechazado" ? "Registrar el rechazo" : "Guardar la inscripción";
  const arrow = <ArrowRight className="size-4 transition-transform duration-500 ease-salida group-hover:translate-x-0.5" aria-hidden />;

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_22.5rem] xl:gap-14">
      <form
        ref={formRef}
        onSubmit={onSubmit}
        noValidate
        aria-label="Inscribir un proveedor"
        className="min-w-0 scroll-mt-28 overflow-hidden rounded-[28px] bg-white ring-1 ring-linea"
      >
        <Stepper current={step} furthest={furthest} onGo={goTo} />

        <div key={step} className="animate-aparece px-5 py-7 sm:px-8 sm:py-9 lg:px-10">
          {step === 0 ? (
            <StepCompany
              draft={draft}
              errors={errors}
              focus={navigated}
              today={today}
              onChange={change}
              onExample={pickExample}
              onNitBlur={() => isValidNit(draft.nit) && setDraft((current) => ({ ...current, nit: formatNit(current.nit) }))}
            />
          ) : null}
          {step === 1 ? (
            <StepDocuments
              docs={docs}
              reading={outcome?.reading ?? null}
              name={draft.name.trim()}
              founded={outcome?.provider.founded ?? null}
              error={errors.docs}
              focus={navigated}
              onFile={readDoc}
              onSample={sampleDocs}
            />
          ) : null}
          {step === 2 && outcome ? (
            <StepChecks checks={checks} shown={shown} status={outcome.provider.status} focus={navigated} />
          ) : null}
          {step === 3 && outcome ? <StepResult outcome={outcome} saved={saved} focus={navigated} /> : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-linea bg-papel/50 px-5 py-4 sm:px-8 lg:px-10">
          {step > 0 && !saved ? (
            <button
              type="button"
              onClick={() => goTo(step - 1)}
              className="group -ml-4 inline-flex h-12 items-center gap-2 rounded-full px-4 text-[15px] font-semibold text-bosque-800 transition-colors duration-300 hover:bg-bosque-50"
            >
              <ArrowLeft className="size-4 transition-transform duration-500 ease-salida group-hover:-translate-x-0.5" aria-hidden />
              Atrás
            </button>
          ) : saved && outcome ? (
            <button type="button" onClick={() => onShow(outcome.provider.nit)} className={button({ variant: "secondary" })}>
              Ver en la lista
            </button>
          ) : (
            <span />
          )}

          {step === 0 ? (
            <button type="submit" className={button()}>
              Continuar con los documentos
              {arrow}
            </button>
          ) : null}
          {step === 1 ? (
            <button type="submit" className={button()}>
              Validar el proveedor
              {arrow}
            </button>
          ) : null}
          {step === 2 ? (
            <button type="submit" disabled={!done} aria-busy={!done} className={button()}>
              {done ? (
                <>
                  Ver el resultado
                  {arrow}
                </>
              ) : (
                <>
                  <LoaderCircle className="size-4 animate-spin" aria-hidden />
                  Revisando…
                </>
              )}
            </button>
          ) : null}
          {step === 3 && !saved ? (
            <button type="submit" className={button({ variant: status === "rechazado" ? "danger" : "accent" })}>
              {saveLabel}
            </button>
          ) : null}
          {step === 3 && saved ? (
            <button type="button" onClick={restart} className={button()}>
              <RotateCcw className="size-4" aria-hidden />
              Inscribir otro proveedor
            </button>
          ) : null}
        </div>
      </form>

      <aside aria-label="Ficha del proveedor" className="lg:sticky lg:top-24">
        <Sheet draft={draft} outcome={outcome} read={Boolean(docs.camara?.read)} checking={checking} done={done} saved={saved} today={today} />
      </aside>
    </div>
  );
}
