// La vista de una emergencia: los datos de ejemplo más lo que pasó en la demo, con todo lo que se deriva.
// Nada de lo que se muestra en pantalla se escribe a mano: topes, coberturas, saldos, alertas y
// calificación salen de los mismos pagos. Función pura: sirve en el servidor y en el navegador.

import {
  ACTORS,
  EMERGENCIAS,
  HOY,
  PROVIDERS,
  type Actor,
  type Aporte,
  type Asignacion,
  type Convocatoria,
  type Emergencia,
  type EmergenciaId,
  type Entrega,
  type LogEntry,
  type Municipio,
  type Necesidad,
  type Oferta,
} from "@/lib/datos";
import type { DemoState } from "@/lib/demo";
import {
  capFor,
  daysBetween,
  delMismoDueno,
  isBlocked,
  parteDe,
  sobreTope,
  KEYS,
  phaseOf,
  RUBRO_IDS,
  RUBRO_NAMES,
  topes,
  type Check,
  type KeyId,
  type KeyState,
  type KeyStatus,
  type Phase,
  type Provider,
  type RubroId,
} from "@/lib/llaves";
import { refConvocatoria, type OrigenBase, type RefConvocatoria } from "@/lib/motor/precios";
import { baseActual, type BaseViva } from "@/lib/motor/precios-vivos";
import { PRICE_TOLERANCE, revisarOferta, worst } from "@/lib/revisiones";

/* ---------- Proveedores ---------- */

/** Los inscritos en la demo primero; después los de ejemplo que no se reinscribieron. */
export function providersOf(demo: DemoState): Provider[] {
  return [...demo.providers, ...PROVIDERS.filter((provider) => !demo.providers.some((item) => item.nit === provider.nit))];
}

export const findProvider = (demo: DemoState, nit: string | undefined) =>
  nit ? providersOf(demo).find((provider) => provider.nit === nit) : undefined;

export const findActor = (id: string): Actor | undefined => ACTORS.find((actor) => actor.id === id);

/* ---------- Tipos de la vista ---------- */

export interface Pago {
  emergencia: EmergenciaId;
  asignacion: Asignacion;
  entrega: Entrega;
  keys: Record<KeyId, KeyStatus>;
  phase: Phase;
  /** Rechazado por una persona: no se gira y ya no cuenta como asignado. */
  rejected: boolean;
  buyer: string;
  provider: Provider | undefined;
  municipio: Municipio | undefined;
  necesidad: Necesidad | undefined;
}

export interface RubroVista {
  id: RubroId;
  name: string;
  pct: number;
  tope: number;
  assigned: number;
  invoiced: number;
  paid: number;
  free: number;
  blocked: boolean;
  /** Lo que le tocaría por su porcentaje del total comprometido, sin el piso de lo ya asignado. */
  share: number;
  /** Cuánto de lo ya asignado queda por encima de esa parte: pasa cuando la caja baja o le quitan puntos. */
  over: number;
}

export interface NecesidadVista extends Necesidad {
  municipioName: string;
  /** Lo que ya tiene asignación. */
  covered: number;
  /** Lo que está en una convocatoria abierta. */
  open: number;
  /** Lo que nadie está cubriendo. */
  pending: number;
  /** Quiénes la cubren. */
  coveredBy: string[];
}

export interface OfertaVista extends Oferta {
  /** El proveedor que se postuló; `provider` es su NIT. */
  supplier: Provider | undefined;
  amount: number;
  /** Diferencia contra el precio de referencia: 0,38 es 38 % más caro. */
  diff: number;
  checks: Check[];
  state: KeyState;
}

export interface ConvocatoriaVista extends Convocatoria {
  /**
   * El precio de referencia que se usa: la mediana de la base de precios si la base cubre el producto; si no, el
   * que se escribió al publicar. `refPrice` trae ese mismo número, para todo lo que lo muestra.
   */
  ref: RefConvocatoria;
  /** De dónde se leyó la base de precios: ClickHouse o la copia local. */
  base: OrigenBase;
  necesidadVista: NecesidadVista | undefined;
  buyerName: string;
  rubro: RubroId | undefined;
  /** Lo que costaría al precio de referencia, en millones. */
  estimate: number;
  ofertas: OfertaVista[];
}

export interface ActorVista {
  actor: Actor;
  /** Lo que el actor comprometió. */
  aportado: number;
  /** Lo que el actor ejecuta: su aporte más lo que otros le confiaron. */
  manages: number;
  /** Lo que ya asignó como comprador. */
  assigned: number;
  paid: number;
  balance: number;
}

export interface Medida {
  id: "girado" | "dias" | "limpios" | "confirmados" | "cubiertas";
  label: string;
  /** De 0 a 1. */
  score: number;
  value: string;
  detail: string;
}

export interface ProveedorHistorial {
  provider: Provider;
  entregas: number;
  pagadas: number;
  frenadas: number;
  amount: number;
}

export interface Calificacion {
  /** De 0 a 5, con un decimal. */
  nota: number;
  medidas: Medida[];
  proveedores: ProveedorHistorial[];
  /** El porcentaje de lo asignado que fue a cada rubro: el punto de partida de la siguiente emergencia parecida. */
  reparto: Record<RubroId, number>;
}

export interface Totales {
  comprometido: number;
  asignado: number;
  facturado: number;
  girado: number;
  /** Pagos frenados que esperan la decisión de una persona. */
  frenado: number;
  /** Pagos que esperan una llave. */
  espera: number;
  /** Pagos que una persona rechazó. */
  rechazado: number;
  /** Lo asignado que la caja ya no cubre: mayor que cero solo si salió plata después de asignarla. */
  deficit: number;
}

export interface Vista {
  emergencia: Emergencia;
  /** Días desde el inicio: hasta hoy si está activa, hasta el cierre si está cerrada. */
  day: number;
  pcts: Record<RubroId, number>;
  /** Todas las empresas inscritas: las de ejemplo y las que se inscribieron en la demo. */
  providers: Provider[];
  aportes: Aporte[];
  actores: ActorVista[];
  rubros: RubroVista[];
  asignaciones: Asignacion[];
  pagos: Pago[];
  necesidades: NecesidadVista[];
  convocatorias: ConvocatoriaVista[];
  log: LogEntry[];
  totales: Totales;
  calificacion: Calificacion;
}

/* ---------- Derivar ---------- */

const sum = <T>(items: T[], value: (item: T) => number) => items.reduce((total, item) => total + value(item), 0);

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1);

function liveEntrega(entrega: Entrega, demo: DemoState): Entrega {
  return { ...entrega, ...demo.entregas[entrega.id], keys: { ...entrega.keys, ...demo.keys[entrega.id] } };
}

export function asignacionesOf(emergencia: Emergencia, demo: DemoState): Asignacion[] {
  return [...demo.asignaciones.filter((item) => item.emergencia === emergencia.id), ...emergencia.asignaciones].map((asignacion) => ({
    ...asignacion,
    entregas: asignacion.entregas.map((entrega) => liveEntrega(entrega, demo)),
  }));
}

export function aportesOf(emergencia: Emergencia, demo: DemoState): Aporte[] {
  const donated = sum(
    demo.donations.filter((donation) => donation.emergencia === emergencia.id),
    (donation) => donation.pesos / 1e6,
  );
  const seeds = emergencia.aportes.map((aporte) => (aporte.actor === "personas" ? { ...aporte, amount: aporte.amount + donated } : aporte));
  if (donated > 0 && !seeds.some((aporte) => aporte.actor === "personas")) {
    seeds.push({ id: `${emergencia.code}-personas`, actor: "personas", amount: donated, backing: "Recaudo en línea", date: HOY });
  }
  return [...seeds, ...demo.aportes.filter((aporte) => aporte.emergencia === emergencia.id)];
}

export const pctsOf = (emergencia: Emergencia, demo: DemoState): Record<RubroId, number> => ({
  ...emergencia.pcts,
  ...demo.pcts[emergencia.id],
});

export function vista(emergencia: Emergencia, demo: DemoState, base: BaseViva = baseActual()): Vista {
  const depto = emergencia.municipios[0]?.department ?? "Nacional";
  const providers = providersOf(demo);
  const findProv = (nit: string) => providers.find((provider) => provider.nit === nit);
  const aportes = aportesOf(emergencia, demo);
  const pcts = pctsOf(emergencia, demo);
  const asignaciones = asignacionesOf(emergencia, demo);
  const municipio = (id: string) => emergencia.municipios.find((item) => item.id === id);

  /* Pagos */
  const pagos: Pago[] = asignaciones.flatMap((asignacion) =>
    asignacion.entregas.map((entrega) => ({
      emergencia: emergencia.id,
      asignacion,
      entrega,
      keys: entrega.keys,
      // Pagada es que salió la plata: con las tres llaves giradas, el giro todavía se revisa antes de salir.
      phase: phaseOf(entrega.keys) === "pagada" && !entrega.paid ? "espera" : phaseOf(entrega.keys),
      rejected: entrega.decision?.outcome === "rechazado",
      buyer: findActor(asignacion.buyer)?.name ?? asignacion.buyer,
      provider: findProv(asignacion.provider),
      municipio: municipio(asignacion.municipio),
      necesidad: emergencia.necesidades.find((item) => item.id === asignacion.necesidad),
    })),
  );
  const live = pagos.filter((pago) => !pago.rejected);

  /* Totales */
  const comprometido = sum(aportes, (aporte) => aporte.amount);
  const totales: Totales = {
    comprometido,
    asignado: sum(live, (pago) => pago.entrega.amount),
    facturado: sum(
      live.filter((pago) => pago.keys.datos.state === "girada"),
      (pago) => pago.entrega.amount,
    ),
    girado: sum(
      live.filter((pago) => pago.phase === "pagada"),
      (pago) => pago.entrega.amount,
    ),
    frenado: sum(
      live.filter((pago) => pago.phase === "frenada"),
      (pago) => pago.entrega.amount,
    ),
    espera: sum(
      live.filter((pago) => pago.phase === "espera"),
      (pago) => pago.entrega.amount,
    ),
    rechazado: sum(
      pagos.filter((pago) => pago.rejected),
      (pago) => pago.entrega.amount,
    ),
    deficit: 0,
  };
  totales.deficit = Math.max(totales.asignado - comprometido, 0);

  /* Rubros y cupo dinámico */
  const loads = RUBRO_IDS.map((id) => {
    const inRubro = live.filter((pago) => pago.asignacion.rubro === id);
    return {
      id,
      assigned: sum(inRubro, (pago) => pago.entrega.amount),
      invoiced: sum(
        inRubro.filter((pago) => pago.keys.datos.state === "girada"),
        (pago) => pago.entrega.amount,
      ),
      paid: sum(
        inRubro.filter((pago) => pago.phase === "pagada"),
        (pago) => pago.entrega.amount,
      ),
    };
  });
  const tope = topes(comprometido, pcts, loads);
  const rubros: RubroVista[] = loads.map((load) => ({
    ...load,
    name: RUBRO_NAMES[load.id],
    pct: pcts[load.id],
    tope: tope[load.id],
    free: Math.max(tope[load.id] - load.assigned, 0),
    blocked: isBlocked(tope[load.id], load.assigned),
    share: parteDe(comprometido, pcts, load.id),
    over: sobreTope(comprometido, pcts, load),
  }));

  /* Convocatorias */
  const convocatoriasRaw: Convocatoria[] = [
    ...demo.convocatorias.filter((item) => item.emergencia === emergencia.id),
    ...emergencia.convocatorias.map((item) => (demo.closed.includes(item.id) ? { ...item, status: "asignada" as const } : item)),
  ];

  /* Necesidades */
  const necesidades: NecesidadVista[] = emergencia.necesidades.map((necesidad) => {
    const mine = live.filter((pago) => pago.asignacion.necesidad === necesidad.id);
    const covered = sum(mine, (pago) => pago.entrega.qty);
    const open = sum(
      convocatoriasRaw.filter((item) => item.necesidad === necesidad.id && item.status === "abierta"),
      (item) => item.qty,
    );
    return {
      ...necesidad,
      municipioName: municipio(necesidad.municipio)?.name ?? necesidad.municipio,
      covered,
      open,
      pending: Math.max(necesidad.qty - covered - open, 0),
      coveredBy: [...new Set(mine.map((pago) => pago.buyer))],
    };
  });

  /* Ofertas, revisadas */
  // Lo asignado a un proveedor incluye lo de las otras empresas de su mismo representante legal: comparten tope.
  const assignedTo = (nit: string) => {
    const provider = findProv(nit);
    const grupo = new Set([nit, ...(provider ? delMismoDueno(provider, providers).map((item) => item.nit) : [])]);
    return sum(
      live.filter((pago) => grupo.has(pago.asignacion.provider)),
      (pago) => pago.entrega.amount,
    );
  };
  const ofertas: Oferta[] = [
    ...demo.ofertas.filter((item) => item.emergencia === emergencia.id),
    ...emergencia.ofertas.filter((item) => !demo.ofertas.some((mine) => mine.id === item.id)),
  ];
  const convocatorias: ConvocatoriaVista[] = convocatoriasRaw.map((convocatoria) => {
    const necesidadVista = necesidades.find((item) => item.id === convocatoria.necesidad);
    const ref = refConvocatoria(base.rows, convocatoria.item, depto, convocatoria.refPrice, PRICE_TOLERANCE);
    return {
      ...convocatoria,
      refPrice: ref.price,
      ref,
      base: base.origen,
      necesidadVista,
      buyerName: findActor(convocatoria.buyer)?.name ?? convocatoria.buyer,
      rubro: necesidadVista?.rubro,
      estimate: (convocatoria.qty * ref.price) / 1e6,
      ofertas: ofertas
        .filter((oferta) => oferta.convocatoria === convocatoria.id)
        .map((oferta) => {
          const provider = findProv(oferta.provider);
          const checks = revisarOferta(oferta, {
            provider,
            ref,
            origen: base.origen,
            unit: convocatoria.unit,
            wanted: convocatoria.qty,
            start: emergencia.start,
            alreadyAssigned: assignedTo(oferta.provider),
          });
          return {
            ...oferta,
            supplier: provider,
            amount: (oferta.qty * oferta.unitPrice) / 1e6,
            diff: oferta.unitPrice / ref.price - 1,
            checks,
            state: worst(checks),
          };
        })
        .sort((a, b) => a.unitPrice - b.unitPrice),
    };
  });

  /* Actores */
  const actorIds = [...new Set([...aportes.map((aporte) => aporte.actor), ...asignaciones.map((asignacion) => asignacion.buyer)])];
  const actores: ActorVista[] = actorIds.flatMap((id) => {
    const actor = findActor(id);
    if (!actor) return [];
    const aportado = sum(
      aportes.filter((aporte) => aporte.actor === id),
      (aporte) => aporte.amount,
    );
    const entrusted = sum(
      aportes.filter((aporte) => aporte.via === id),
      (aporte) => aporte.amount,
    );
    const ownedElsewhere = sum(
      aportes.filter((aporte) => aporte.actor === id && aporte.via),
      (aporte) => aporte.amount,
    );
    const manages = aportado - ownedElsewhere + entrusted;
    const bought = live.filter((pago) => pago.asignacion.buyer === id);
    const assigned = sum(bought, (pago) => pago.entrega.amount);
    return [
      {
        actor,
        aportado,
        manages,
        assigned,
        paid: sum(
          bought.filter((pago) => pago.phase === "pagada"),
          (pago) => pago.entrega.amount,
        ),
        balance: manages - assigned,
      },
    ];
  });
  actores.sort((a, b) => b.aportado - a.aportado);

  /* Bitácora */
  const log = [...demo.log.filter((item) => item.emergencia === emergencia.id), ...emergencia.log].sort((a, b) => b.at.localeCompare(a.at));

  const day = daysBetween(emergencia.start, emergencia.end ?? HOY);

  return {
    emergencia,
    day,
    pcts,
    providers,
    aportes,
    actores,
    rubros,
    asignaciones,
    pagos,
    necesidades,
    convocatorias,
    log,
    totales,
    calificacion: calificar(pagos, necesidades, rubros, totales),
  };
}

/* ---------- Calificación ---------- */

function calificar(pagos: Pago[], necesidades: NecesidadVista[], rubros: RubroVista[], totales: Totales): Calificacion {
  const live = pagos.filter((pago) => !pago.rejected);
  const paid = live.filter((pago) => pago.phase === "pagada");
  const n = (value: number) => value.toLocaleString("es-CO");

  // 1. Cuánto de lo asignado ya se giró con sus tres llaves.
  const giradoShare = totales.asignado > 0 ? totales.girado / totales.asignado : 0;

  // 2. Días desde que el territorio pidió algo hasta que se pagó.
  const days = paid.flatMap((pago) => (pago.entrega.paid && pago.necesidad ? [daysBetween(pago.necesidad.date, pago.entrega.paid)] : []));
  const medianDays = Math.round(median(days));
  const daysScore = days.length ? clamp01((75 - medianDays) / 60) : 0;

  // 3. Pagos que pasaron sin que ninguna regla los frenara.
  const flagged = pagos.filter((pago) => KEYS.some((key) => pago.keys[key.id].checks.some((check) => check.state === "frenada")));
  const cleanShare = pagos.length ? 1 - flagged.length / pagos.length : 0;

  // 4. Entregas que la comunidad confirmó completas, de las que ya respondió.
  const answered = live.filter((pago) => pago.keys.recibido.state !== "espera");
  const confirmed = answered.filter((pago) => pago.keys.recibido.state === "girada");
  const confirmedShare = answered.length ? confirmed.length / answered.length : 0;

  // 5. Qué tanto de lo que pidió el territorio ya tiene quien lo compre.
  const coveredShare = necesidades.length
    ? sum(necesidades, (necesidad) => Math.min(necesidad.covered / necesidad.qty, 1)) / necesidades.length
    : 0;

  const medidas: Medida[] = [
    {
      id: "girado",
      label: "Girado con sus tres llaves",
      score: giradoShare,
      value: `${Math.round(giradoShare * 100)} %`,
      detail: `De lo asignado, se giró con cupo, datos y recibido`,
    },
    {
      id: "dias",
      label: "De la necesidad al pago",
      score: daysScore,
      value: days.length ? `${medianDays} días` : "Sin pagos aún",
      detail: "Mediana de días entre la evaluación de daños y el giro",
    },
    {
      id: "limpios",
      label: "Pagos sin alertas",
      score: cleanShare,
      value: `${Math.round(cleanShare * 100)} %`,
      detail: `${n(pagos.length - flagged.length)} de ${n(pagos.length)} pagos pasaron sin que una regla los frenara`,
    },
    {
      id: "confirmados",
      label: "Confirmado por la comunidad",
      score: confirmedShare,
      value: `${Math.round(confirmedShare * 100)} %`,
      detail: `${n(confirmed.length)} de ${n(answered.length)} entregas llegaron completas según quien las recibió`,
    },
    {
      id: "cubiertas",
      label: "Necesidades cubiertas",
      score: coveredShare,
      value: `${Math.round(coveredShare * 100)} %`,
      detail: "De lo que pidieron las alcaldías, en promedio, ya tiene quien lo compre",
    },
  ];

  const nota = Math.round(sum(medidas, (medida) => medida.score) * 10) / 10;

  const byProvider = new Map<string, ProveedorHistorial>();
  for (const pago of pagos) {
    if (!pago.provider) continue;
    const item = byProvider.get(pago.provider.nit) ?? { provider: pago.provider, entregas: 0, pagadas: 0, frenadas: 0, amount: 0 };
    item.entregas += 1;
    if (pago.phase === "pagada") {
      item.pagadas += 1;
      item.amount += pago.entrega.amount;
    }
    if (KEYS.some((key) => pago.keys[key.id].checks.some((check) => check.state === "frenada"))) item.frenadas += 1;
    byProvider.set(pago.provider.nit, item);
  }

  // Porcentajes enteros que suman 100: se reparte el sobrante a los de mayor residuo
  const exact = rubros.map((rubro) => ({ id: rubro.id, value: totales.asignado > 0 ? (rubro.assigned / totales.asignado) * 100 : 0 }));
  const floors = exact.map((item) => ({ ...item, whole: Math.floor(item.value) }));
  let left = totales.asignado > 0 ? 100 - floors.reduce((total, item) => total + item.whole, 0) : 0;
  for (const item of [...floors].sort((a, b) => b.value - b.whole - (a.value - a.whole))) {
    if (left <= 0) break;
    item.whole += 1;
    left -= 1;
  }
  const reparto = Object.fromEntries(floors.map((item) => [item.id, item.whole])) as Record<RubroId, number>;

  return {
    nota,
    medidas,
    proveedores: [...byProvider.values()].sort((a, b) => b.amount - a.amount),
    reparto,
  };
}

/* ---------- Atajos ---------- */

export function vistaOf(id: EmergenciaId, demo: DemoState, base: BaseViva = baseActual()): Vista {
  const emergencia = EMERGENCIAS.find((item) => item.id === id) ?? EMERGENCIAS[0];
  return vista(emergencia, demo, base);
}

/** Todos los pagos de todas las emergencias: para buscar por código o por folio. */
export function allPagos(demo: DemoState): Pago[] {
  return EMERGENCIAS.flatMap((emergencia) => vista(emergencia, demo).pagos);
}

/** El tope de un proveedor en una emergencia y lo que ya tiene asignado ahí. */
export function providerRoom(provider: Provider, view: Vista) {
  const { cap, rule } = capFor(provider, view.emergencia.start);
  // Las empresas con el mismo representante legal comparten el tope: lo asignado a cualquiera de ellas lo gasta.
  const hermanas = delMismoDueno(provider, view.providers);
  const grupo = new Set([provider.nit, ...hermanas.map((item) => item.nit)]);
  const assigned = sum(
    view.pagos.filter((pago) => !pago.rejected && grupo.has(pago.asignacion.provider)),
    (pago) => pago.entrega.amount,
  );
  return { cap, rule, assigned, room: Math.max(cap - assigned, 0), hermanas };
}

/** El siguiente folio libre de una emergencia. */
export function nextFolio(view: Vista): { seq: number; folio: (seq: number) => string } {
  const used = view.pagos.map((pago) => Number(pago.entrega.folio.split("-").at(-1)) || 0);
  const seq = Math.max(100, ...used) + 1;
  return { seq, folio: (value: number) => `TL-${view.emergencia.code}-${String(value).padStart(4, "0")}` };
}
