"use client";

// Lista y detalle. En pantallas anchas la lista va a la izquierda y el detalle queda fijo a la derecha, siempre
// con algo abierto: el folio que elegiste o, si no has elegido, el primero de la lista. En pantallas angostas el
// detalle se abre encima solo cuando eliges una fila.

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import type { Pago } from "@/lib/vista";

import { AccionFolio } from "./acciones-folio";
import { ColumnaFolio, FolioDetalle, FolioEncima, FolioFijo, useFolio } from "./folio";
import { Tile, tarjetaAlta } from "./piezas";
import { useAncho } from "./shell";

/** El folio que se ve: el de la URL o, en pantallas anchas, el primero de la lista. */
export function useFolioActual(porDefecto: string | undefined): string | null {
  const { folio } = useFolio();
  const ancho = useAncho();
  return folio ?? (ancho ? (porDefecto ?? null) : null);
}

/** La columna de la derecha cuando no hay nada abierto. */
export function SinDetalle({ icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <div className="px-7 py-10">
      <Tile icon={icon} className="size-11" />
      <p className="mt-5 text-[16px] font-semibold text-tinta">{title}</p>
      {children ? <p className="mt-1.5 max-w-[34ch] text-[14.5px] leading-relaxed text-niebla">{children}</p> : null}
    </div>
  );
}

/** Dos columnas: la lista y, al lado, cualquier detalle. Abajo de 1280 px el detalle va debajo. */
export function Dividido({ detalle, children }: { detalle: ReactNode; children: ReactNode }) {
  const ancho = useAncho();
  if (!ancho) {
    return (
      <div className="space-y-5">
        {children}
        {detalle ? <div className={tarjetaAlta}>{detalle}</div> : null}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(440px,520px)] items-start gap-5">
      <div className="min-w-0 space-y-5">{children}</div>
      <FolioFijo>{detalle}</FolioFijo>
    </div>
  );
}

/** La lista con el folio de un pago al lado. */
export function ConFolio({ pagos, actual, vacio, children }: { pagos: Pago[]; actual: string | null; vacio: ReactNode; children: ReactNode }) {
  const ancho = useAncho();
  const pago = actual ? pagos.find((item) => item.entrega.folio === actual) : undefined;

  if (!ancho) {
    return (
      <>
        <div className="space-y-5">{children}</div>
        <FolioEncima pago={pago} accion={pago ? <AccionFolio key={pago.entrega.id} pago={pago} /> : undefined} />
      </>
    );
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(420px,480px)] items-start gap-5">
      <div className="min-w-0 space-y-5">{children}</div>
      <ColumnaFolio>{pago ? <FolioDetalle key={pago.entrega.id} pago={pago} accion={<AccionFolio pago={pago} />} /> : <div className={tarjetaAlta}>{vacio}</div>}</ColumnaFolio>
    </div>
  );
}
