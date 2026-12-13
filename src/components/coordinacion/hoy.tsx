"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { Cifra } from "@/components/base/cifra";
import { PhaseChip } from "@/components/base/llaves";
import { PageIntro } from "@/components/base/seccion";
import { NecesidadFila } from "@/components/emergencia/necesidad-fila";
import { usePanel } from "@/components/shell/panel-shell";
import {
  aportePara,
  decididos,
  diferencias,
  hora,
  joinY,
  nbsp,
  porDecidir,
  repartoPara,
  sinComprador,
  sinCupo,
  type ConvocatoriaCupo,
} from "@/lib/coordinacion";
import { dateLong, dateShort, dateTiny, money, number, RUBRO_NAMES } from "@/lib/llaves";
import { button, card, chip, rows } from "@/lib/ui";
import { useObras } from "@/lib/obras/flujo";
import type { Vista } from "@/lib/vista";

import { Mesa } from "./decidir";
import { obrasConAlertas, ObrasHoy } from "./obras";
import { AlDia, Capitulo, LogDot, RubroTile, SeeAll, SoloLectura, useAvisos, type Tono } from "./partes";

const plural = (n: number, one: string, many: string) => `${number(n)} ${n === 1 ? one : many}`;

/** Hoy: lo que necesita la decisión de la coordinación. Si la emergencia está cerrada, lo que se decidió. */
export function CoordinacionHoy() {
  const { emergencia } = usePanel();
  return emergencia.status === "cerrada" ? <HoyCerrada /> : <HoyActiva key={emergencia.id} />;
}

function HoyActiva() {
  const { account, emergencia, view } = usePanel();
  const avisos = useAvisos();
  const frenados = porDecidir(view);
  const convocatorias = sinCupo(view);
  const nadie = sinComprador(view);
  const libre = Math.max(view.totales.comprometido - view.totales.asignado, 0);
  const obras = useObras(emergencia.id);
  const obrasAlerta = obrasConAlertas(obras);

  const pendientes = [
    frenados.length ? `${plural(frenados.length, "pago frenado espera", "pagos frenados esperan")} tu decisión` : "",
    convocatorias.length ? plural(convocatorias.length, "convocatoria no cabe en su rubro", "convocatorias no caben en su rubro") : "",
    nadie.length ? `${plural(nadie.length, "necesidad no tiene", "necesidades no tienen")} quien ${nadie.length === 1 ? "la" : "las"} compre` : "",
    obrasAlerta ? plural(obrasAlerta, "obra tiene alertas", "obras tienen alertas") : "",
  ].filter(Boolean);
  const lead = pendientes.length
    ? `${joinY(pendientes)}.`
    : "Nada espera tu decisión. Si una regla frena un pago o una convocatoria se queda sin cupo, aparece aquí.";
  const alDia = [
    frenados.length || avisos.items.length ? "" : "Ningún pago frenado espera tu decisión",
    convocatorias.length ? "" : "Todas las convocatorias abiertas caben en su rubro",
    nadie.length ? "" : "Cada necesidad del territorio tiene quien la compre o una convocatoria abierta",
    obras.length > 0 && obrasAlerta === 0 ? (obras.length === 1 ? "La obra de reconstrucción va sin alertas" : "Las obras de reconstrucción van sin alertas") : "",
  ].filter(Boolean);
  const showMesa = frenados.length > 0 || avisos.items.length > 0;
  const sobre = view.rubros.filter((rubro) => rubro.over > 0);
  const blockedNeeds = nadie.filter((necesidad) => view.rubros.find((rubro) => rubro.id === necesidad.rubro)?.blocked);
  const blockedRubros = [...new Set(blockedNeeds.map((necesidad) => necesidad.rubro))];

  // Cada capítulo tiene su fondo; lo último va en papel salvo que sea lo único que hay.
  const ultimoTono: Tono = showMesa || convocatorias.length || nadie.length || obras.length ? "papel" : "blanco";

  return (
    <div>
      <PageIntro
        title="Lo que necesita tu decisión hoy"
        lead={lead}
        aside={
          view.totales.frenado > 0 ? (
            <Cifra label="Frenado, espera tu decisión" value={view.totales.frenado} tone="alerta" note={plural(frenados.length, "pago", "pagos")} />
          ) : (
            <Cifra label="Libre para asignar" value={libre} note={`De ${money(view.totales.comprometido)} comprometidos`} />
          )
        }
      />
      <AlDia items={alDia} />
      {alDia.length ? <div className="h-16" /> : null}

      {sobre.length > 0 ? (
        <Capitulo
          id="sobre-tope"
          tono="blanco"
          title={view.totales.deficit > 0 ? "La caja no cubre lo ya asignado" : "Rubros por encima de su tope"}
          lead={
            view.totales.deficit > 0
              ? `Salió plata y lo asignado supera la caja en ${money(view.totales.deficit)}. Lo asignado no se deshace: ningún rubro admite compras hasta que entre plata o rechaces un pago.`
              : "Salió plata de la caja o cambió el reparto después de asignar. Lo asignado no se deshace: el rubro se fija ahí, no admite más compras y los demás ceden esa diferencia."
          }
          action={
            <Link href="/coordinacion/plan" className={button({ variant: "secondary", size: "sm" })}>
              Mover el reparto
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          }
        >
          <ul className={rows}>
            {sobre.map((rubro) => (
              <li key={rubro.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8 gap-y-1 py-5">
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2 text-[16px] font-semibold text-tinta">
                    {rubro.name}
                    <span className={chip("alerta")}>Sin cupo</span>
                  </span>
                  <span className="block text-[14.5px] text-niebla">
                    Tiene {money(rubro.assigned)} asignados y por su {rubro.pct} % le tocan {money(rubro.share)}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block text-[13px] text-niebla">Por encima de su tope</span>
                  <span className="num font-display text-[22px] font-semibold tracking-[-0.03em] text-alerta">{money(rubro.over)}</span>
                </span>
              </li>
            ))}
          </ul>
        </Capitulo>
      ) : null}

      {showMesa ? (
        <Capitulo
          id="frenados"
          tono="noche"
          title="La mesa de decisión"
          lead="Una regla frenó estos pagos antes de salir y ahora los decides tú. Uno a la vez: mira qué pasó, elige y deja una nota corta."
          action={
            <Link href="/coordinacion/pagos?estado=frenada" className={button({ variant: "outlineLight", size: "sm" })}>
              Verlos en la lista de pagos
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          }
        >
          <Mesa pagos={frenados} who={account.name} avisos={avisos.items} onDone={avisos.add} onClose={avisos.close} />
        </Capitulo>
      ) : null}

      {convocatorias.length > 0 ? (
        <Capitulo
          id="cupo"
          tono="piedra"
          title="Convocatorias sin cupo"
          lead="Quien compra ya las publicó, pero el rubro no tiene plata libre para asignarlas. Tienes dos salidas."
        >
          <div className="space-y-6">
            {convocatorias.map((item) => (
              <SinCupo key={item.convocatoria.id} item={item} view={view} />
            ))}
          </div>
        </Capitulo>
      ) : null}

      {nadie.length > 0 ? (
        <Capitulo
          id="falta"
          tono="blanco"
          title="Lo que nadie está comprando"
          lead="Las alcaldías lo pidieron en su evaluación de daños y no tiene una convocatoria abierta. Quien compra puede publicarla."
          action={<SeeAll href={`/emergencias/${emergencia.id}/territorio`}>Ver todo el territorio</SeeAll>}
        >
          {blockedRubros.length > 0 ? (
            <p className="mb-8 flex flex-wrap items-center gap-x-3 gap-y-2 text-[16px] text-tinta">
              <span className={chip("alerta")}>Sin cupo</span>
              {joinY(blockedRubros.map((id) => RUBRO_NAMES[id]))} no {blockedRubros.length === 1 ? "tiene" : "tienen"} plata libre:{" "}
              {plural(blockedNeeds.length, "necesidad", "necesidades")} de esta lista no se pueden comprar hasta que muevas el reparto.
            </p>
          ) : null}
          <ul className={rows}>
            {nadie.slice(0, 5).map((necesidad) => (
              <NecesidadFila key={necesidad.id} necesidad={necesidad} />
            ))}
          </ul>
          {nadie.length > 5 ? <p className="mt-5 text-[15px] text-niebla">Y {plural(nadie.length - 5, "necesidad más", "necesidades más")} en el territorio.</p> : null}
        </Capitulo>
      ) : null}

      <ObrasHoy obras={obras} tono="piedra" />

      <Ultimo view={view} tono={ultimoTono} />
    </div>
  );
}

/** Una convocatoria que no cabe: cuánto cuesta, cuánto tiene libre su rubro y las dos salidas, con sus cifras. */
function SinCupo({ item, view }: { item: ConvocatoriaCupo; view: Vista }) {
  const { convocatoria, rubro, cost } = item;
  const name = RUBRO_NAMES[rubro];
  const reparto = repartoPara(view, rubro, cost);
  const aporte = aportePara(view, rubro, cost);
  const puntos = reparto ? reparto[rubro] - view.pcts[rubro] : 0;
  const donors = reparto ? diferencias(view.pcts, reparto).down.map((id) => RUBRO_NAMES[id].toLowerCase()) : [];
  const blocked = view.rubros.find((row) => row.id === rubro)?.blocked;

  return (
    <article className={`${card} p-7 md:p-10`}>
      <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
        <div className="flex gap-5">
          <RubroTile rubro={rubro} className="size-12" />
          <div className="min-w-0">
            <h3 className="font-display text-[26px] leading-tight font-semibold tracking-[-0.025em] text-tinta">
              {number(convocatoria.qty)} {convocatoria.unit} para {convocatoria.necesidadVista?.municipioName ?? "el territorio"}
            </h3>
            <p className="mt-1.5 text-[15px] text-niebla">
              La publicó {convocatoria.buyerName} el {dateShort(convocatoria.opened)} y cierra el {dateShort(convocatoria.closes)}.{" "}
              {convocatoria.ofertas.length ? plural(convocatoria.ofertas.length, "oferta espera", "ofertas esperan") : "Todavía no tiene ofertas"}.
            </p>
          </div>
        </div>
        <div className="md:text-right">
          <p className="text-[14px] font-medium text-niebla">Cuesta unos</p>
          <p className="mt-1 num font-display text-[40px] leading-none font-semibold tracking-[-0.035em] text-tinta">{money(cost)}</p>
        </div>
      </div>

      <div className="mt-7 border-l-2 border-alerta pl-5">
        <p className="text-[13.5px] font-semibold text-alerta">{blocked ? `${name} está en su tope` : `A ${name.toLowerCase()} no le alcanza`}</p>
        <p className="mt-1.5 text-[18px] leading-snug text-tinta">
          {name} tiene {money(item.before.free)} libres y esta compra cuesta unos {money(cost)}: la llave de Cupo no giraría.
        </p>
      </div>

      <div className="mt-9 grid gap-10 border-t border-linea pt-8 md:grid-cols-2">
        <div className="flex flex-col">
          <p className="text-[16px] font-semibold text-tinta">Mover el reparto</p>
          <p className="mt-1.5 flex-1 text-[15px] leading-relaxed text-niebla">
            {reparto
              ? `Con ${reparto[rubro]} % para ${name.toLowerCase()} (hoy tiene ${view.pcts[rubro]} %) cabe. Los ${puntos} puntos saldrían de ${joinY(donors)}, que tienen plata libre.`
              : `Ningún otro rubro tiene plata libre para cederle a ${name.toLowerCase()}.`}
          </p>
          {reparto ? (
            <Link href={`/coordinacion/plan?ajustar=${convocatoria.id}`} className={`${button({ variant: "primary", size: "sm" })} mt-5 self-start`}>
              Mover {puntos} {puntos === 1 ? "punto" : "puntos"} a {name.toLowerCase()}
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          ) : null}
        </div>
        <div className="flex flex-col">
          <p className="text-[16px] font-semibold text-tinta">Esperar un aporte</p>
          <p className="mt-1.5 flex-1 text-[15px] leading-relaxed text-niebla">
            {aporte
              ? `Con el reparto de hoy, cabe si entran ${money(aporte)} o más a la caja: los topes suben solos.`
              : "Con el reparto de hoy, ningún aporte razonable la hace caber: hay que mover el reparto."}
          </p>
          <Link href="/coordinacion/caja#aporte" className={`${button({ variant: "secondary", size: "sm" })} mt-5 self-start`}>
            Registrar un aporte
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </div>
      </div>
    </article>
  );
}

/** Las cinco líneas más recientes de la bitácora, en una línea de tiempo de izquierda a derecha. */
function Ultimo({ view, tono }: { view: Vista; tono: Tono }) {
  const entries = view.log.slice(0, 5).reverse();
  const bg = tono === "blanco" ? "ring-white" : tono === "piedra" ? "ring-piedra" : "ring-papel";
  return (
    <Capitulo
      id="ultimo"
      tono={tono}
      title="Lo último que pasó"
      lead="Cada acción de cada actor deja una línea en la bitácora. La más reciente va a la derecha."
      action={<SeeAll href="/coordinacion/bitacora">Ver la bitácora completa</SeeAll>}
      last
    >
      <ol className="relative grid gap-y-8 lg:grid-cols-5 lg:gap-x-8">
        <span aria-hidden className="absolute top-[7px] right-0 left-0 hidden h-px bg-humo/60 lg:block" />
        {entries.map((entry, index) => (
          <li key={`${entry.at}-${index}`} className="relative flex gap-4 lg:block">
            <LogDot what={entry.what} ring={bg} />
            <div className="min-w-0 lg:mt-5">
              <p className="num text-[13.5px] text-niebla">
                {dateTiny(entry.at)}, {hora(entry.at)}
              </p>
              <p className="mt-1 text-[15px] font-semibold text-tinta">{entry.who}</p>
              <p className="mt-1 text-[15px] leading-snug text-tinta">{nbsp(entry.what)}</p>
            </div>
          </li>
        ))}
      </ol>
    </Capitulo>
  );
}

/** Una emergencia cerrada: su nota, lo que decidió la coordinación y lo último que pasó. Nada se puede cambiar. */
function HoyCerrada() {
  const { emergencia, view } = usePanel();
  const hechos = decididos(view);
  return (
    <div>
      <PageIntro
        title="Esta emergencia ya se cerró"
        lead={`Duró ${number(view.day)} días. Su reparto, su caja, sus pagos y su bitácora quedan para consulta, y su calificación sirve de punto de partida a la próxima emergencia parecida.`}
        aside={
          <div>
            <Cifra
              label="Calificación al cierre"
              value={view.calificacion.nota}
              format={(value) => `${value.toLocaleString("es-CO", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} de 5`}
            />
            <Link
              href={`/emergencias/${emergencia.id}/calificacion`}
              className="mt-3 inline-block text-[14.5px] font-medium text-tinta underline decoration-humo underline-offset-4 hover:decoration-tinta"
            >
              Ver la calificación
            </Link>
          </div>
        }
      />
      <SoloLectura end={emergencia.end} />
      <div className="h-16" />

      <Capitulo id="decidido" tono="noche" title="Lo que decidió la coordinación" lead="Los pagos que una regla frenó y que decidió una persona, con su nota.">
        {hechos.length ? (
          <ul className="divide-y divide-white/15 border-y border-white/15">
            {hechos.map((pago) => (
              <li key={pago.entrega.id} className="grid gap-x-10 gap-y-3 py-8 md:grid-cols-[11rem_minmax(0,1fr)_auto] md:items-start">
                <span className="num text-[14px] text-white/55">{pago.entrega.decision ? dateLong(pago.entrega.decision.date) : ""}</span>
                <span className="min-w-0">
                  <span className="block text-[18px] font-semibold text-white">
                    {pago.asignacion.title}
                    <span className="font-normal text-white/60">, entrega {pago.entrega.n}</span>
                  </span>
                  <span className="mt-2 block text-[clamp(1.2rem,1.6vw,1.4rem)] leading-snug text-white">«{pago.entrega.decision?.note}»</span>
                  <span className="mt-2 block text-[14px] text-white/55">
                    {pago.entrega.folio}. Lo decidió {pago.entrega.decision?.by.toLowerCase()}
                  </span>
                </span>
                <span className="flex items-center gap-4 md:flex-col md:items-end">
                  <span className="num font-display text-[28px] font-semibold tracking-[-0.03em] text-white">{money(pago.entrega.amount)}</span>
                  <PhaseChip phase={pago.phase} rejected={pago.rejected} />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[17px] text-white/70">Ninguna regla frenó un pago que tuviera que decidir una persona.</p>
        )}
      </Capitulo>

      <Ultimo view={view} tono="papel" />
    </div>
  );
}
