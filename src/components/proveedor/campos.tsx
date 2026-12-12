"use client";

import type { ReactNode } from "react";

import { number } from "@/lib/llaves";
import { field, fieldLabel } from "@/lib/ui";

/** Un campo con su etiqueta y, debajo, una pista o lo que falta. */
export function Campo({ id, label, hint, error, children }: { id: string; label: string; hint?: ReactNode; error?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className={fieldLabel}>
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-2 text-[13.5px] text-alerta">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-2 text-[13.5px] text-niebla">{hint}</p>
      ) : null}
    </div>
  );
}

/** Solo los dígitos de lo que se escribe. */
export const soloDigitos = (value: string) => value.replace(/\D/g, "");

/** Un número que se escribe con puntos de miles; guarda solo los dígitos. `prefix` para "$". */
export function NumeroInput({
  id,
  value,
  onChange,
  prefix,
  suffix,
  invalid = false,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (digits: string) => void;
  prefix?: string;
  suffix?: string;
  invalid?: boolean;
  placeholder?: string;
}) {
  return (
    <div className="relative">
      {prefix ? <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[15px] text-niebla">{prefix}</span> : null}
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        value={value ? number(Number(value)) : ""}
        onChange={(event) => onChange(soloDigitos(event.target.value).slice(0, 12))}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? `${id}-error` : undefined}
        placeholder={placeholder}
        className={`${field} num ${prefix ? "pl-8" : ""} ${suffix ? "pr-20" : ""}`}
      />
      {suffix ? <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[14px] text-niebla">{suffix}</span> : null}
    </div>
  );
}
