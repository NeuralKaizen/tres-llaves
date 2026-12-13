"use client";

// El camino de vuelta. El detalle de un pago, la obra o el territorio son páginas públicas: quien llega a ellas
// desde su panel sale de él. Esta píldora lo devuelve a la pestaña en la que estaba, no al inicio del panel.

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";

import { PERFILES, perfilDe } from "@/lib/cuentas";
import { useSession } from "@/lib/flujos";

const KEY = "tres-llaves:volver";

interface Vuelta {
  cuenta: string;
  href: string;
  label: string;
}

/** Deja anotado dónde está la persona dentro de su panel. Lo llama el marco de los paneles en cada página. */
export function anotarVuelta(vuelta: Vuelta) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(vuelta));
  } catch {
    // Sin almacenamiento no hay vuelta: queda «Ir a mi panel» en el menú de la cuenta.
  }
}

const noop = () => () => {};
const leer = () => {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
};

/** En las páginas públicas, para quien viene de su panel: vuelve a donde estaba. */
export function VolverAlPanel() {
  const { account } = useSession();
  const raw = useSyncExternalStore(noop, leer, () => null);
  if (!account || !raw) return null;
  let vuelta: Vuelta;
  try {
    vuelta = JSON.parse(raw) as Vuelta;
  } catch {
    return null;
  }
  // Si entró con otra cuenta, esa pestaña ya no es suya.
  if (vuelta.cuenta !== account.id) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4">
      <Link
        href={vuelta.href}
        className="pointer-events-auto flex h-[52px] items-center gap-3 rounded-full bg-noche pr-6 pl-4 text-white shadow-[0_18px_40px_-18px_rgba(15,21,19,0.7)] ring-1 ring-white/10 transition-transform duration-200 hover:-translate-y-0.5"
      >
        <span className="grid size-8 place-items-center rounded-full bg-white/10">
          <ArrowLeft className="size-4" aria-hidden />
        </span>
        <span className="leading-tight">
          <span className="block text-[14.5px] font-semibold">Volver a {vuelta.label}</span>
          <span className="block text-[12.5px] text-white/60">Tu panel de {PERFILES[perfilDe(account)].name.toLowerCase()}</span>
        </span>
      </Link>
    </div>
  );
}
