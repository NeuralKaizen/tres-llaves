"use client";

// La página pública de una obra: cuánta obra está comprobada, cuánta plata salió, cuánto plazo pasó, qué alertas
// hay y qué se reportó cada día. Cualquiera puede decir que algo no coincide, sin cuenta.

import { useState } from "react";

import { Empty, PageIntro } from "@/components/base/seccion";
import { Capitulo, Dato, HASTA_EL_PIE } from "@/components/publico/partes";
import type { EmergenciaId } from "@/lib/datos";
import { dateLong, money, when } from "@/lib/llaves";
import { obrasDe } from "@/lib/obras/datos";
import { observar, useObra } from "@/lib/obras/flujo";
import type { Obra } from "@/lib/obras/tipos";
import { button, container, field } from "@/lib/ui";

import { DiaADia } from "./folio";
import { Alertas, Avance, Hitos, Ruta } from "./partes";
import { CurvaAvance, FichaObra } from "./seguimiento";

const MIN_OBSERVACION = 15;

function Observar({ obra }: { obra: Obra }) {
  const [texto, setTexto] = useState("");
  const [enviado, setEnviado] = useState(false);
  return (
    <form
      className="grid max-w-[40rem] gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (texto.trim().length < MIN_OBSERVACION) return;
        observar(obra, texto.trim());
        setTexto("");
        setEnviado(true);
      }}
    >
      <label htmlFor="observacion" className="text-[15px] font-medium text-tinta">
        Qué no coincide con lo que ves
      </label>
      <textarea id="observacion" value={texto} onChange={(event) => setTexto(event.target.value)} rows={3} placeholder="Dicen que ya fundieron diez zapatas, pero desde la calle se ven seis" className={`${field} h-auto py-3 leading-relaxed`} />
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={texto.trim().length < MIN_OBSERVACION} className={button()}>
          Enviar a la interventoría
        </button>
        <p className="text-[14px] text-niebla" role="status">
          {enviado ? "Quedó a la vista de todos y la interventoría la verá en su panel." : "No necesitas cuenta ni dar tu nombre."}
        </p>
      </div>
    </form>
  );
}

/** La obra de reconstrucción de una emergencia, a la vista de cualquiera. */
export function ObraPublica({ id }: { id: EmergenciaId }) {
  const vista = useObra(obrasDe(id)[0]?.id);

  if (!vista) {
    return (
      <div className={container}>
        <PageIntro title="Las obras, día por día" lead="Cada obra de reconstrucción lleva una bitácora pública: qué se hizo cada día, cuánto va comprobado y cuánta plata ha salido." />
        <div className="pb-24">
          <Empty title="Esta emergencia no tiene obras de reconstrucción en la demo">Cambia al terremoto del 10 de agosto en la barra de arriba para ver la obra de ejemplo.</Empty>
        </div>
      </div>
    );
  }

  const { obra } = vista;
  const hechos = vista.hitos.filter((hito) => hito.estado === "girado").length;

  return (
    <>
      <div className={container}>
        <PageIntro
          title={obra.title}
          lead={`${obra.objeto} Los precios se pactaron en el contrato antes de empezar, y la plata de cada parte sale solo con el acta que aprueba la interventoría y una factura igual a esa acta.`}
          aside={
            <div className="lg:text-right">
              <p className="num font-display text-[clamp(3rem,5.4vw,5rem)] leading-none font-semibold tracking-[-0.045em] text-tinta">{Math.round(vista.comprobado)}&nbsp;%</p>
              <p className="mt-3 max-w-[18rem] text-[15.5px] leading-snug text-niebla lg:ml-auto">de la obra está comprobada. Se ha girado el {vista.girado} % de la plata.</p>
            </div>
          }
        >
          <dl className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
            <Dato label="Quién construye">{obra.contratistaName}</Dato>
            <Dato label="Quién paga">{obra.contratante}</Dato>
            <Dato label="Quién confirma en el sitio">{obra.interventor}</Dato>
            <Dato label="Contrato">
              Obra {obra.contrato.numero}, {money(obra.valor)}, del {dateLong(obra.inicio)} al {dateLong(vista.plazo.fin)}
            </Dato>
          </dl>
        </PageIntro>
      </div>

      <Capitulo id="esencial" tone="blanco" title="Lo esencial, de un vistazo" lead="Cuánta plata se ha invertido, cuánto va la obra, si va a tiempo y cómo se veía en la última jornada. Todo sale de la bitácora que el contratista firma cada día y la interventoría mide en el sitio.">
        <FichaObra vista={vista} enlace={false} />
      </Capitulo>

      <Capitulo
        id="avance"
        tone="noche"
        title="La plata no va adelante de la obra"
        lead={`Se han girado ${money(vista.giradoValor)} por ${hechos === 1 ? "el hito" : `los ${hechos} hitos`} que tienen acta aprobada por la interventoría y factura igual al acta. Ni un peso por obra sin comprobar.`}
      >
        <div className="grid gap-x-16 gap-y-14 lg:grid-cols-2">
          <Avance vista={vista} dark />
          <CurvaAvance vista={vista} dark />
        </div>
      </Capitulo>

      {vista.alertas.length > 0 ? (
        <Capitulo id="alertas" tone="blanco" title="Alertas de esta obra" lead="Se calculan solas con lo que se reporta y lo que se confirma. Nadie las escribe.">
          <Alertas vista={vista} />
        </Capitulo>
      ) : null}

      <Capitulo id="hitos" tone={vista.alertas.length > 0 ? "papel" : "blanco"} title="Cada parte de la obra, su precio pactado y su pago" lead="La obra se parte en hitos con cantidad y precio fijos desde el contrato. Cada uno se paga con su acta parcial aprobada y una factura igual al acta, no antes.">
        <Hitos vista={vista} />
      </Capitulo>

      <Capitulo id="ruta" tone={vista.alertas.length > 0 ? "blanco" : "papel"} title="El camino de la plata, paso a paso" lead="Quién hace cada cosa y con qué documento, en el orden en que pasa.">
        <Ruta vista={vista} />
      </Capitulo>

      <Capitulo id="dias" tone="piedra" title="La bitácora, día por día" lead={`Un cuadro por cada día desde que empezó la obra. Van ${vista.sinReporte} días hábiles sin folio. Toca un día para ver qué se hizo y cómo se veía.`}>
        <DiaADia vista={vista} nivel="publico" />
      </Capitulo>

      <div className={HASTA_EL_PIE}>
        <Capitulo id="comunidad" tone="blanco" title="¿Vives cerca de esta obra?" lead="Si lo que dice esta página no coincide con lo que ves, dilo. Queda a la vista de todos y le llega a la interventoría.">
          <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <Observar obra={obra} />
            <div>
              {vista.observaciones.length > 0 ? (
                <ul className="grid gap-3">
                  {vista.observaciones.map((item) => (
                    <li key={item.id} className="rounded-[20px] bg-maiz-50 px-6 py-4 text-[15px] leading-snug text-tinta">
                      «{item.texto}»<span className="mt-1 block text-[13px] text-niebla">{when(item.at)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[15px] leading-relaxed text-niebla">Nadie ha dicho que algo no coincida.</p>
              )}
              <p className="mt-8 text-[13.5px] leading-relaxed text-niebla">
                Esta obra es un ejemplo, como el resto de los datos de la demo: el contrato, el contratista, la interventoría, los reportes, las actas y las facturas son inventados. Sus pagos todavía no entran a
                la caja de la emergencia. Las fotos de ejemplo son reales y de licencia libre, pero de otras obras; las que se suban desde el panel del contratista sí son de quien las sube. Aquí no se muestran
                los nombres de los trabajadores ni el detalle de un incidente.
              </p>
            </div>
          </div>
        </Capitulo>
      </div>
    </>
  );
}
