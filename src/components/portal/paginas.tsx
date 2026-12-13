"use client";

// Las páginas que comparten todos los papeles: Pagos y Configuración.

import { ArrowRight, LogOut, ReceiptText, Repeat2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useState } from "react";

import { signOut } from "@/lib/demo";
import { capFor, money } from "@/lib/llaves";
import { ROLES_PORTAL } from "@/lib/portal/cuentas";
import { pagosDe } from "@/lib/portal/modelo";
import { button } from "@/lib/ui";
import { providerRoom, type Pago } from "@/lib/vista";

import { Resumen, type Parte } from "./cifras";
import { ConFolio, SinDetalle, useFolioActual } from "./con-folio";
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
            <Link href="/portal/proveedor/cuenta" className={button({ size: "sm" })}>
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

function Dato({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[160px_1fr] gap-4 py-3.5">
      <dt className="text-[14.5px] text-niebla">{label}</dt>
      <dd className="text-[15px] text-tinta">{children}</dd>
    </div>
  );
}

export function CuentaPage() {
  const { view, cuenta, nit } = usePortal();
  const router = useRouter();
  const provider = nit ? view.providers.find((item) => item.nit === nit) : undefined;
  const room = provider ? providerRoom(provider, view) : undefined;

  return (
    <>
      <Encabezado title="Configuración" lead="Los datos de tu cuenta en la demo." />
      <dl className={`${tarjeta} max-w-[44rem] divide-y divide-linea px-6 py-2`}>
        <Dato label="Cuenta">{cuenta.name}</Dato>
        <Dato label="Papel">{ROLES_PORTAL[cuenta.rol].name}</Dato>
        <Dato label="Lo que haces">{ROLES_PORTAL[cuenta.rol].que}</Dato>
        {provider ? (
          <>
            <Dato label="NIT">
              <span className="num">{provider.nit}</span>
            </Dato>
            <Dato label="Tope en esta emergencia">
              {money(capFor(provider, view.emergencia.start).cap)}
              {room ? <span className="text-niebla">. Te quedan {money(room.room)}</span> : null}
            </Dato>
          </>
        ) : null}
        {cuenta.rol === "proveedor" && !nit ? <Dato label="Empresa">Todavía no está inscrita</Dato> : null}
      </dl>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link href="/portal" className={button({ variant: "primary", size: "sm" })}>
          <Repeat2 className="size-4" aria-hidden />
          Cambiar de cuenta
        </Link>
        <button
          type="button"
          onClick={() => {
            signOut();
            router.push("/portal");
          }}
          className={button({ variant: "secondary", size: "sm" })}
        >
          <LogOut className="size-4" aria-hidden />
          Salir
        </button>
      </div>
    </>
  );
}
