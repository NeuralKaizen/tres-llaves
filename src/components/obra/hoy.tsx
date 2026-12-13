"use client";

// La obra dentro de «Hoy»: lo que le toca a cada parte, con el botón que lleva a hacerlo. Antes la obra vivía
// en una pestaña aparte y «Hoy» no sabía que existía.

import Link from "next/link";

import { Capitulo, type FranjaTone } from "@/components/compras/partes";
import { usePanel } from "@/components/shell/panel-shell";
import { dateShort, money } from "@/lib/llaves";
import type { ObraVista } from "@/lib/obras/calculo";
import { obraDelContratista, obrasDeLaEntidad } from "@/lib/obras/datos";
import { useObra } from "@/lib/obras/flujo";
import { button, dot, rows, type Tone } from "@/lib/ui";

import { Avance } from "./partes";

interface Tarea {
  id: string;
  tone: Tone;
  titulo: string;
  detalle: string;
  /** Sin enlace, la tarea es de otro: se dice quién la tiene. */
  href?: string;
  accion?: string;
}

function Tareas({ tareas }: { tareas: Tarea[] }) {
  return (
    <ul className={rows}>
      {tareas.map((tarea) => (
        <li key={tarea.id} className="grid gap-x-10 gap-y-3 py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <div className="flex items-start gap-4">
            <span className={`mt-2 size-2.5 shrink-0 rounded-full ${dot[tarea.tone]}`} aria-hidden />
            <span>
              <span className="block text-[17px] font-semibold text-tinta">{tarea.titulo}</span>
              <span className="mt-1 block max-w-[44rem] text-[15px] leading-snug text-niebla">{tarea.detalle}</span>
            </span>
          </div>
          {tarea.href ? (
            <Link href={tarea.href} className={button({ variant: tarea.tone === "neutral" ? "secondary" : "primary", size: "sm" })}>
              {tarea.accion}
            </Link>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** Lo que le toca hoy a quien construye, en el orden en que le destraba la plata. */
export function tareasDelContratista(vista: ObraVista): Tarea[] {
  const tareas: Tarea[] = [];
  for (const hito of vista.hitos) {
    if (hito.estado === "frenado" && hito.factura && hito.acta) {
      tareas.push({
        id: `frenada-${hito.id}`,
        tone: "alerta",
        titulo: `Tu factura ${hito.factura.numero} quedó frenada`,
        detalle: `Cobra ${money(hito.factura.valor)} y el acta parcial ${hito.acta.numero} de «${hito.name}» es por ${money(hito.acta.valor)}. Presenta una igual al acta.`,
        href: "/proveedor/obra/facturas",
        accion: "Corregir la factura",
      });
    } else if (hito.estado === "por-factura" && hito.acta) {
      tareas.push({
        id: `factura-${hito.id}`,
        tone: "ok",
        titulo: `Ya puedes facturar «${hito.name}»`,
        detalle: `La interventoría aprobó el acta parcial ${hito.acta.numero} por ${money(hito.acta.valor)}. Con una factura igual al acta sale tu pago.`,
        href: "/proveedor/obra/facturas",
        accion: "Presentar la factura",
      });
    }
  }
  // Las anotaciones sin responder van antes del folio: tienen plazo y, vencidas, las ve la entidad.
  for (const nota of vista.notas.filter((item) => (item.para ?? "contratista") === "contratista" && (item.estado === "abierta" || item.estado === "vencida"))) {
    const quien = nota.de === "interventoria" ? "la interventoría" : "la supervisión";
    tareas.push({
      id: `nota-${nota.id}`,
      tone: nota.estado === "vencida" ? "alerta" : "espera",
      titulo: nota.estado === "vencida" ? `Una anotación de ${quien} lleva ${nota.vencida === 1 ? "un día vencida" : `${nota.vencida} días vencida`}` : `Tienes una anotación de ${quien} por responder`,
      detalle: `«${nota.texto}» ${nota.estado === "vencida" ? `Tenías hasta el ${dateShort(nota.plazo)}` : `Tienes hasta el ${dateShort(nota.plazo)}`}. Tu respuesta queda escrita en la bitácora y quien la pidió la cierra.`,
      href: "/proveedor/obra",
      accion: "Responder",
    });
  }
  if (!vista.reportoHoy) {
    tareas.push({
      id: "reporte",
      tone: "espera",
      titulo: "Falta el folio de hoy",
      detalle:
        vista.racha > 0
          ? `Llevas ${vista.racha} días hábiles seguidos sin folio. Esos días ya no se pueden llenar y quedan a la vista en la página pública.`
          : "Qué se hizo, cuánto, con quién, el tiempo, la seguridad y las fotos. Lo firma el residente y ya no se edita.",
      href: "/proveedor/obra",
      accion: "Firmar el folio de hoy",
    });
  }
  for (const hito of vista.hitos.filter((item) => item.estado === "por-junta")) {
    tareas.push({
      id: `junta-${hito.id}`,
      tone: "neutral",
      titulo: `«${hito.name}» espera a la junta`,
      detalle: "La interventoría lo confirmó completo. Falta que la junta del barrio confirme con su código; después viene el acta y con ella presentas la factura.",
    });
  }
  for (const hito of vista.hitos.filter((item) => item.estado === "por-acta")) {
    tareas.push({
      id: `acta-${hito.id}`,
      tone: "neutral",
      titulo: `«${hito.name}» espera su acta parcial`,
      detalle: "Está completo y confirmado en el sitio. La interventoría aprueba el acta; con ella presentas la factura.",
    });
  }
  if (vista.pendientes.length > 0) {
    tareas.push({
      id: "pendientes",
      tone: "neutral",
      titulo: `${vista.pendientes.length === 1 ? "Un folio espera" : `${vista.pendientes.length} folios esperan`} a la interventoría`,
      detalle: "Mientras no los mida en el sitio no cuentan como avance.",
    });
  }
  if (vista.atraso >= 5) {
    tareas.push({
      id: "atraso",
      tone: "neutral",
      titulo: `Vas ${Math.round(vista.atraso)} puntos atrás del programa`,
      detalle: `El programa pactado pide ${Math.round(vista.programado)} % hoy y la interventoría ha medido ${Math.round(vista.comprobado)} %. Lo ven igual la entidad y la ciudadanía.`,
    });
  }
  return tareas;
}

/** La obra del contratista en su «Hoy»: sus tareas y en qué va su obra, su plata y su plazo. */
export function ObraHoyContratista({ tone = "white" }: { tone?: FranjaTone }) {
  const { nit, emergencia } = usePanel();
  const vista = useObra(obraDelContratista(nit)?.id);
  if (!vista || vista.obra.emergencia !== emergencia.id) return null;
  const tareas = tareasDelContratista(vista);
  return (
    <>
      <Capitulo
        tone={tone}
        id="obra-hoy"
        title={tareas.some((tarea) => tarea.href) ? "Lo que te toca en tu obra" : "Tu obra está al día"}
        lead={vista.obra.title}
        action={
          <Link href="/proveedor/obra/facturas" className={button({ variant: "secondary", size: "sm" })}>
            Ver cuándo sale cada pago
          </Link>
        }
      >
        {tareas.length ? <Tareas tareas={tareas} /> : <p className="text-[16px] text-niebla">Ya firmaste el folio de hoy y no hay anotaciones ni facturas por atender.</p>}
      </Capitulo>
      <Capitulo
        tone="piedra"
        id="obra-avance"
        title="Tu obra, tu plata y tu plazo"
        lead={`El avance no lo escribe nadie: sale de las cantidades que la interventoría midió. El programa pactado pide ${Math.round(vista.programado)} % hoy.`}
        action={
          <Link href={`/emergencias/${vista.obra.emergencia}/obra`} className={button({ variant: "secondary", size: "sm" })}>
            Ver la página pública de la obra
          </Link>
        }
      >
        <Avance vista={vista} />
      </Capitulo>
    </>
  );
}

/** La obra de la entidad en su «Hoy»: en qué va, qué pagó y qué alertas tiene, con el paso a verla completa. */
export function ObraHoyEntidad({ tone = "white" }: { tone?: FranjaTone }) {
  const { account, emergencia } = usePanel();
  const vista = useObra(obrasDeLaEntidad(account.actor, emergencia.id)[0]?.id);
  if (!vista) return null;
  const { obra } = vista;
  const entre = vista.hitos.filter((hito) => hito.estado === "por-acta" || hito.estado === "por-factura");
  const tareas: Tarea[] = [
    // Las alertas que la supervisión puede mover llevan su botón: el requerimiento queda en la bitácora con plazo.
    ...vista.alertas.map((alerta) => ({
      id: alerta.id,
      tone: alerta.tone,
      titulo: alerta.titulo,
      detalle: alerta.detalle,
      ...(alerta.id === "revision-lenta"
        ? { href: "/compras/obras#anotaciones", accion: "Requerir a la interventoría" }
        : alerta.id === "racha"
          ? { href: "/compras/obras#anotaciones", accion: "Requerir al contratista" }
          : alerta.id.startsWith("nota-")
            ? { href: "/compras/obras#anotaciones", accion: "Ver la anotación" }
            : {}),
    })),
    ...entre.map((hito) => ({
      id: `entre-${hito.id}`,
      tone: "espera" as const,
      titulo: `«${hito.name}» está entre el acta y la factura`,
      detalle:
        hito.estado === "por-acta"
          ? "Está completo, confirmado en el sitio y por la junta. Falta que la interventoría apruebe su acta parcial."
          : `Tiene acta aprobada por ${money(hito.valor)}. El pago sale cuando el contratista presente una factura igual al acta.`,
    })),
  ];
  return (
    <Capitulo
      tone={tone}
      id="obra-hoy"
      title="Tu obra"
      lead={`${obra.title}, que construye ${obra.contratistaName}: ${Math.round(vista.comprobado)} % comprobado en el sitio y ${money(vista.giradoValor)} pagados de ${money(obra.valor)}.`}
      action={
        <Link href="/compras/obras" className={button({ size: "sm" })}>
          Ver la obra
        </Link>
      }
    >
      {tareas.length ? <Tareas tareas={tareas} /> : <p className="text-[16px] text-niebla">Sin alertas. No has pagado nada que no tenga acta aprobada y factura igual al acta.</p>}
    </Capitulo>
  );
}
