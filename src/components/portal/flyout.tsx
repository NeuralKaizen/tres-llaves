"use client";

import { useEffect, useRef, useState } from "react";

/** Un panel que se abre al lado de un botón y se cierra con un clic afuera o con Escape. */
export function useFlyout<T extends HTMLElement = HTMLDivElement>() {
  const [open, setOpen] = useState(false);
  const ref = useRef<T>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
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

  return { open, setOpen, toggle: () => setOpen((value) => !value), close: () => setOpen(false), ref };
}

/** La superficie oscura de los paneles que salen de la barra. */
export const flyoutSurface = "rounded-[22px] bg-noche p-2 text-white shadow-[0_24px_60px_-20px_rgba(15,21,19,0.55)] ring-1 ring-white/8";
