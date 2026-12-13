"use client";

// La pantalla de la entidad que contrata la obra: en qué va, qué pagó y con qué soporte, y el expediente completo
// del contrato. No confirma avance ni aprueba actas: eso es de la interventoría. Paga contra acta y factura.

import Link from "next/link";

import { Cifra } from "@/components/base/cifra";
import { Empty, PageIntro } from "@/components/base/seccion";
import { Capitulo } from "@/components/compras/partes";
import { usePanel } from "@/components/shell/panel-shell";
import { money } from "@/lib/llaves";
import { obrasDeLaEntidad } from "@/lib/obras/datos";
import { useObra } from "@/lib/obras/flujo";
import { button } from "@/lib/ui";

import { Expediente } from "./expediente";
import { Alertas, Avance, CodigosJunta, Hitos, Ruta } from "./partes";

/** La obra que contrató esta entidad en la emergencia que está viendo: en qué va, o su expediente. */
export function ObraEntidad({ seccion = "obra" }: { seccion?: "obra" | "expediente" }) {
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

  const esperan = vista.hitos.filter((hito) => hito.estado === "por-acta" || hito.estado === "por-factura" || hito.estado === "frenado");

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
