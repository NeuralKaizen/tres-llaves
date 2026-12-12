"use client";

import { CircleAlert } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import { eyebrow } from "@/lib/ui";

/**
 * Título de cada paso. Al avanzar o volver, el foco pasa a este título para que el lector de pantalla diga en qué
 * paso está; en la primera carga el foco no se mueve.
 */
export function StepHeading({ step, focus, title, children }: { step: number; focus: boolean; title: ReactNode; children?: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focus) ref.current?.focus({ preventScroll: true });
  }, [focus]);

  return (
    <div>
      <p className={eyebrow}>Paso {step} de 4</p>
      <h2
        ref={ref}
        tabIndex={-1}
        className="mt-2 font-display text-[clamp(1.6rem,2.6vw,2.1rem)] leading-[1.08] font-semibold tracking-[-0.03em] text-tinta outline-none"
      >
        {title}
      </h2>
      {children ? <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-niebla">{children}</p> : null}
    </div>
  );
}

export function FieldError({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-2 flex items-start gap-1.5 text-[13.5px] leading-snug text-alerta">
      <CircleAlert className="mt-px size-4 shrink-0" aria-hidden />
      {children}
    </p>
  );
}

export function GroupLabel({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <p id={id} className="text-[14px] font-semibold text-tinta">
      {children}
    </p>
  );
}
