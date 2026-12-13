"use client";

// La pantalla de la entidad que contrata la obra: en qué va, qué pagó y con qué soporte, y el expediente completo
// del contrato. No confirma avance ni aprueba actas: eso es de la interventoría. Paga contra acta y factura.

import Link from "next/link";

import { Cifra } from "@/components/base/cifra";
import { Empty, PageIntro } from "@/components/base/seccion";
import { Capitulo } from "@/components/compras/partes";
import { usePanel } from "@/components/shell/panel-shell";
import { dateLong, dateShort, money } from "@/lib/llaves";
import { obrasDeLaEntidad } from "@/lib/obras/datos";
import { useObra } from "@/lib/obras/flujo";
import { button } from "@/lib/ui";

import { Expediente } from "./expediente";
import { DiaADia, Folio } from "./folio";
import { Alertas, Avance, CodigosJunta, Hitos, Ruta } from "./partes";
import { InformeRecibido } from "./informe";
import { Anotar, Cronograma, CurvaAvance, Indicadores, Notas } from "./seguimiento";

/** La obra que contrató esta entidad en la emergencia que está viendo: en qué va, o su expediente. */
export function ObraEntidad({ seccion = "obra" }: { seccion?: "obra" | "bitacora" | "expediente" }) {
  const { account, emergencia } = usePanel();
  const vista = useObra(obrasDeLaEntidad(account.actor, emergencia.id)[0]?.id);

  if (!vista) {
    return (
      <>
        <PageIntro title="Las obras que contrataste" lead="Cada obra de reconstrucción con su contrato, sus actas, sus facturas y lo que se ha pagado." />
        <div className="py-16">
          <Empty title="Esta entidad no tiene obras contratadas en esta emergencia">En la demo, la obra de ejemplo la contrató la Gobernación del Chocó en el terremoto del 10 de agosto.</Empty>
        </div>
      </>
    );
  }

  const { obra } = vista;

  if (seccion === "expediente") {
    return (
      <>
        <PageIntro title="El expediente del contrato" lead={`${obra.title}, contrato ${obra.contrato.numero}. Todo lo que se firmó antes de empezar y lo que la obra va dejando. Abre cada documento para ver qué dice.`} />
        <div className="border-t border-linea py-14 lg:py-16">
          <Expediente vista={vista} />
        </div>
      </>
    );
  }

  if (seccion === "bitacora") {
    const ultimos = vista.reportes.slice(0, 3);
    return (
      <>
        <PageIntro
          title="La bitácora, día a día"
          lead={`${obra.title}. Cada día hábil tiene un folio firmado por el residente de obra, ${obra.residente}, y medido en el sitio por la interventoría. Lo que no está aquí, no pasó.`}
          aside={
            <div className="grid grid-cols-2 gap-8 lg:w-[26rem]">
              <Cifra size="md" label="Folios firmados" value={vista.reportes.length} format={(value) => String(Math.round(value))} note={`${vista.indicadores.fotos} fotos`} />
              <Cifra size="md" tone={vista.racha >= 2 ? "alerta" : undefined} label="Días hábiles sin folio" value={vista.sinReporte} format={(value) => String(Math.round(value))} note={vista.racha > 0 ? `${vista.racha} seguidos hasta ayer` : vista.sinReporte > 0 ? "Ya no se pueden llenar" : "Ninguno hasta hoy"} />
            </div>
          }
        />
        <Capitulo tone="piedra" id="dias" title="Hojea la bitácora" lead="Toca un día para abrir su folio: qué se hizo, cuánto, con quién, el tiempo, la seguridad, las fotos y qué midió la interventoría.">
          <DiaADia vista={vista} />
        </Capitulo>
        <Capitulo tone="white" id="ultimos" title="Los últimos tres folios" lead="Tal como los firmó el residente. La huella de cada uno se encadena con la del anterior: un folio viejo no se puede cambiar sin que se note.">
          <div className="grid gap-8">
            {ultimos.map((reporte) => (
              <Folio key={reporte.id} reporte={reporte} />
            ))}
          </div>
        </Capitulo>
        <Capitulo id="anotaciones" title="Anotaciones de la interventoría y de la supervisión" lead="Lo que se le ha pedido al contratista, lo que respondió y cuándo se cerró.">
          <Notas vista={vista} rol="supervision" who={vista.obra.supervisor} />
        </Capitulo>
      </>
    );
  }

  const esperan = vista.hitos.filter((hito) => hito.estado === "por-acta" || hito.estado === "por-factura" || hito.estado === "frenado");
  const ultimo = vista.reportes[0];

  return (
    <>
      <PageIntro
        title={obra.title}
        lead={`Contrato de obra ${obra.contrato.numero}, que construye ${obra.contratistaName}: pagas cada hito al precio pactado, con el acta parcial que aprueba la interventoría y una factura igual al acta.`}
        aside={
          <div className="grid grid-cols-2 gap-8 lg:w-[26rem]">
            <Cifra size="md" tone="ok" label="Has pagado" value={vista.giradoValor} note={`de ${money(obra.valor)}`} />
            <Cifra size="md" label="Obra comprobada" value={vista.comprobado} format={(value) => `${Math.round(value)} %`} note={`Día ${vista.plazo.dia} de ${obra.plazo}`} />
          </div>
        }
      />

      {vista.alertas.length > 0 ? (
        <Capitulo tone="white" id="alertas" title="Alertas de la obra" lead="Se calculan solas con lo que se reporta, se confirma y se factura.">
          <Alertas vista={vista} />
        </Capitulo>
      ) : null}

      {vista.hitos.some((hito) => hito.estado === "por-junta") ? (
        <Capitulo tone="white" id="junta" title="Esperan a la junta" lead="La interventoría ya los confirmó completos. Con su código, la junta del barrio dice si los ve hechos: es la tercera llave de la obra.">
          <CodigosJunta vista={vista} />
        </Capitulo>
      ) : null}

      <Capitulo
        tone="piedra"
        id="curva"
        title="La obra contra el programa"
        lead={`Según el programa pactado, hoy debía ir en ${Math.round(vista.programado)} %. La interventoría ha medido ${Math.round(vista.comprobado)} % y has pagado ${vista.girado} %: la plata no va adelante de la obra.`}
        action={
          <Link href="/compras/obras/bitacora" className={button({ size: "sm" })}>
            Abrir la bitácora día a día
          </Link>
        }
      >
        <div className="grid gap-x-14 gap-y-12 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <CurvaAvance vista={vista} />
          <Indicadores vista={vista} />
        </div>
      </Capitulo>

      {ultimo ? (
        <Capitulo
          tone="white"
          id="ultimo"
          title="El último folio de la bitácora"
          lead={vista.racha > 0 ? `Es del ${dateLong(ultimo.fecha)}: desde entonces van ${vista.racha} días hábiles sin folio.` : "Lo último que firmó el residente de obra."}
          action={
            <Link href="/compras/obras/bitacora" className={button({ variant: "secondary", size: "sm" })}>
              Ver todos los días
            </Link>
          }
        >
          <Folio reporte={ultimo} />
        </Capitulo>
      ) : null}

      <Capitulo id="cronograma" title="El cronograma" lead="Cada hito con el tramo pactado y el tramo en que se hizo de verdad.">
        <Cronograma vista={vista} />
      </Capitulo>

      <Capitulo
        tone="piedra"
        id="informe"
        title="El informe de la interventoría"
        lead="Cada semana la interventoría firma un informe con lo medido, lo que falta y su concepto. Las cifras salen de la bitácora, no las escribe nadie."
      >
        <InformeRecibido vista={vista} />
      </Capitulo>

      <Capitulo
        tone="white"
        id="anotaciones"
        title="Requerimientos y anotaciones"
        lead={
          vista.notasAbiertas.length
            ? `${vista.notasAbiertas.length === 1 ? "Hay una anotación abierta" : `Hay ${vista.notasAbiertas.length} anotaciones abiertas`}. Como supervisión del contrato puedes requerir al contratista o a la interventoría: queda en la bitácora con plazo.`
            : "No hay anotaciones abiertas. Como supervisión del contrato puedes requerir al contratista o a la interventoría: queda en la bitácora con plazo."
        }
      >
        {vista.notasAbiertas.length > 0 ? (
          <div className="mb-12">
            <Notas vista={vista} rol="supervision" who={vista.obra.supervisor} soloAbiertas />
          </div>
        ) : null}
        <Anotar
          vista={vista}
          de="supervision"
          destinos
          who={vista.obra.supervisor}
          placeholder={vista.racha >= 2 ? `Explicar por qué no hay folios desde el ${dateShort(ultimo?.fecha ?? vista.hoy)} y ponerse al día con la bitácora` : "Presentar el plan para recuperar el atraso frente al programa"}
        />
      </Capitulo>

      <Capitulo
        tone="piedra"
        id="avance"
        title="Obra, plata y plazo"
        lead={
          esperan.length
            ? `${esperan.length === 1 ? "Un hito está" : `${esperan.length} hitos están`} entre el acta y la factura. No sale plata hasta que las dos coincidan.`
            : "No has pagado nada que no tenga acta aprobada y factura igual al acta."
        }
        action={
          <Link href={`/emergencias/${obra.emergencia}/obra`} className={button({ variant: "secondary", size: "sm" })}>
            Ver la página pública de la obra
          </Link>
        }
      >
        <Avance vista={vista} />
      </Capitulo>

      <Capitulo tone="white" id="hitos" title="Cada hito, su precio pactado y su soporte">
        <Hitos vista={vista} />
      </Capitulo>

      <Capitulo id="ruta" title="Cómo se paga esta obra" lead="El camino completo, en el orden en que pasa. Lo tuyo es pactar el precio antes, separar la plata y pagar contra acta y factura.">
        <Ruta vista={vista} yo="contratante" />
      </Capitulo>

      <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-4 border-t border-linea py-12">
        <p className="max-w-[40rem] text-[16px] leading-relaxed text-niebla">El contrato, el presupuesto, el acta de inicio, las actas parciales y las facturas están en el expediente.</p>
        <Link href="/compras/obras/expediente" className={button({ variant: "secondary" })}>
          Abrir el expediente del contrato
        </Link>
      </div>
    </>
  );
}
