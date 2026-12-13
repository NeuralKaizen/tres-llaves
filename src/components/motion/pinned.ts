"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

/**
 * Escritorio y movimiento permitido: solo entonces una sección se queda fija y se recorre con el scroll. También pide
 * un alto mínimo: en una ventana más baja lo fijo no cabe y se muestra la versión que corre normal.
 */
export function usePinned() {
  const reduce = useReducedMotion();
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px) and (min-height: 680px)");
    const update = () => setWide(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return wide && !reduce;
}
