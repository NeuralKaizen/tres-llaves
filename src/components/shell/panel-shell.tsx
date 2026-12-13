"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";

import { KeyMark } from "@/components/base/llaves";
import { SubTabs, Tabs } from "@/components/base/tabs";
import { ACCOUNTS, ROLES, type Account, type Role } from "@/lib/cuentas";
import { EMERGENCIAS, type Emergencia, type EmergenciaId } from "@/lib/datos";
import { setEmergencia } from "@/lib/demo";
import { menuDe, pestanaDe } from "@/lib/menus";
import { useSession, useVista } from "@/lib/flujos";
import { button, container, lead, pageTitle } from "@/lib/ui";
import type { Vista } from "@/lib/vista";

import { Cuenta } from "./cuenta";
import { EmergenciaPicker } from "./emergencia-band";
import { anotarVuelta } from "./volver";

export interface PanelContextValue {
  account: Account;
  /** El NIT del proveedor que entró, si es un proveedor ya inscrito. */
  nit: string | undefined;
  emergencia: Emergencia;
  view: Vista;
}

const PanelContext = createContext<PanelContextValue | null>(null);

/** Quién entró, en qué emergencia está y la vista en vivo de esa emergencia. Solo dentro de un panel. */
export function usePanel(): PanelContextValue {
  const value = useContext(PanelContext);
  if (!value) throw new Error("usePanel solo funciona dentro de <PanelShell>");
  return value;
}

const noop = () => () => {};
/** Verdadero solo en el navegador, después de hidratar: evita mostrar "Entra" un instante a quien ya entró. */
export const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);

function Inner({ account, nit, emergenciaId, children }: { account: Account; nit: string | undefined; emergenciaId: EmergenciaId; children: ReactNode }) {
  const view = useVista(emergenciaId);
  // El menú sale de la cuenta: qué papel tiene y qué tiene hoy en esta emergencia.
  const tabs = menuDe(account, nit, view);
  // Dónde está, para poder volver aquí desde una página pública (el detalle de un pago, la obra, el territorio).
  const pathname = usePathname();
  const pestana = pestanaDe(tabs, pathname)?.label;
  useEffect(() => {
    if (!pestana) return;
    const anotar = () => anotarVuelta({ cuenta: account.id, href: `${window.location.pathname}${window.location.search}`, label: pestana });
    anotar();
    // Al hacer clic se anota otra vez, antes de salir: así la vuelta trae el filtro que estaba puesto.
    document.addEventListener("click", anotar, true);
    return () => document.removeEventListener("click", anotar, true);
  }, [account.id, pathname, pestana]);
  const options = EMERGENCIAS.filter((emergencia) => account.emergencias.includes(emergencia.id));
  return (
    <PanelContext.Provider value={{ account, nit, emergencia: view.emergencia, view }}>
      <header className="sticky top-0 z-40 bg-noche text-white">
        <div className={`${container} flex h-[72px] items-center gap-2 sm:gap-4`}>
          <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="Tres Llaves, inicio">
            <KeyMark className="size-9" light />
          </Link>
          <span aria-hidden className="hidden h-7 w-px shrink-0 bg-white/15 sm:block" />
          {/* En el celular el nombre de la emergencia se corta con puntos suspensivos en vez de partirse en cuatro renglones */}
          <div className="flex min-w-0 flex-1">
            <EmergenciaPicker dark current={view.emergencia} options={options} onPick={(next) => setEmergencia(next.id)} />
          </div>
          <Link href={`/emergencias/${view.emergencia.id}`} className="hidden shrink-0 text-[14px] font-medium text-white/65 transition-colors hover:text-white md:block">
            Ver la página pública
          </Link>
          <Cuenta dark />
        </div>
        <div className={`${container} pb-3`}>
          <Tabs items={tabs} dark />
        </div>
      </header>
      <main className={`${container} pb-24`}>
        <SubTabs items={tabs} className="pt-8" />
        {children}
      </main>
    </PanelContext.Provider>
  );
}

/**
 * El marco de los paneles con cuenta: barra oscura (así se nota que entraste), la emergencia que estás viendo,
 * las secciones del panel y tu cuenta. Si nadie entró, o entró con otro papel, invita a entrar.
 */
export function PanelShell({ role, children }: { role: Role; children: ReactNode }) {
  const hydrated = useHydrated();
  const { account, nit, demo } = useSession();

  if (!hydrated) return <div className="min-h-svh bg-papel" />;

  if (!account || account.role !== role) {
    const examples = ACCOUNTS.filter((item) => item.role === role && !item.firma);
    return (
      <div className="min-h-svh bg-papel">
        <header className="bg-noche text-white">
          <div className={`${container} flex h-[72px] items-center justify-between`}>
            <Link href="/" className="flex items-center gap-2.5">
              <KeyMark className="size-9" light />
              <span className="font-display text-[19px] font-semibold tracking-[-0.03em]">Tres Llaves</span>
            </Link>
            <Cuenta dark />
          </div>
        </header>
        <main className={`${container} py-24`}>
          <h1 className={pageTitle}>Esta parte es para {ROLES[role].name.toLowerCase()}</h1>
          <p className={`mt-5 max-w-[36rem] ${lead}`}>
            {account ? `Entraste como ${account.name}. ` : ""}Entra con una cuenta de {ROLES[role].name.toLowerCase()} para verla. Estas son las de
            ejemplo de la demo.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            {examples.map((example) => (
              <Link key={example.id} href={`/entrar?cuenta=${example.id}`} className={button({ variant: "secondary" })}>
                {example.name}
              </Link>
            ))}
            <Link href="/entrar" className={button({ variant: "ghost" })}>
              Ver todas las cuentas
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const emergenciaId = account.emergencias.includes(demo.emergencia) ? demo.emergencia : account.emergencias[0];

  return (
    <div className="min-h-svh bg-papel">
      <Inner account={account} nit={nit} emergenciaId={emergenciaId}>
        {children}
      </Inner>
    </div>
  );
}
