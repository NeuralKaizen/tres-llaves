"use client";

import { useSyncExternalStore } from "react";

import { GENESIS, seal, type GiroEvent } from "./cadena";
import type { Giro } from "./giros";
import {
  ASSIGNMENTS,
  BASE_TOTAL,
  LOG,
  PCTS,
  PROVIDERS,
  RUBROS,
  type Assignment,
  type Delivery,
  type KeyId,
  type KeyStatus,
  type LogEntry,
  type Provider,
  type Rubro,
  type RubroId,
} from "./llaves";

// Lo que se hace en la demo se guarda en este navegador para que se vea entre páginas:
// si alguien confirma una entrega en Recibidos, el tablero ve girar la llave.

export interface BudgetChange {
  at: string;
  actor: string;
  amount: number;
}

export interface Invoice {
  cufe: string;
  delivery: string;
  provider: string;
  total: number;
  unitPrice: number;
  qty: number;
  at: string;
}

export interface DemoState {
  keys: Record<string, Partial<Record<KeyId, KeyStatus>>>;
  budget: BudgetChange[];
  pcts: Partial<Record<RubroId, number>>;
  providers: Provider[];
  invoices: Invoice[];
  assignments: Assignment[];
  log: LogEntry[];
  /** La versión más reciente de cada giro. */
  giros: Giro[];
  /** Bitácora de giros encadenada con hashes, del más viejo al más nuevo. */
  ledger: GiroEvent[];
}

const STORAGE = "tres-llaves:demo:v2";
const EMPTY: DemoState = {
  keys: {},
  budget: [],
  pcts: {},
  providers: [],
  invoices: [],
  assignments: [],
  log: [],
  giros: [],
  ledger: [],
};

let state: DemoState = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE);
    if (raw) state = { ...EMPTY, ...(JSON.parse(raw) as Partial<DemoState>) };
  } catch {
    state = EMPTY;
  }
}

function commit(next: DemoState) {
  state = next;
  try {
    window.localStorage.setItem(STORAGE, JSON.stringify(next));
  } catch {}
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE) return;
    state = event.newValue ? { ...EMPTY, ...(JSON.parse(event.newValue) as Partial<DemoState>) } : EMPTY;
    emit();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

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

const now = () => new Date().toISOString();

function update(change: (current: DemoState) => DemoState) {
  load();
  commit(change(state));
}

export function keysOf(delivery: Delivery, demo: DemoState): Record<KeyId, KeyStatus> {
  return { ...delivery.keys, ...demo.keys[delivery.id] };
}

/** Bitácora completa: lo registrado en la demo primero, luego la historia de ejemplo. */
export function logOf(demo: DemoState): LogEntry[] {
  return [...demo.log, ...LOG];
}

export function record(who: string, what: string) {
  update((current) => ({ ...current, log: [{ at: now(), who, what }, ...current.log] }));
}

export function setKey(deliveryId: string, key: KeyId, status: KeyStatus, log?: { who: string; what: string }) {
  update((current) => ({
    ...current,
    keys: { ...current.keys, [deliveryId]: { ...current.keys[deliveryId], [key]: status } },
    log: log ? [{ at: now(), ...log }, ...current.log] : current.log,
  }));
}

export function addBudget(change: Omit<BudgetChange, "at">, what: string) {
  update((current) => ({
    ...current,
    budget: [...current.budget, { ...change, at: now() }],
    log: [{ at: now(), who: change.actor, what }, ...current.log],
  }));
}

export function setPcts(pcts: Partial<Record<RubroId, number>>, what: string) {
  update((current) => ({
    ...current,
    pcts: { ...current.pcts, ...pcts },
    log: [{ at: now(), who: "Coordinación", what }, ...current.log],
  }));
}

export function addProvider(provider: Provider) {
  update((current) => ({
    ...current,
    providers: [provider, ...current.providers.filter((item) => item.nit !== provider.nit)],
    log: [{ at: now(), who: provider.name, what: `Se inscribió como proveedor: ${provider.status}` }, ...current.log],
  }));
}

export function addInvoice(invoice: Omit<Invoice, "at">) {
  update((current) => ({ ...current, invoices: [{ ...invoice, at: now() }, ...current.invoices] }));
}

// Los registros de la bitácora se sellan uno detrás de otro: si dos giros llegan al tiempo, el segundo
// espera al primero para encadenarse con su hash y no con el mismo anterior.
let sealing: Promise<void> = Promise.resolve();

/** Guarda el giro en su estado nuevo y deja el cambio sellado en la bitácora de giros. */
export function saveGiro(giro: Giro, who: string, what: string): Promise<void> {
  sealing = sealing.then(async () => {
    load();
    const last = state.ledger[state.ledger.length - 1];
    const event = await seal({
      seq: state.ledger.length + 1,
      at: now(),
      giro: giro.id,
      state: giro.state,
      who,
      what,
      amount: giro.amount,
      payee: giro.payee,
      cufe: giro.cufe,
      prev: last?.hash ?? GENESIS,
    });
    update((current) => ({
      ...current,
      giros: [giro, ...current.giros.filter((item) => item.id !== giro.id)],
      ledger: [...current.ledger, event],
      log: [{ at: event.at, who, what }, ...current.log],
    }));
  });
  return sealing;
}

export function addAssignment(assignment: Assignment, who: string, what: string) {
  update((current) => ({
    ...current,
    assignments: [assignment, ...current.assignments],
    log: [{ at: now(), who, what }, ...current.log],
  }));
}

/* ---------- Lo que se deriva del estado de la demo ---------- */

export const totalOf = (demo: DemoState) => BASE_TOTAL + demo.budget.reduce((sum, change) => sum + change.amount, 0);

export const pctsOf = (demo: DemoState): Record<RubroId, number> => ({ ...PCTS, ...demo.pcts });

export const assignmentsOf = (demo: DemoState): Assignment[] => [...demo.assignments, ...ASSIGNMENTS];

export const providersOf = (demo: DemoState): Provider[] => [
  ...demo.providers,
  ...PROVIDERS.filter((provider) => !demo.providers.some((item) => item.nit === provider.nit)),
];

/** Rubros con lo asignado en la demo sumado a lo de ejemplo. */
/**
 * Rubros con lo que pasó en la demo: las asignaciones nuevas suben lo asignado, una factura aceptada
 * (gira la llave de los datos) sube lo facturado y un giro con su comprobante sube lo girado.
 */
export function rubrosOf(demo: DemoState): Rubro[] {
  const extra = Object.fromEntries(RUBROS.map((rubro) => [rubro.id, { assigned: 0, invoiced: 0, paid: 0 }])) as Record<
    RubroId,
    { assigned: number; invoiced: number; paid: number }
  >;
  for (const assignment of demo.assignments) {
    extra[assignment.rubro].assigned += assignment.deliveries.reduce((total, delivery) => total + delivery.amount, 0);
  }
  for (const assignment of assignmentsOf(demo)) {
    for (const delivery of assignment.deliveries) {
      if (!demo.keys[delivery.id]) continue;
      const now = keysOf(delivery, demo);
      if (now.datos.state === "girada" && delivery.keys.datos.state !== "girada") extra[assignment.rubro].invoiced += delivery.amount;
    }
  }
  // Lo girado sube solo cuando quien paga registra el comprobante, no cuando giran las tres llaves.
  for (const giro of demo.giros) {
    if (giro.state !== "pagado") continue;
    const assignment = assignmentsOf(demo).find((item) => item.deliveries.some((delivery) => delivery.id === giro.delivery));
    if (assignment) extra[assignment.rubro].paid += giro.amount;
  }
  return RUBROS.map((rubro) => ({
    ...rubro,
    assigned: rubro.assigned + extra[rubro.id].assigned,
    invoiced: rubro.invoiced + extra[rubro.id].invoiced,
    paid: rubro.paid + extra[rubro.id].paid,
  }));
}

export function resetDemo() {
  update(() => EMPTY);
}
