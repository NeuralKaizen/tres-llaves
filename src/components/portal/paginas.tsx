"use client";

// Las páginas que comparten todos los papeles: Pagos y Configuración (en equipo.tsx).

import { ArrowRight, ReceiptText } from "lucide-react";
import Link from "next/link";
import { Suspense, useState } from "react";

import { pagosDe } from "@/lib/portal/modelo";
import { button } from "@/lib/ui";
import type { Pago } from "@/lib/vista";

import { Resumen, type Parte } from "./cifras";
import { ConFolio, SinDetalle, useFolioActual } from "./con-folio";
import { Configuracion } from "./equipo";
import { filtrar, ListaPagos, type Filtro } from "./pagos";
import { tarjeta } from "./piezas";
import { Encabezado, usePortal } from "./shell";

const LEAD = {
  ejecutor: "Cada entrega que compraste, con su orden, su factura y su recibido.",
  financiador: "Cada entrega que se compró con tu plata y en qué va.",
  proveedor: "Cada entrega que vendiste y en qué va su pago.",
} as const;

const TOTAL = { ejecutor: "Compraste", financiador: "Se compró con tu plata", proveedor: "Vendiste" } as const;

const pagosTexto = (n: number) => (n === 1 ? "Un pago" : `${n} pagos`);

function resumen(pagos: Pago[]): Parte[] {
  const vivos = pagos.filter((pago) => !pago.rejected);
  const de = (phase: Pago["phase"]) => vivos.filter((pago) => pago.phase === phase);
  const suma = (lista: Pago[]) => lista.reduce((total, pago) => total + pago.entrega.amount, 0);
  return [
    { label: "Girado", value: suma(de("pagada")), tone: "ok", sub: pagosTexto(de("pagada").length) },
    { label: "En espera", value: suma(de("espera")), tone: "espera", sub: pagosTexto(de("espera").length) },
    { label: "Frenado", value: suma(de("frenada")), tone: "alerta", sub: pagosTexto(de("frenada").length) },
  ];
}

function Pagos() {
  const { view, cuenta, nit } = usePortal();
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const pagos = pagosDe(view, cuenta, nit);
  const actual = useFolioActual(filtrar(pagos, filtro, cuenta)[0]?.entrega.folio);

  if (cuenta.rol === "proveedor" && !nit) {
    return (
      <>
        <Encabezado title="Pagos" />
        <div className={`${tarjeta} max-w-[40rem]`}>
          <SinDetalle icon={ReceiptText} title="Todavía no tienes pagos">
            Primero inscribe tu empresa y te postulas a una convocatoria. Cuando te elijan, cada entrega aparece aquí.
          </SinDetalle>
          <div className="px-7 pb-8">
            <Link href="/proveedor/empresa?siguiente=/portal/proveedor" className={button({ size: "sm" })}>
              Inscribir mi empresa
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      </>
    );
  }

  const partes = resumen(pagos);
  return (
    <>
      <Encabezado title="Pagos" lead={LEAD[cuenta.rol]} />
      <ConFolio pagos={pagos} actual={actual} vacio={<SinDetalle icon={ReceiptText} title="No hay pagos con este filtro" />}>
        <Resumen label={TOTAL[cuenta.rol]} value={partes.reduce((total, parte) => total + parte.value, 0)} partes={partes} />
        <ListaPagos pagos={pagos} quien={cuenta} filtro={filtro} onFiltro={setFiltro} actual={actual} />
      </ConFolio>
    </>
  );
}

export function PagosPage() {
  return (
    <Suspense>
      <Pagos />
    </Suspense>
  );
}
export function CuentaPage() {
  return <Configuracion />;
}
