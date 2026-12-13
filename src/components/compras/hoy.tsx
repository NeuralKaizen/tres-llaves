"use client";

import { PageIntro } from "@/components/base/seccion";
import { PagoFila } from "@/components/emergencia/pago-fila";
import { ObraHoyEntidad } from "@/components/obra/hoy";
import { usePanel } from "@/components/shell/panel-shell";
import { ACCOUNTS } from "@/lib/cuentas";
import {
  bolsaDe,
  esperaDecision,
  esperaFirma,
  esperaJunta,
  misConvocatorias,
  misPagos,
  pendientes,
  plural,
} from "@/lib/compras";
import { money } from "@/lib/llaves";
import { rows } from "@/lib/ui";

import { Capitulo, ConvocatoriaFila, Firmas, JuntaFila, LinkButton, NecesidadCompra, SaldoAside, SaldoBar, SoloLectura, useFirmados } from "./partes";

/** "a, b y c". */
const joinY = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} y ${items.at(-1)}`);

/**
 * La bandeja del ordenador del gasto: lo que espera su firma, con lo que tiene que mirar antes de firmar, y las
 * alertas de las compras de su entidad. No publica, no compara y no asigna.
 */
function BandejaFirmas() {
  const { account, view, emergencia } = usePanel();
  const actor = account.actor ?? "";
  const closed = emergencia.status === "cerrada";
  const bolsa = bolsaDe(view, actor);
  const pagos = misPagos(view, actor);
  const firma = pagos.filter(esperaFirma);
  const frenados = pagos.filter(esperaDecision);
  const junta = pagos.filter(esperaJunta);
  const justificados = firma.filter((pago) => pago.asignacion.justificacion);
  const [signed, onSigned] = useFirmados();
  const compras = ACCOUNTS.find((item) => item.actor === actor && !item.firma);
  const monto = firma.reduce((sum, pago) => sum + pago.entrega.amount, 0);

  const lead = closed
    ? `Esta emergencia cerró. Se asignaron ${money(bolsa.assigned)} y se giraron ${money(bolsa.paid)}.`
    : firma.length
      ? `${plural(firma.length, "pago espera", "pagos esperan")} tu firma y ${firma.length === 1 ? "vale" : "suman"} ${money(monto)}.${justificados.length ? ` ${plural(justificados.length, "se asignó", "se asignaron")} con justificación: léela antes de firmar.` : ""}`
      : `No hay nada por firmar. Cuando ${compras?.name ?? "la cuenta de compras"} asigne una oferta, el pago aparece aquí.`;

  return (
    <>
      <PageIntro title={closed ? "Así quedó lo que firmaste" : "Lo que espera tu firma"} lead={lead} aside={<SaldoAside bolsa={bolsa} />} />
      <SaldoBar bolsa={bolsa} wide className="pb-14 lg:pb-16" />

      {closed ? <SoloLectura /> : null}

      {firma.length > 0 || signed.length > 0 ? (
        <Capitulo
          tone="noche"
          id="firma"
          title={firma.length > 0 ? "Falta tu firma" : "Firmaste"}
          lead={`Eres quien ordena el gasto. Las ofertas las eligió ${compras?.name ?? "la cuenta de compras"}; sin tu firma no gira la llave de Cupo y el pago no sale.`}
        >
          <Firmas pagos={firma} signed={signed} onSigned={onSigned} />
        </Capitulo>
      ) : null}

      {frenados.length > 0 ? (
        <Capitulo
          id="frenados"
          title="Alertas en las compras de tu entidad"
          lead="Una regla detuvo estos pagos y los decide coordinación. La plata sigue en la caja."
          action={<LinkButton href="/compras/pagos?estado=frenada">Ver los frenados</LinkButton>}
        >
          <ul className={rows}>
            {frenados.map((pago) => (
              <PagoFila key={pago.entrega.id} pago={pago} />
            ))}
          </ul>
        </Capitulo>
      ) : null}

      <ObraHoyEntidad tone="piedra" />

      <Capitulo
        tone="white"
        id="resto"
        title="Lo que ya firmaste"
        lead={
          junta.length
            ? `${plural(junta.length, "entrega ya tiene", "entregas ya tienen")} cupo y factura, y ${junta.length === 1 ? "espera" : "esperan"} el recibido de la comunidad.`
            : "Cada pago con su folio común, en qué va y sus tres llaves."
        }
      >
        <div className="flex flex-wrap gap-3">
          <LinkButton href="/compras/pagos" variant="primary">
            Ver los {pagos.length} pagos
          </LinkButton>
          <LinkButton href="/compras/aporte">Ver en qué se fue el aporte</LinkButton>
        </div>
        <p className="mt-6 max-w-[40rem] text-[14px] leading-relaxed text-niebla">
          Esta cuenta no publica convocatorias, no compara ofertas y no asigna: eso lo hace {compras?.name ?? "la cuenta de compras"}. Quien asigna y quien aprueba son siempre dos cuentas
          distintas.
        </p>
      </Capitulo>
    </>
  );
}

/** Hoy: lo que necesita a quien compra, primero lo que solo él puede hacer. El ordenador del gasto ve su bandeja de firmas. */
export function ComprasHoy() {
  const { account } = usePanel();
  return account.firma ? <BandejaFirmas /> : <HoyDeCompras />;
}

function HoyDeCompras() {
  const { account, view, emergencia } = usePanel();
  const actor = account.actor ?? "";
  const closed = emergencia.status === "cerrada";
  const bolsa = bolsaDe(view, actor);
  const pagos = misPagos(view, actor);
  const firma = pagos.filter(esperaFirma);
  const junta = pagos.filter(esperaJunta);
  const frenados = pagos.filter(esperaDecision);
  const abiertas = misConvocatorias(view, actor)
    .filter((convocatoria) => convocatoria.status === "abierta")
    .sort((a, b) => b.ofertas.length - a.ofertas.length);
  const conOfertas = abiertas.filter((convocatoria) => convocatoria.ofertas.length > 0);
  const falta = pendientes(view);
  const [signed, onSigned] = useFirmados();

  const tasks = [
    firma.length ? plural(firma.length, "pago espera la firma del ordenador del gasto", "pagos esperan la firma del ordenador del gasto") : "",
    conOfertas.length ? `${plural(conOfertas.length, "convocatoria tiene", "convocatorias tienen")} ofertas por revisar` : "",
    junta.length ? plural(junta.length, "entrega espera a la junta", "entregas esperan a la junta") : "",
  ].filter(Boolean);

  const lead = closed
    ? `Esta emergencia cerró. Asignaste ${money(bolsa.assigned)} y se giraron ${money(bolsa.paid)}: mira en qué se fue tu plata.`
    : tasks.length
      ? `Hoy ${joinY(tasks)}.`
      : "No tienes nada pendiente. Mira lo que falta en el territorio y publica lo que vas a comprar.";

  return (
    <>
      <PageIntro title={closed ? "Así quedó tu compra" : "Lo que te toca hoy"} lead={lead} aside={<SaldoAside bolsa={bolsa} />} />
      <SaldoBar bolsa={bolsa} wide className="pb-14 lg:pb-16" />

      {closed ? <SoloLectura /> : null}

      {firma.length > 0 || signed.length > 0 ? (
        <Capitulo
          tone="noche"
          id="firma"
          title={firma.length > 0 ? "Esperan la firma del ordenador del gasto" : "Firmados"}
          lead="Quien asigna no aprueba: el cupo lo firma otra cuenta de tu entidad. Sin esa firma no gira la llave de Cupo y el pago no sale."
        >
          <Firmas pagos={firma} signed={signed} onSigned={onSigned} />
        </Capitulo>
      ) : null}

      {abiertas.length > 0 ? (
        <Capitulo
          rule={firma.length === 0 && signed.length === 0}
          id="convocatorias"
          title="Tus convocatorias abiertas"
          lead="Mira quién se postuló, compara los precios y asigna la mejor oferta."
          action={<LinkButton href="/compras/convocatorias">Ver todas tus convocatorias</LinkButton>}
        >
          <ul className={rows}>
            {abiertas.map((convocatoria) => (
              <ConvocatoriaFila key={convocatoria.id} convocatoria={convocatoria} />
            ))}
          </ul>
        </Capitulo>
      ) : null}

      {junta.length > 0 ? (
        <Capitulo
          tone="white"
          id="junta"
          title="Esperan a la junta"
          lead="Ya hay cupo y factura. Cuando la junta confirme con su código, el pago gira solo. Si la junta perdió el código, aquí lo tienes."
        >
          <ul className={rows}>
            {junta.map((pago) => (
              <JuntaFila key={pago.entrega.id} pago={pago} />
            ))}
          </ul>
          <p className="mt-5 text-[13.5px] text-niebla">Estos códigos solo los ven tú y la junta. No aparecen en la página pública ni en el panel del proveedor.</p>
        </Capitulo>
      ) : null}

      {frenados.length > 0 ? (
        <Capitulo
          rule={junta.length === 0 && abiertas.length > 0}
          id="frenados"
          title="Frenados en tus compras"
          lead="Una regla los detuvo y los decide coordinación. Tu plata sigue en la caja."
          action={<LinkButton href="/compras/pagos?estado=frenada">Ver tus frenados</LinkButton>}
        >
          <ul className={rows}>
            {frenados.map((pago) => (
              <PagoFila key={pago.entrega.id} pago={pago} />
            ))}
          </ul>
        </Capitulo>
      ) : null}

      <ObraHoyEntidad />

      {!closed && falta.length > 0 ? (
        <Capitulo
          tone="piedra"
          id="falta"
          title="Lo que podrías comprar"
          lead="Lo que pidieron las alcaldías y nadie está comprando. Elige una necesidad y publica la convocatoria."
          action={<LinkButton href="/compras/comprar">Ver las {falta.length} necesidades</LinkButton>}
        >
          <ul className={rows}>
            {falta.slice(0, 5).map((necesidad) => (
              <NecesidadCompra key={necesidad.id} necesidad={necesidad} href={`/compras/comprar?necesidad=${necesidad.id}`} />
            ))}
          </ul>
        </Capitulo>
      ) : null}

      {closed ? (
        <Capitulo tone="white" id="cierre" title="Tus pagos y tu aporte" lead="Todo quedó registrado con su folio común. Puedes revisarlo, pero ya no cambiarlo.">
          <div className="flex flex-wrap gap-3">
            <LinkButton href="/compras/pagos" variant="primary">
              Ver tus {pagos.length} pagos
            </LinkButton>
            <LinkButton href="/compras/aporte">Ver en qué se fue tu aporte</LinkButton>
          </div>
        </Capitulo>
      ) : null}
    </>
  );
}
