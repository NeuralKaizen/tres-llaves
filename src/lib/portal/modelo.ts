// Lo que ve cada cuenta del portal, sacado de la vista de una emergencia.
//
// Los datos de ejemplo todavía guardan un solo "quien compra" por asignación. El portal separa a quien pone la
// plata (el financiador) de quien compra con ella (el ejecutor): la plata del Fondo nacional la ejecutan las
// gobernaciones, y la de Cooperación y la Alianza, la Fundación Manos del Pacífico. Mientras los datos no traigan
// los dos por separado, esa traducción vive aquí, en EJECUTOR.

import { actorName, type EmergenciaId } from "@/lib/datos";
import { money, number, type KeyId } from "@/lib/llaves";
import type { Tone } from "@/lib/ui";
import type { ConvocatoriaVista, OfertaVista, Pago, Vista } from "@/lib/vista";

import { firmanteDe, type Cuenta, type Rol } from "./cuentas";

/** Quién ejecuta la plata de cada financiador, por emergencia. Quien no aparece, ejecuta lo suyo. */
const EJECUTOR: Record<EmergenciaId, Record<string, string>> = {
  "terremoto-2026": { fondo: "gobernacion-choco", cooperacion: "fundacion-pacifico", empresas: "fundacion-pacifico", personas: "fundacion-pacifico" },
  "mojana-2026": { fondo: "gobernacion-sucre" },
  "atrato-2025": { fondo: "gobernacion-choco", cooperacion: "gobernacion-choco" },
};

export const ejecutorDeFuente = (emergencia: EmergenciaId, fuente: string) => EJECUTOR[emergencia][fuente] ?? fuente;

/** El financiador: de quién es la plata de este pago. */
export const fuenteDe = (pago: Pago) => pago.asignacion.buyer;
/** El ejecutor: quién firmó la orden de este pago. */
export const ejecutorDe = (pago: Pago) => ejecutorDeFuente(pago.emergencia, pago.asignacion.buyer);
/** Quién firma la orden de este pago: el ordenador del gasto de su ejecutor. Sin artículo: "Ordenador del gasto de…". */
export const firmaDe = (pago: Pago) => firmanteDe(ejecutorDe(pago))?.name ?? `Ordenador del gasto de ${actorName(ejecutorDe(pago))}`;

export type Turno = "ejecutor" | "financiador" | "proveedor" | "junta";

/** A quién le toca mover este pago. `null` si ya giró o si se anuló. */
export function turnoDe(pago: Pago): Turno | null {
  if (pago.rejected || pago.phase === "pagada") return null;
  if (pago.keys.cupo.state !== "girada") return "ejecutor";
  if (pago.keys.datos.state !== "girada") return "proveedor";
  if (pago.keys.recibido.state !== "girada") return "junta";
  return null;
}

/** Si este pago espera algo de quien mira: la firma, si es el ordenador del gasto, o la factura, si es el proveedor. */
export function esTuTurno(pago: Pago, cuenta: Pick<Cuenta, "rol" | "firma">): boolean {
  const turno = turnoDe(pago);
  if (cuenta.rol === "ejecutor") return turno === "ejecutor" && Boolean(cuenta.firma);
  return turno === cuenta.rol;
}

/** La llave que cada papel mueve, para marcar su columna en el cruce. */
export const LLAVE_DE: Record<Rol | "junta", KeyId> = { ejecutor: "cupo", financiador: "cupo", proveedor: "datos", junta: "recibido" };

export const juntaDe = (pago: Pago) => `La junta de ${pago.municipio?.name ?? "la comunidad"}`;
export const proveedorDe = (pago: Pago) => pago.provider?.name ?? "El proveedor";

/** Cuántas unidades del pago llegaron, según la junta. */
export const recibidas = (pago: Pago) => pago.entrega.received?.qty ?? 0;

/** Las unidades de una factura: el total entre el precio por unidad. */
export const unidadesFacturadas = (pago: Pago) =>
  pago.entrega.invoice && pago.entrega.invoice.unitPrice > 0 ? Math.round((pago.entrega.invoice.total * 1e6) / pago.entrega.invoice.unitPrice) : 0;

/** Si este pago es de la cuenta: lo ejecuta, lo financia o lo vende. */
export function esDe(pago: Pago, cuenta: Cuenta, nit: string | undefined): boolean {
  if (cuenta.rol === "ejecutor") return ejecutorDe(pago) === cuenta.actor;
  if (cuenta.rol === "financiador") return fuenteDe(pago) === cuenta.actor;
  return Boolean(nit) && pago.asignacion.provider === nit;
}

export const pagosDe = (view: Vista, cuenta: Cuenta, nit: string | undefined) => view.pagos.filter((pago) => esDe(pago, cuenta, nit));

/** La contraparte que se muestra en la tabla: a quien compra le importa a quién le compra, y al revés. */
export function contraparte(pago: Pago, rol: Rol): string {
  return rol === "proveedor" ? actorName(ejecutorDe(pago)) : proveedorDe(pago);
}

/* ---------- Pendiente ---------- */

export interface Pendiente {
  id: string;
  /** Qué documento falta: la orden, la factura, el recibido, elegir una oferta o inscribirse. */
  kind: "orden" | "factura" | "recibido" | "convocatoria" | "inscripcion";
  /** Te toca a ti (con un botón) o esperas a otro. */
  tuyo: boolean;
  titulo: string;
  detalle: string;
  monto?: number;
  folio?: string;
  href?: string;
  accion?: string;
  /** Quién tiene el turno, cuando no eres tú. */
  quien?: string;
  tone: Tone;
}

export const minuscula = (text: string) => `${text.charAt(0).toLowerCase()}${text.slice(1)}`;
const unidades = (pago: Pago, qty = pago.entrega.qty) => `${number(qty)} ${pago.asignacion.unit}`;
/** Cierra una frase con punto, sin dejar dos seguidos cuando termina en "S.A.S.". */
export const cerrar = (text: string) => (text.endsWith(".") ? text : `${text}.`);
/** Une dos frases con punto. */
const frase = (a: string, b: string) => `${cerrar(a)} ${b}`;
const titulo = (pago: Pago) => `${pago.asignacion.title}, entrega ${pago.entrega.n}`;
const primeraFrenada = (pago: Pago, key: KeyId) => pago.keys[key].checks.find((check) => check.state === "frenada")?.text;

/** Lo que espera a otro, dicho desde quien mira. */
function esperaDe(pago: Pago, turno: Turno): Pendiente {
  const base = { id: pago.entrega.id, tuyo: false, titulo: titulo(pago), monto: pago.entrega.amount, folio: pago.entrega.folio };
  if (turno === "ejecutor")
    return { ...base, kind: "orden", quien: firmaDe(pago), detalle: `Falta que el ${minuscula(firmaDe(pago))} firme la orden`, tone: "espera" };
  if (turno === "proveedor") {
    const frenada = pago.keys.datos.state === "frenada";
    return {
      ...base,
      kind: "factura",
      quien: proveedorDe(pago),
      detalle: frenada ? `${proveedorDe(pago)} tiene que corregir su factura: ${primeraFrenada(pago, "datos") ?? "no cuadra con la orden"}` : `Falta la factura de ${proveedorDe(pago)}`,
      tone: frenada ? "alerta" : "espera",
    };
  }
  const llegaron = recibidas(pago);
  return {
    ...base,
    kind: "recibido",
    quien: juntaDe(pago),
    detalle:
      llegaron > 0
        ? `Llegaron ${number(llegaron)} de ${unidades(pago)}. ${juntaDe(pago)} confirma el resto cuando llegue`
        : `Falta que ${juntaDe(pago).charAt(0).toLowerCase()}${juntaDe(pago).slice(1)} confirme que llegaron ${unidades(pago)}`,
    tone: llegaron > 0 ? "alerta" : "espera",
  };
}

/**
 * Por qué no se puede elegir una oferta, o `undefined` si se puede: su propia revisión la frenó, el rubro ya no
 * tiene cupo libre o al financiador de esta compra no le alcanza. Son las reglas de `asignarOferta`, dichas desde
 * quien compra.
 */
export function porQueNo(view: Vista, convocatoria: ConvocatoriaVista, oferta: OfertaVista): string | undefined {
  if (oferta.state === "frenada") return oferta.checks.find((check) => check.state === "frenada")?.text ?? "No pasó la revisión";
  const rubro = view.rubros.find((item) => item.id === convocatoria.rubro);
  if (rubro && (rubro.blocked || oferta.amount > rubro.free)) return `A ${rubro.name.toLowerCase()} le quedan ${money(rubro.free)} libres y esta oferta cuesta ${money(oferta.amount)}`;
  const fuente = view.actores.find((item) => item.actor.id === convocatoria.buyer);
  if (fuente && oferta.amount > fuente.balance) return `Al cupo de ${actorName(convocatoria.buyer)} le quedan ${money(Math.max(fuente.balance, 0))}`;
  return undefined;
}

/** Las ofertas de una convocatoria que se pueden elegir. */
export const elegibles = (view: Vista, convocatoria: ConvocatoriaVista) => convocatoria.ofertas.filter((oferta) => !porQueNo(view, convocatoria, oferta));

/** Por qué no se puede elegir ninguna oferta de una convocatoria: lo que frena a la más barata. */
export function sinEleccion(view: Vista, convocatoria: ConvocatoriaVista): string | undefined {
  if (convocatoria.ofertas.length === 0 || elegibles(view, convocatoria).length > 0) return undefined;
  const barata = [...convocatoria.ofertas].sort((a, b) => a.unitPrice - b.unitPrice)[0];
  return porQueNo(view, convocatoria, barata);
}

/** Convocatorias de quien ejecuta: abiertas y con ofertas para elegir. */
export function convocatoriasDe(view: Vista, cuenta: Cuenta): ConvocatoriaVista[] {
  return view.convocatorias.filter(
    (convocatoria) => convocatoria.status === "abierta" && ejecutorDeFuente(view.emergencia.id, convocatoria.buyer) === cuenta.actor,
  );
}

/** Todo lo que espera algo, con lo tuyo primero. En una emergencia cerrada no hay nada que hacer. */
export function pendientesDe(view: Vista, cuenta: Cuenta, nit: string | undefined): Pendiente[] {
  if (view.emergencia.status !== "activa") return [];

  if (cuenta.rol === "proveedor" && !nit) {
    return [
      {
        id: "inscripcion",
        kind: "inscripcion",
        tuyo: true,
        titulo: "Inscribe tu empresa",
        detalle: "Con el NIT, el RUT y el representante legal. Al terminar ves con qué tope quedas y ya te puedes postular",
        href: "/proveedor/empresa?siguiente=/portal/proveedor",
        accion: "Inscribirme",
        tone: "neutral",
      },
    ];
  }

  const items: Pendiente[] = [];
  for (const pago of pagosDe(view, cuenta, nit)) {
    const turno = turnoDe(pago);
    if (!turno) continue;
    // La orden la firma el ordenador del gasto; quien eligió la oferta la ve esperando su firma.
    if (cuenta.rol === "ejecutor" && cuenta.firma && turno === "ejecutor") {
      items.push({
        id: pago.entrega.id,
        kind: "orden",
        tuyo: true,
        titulo: titulo(pago),
        detalle: frase(`${unidades(pago)} de ${proveedorDe(pago)}`, pago.asignacion.assignedBy ? `La eligió ${pago.asignacion.assignedBy}` : "Sin tu firma no gira la llave de Cupo"),
        monto: pago.entrega.amount,
        folio: pago.entrega.folio,
        accion: "Firmar la orden",
        tone: "espera",
      });
    } else if (cuenta.rol === "proveedor" && turno === "proveedor") {
      const frenada = pago.keys.datos.state === "frenada";
      items.push({
        id: pago.entrega.id,
        kind: "factura",
        tuyo: true,
        titulo: titulo(pago),
        detalle: frenada ? (primeraFrenada(pago, "datos") ?? "La factura no cuadra con la orden") : `Entregaste ${unidades(pago)}. Sin tu factura no gira la llave de Datos`,
        monto: pago.entrega.amount,
        folio: pago.entrega.folio,
        accion: frenada ? "Corregir la factura" : "Subir la factura",
        tone: frenada ? "alerta" : "espera",
      });
    } else {
      items.push(esperaDe(pago, turno));
    }
  }

  if (cuenta.rol === "ejecutor" && !cuenta.firma) {
    for (const convocatoria of convocatoriasDe(view, cuenta)) {
      // Sin ofertas, o con ofertas que ninguna se puede elegir, no hay nada que hacer todavía.
      if (convocatoria.ofertas.length === 0 || sinEleccion(view, convocatoria)) continue;
      const barata = [...convocatoria.ofertas].sort((a, b) => a.unitPrice - b.unitPrice)[0];
      items.push({
        id: convocatoria.id,
        kind: "convocatoria",
        tuyo: true,
        titulo: `${number(convocatoria.qty)} ${convocatoria.unit} para ${convocatoria.necesidadVista?.municipioName ?? "el territorio"}`,
        detalle: `${convocatoria.ofertas.length === 1 ? "Una oferta" : `${convocatoria.ofertas.length} ofertas`}. La más barata es de ${barata.supplier?.name ?? "un proveedor sin nombre"}: $${number(barata.unitPrice)} por ${convocatoria.item.toLowerCase()}`,
        monto: convocatoria.estimate,
        href: `/portal/ejecutor/convocatorias?convocatoria=${convocatoria.id}`,
        accion: "Elegir la oferta",
        tone: "neutral",
      });
    }
  }

  return items.sort((a, b) => Number(b.tuyo) - Number(a.tuyo));
}

/* ---------- La plata ---------- */

export interface Plata {
  /** Lo que el financiador puso, o el cupo que le delegaron al ejecutor. */
  delegado: number;
  asignado: number;
  girado: number;
  espera: number;
  frenado: number;
  libre: number;
}

const VACIA: Plata = { delegado: 0, asignado: 0, girado: 0, espera: 0, frenado: 0, libre: 0 };

function sumar(pagos: Pago[], delegado: number): Plata {
  const vivos = pagos.filter((pago) => !pago.rejected);
  const suma = (filter: (pago: Pago) => boolean) => vivos.filter(filter).reduce((total, pago) => total + pago.entrega.amount, 0);
  const asignado = suma(() => true);
  return {
    delegado,
    asignado,
    girado: suma((pago) => pago.phase === "pagada"),
    espera: suma((pago) => pago.phase === "espera"),
    frenado: suma((pago) => pago.phase === "frenada"),
    libre: Math.max(0, delegado - asignado),
  };
}

export interface Tramo extends Plata {
  /** El otro lado: el ejecutor, para el financiador; el financiador, para el ejecutor. */
  actor: string;
  nombre: string;
}

/** Lo que puso cada actor en esta emergencia. */
const aportado = (view: Vista, actor: string) => view.aportes.filter((aporte) => aporte.actor === actor).reduce((total, aporte) => total + aporte.amount, 0);

/** El cupo de quien ejecuta, por financiador: lo que le delegaron, lo que asignó y lo que le queda. */
export function cupoDe(view: Vista, ejecutor: string): { total: Plata; tramos: Tramo[] } {
  const fuentes = [...new Set(view.aportes.map((aporte) => aporte.actor))].filter((fuente) => ejecutorDeFuente(view.emergencia.id, fuente) === ejecutor);
  const tramos = fuentes.map((fuente) => ({
    actor: fuente,
    nombre: actorName(fuente),
    ...sumar(
      view.pagos.filter((pago) => fuenteDe(pago) === fuente),
      aportado(view, fuente),
    ),
  }));
  return { total: tramos.reduce(juntar, { ...VACIA }), tramos: tramos.sort((a, b) => b.delegado - a.delegado) };
}

/** La plata de un financiador, por quien la ejecuta. */
export function plataDe(view: Vista, financiador: string): { total: Plata; tramos: Tramo[] } {
  const ejecutor = ejecutorDeFuente(view.emergencia.id, financiador);
  const tramo: Tramo = {
    actor: ejecutor,
    nombre: actorName(ejecutor),
    ...sumar(
      view.pagos.filter((pago) => fuenteDe(pago) === financiador),
      aportado(view, financiador),
    ),
  };
  return { total: juntar({ ...VACIA }, tramo), tramos: tramo.delegado > 0 || tramo.asignado > 0 ? [tramo] : [] };
}

function juntar(total: Plata, parte: Plata): Plata {
  return {
    delegado: total.delegado + parte.delegado,
    asignado: total.asignado + parte.asignado,
    girado: total.girado + parte.girado,
    espera: total.espera + parte.espera,
    frenado: total.frenado + parte.frenado,
    libre: total.libre + parte.libre,
  };
}
