"use client";

// Lo que se hace en la demo se guarda en este navegador, para que se vea en todas las páginas:
// si la junta confirma una entrega en /confirmar, el pago aparece girado en la página pública.

import { useSyncExternalStore } from "react";

import type { Aporte, Asignacion, Convocatoria, EmergenciaId, Entrega, LogEntry, Oferta } from "@/lib/datos";
import { DEFAULT_EMERGENCIA } from "@/lib/datos";
import type { GiroEvent } from "@/lib/giros/cadena";
import type { Giro } from "@/lib/giros/revisar";
import type { KeyId, KeyStatus, Provider, RubroId } from "@/lib/llaves";
import { OBRAS_VACIO, type ObrasDemo } from "@/lib/obras/tipos";
import type { Invitacion, Usuario } from "@/lib/portal/acceso";

export interface Session {
  account: string;
  /** El NIT de la empresa, cuando una empresa nueva termina de inscribirse. */
  nit?: string;
  /** El correo de la persona que entró al portal (src/lib/portal/acceso.ts). */
  usuario?: string;
}

/** Una donación de una persona, en pesos. Se suma al aporte de "Donaciones de personas". */
export interface Donation {
  code: string;
  emergencia: EmergenciaId;
  necesidad?: string;
  pesos: number;
  name?: string;
  at: string;
}

/** Lo que cambia de una entrega de ejemplo: factura, recibido, giro o decisión. */
export type EntregaPatch = Partial<Pick<Entrega, "invoice" | "received" | "paid" | "decision">>;

export type Scoped<T> = T & { emergencia: EmergenciaId };

/**
 * Lo que el proveedor le explica a la coordinación sobre una entrega frenada. Una sola vez por entrega y sin
 * edición: queda en la bitácora y la coordinación la lee antes de decidir.
 */
export interface Descargo {
  texto: string;
  at: string;
  por: string;
}

export interface DemoState {
  session: Session | null;
  /** La emergencia que se está viendo en los paneles. */
  emergencia: EmergenciaId;
  keys: Record<string, Partial<Record<KeyId, KeyStatus>>>;
  entregas: Record<string, EntregaPatch>;
  aportes: Scoped<Aporte>[];
  pcts: Partial<Record<EmergenciaId, Partial<Record<RubroId, number>>>>;
  providers: Provider[];
  convocatorias: Scoped<Convocatoria>[];
  /** Convocatorias de ejemplo que ya se asignaron en la demo. */
  closed: string[];
  ofertas: Scoped<Oferta>[];
  asignaciones: Scoped<Asignacion>[];
  donations: Donation[];
  log: Scoped<LogEntry>[];
  /** El giro de cada entrega que ya pasó por la revisión de antes de girar, por id de entrega. */
  giros: Record<string, Giro>;
  /** La bitácora sellada de giros: cada registro guarda el hash del anterior (src/lib/giros/cadena.ts). */
  ledger: GiroEvent[];
  /** La explicación del proveedor sobre cada entrega frenada, por id de entrega. */
  descargos: Record<string, Descargo>;
  /** La bitácora de obra: reportes del contratista, lo que confirmó la interventoría y lo que dijo la comunidad. */
  obras: ObrasDemo;
  /** Las personas que se registraron, aceptaron una invitación o cambiaron su contraseña en el portal. */
  usuarios: Usuario[];
  invitaciones: Invitacion[];
}

const STORAGE = "tres-llaves:v3";

export const EMPTY: DemoState = {
  session: null,
  emergencia: DEFAULT_EMERGENCIA,
  keys: {},
  entregas: {},
  aportes: [],
  pcts: {},
  providers: [],
  convocatorias: [],
  closed: [],
  ofertas: [],
  asignaciones: [],
  donations: [],
  log: [],
  giros: {},
  ledger: [],
  descargos: {},
  obras: OBRAS_VACIO,
  usuarios: [],
  invitaciones: [],
};

let state: DemoState = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

const parse = (raw: string | null): DemoState => {
  if (!raw) return EMPTY;
  try {
    return { ...EMPTY, ...(JSON.parse(raw) as Partial<DemoState>) };
  } catch {
    return EMPTY;
  }
};

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  state = parse(window.localStorage.getItem(STORAGE));
}

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE) return;
    state = parse(event.newValue);
    emit();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** El estado de la demo. En el servidor y en el primer render es el vacío: solo los datos de ejemplo. */
export function useDemo(): DemoState {
  return useSyncExternalStore(
    subscribe,
    () => {
      load();
      return state;
    },
    () => EMPTY,
  );
}

/** Cambia el estado de la demo y lo guarda. */
export function update(change: (current: DemoState) => DemoState) {
  load();
  state = change(state);
  try {
    window.localStorage.setItem(STORAGE, JSON.stringify(state));
  } catch {}
  emit();
}

export const nowIso = () => new Date().toISOString();

/** El estado de la demo ahora mismo, fuera de React: para los pasos que siguen después de un `update`. */
export function readDemo(): DemoState {
  load();
  return state;
}

/* ---------- Acciones ---------- */

/** El proveedor explica una entrega frenada. Si ya explicó, no se cambia. */
export function explicar(emergencia: EmergenciaId, entrega: string, folio: string, texto: string, por: string) {
  update((current) =>
    current.descargos[entrega]
      ? current
      : {
          ...current,
          descargos: { ...current.descargos, [entrega]: { texto, at: nowIso(), por } },
          log: [{ emergencia, at: nowIso(), who: por, what: `Explicó a la coordinación el pago frenado ${folio}: «${texto}»` }, ...current.log],
        },
  );
}

export function record(emergencia: EmergenciaId, who: string, what: string) {
  update((current) => ({ ...current, log: [{ emergencia, at: nowIso(), who, what }, ...current.log] }));
}

export function signIn(session: Session) {
  update((current) => ({ ...current, session }));
}

export function signOut() {
  update((current) => ({ ...current, session: null }));
}

export function setEmergencia(emergencia: EmergenciaId) {
  update((current) => ({ ...current, emergencia }));
}

/** Cambia una llave de una entrega y, si se pasa, deja la línea en la bitácora. */
export function setKey(entrega: string, key: KeyId, status: KeyStatus, log?: Scoped<{ who: string; what: string }>) {
  update((current) => ({
    ...current,
    keys: { ...current.keys, [entrega]: { ...current.keys[entrega], [key]: status } },
    log: log ? [{ ...log, at: nowIso() }, ...current.log] : current.log,
  }));
}

/** Agrega factura, recibido, giro o decisión a una entrega (de ejemplo o creada en la demo). */
export function patchEntrega(entrega: string, patch: EntregaPatch) {
  update((current) => ({ ...current, entregas: { ...current.entregas, [entrega]: { ...current.entregas[entrega], ...patch } } }));
}

export function addAporte(aporte: Scoped<Aporte>, who: string, what: string) {
  update((current) => ({
    ...current,
    aportes: [...current.aportes, aporte],
    log: [{ emergencia: aporte.emergencia, at: nowIso(), who, what }, ...current.log],
  }));
}

export function setPcts(emergencia: EmergenciaId, pcts: Partial<Record<RubroId, number>>, what: string) {
  update((current) => ({
    ...current,
    pcts: { ...current.pcts, [emergencia]: { ...current.pcts[emergencia], ...pcts } },
    log: [{ emergencia, at: nowIso(), who: "Coordinación de la emergencia", what }, ...current.log],
  }));
}

/** Guarda una empresa en el registro. `por` es la entidad que la inscribió, si no se inscribió ella misma. */
export function addProvider(provider: Provider, emergencia: EmergenciaId, por?: string) {
  const quedo = provider.status === "validado" ? "quedó validada" : provider.status === "revision" ? "quedó en revisión" : "fue rechazada";
  update((current) => ({
    ...current,
    providers: [provider, ...current.providers.filter((item) => item.nit !== provider.nit)],
    log: [{ emergencia, at: nowIso(), who: por ?? provider.name, what: por ? `Inscribió a ${provider.name} como proveedor: ${quedo}` : `Se inscribió como proveedor: ${quedo}` }, ...current.log],
  }));
}

export function addConvocatoria(convocatoria: Scoped<Convocatoria>, who: string, what: string) {
  update((current) => ({
    ...current,
    convocatorias: [convocatoria, ...current.convocatorias],
    log: [{ emergencia: convocatoria.emergencia, at: nowIso(), who, what }, ...current.log],
  }));
}

export function addOferta(oferta: Scoped<Oferta>, who: string, what: string) {
  update((current) => ({
    ...current,
    ofertas: [oferta, ...current.ofertas.filter((item) => item.id !== oferta.id)],
    log: [{ emergencia: oferta.emergencia, at: nowIso(), who, what }, ...current.log],
  }));
}

/** Asigna una convocatoria: crea la asignación y cierra la convocatoria. */
export function addAsignacion(asignacion: Scoped<Asignacion>, who: string, what: string) {
  update((current) => ({
    ...current,
    asignaciones: [asignacion, ...current.asignaciones],
    closed: asignacion.convocatoria ? [...current.closed, asignacion.convocatoria] : current.closed,
    convocatorias: current.convocatorias.map((item) =>
      item.id === asignacion.convocatoria ? { ...item, status: "asignada" as const } : item,
    ),
    log: [{ emergencia: asignacion.emergencia, at: nowIso(), who, what }, ...current.log],
  }));
}

export function addDonation(donation: Donation) {
  update((current) => ({
    ...current,
    donations: [donation, ...current.donations],
    log: [
      {
        emergencia: donation.emergencia,
        at: nowIso(),
        who: "Donaciones de personas",
        what: `Entró una donación de $${donation.pesos.toLocaleString("es-CO")} con el código ${donation.code}`,
      },
      ...current.log,
    ],
  }));
}

/** Vuelve a los datos de ejemplo. Las cuentas del portal se quedan: son de las personas, no de la demo. */
export function resetDemo() {
  update((current) => ({ ...EMPTY, session: current.session, emergencia: current.emergencia, usuarios: current.usuarios, invitaciones: current.invitaciones }));
}

/* ---------- Cuentas del portal ---------- */

/** Guarda una persona: nueva, o la misma con otra contraseña. */
export function guardarUsuario(usuario: Usuario) {
  update((current) => ({ ...current, usuarios: [...current.usuarios.filter((item) => item.correo !== usuario.correo), usuario] }));
}

export function guardarInvitacion(invitacion: Invitacion) {
  update((current) => ({ ...current, invitaciones: [...current.invitaciones.filter((item) => item.codigo !== invitacion.codigo), invitacion] }));
}

/** Acepta una invitación: guarda a la persona, gasta la invitación y la deja adentro. */
export function aceptarInvitacion(codigo: string, usuario: Usuario, at: string) {
  update((current) => ({
    ...current,
    usuarios: [...current.usuarios.filter((item) => item.correo !== usuario.correo), usuario],
    invitaciones: current.invitaciones.map((item) => (item.codigo === codigo ? { ...item, usada: at } : item)),
    session: { account: usuario.cuenta, usuario: usuario.correo, ...(usuario.nit ? { nit: usuario.nit } : {}) },
  }));
}
