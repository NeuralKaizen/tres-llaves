"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** Un menú que se abre al hacer clic y se cierra al hacer clic afuera o con Escape. */
export function Menu({
  label,
  children,
  align = "left",
  className = "",
  buttonClassName = "",
}: {
  label: ReactNode;
  children: (close: () => void) => ReactNode;
  align?: "left" | "right";
  className?: string;
  buttonClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className={`relative ${className}`}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)} className={`inline-flex items-center gap-2 ${buttonClassName}`}>
        {label}
        <ChevronDown className={`size-4 shrink-0 opacity-60 transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open ? (
        <div
          className={`absolute top-[calc(100%+10px)] z-50 min-w-[18rem] overflow-hidden rounded-[20px] bg-white p-2 text-tinta shadow-[0_30px_80px_-30px_rgba(15,21,19,0.45),0_0_0_1px_rgba(23,33,31,0.06)] ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {children(() => setOpen(false))}
        </div>
      ) : null}
    </div>
  );
}

/** Una opción del menú. */
export function MenuItem({ children, onClick, active = false }: { children: ReactNode; onClick: () => void; active?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-start gap-3 rounded-[14px] px-3 py-2.5 text-left transition-colors ${active ? "bg-piedra" : "hover:bg-papel"}`}
    >
      {children}
    </button>
  );
}
