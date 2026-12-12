"use client";

import { Check } from "lucide-react";

export const STEPS = ["Empresa", "Documentos", "Validación", "Resultado"];

/** Los cuatro pasos con su barra. Se puede volver a un paso ya visitado; hacia adelante se avanza con el botón. */
export function Stepper({ current, furthest, onGo }: { current: number; furthest: number; onGo: (step: number) => void }) {
  return (
    <nav aria-label="Pasos de la inscripción" className="border-b border-linea px-5 pt-5 pb-5 sm:px-8 lg:px-10">
      <div aria-hidden className="h-1 overflow-hidden rounded-full bg-papel">
        <div
          className="h-full origin-left rounded-full bg-bosque-700 transition-transform duration-700 ease-salida"
          style={{ transform: `scaleX(${(current + 1) / STEPS.length})` }}
        />
      </div>
      <ol className="mt-4 grid grid-cols-4 gap-2">
        {STEPS.map((label, index) => {
          const done = index < current;
          const active = index === current;
          const reachable = index <= furthest && !active;
          const content = (
            <>
              <span
                className={`num grid size-7 shrink-0 place-items-center rounded-full text-[12.5px] font-semibold transition-colors duration-300 ${
                  done
                    ? "bg-bosque-700 text-white"
                    : active
                      ? "bg-maiz-400 text-bosque-950"
                      : "bg-papel text-niebla ring-1 ring-linea ring-inset"
                }`}
              >
                {done ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : index + 1}
              </span>
              <span className={`hidden text-[14px] sm:block ${active ? "font-semibold text-tinta" : done ? "font-medium text-tinta/80" : "text-niebla"}`}>
                {label}
              </span>
              <span className="sr-only sm:hidden">{label}</span>
              {done ? <span className="sr-only">, listo</span> : null}
            </>
          );
          return (
            <li key={label} aria-current={active ? "step" : undefined}>
              {reachable ? (
                <button
                  type="button"
                  onClick={() => onGo(index)}
                  className="-m-2 flex items-center gap-2.5 rounded-full p-2 pr-3.5 text-left transition-colors hover:bg-papel"
                >
                  {content}
                </button>
              ) : (
                <span className="flex items-center gap-2.5">{content}</span>
              )}
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-[13px] font-medium text-tinta sm:hidden">
        Paso {current + 1} de {STEPS.length}: {STEPS[current]}
      </p>
    </nav>
  );
}
