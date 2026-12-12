"use client";

import { Package } from "lucide-react";

import { RUBRO_ICONS } from "@/components/rubro-icon";
import { capFor, money } from "@/lib/llaves";
import { dayOf, digitsOf, EXAMPLES, SELLS, type Draft, type Example } from "@/lib/proveedores";
import { dot, fieldBox } from "@/lib/ui";

import { FieldError, GroupLabel, StepHeading } from "./parts";

export type CompanyErrors = Partial<Record<"nit" | "name" | "sells" | "detail", string>>;

export function StepCompany({
  draft,
  errors,
  focus,
  today,
  onChange,
  onExample,
  onNitBlur,
}: {
  draft: Draft;
  errors: CompanyErrors;
  focus: boolean;
  today: string | null;
  onChange: (patch: Partial<Draft>) => void;
  onExample: (example: Example) => void;
  onNitBlur: () => void;
}) {
  const placeholder = SELLS.find((option) => option.id === draft.sells)?.placeholder ?? "Ej.: kits de agua y bidones de 20 L";
  // Cualquier empresa vieja que se inscriba hoy cae en el mismo escalón
  const todayCap = today ? capFor(today, "2000-01-01").cap : null;

  return (
    <div>
      <StepHeading step={1} focus={focus} title="¿Qué empresa quieres inscribir?">
        Con el NIT la buscamos en el registro mercantil y en la DIAN. La inscripción sigue abierta durante toda la
        emergencia.
      </StepHeading>

      {today && todayCap ? (
        <p className="mt-4 flex items-start gap-2 rounded-2xl bg-maiz-50 px-3.5 py-2 text-[13.5px] leading-snug text-maiz-800 sm:inline-flex sm:rounded-full sm:py-1.5">
          <span className={`${dot("warn")} mt-[0.45em]`} aria-hidden />
          <span>
            Hoy es el día {dayOf(today)} de la emergencia: quien se inscribe hoy queda con un tope de{" "}
            <span className="font-semibold whitespace-nowrap">{money(todayCap)}</span>
          </span>
        </p>
      ) : null}

      <div className="mt-7 rounded-[22px] bg-papel/70 p-4 ring-1 ring-linea ring-inset sm:p-5">
        <GroupLabel>¿Solo quieres ver cómo funciona? Prueba con un ejemplo</GroupLabel>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
          {EXAMPLES.map((example) => {
            const active = digitsOf(draft.nit) === digitsOf(example.provider.nit);
            return (
              <button
                key={example.provider.nit}
                type="button"
                aria-pressed={active}
                onClick={() => onExample(example)}
                className={`flex flex-col items-start rounded-2xl bg-white p-4 text-left transition-shadow duration-300 ${
                  active ? "ring-2 ring-bosque-700" : "ring-1 ring-linea ring-inset hover:ring-bosque-200"
                }`}
              >
                <span className="block text-[14.5px] leading-snug font-semibold text-tinta">
                  {example.provider.name.replace(/ S\.A\.S\.$/, "")}
                </span>
                <span className="mt-1.5 flex items-start gap-1.5 text-[13px] leading-snug text-niebla">
                  <span className={`${dot(example.tone)} mt-[0.45em]`} aria-hidden />
                  {example.hint}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-7 grid gap-5 sm:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
        <div>
          <label htmlFor="nit" className="text-[14px] font-semibold text-tinta">
            NIT
          </label>
          <input
            id="nit"
            name="nit"
            inputMode="numeric"
            autoComplete="off"
            spellCheck={false}
            placeholder="900.123.456-7"
            value={draft.nit}
            onChange={(event) => onChange({ nit: event.target.value })}
            onBlur={onNitBlur}
            aria-invalid={errors.nit ? true : undefined}
            aria-describedby={errors.nit ? "nit-error" : "nit-hint"}
            className={`${fieldBox} num mt-2 h-12`}
          />
          {errors.nit ? (
            <FieldError id="nit-error">{errors.nit}</FieldError>
          ) : (
            <p id="nit-hint" className="mt-2 text-[13px] text-niebla">
              Con el dígito de verificación
            </p>
          )}
        </div>
        <div>
          <label htmlFor="name" className="text-[14px] font-semibold text-tinta">
            Razón social
          </label>
          <input
            id="name"
            name="name"
            autoComplete="organization"
            placeholder="Como aparece en la cámara de comercio"
            value={draft.name}
            onChange={(event) => onChange({ name: event.target.value })}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? "name-error" : undefined}
            className={`${fieldBox} mt-2 h-12`}
          />
          <FieldError id="name-error">{errors.name}</FieldError>
        </div>
      </div>

      <fieldset className="mt-7" aria-describedby={errors.sells ? "sells-error" : undefined}>
        <legend className="text-[14px] font-semibold text-tinta">¿Qué vende?</legend>
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {SELLS.map((option) => {
            const Icon = option.id === "otro" ? Package : RUBRO_ICONS[option.id];
            return (
              <label
                key={option.id}
                className="flex cursor-pointer items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-linea transition-shadow duration-300 ring-inset hover:ring-bosque-200 has-checked:ring-2 has-checked:ring-bosque-700 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-maiz-400"
              >
                <input
                  type="radio"
                  name="sells"
                  value={option.id}
                  checked={draft.sells === option.id}
                  onChange={() => onChange({ sells: option.id })}
                  className="peer sr-only"
                />
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-bosque-50 text-bosque-800 transition-colors peer-checked:bg-bosque-800 peer-checked:text-maiz-400">
                  <Icon className="size-[18px]" strokeWidth={2} aria-hidden />
                </span>
                <span className="text-[14.5px] leading-tight font-medium text-tinta">{option.label}</span>
              </label>
            );
          })}
        </div>
        <FieldError id="sells-error">{errors.sells}</FieldError>
      </fieldset>

      <div className="mt-5">
        <label htmlFor="detail" className="text-[14px] font-semibold text-tinta">
          Descríbelo en pocas palabras{" "}
          {draft.sells !== "otro" ? <span className="font-normal text-niebla">(opcional)</span> : null}
        </label>
        <input
          id="detail"
          name="detail"
          autoComplete="off"
          placeholder={placeholder}
          value={draft.detail}
          onChange={(event) => onChange({ detail: event.target.value })}
          aria-invalid={errors.detail ? true : undefined}
          aria-describedby={errors.detail ? "detail-error" : undefined}
          className={`${fieldBox} mt-2 h-12`}
        />
        <FieldError id="detail-error">{errors.detail}</FieldError>
      </div>
    </div>
  );
}
