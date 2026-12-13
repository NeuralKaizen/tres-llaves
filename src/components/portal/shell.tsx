"use client";

// El marco del portal: el fondo papel de la portada, la barra blanca a un lado y, encima del fondo, las tarjetas
// de cada sección. El folio abierto es la capa de más arriba.

import { MotionConfig, motion } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";

import { useHydrated } from "@/components/shell/panel-shell";
import { EMERGENCIAS } from "@/lib/datos";
import { useDemo } from "@/lib/demo";
import { useVista } from "@/lib/flujos";
import { buscarPorCorreo, todos, type Usuario } from "@/lib/portal/acceso";
import { findCuenta, PERFILES_PORTAL, perfilDe, ROLES_PORTAL, type Cuenta, type Rol } from "@/lib/portal/cuentas";
import { convocatoriasDe, pagosDe, pendientesDe } from "@/lib/portal/modelo";
import { sameNit } from "@/lib/proveedor/inscripcion";
import type { Vista } from "@/lib/vista";

import { Barra } from "./barra";
import { obraEnElMenu } from "./menu-paneles";
import { cuentaDe, seccionesDe } from "./secciones";

export interface PortalValue {
  cuenta: Cuenta;
  /** La persona que entró. */
  usuario: Usuario;
  /** El NIT con que se registró la empresa, inscrita o no. */
  nitRegistrado: string | undefined;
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

function Dentro({
  cuenta,
  usuario,
  nitRegistrado,
  emergenciaId,
  children,
}: {
  cuenta: Cuenta;
  usuario: Usuario;
  nitRegistrado: string | undefined;
  emergenciaId: Cuenta["emergencias"][number];
  children: ReactNode;
}) {
  const view = useVista(emergenciaId);
  const options = EMERGENCIAS.filter((emergencia) => cuenta.emergencias.includes(emergencia.id));
  // Una empresa que se registró pero no se ha inscrito todavía no vende: el portal la trata como sin inscribir.
  const empresa = nitRegistrado ? view.providers.find((provider) => sameNit(provider.nit, nitRegistrado)) : undefined;
  const nit = empresa?.nit;
  const value = useMemo<PortalValue>(
    () => ({ cuenta, usuario, nitRegistrado, nit, view, cerrada: view.emergencia.status !== "activa" }),
    [cuenta, usuario, nitRegistrado, nit, view],
  );
  const conteos = useMemo(() => {
    const pagos = pagosDe(view, cuenta, nit);
    return {
      pendiente: pendientesDe(view, cuenta, nit).filter((item) => item.tuyo).length,
      pagos: pagos.length,
      proveedores: new Set(pagos.map((pago) => pago.asignacion.provider)).size,
      convocatorias: cuenta.rol === "ejecutor" ? convocatoriasDe(view, cuenta).length : 0,
    };
  }, [view, cuenta, nit]);
  const menu = [
    ...seccionesDe(cuenta).map((seccion) => ({
      ...seccion,
      conteo: seccion.conteo ? conteos[seccion.conteo] : undefined,
      toca: seccion.conteo === "pendiente",
    })),
    // La obra de la cuenta, si tiene: su seguimiento, su bitácora y su expediente.
    ...obraEnElMenu(cuenta.id, nit, view),
  ];
  const perfil = PERFILES_PORTAL[perfilDe(cuenta)];
  // La persona y, debajo, su papel. La entidad está en Configuración.
  const quien = {
    name: usuario.nombre,
    papel: perfil.name,
    llave: perfil.llave,
    llaveQue: perfil.llaveQue,
    config: cuentaDe(cuenta.rol),
    cambiar: "/portal",
    salida: "/portal",
  };
  return (
    <PortalContext.Provider value={value}>
      <Barra quien={quien} menu={menu} emergencia={view.emergencia} options={options} />
      <Contenido cerrada={value.cerrada}>{children}</Contenido>
    </PortalContext.Provider>
  );
}

/**
 * La persona de la sesión. Si la sesión viene de `/entrar` (los paneles), trae la cuenta pero no el correo: es la
 * persona de ejemplo de esa cuenta o, en una empresa, la que registró su NIT.
 */
function personaDe(usuarios: Usuario[], cuenta: Cuenta, correo: string | undefined, nit: string | undefined): Usuario {
  return (
    buscarPorCorreo(usuarios, correo) ??
    usuarios.find((usuario) => usuario.cuenta === cuenta.id && (!nit || (usuario.nit && sameNit(usuario.nit, nit)))) ?? {
      correo: "",
      nombre: cuenta.name,
      cuenta: cuenta.id,
      ...(nit ? { nit } : {}),
      desde: "",
    }
  );
}

/**
 * El portal de un papel. Sin sesión, manda a entrar y vuelve aquí; con la sesión de otro papel, manda a la portada
 * del portal de esa persona.
 */
export function PortalShell({ rol, children }: { rol: Rol; children: ReactNode }) {
  const hydrated = useHydrated();
  const demo = useDemo();
  const router = useRouter();
  const pathname = usePathname();
  const cuenta = findCuenta(demo.session?.account);
  const destino = !hydrated ? null : !cuenta ? `/portal?siguiente=${encodeURIComponent(pathname)}` : cuenta.rol !== rol ? ROLES_PORTAL[cuenta.rol].home : null;

  useEffect(() => {
    if (destino) router.replace(destino);
  }, [destino, router]);

  if (!hydrated || !cuenta || destino) return <div className="min-h-svh bg-papel" />;

  const nitRegistrado = demo.session?.nit ?? cuenta.nit;
  const usuario = personaDe(todos(demo.usuarios), cuenta, demo.session?.usuario, nitRegistrado);
  const emergenciaId = cuenta.emergencias.includes(demo.emergencia) ? demo.emergencia : cuenta.emergencias[0];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-svh bg-papel">
        <Dentro cuenta={cuenta} usuario={usuario} nitRegistrado={nitRegistrado} emergenciaId={emergenciaId}>
          {children}
        </Dentro>
      </div>
    </MotionConfig>
  );
}
