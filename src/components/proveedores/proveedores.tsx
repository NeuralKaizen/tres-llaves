"use client";

import { useEffect, useRef, useState } from "react";

import { anchorOf, ProviderList, type Filter } from "./provider-list";
import { Registration } from "./registration";

/** La inscripción arriba y la lista abajo; "Ver en la lista" lleva a la tarjeta recién guardada. */
export function Proveedores() {
  const [filter, setFilter] = useState<Filter>("todos");
  const [highlight, setHighlight] = useState<string | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  function show(nit: string) {
    setFilter("todos");
    setHighlight(nit);
    requestAnimationFrame(() => {
      const target = document.getElementById(anchorOf(nit));
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
      target?.focus({ preventScroll: true });
    });
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setHighlight(null), 2600);
  }

  return (
    <>
      <Registration onShow={show} />
      <ProviderList filter={filter} onFilter={setFilter} highlight={highlight} />
    </>
  );
}
