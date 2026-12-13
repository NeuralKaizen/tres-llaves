"use client";

// El marco del portal: el fondo papel de la portada, la barra blanca a un lado y, encima del fondo, las tarjetas
// de cada sección. El folio abierto es la capa de más arriba.

import { MotionConfig, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";

import { useHydrated } from "@/components/shell/panel-shell";
import { actorName, EMERGENCIAS } from "@/lib/datos";
import { useDemo } from "@/lib/demo";
import { useVista } from "@/lib/flujos";
import { findCuenta, PERFILES_PORTAL, perfilDe, type Cuenta, type Rol } from "@/lib/portal/cuentas";
import { convocatoriasDe, pagosDe, pendientesDe } from "@/lib/portal/modelo";
import type { Vista } from "@/lib/vista";

import { Barra } from "./barra";
import { EntrarPortal } from "./entrar";
import { cuentaDe, seccionesDe } from "./secciones";

export interface PortalValue {
  cuenta: Cuenta;
  /** El NIT del proveedor, si ya se inscribió. */
  nit: string | undefined;
  view: Vista;
  /** La emergencia se cerró: se ve todo y no se cambia nada. */
  cerrada: boolean;
}

const PortalContext = createContext<PortalValue | null>(null);

/** Para los paneles que traen su propia sesión: les pasa a los componentes del portal lo que necesitan. */
export const PortalProvider = PortalContext.Provider;

export function usePortal(): PortalValue {
  const value = useContext(PortalContext);
  if (!value) throw new Error("usePortal solo funciona dentro de <PortalShell>");
  return value;
}

/** Verdadero en pantallas de 1280 px o más: ahí la lista y el folio van lado a lado. */
const ANCHO = "(min-width: 1280px)";
const subscribe = (callback: () => void) => {
  const query = window.matchMedia(ANCHO);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
};
export const useAncho = () => useSyncExternalStore(subscribe, () => window.matchMedia(ANCHO).matches, () => true);

/** El título de una sección, sobre el papel, como los de la portada. A la derecha, lo que se hace desde ahí. */
export function Encabezado({ title, lead, actions }: { title: string; lead?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 pb-7">
      <div className="min-w-0">
        <h1 className="font-display text-[clamp(2.1rem,3.1vw,2.75rem)] leading-[1] font-semibold tracking-[-0.04em] text-tinta">{title}</h1>
        {lead ? <p className="mt-3 max-w-[40rem] text-[16.5px] leading-[1.5] text-niebla">{lead}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function Contenido({ cerrada, children }: { cerrada: boolean; children: ReactNode }) {
  const pathname = usePathname();
  return (
    <main className="min-h-svh px-4 pt-6 pb-28 sm:px-6 lg:pt-8 lg:pr-8 lg:pb-10 lg:pl-[292px]">
      <div className="mx-auto w-full max-w-[1320px]">
        {cerrada ? (
          <p className="mb-6 rounded-full bg-white px-5 py-2.5 text-[14px] text-niebla shadow-[0_1px_2px_rgba(23,33,31,0.05)]">Esta emergencia ya se cerró: puedes ver todo, pero nada se puede cambiar.</p>
        ) : null}
        <motion.div key={pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}>
          {children}
        </motion.div>
      </div>
    </main>
  );
}

function Dentro({ cuenta, nit, emergenciaId, children }: { cuenta: Cuenta; nit: string | undefined; emergenciaId: Cuenta["emergencias"][number]; children: ReactNode }) {
  const view = useVista(emergenciaId);
  const options = EMERGENCIAS.filter((emergencia) => cuenta.emergencias.includes(emergencia.id));
  const value = useMemo<PortalValue>(() => ({ cuenta, nit, view, cerrada: view.emergencia.status !== "activa" }), [cuenta, nit, view]);
  const conteos = useMemo(() => {
    const pagos = pagosDe(view, cuenta, nit);
    return {
      pendiente: pendientesDe(view, cuenta, nit).filter((item) => item.tuyo).length,
      pagos: pagos.length,
      proveedores: new Set(pagos.map((pago) => pago.asignacion.provider)).size,
      convocatorias: cuenta.rol === "ejecutor" ? convocatoriasDe(view, cuenta).length : 0,
    };
  }, [view, cuenta, nit]);
  const menu = seccionesDe(cuenta).map((seccion) => ({
    ...seccion,
    conteo: seccion.conteo ? conteos[seccion.conteo] : undefined,
    toca: seccion.conteo === "pendiente",
  }));
  const perfil = PERFILES_PORTAL[perfilDe(cuenta)];
  // El ordenador del gasto se nombra por su papel y debajo su entidad; los demás, al revés.
  const firma = cuenta.firma && cuenta.actor;
  const quien = { name: firma ? perfil.name : cuenta.name, papel: firma ? actorName(cuenta.actor ?? "") : perfil.name, llave: perfil.llave, llaveQue: perfil.llaveQue, config: cuentaDe(cuenta.rol), cambiar: "/portal", salida: "/portal" };
  return (
    <PortalContext.Provider value={value}>
      <Barra quien={quien} menu={menu} emergencia={view.emergencia} options={options} />
      <Contenido cerrada={value.cerrada}>{children}</Contenido>
    </PortalContext.Provider>
  );
}

/** El portal de un papel. Si nadie entró, o entró con otro papel, muestra las cuentas de ese papel. */
export function PortalShell({ rol, children }: { rol: Rol; children: ReactNode }) {
  const hydrated = useHydrated();
  const demo = useDemo();

  if (!hydrated) return <div className="min-h-svh bg-papel" />;

  const cuenta = findCuenta(demo.session?.account);
  if (!cuenta || cuenta.rol !== rol) {
    return (
      <div className="min-h-svh bg-papel">
        <EntrarPortal solo={rol} actual={cuenta} />
      </div>
    );
  }

  const nit = demo.session?.nit ?? cuenta.nit;
  const emergenciaId = cuenta.emergencias.includes(demo.emergencia) ? demo.emergencia : cuenta.emergencias[0];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-svh bg-papel">
        <Dentro cuenta={cuenta} nit={nit} emergenciaId={emergenciaId}>
          {children}
        </Dentro>
      </div>
    </MotionConfig>
  );
}
