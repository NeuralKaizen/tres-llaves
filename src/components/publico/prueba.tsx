// «¿Y si hubiera existido?»: los contratos reales del terremoto pasados por las reglas de Tres Llaves.
// Componente de servidor: recibe la prueba ya calculada (`src/lib/publico/prueba.ts`) y solo la pinta.

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { PageIntro } from "@/components/base/seccion";
import type { CasoTrayectoria, Prueba } from "@/lib/publico/prueba";
import { contratos as nContratos, fecha, numero, pesos, porcentaje } from "@/lib/publico/texto";
import { button, chip, container, dot, rows } from "@/lib/ui";

import { Capitulo, Dato, HASTA_EL_PIE } from "./partes";

const veces = (valor: number) => `${valor >= 10 ? Math.round(valor) : valor.toFixed(1).replace(".", ",")} veces`;

/** "8 de agosto de 2026" con el nombre del proveedor como lo publica la fuente. */
function Caso({ caso }: { caso: CasoTrayectoria }) {
  const frenado = caso.frenado.contratos > 0;
  const entidades = [...new Set(caso.contratos.map((item) => item.entidad))];
  const principal = caso.contratos.find((item) => item.frenado) ?? caso.contratos[0];
  return (
    <li className="grid gap-x-12 gap-y-5 py-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="text-[19px] leading-snug font-semibold text-tinta">{caso.nombre}</span>
          <span className={chip(frenado ? "alerta" : "ok")}>
            <span className={`size-1.5 rounded-full ${dot[frenado ? "alerta" : "ok"]}`} aria-hidden />
            {frenado ? "Se habría frenado" : "Habría pasado"}
          </span>
        </p>
        <p className="mt-2 text-[15px] leading-relaxed text-niebla">
          Recibió {pesos(caso.recibido.valor)} en {nContratos(caso.recibido.contratos)} de {entidades.join(" y ")}.
        </p>
        {principal ? (
          <p className="mt-2 line-clamp-2 text-[14.5px] leading-relaxed text-niebla">
            {principal.modalidad}, firmado el {fecha(principal.fecha)}: {principal.objeto}
          </p>
        ) : null}
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[14px]">
          {principal?.url ? (
            <a href={principal.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-bosque-700 underline decoration-bosque-200 underline-offset-4 hover:decoration-bosque-600">
              Ver el contrato en SECOP
              <ArrowUpRight className="size-3.5" aria-hidden />
            </a>
          ) : null}
          {caso.mayorPrevioUrl ? (
            <a href={caso.mayorPrevioUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-bosque-700 underline decoration-bosque-200 underline-offset-4 hover:decoration-bosque-600">
              Ver su mayor contrato anterior
              <ArrowUpRight className="size-3.5" aria-hidden />
            </a>
          ) : null}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-x-8 gap-y-5 self-start">
        <Dato label="Antes del terremoto">
          {caso.contratosPrevios === 0
            ? "Ningún contrato con el Estado en SECOP"
            : `${nContratos(caso.contratosPrevios)} con el Estado; el mayor, de ${pesos(caso.mayorPrevio ?? 0)}`}
        </Dato>
        <Dato label="Su tope en Tres Llaves">
          {pesos(caso.tope)}
          <span className="block text-[13.5px] font-normal text-niebla">{caso.razon}</span>
        </Dato>
        <Dato label={frenado ? "No se habría asignado así" : "Por encima del tope"}>
          {frenado ? (
            <span className="text-alerta">
              {pesos(caso.frenado.valor)}
              {caso.recibido.contratos > 1 ? ` en ${nContratos(caso.frenado.contratos)}` : ""}
            </span>
          ) : (
            "Nada: lo que recibió cabe en su tope"
          )}
        </Dato>
        {caso.veces !== null && frenado ? <Dato label="Lo que recibió frente a su mayor contrato">{veces(caso.veces)} más grande</Dato> : null}
        {caso.matricula && caso.diasAntes !== null ? (
          <Dato label="Matrícula mercantil">
            {fecha(caso.matricula)}
            <span className="block text-[13.5px] font-normal text-niebla">
              {numero(caso.diasAntes)} días antes del terremoto{caso.activos ? `. Activos declarados: ${pesos(caso.activos)}` : ""}
            </span>
          </Dato>
        ) : null}
      </dl>
    </li>
  );
}

export function PruebaPublica({ datos, base }: { datos: Prueba; base: string }) {
  const { total, frenado, justificacion, trayectoria, sinComparacion, partida, concentracion } = datos;
  const limpio = { contratos: total.contratos - frenado.contratos - justificacion.contratos, valor: total.valor - frenado.valor - justificacion.valor };
  const parte = (valor: number) => `${((valor / total.valor) * 100).toFixed(1)}%`;
  const frenados = trayectoria.casos.filter((caso) => caso.frenado.contratos > 0);
  const pasan = trayectoria.casos.filter((caso) => caso.frenado.contratos === 0);
  const tramos = [
    { id: "frenado", label: "Se habría frenado", valor: frenado.valor, contratos: frenado.contratos, className: "bg-alerta", tone: "alerta" as const },
    { id: "justificacion", label: "Habría pedido justificación", valor: justificacion.valor, contratos: justificacion.contratos, className: "bg-maiz-400", tone: "espera" as const },
    { id: "limpio", label: "Sin alerta en estas reglas", valor: limpio.valor, contratos: limpio.contratos, className: "bg-white/25", tone: "neutral" as const },
  ];

  return (
    <>
      <div className={container}>
        <PageIntro
          title="¿Y si Tres Llaves hubiera existido?"
          lead={`Tomamos los ${numero(total.contratos)} contratos reales que SECOP publica por el terremoto, firmados entre el ${fecha(datos.desde)} y el ${fecha(datos.corte)}, y los pasamos por las mismas reglas de esta plataforma. Esto habría pasado antes de que saliera la plata.`}
          aside={
            <div className="lg:text-right">
              <p className="num font-display text-[clamp(2.6rem,5vw,4.2rem)] leading-none font-semibold tracking-[-0.04em] text-alerta">{pesos(frenado.valor)}</p>
              <p className="mt-3 max-w-[20rem] text-[15.5px] leading-snug text-niebla lg:ml-auto">
                no se habrían asignado así. Son {porcentaje(frenado.valor, total.valor)} de los {pesos(total.valor)} contratados.
              </p>
            </div>
          }
        />
      </div>

      <Capitulo
        id="resultado"
        tone="noche"
        title="Qué habría pasado con cada peso"
        lead="Tres Llaves revisa antes de asignar, no después. Con lo que es público solo se pueden probar algunas de sus reglas; con esas, así se reparte lo contratado."
      >
        <div className="flex h-14 w-full overflow-hidden rounded-full bg-white/10" role="img" aria-label={tramos.map((tramo) => `${tramo.label}: ${pesos(tramo.valor)}`).join(". ")}>
          {tramos.map((tramo) => (
            <span key={tramo.id} className={tramo.className} style={{ width: parte(tramo.valor) }} />
          ))}
        </div>
        <dl className="mt-10 grid gap-x-12 gap-y-8 md:grid-cols-3">
          {tramos.map((tramo) => (
            <div key={tramo.id}>
              <dt className="flex items-center gap-2.5 text-[15px] text-white/70">
                <span className={`size-2.5 rounded-full ${tramo.className}`} aria-hidden />
                {tramo.label}
              </dt>
              <dd className="num mt-2 font-display text-[34px] leading-none font-semibold tracking-[-0.035em]">{pesos(tramo.valor)}</dd>
              <dd className="mt-2 text-[14.5px] text-white/55">
                {nContratos(tramo.contratos)}, {porcentaje(tramo.valor, total.valor)} del valor
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-10 max-w-[46rem] text-[14.5px] leading-relaxed text-white/55">
          Frenado no quiere decir irregular. Quiere decir que, con estas reglas, ese contrato no se asigna hasta que una persona lo revise y deje escrito por qué. Lo que sale aquí son alertas para revisar, no acusaciones.
        </p>
      </Capitulo>

      <Capitulo
        id="trayectoria"
        tone="blanco"
        title={`${frenados.length} de ${trayectoria.casos.length} proveedores recibieron más de lo que su historia respalda`}
        lead={trayectoria.regla}
      >
        <p className="mb-2 max-w-[46rem] text-[15px] leading-relaxed text-niebla">
          Se revisó la historia en SECOP de {trayectoria.casos.length} proveedores: {trayectoria.criterio.charAt(0).toLowerCase()}
          {trayectoria.criterio.slice(1)}. Entre todos recibieron {pesos(datos.revisado.valor)}. La historia se mide hasta la víspera del terremoto.
        </p>
        <ul className={rows}>
          {frenados.map((caso) => (
            <Caso key={caso.documento} caso={caso} />
          ))}
        </ul>
        {pasan.length > 0 ? (
          <>
            <h3 className="mt-16 font-display text-[22px] leading-tight font-semibold tracking-[-0.022em] text-tinta">
              {pasan.length === 1 ? "Uno habría pasado" : `${pasan.length} habrían pasado`}: la regla no frena a quien tiene con qué responder
            </h3>
            <ul className={`mt-6 ${rows}`}>
              {pasan.map((caso) => (
                <Caso key={caso.documento} caso={caso} />
              ))}
            </ul>
          </>
        ) : null}
        {trayectoria.sinConsultar.length > 0 ? (
          <p className="mt-8 text-[14.5px] text-niebla">No se alcanzó a consultar a: {trayectoria.sinConsultar.join(", ")}.</p>
        ) : null}
      </Capitulo>

      <Capitulo
        id="justificacion"
        tone="piedra"
        title="Casi todo lo demás habría tenido que explicarse por escrito"
        lead="Estas reglas no frenan una compra urgente: la dejan pasar, pero con la razón escrita y a la vista de cualquiera."
      >
        <ul className={rows}>
          <li className="grid gap-x-12 gap-y-4 py-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <div>
              <p className="flex flex-wrap items-center gap-3">
                <span className="text-[19px] font-semibold text-tinta">Se contrató sin comparar ofertas</span>
                <span className={chip("espera")}>Pide justificación</span>
              </p>
              <p className="mt-2 max-w-[34rem] text-[15px] leading-relaxed text-niebla">{sinComparacion.regla}</p>
            </div>
            <dl className="grid grid-cols-2 gap-x-8 gap-y-5 self-start">
              <Dato label="Contratación directa">
                {nContratos(sinComparacion.contratos)}, {pesos(sinComparacion.valor)}
              </Dato>
              <Dato label="Del valor contratado">{porcentaje(sinComparacion.valor, total.valor)}</Dato>
              <Dato label="Por urgencia manifiesta">
                {nContratos(sinComparacion.urgencia.contratos)}, {pesos(sinComparacion.urgencia.valor)}
              </Dato>
            </dl>
          </li>
          <li className="grid gap-x-12 gap-y-4 py-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <div>
              <p className="flex flex-wrap items-center gap-3">
                <span className="text-[19px] font-semibold text-tinta">Compras que podrían estar partidas</span>
                <span className={chip("espera")}>Pide justificación</span>
              </p>
              <p className="mt-2 max-w-[34rem] text-[15px] leading-relaxed text-niebla">{partida.regla}</p>
              {partida.casos[0] ? (
                <p className="mt-3 max-w-[34rem] text-[14.5px] leading-relaxed text-niebla">
                  El caso más grande: {partida.casos[0].entidad} le hizo {numero(partida.casos[0].contratos)} contratos a {partida.casos[0].proveedor} entre el{" "}
                  {fecha(partida.casos[0].desde)} y el {fecha(partida.casos[0].hasta)}, por {pesos(partida.casos[0].valor)}. Puede tener una buena razón, como un
                  programa que entrega ayudas persona por persona; la regla pide que esa razón quede escrita.
                </p>
              ) : null}
            </div>
            <dl className="grid grid-cols-2 gap-x-8 gap-y-5 self-start">
              <Dato label="Contratos en esa situación">
                {numero(partida.contratos)}, {pesos(partida.valor)}
              </Dato>
              <Dato label="Parejas de entidad y proveedor">{numero(partida.casos.length)}</Dato>
            </dl>
          </li>
          <li className="grid gap-x-12 gap-y-4 py-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <div>
              <p className="flex flex-wrap items-center gap-3">
                <span className="text-[19px] font-semibold text-tinta">Un solo proveedor con demasiado</span>
                <span className={chip(concentracion.supera ? "espera" : "ok")}>{concentracion.supera ? "Pide justificación" : "Ninguno"}</span>
              </p>
              <p className="mt-2 max-w-[34rem] text-[15px] leading-relaxed text-niebla">{concentracion.regla}</p>
            </div>
            <dl className="grid grid-cols-2 gap-x-8 gap-y-5 self-start">
              {concentracion.mayor ? (
                <Dato label="El que más concentra">
                  {concentracion.mayor.proveedor}, con {(concentracion.mayor.parte * 100).toFixed(1).replace(".", ",")} %
                </Dato>
              ) : null}
              <Dato label="Resultado">{concentracion.supera ? "Pasa del límite" : "Esta regla no se habría activado"}</Dato>
            </dl>
          </li>
        </ul>
      </Capitulo>

      <div className={HASTA_EL_PIE}>
        <Capitulo
          id="metodo"
          title="Cómo se hizo y qué no se pudo probar"
          lead="La prueba usa los mismos umbrales que la demo de Tres Llaves, no unos escogidos para esta página."
          action={
            <Link href={`${base}/pagos`} className={button({ variant: "secondary" })}>
              Ver cómo se revisa un pago
            </Link>
          }
        >
          <div className="grid gap-x-16 gap-y-12 lg:grid-cols-2">
            <div>
              <h3 className="text-[17px] font-semibold text-tinta">De dónde salen los datos</h3>
              <ul className="mt-4 space-y-3 text-[15px] leading-relaxed text-niebla">
                <li>
                  Los contratos son los que SECOP I y II publican y que mencionan el terremoto o el sismo, con corte al {fecha(datos.corte)}. SECOP no lo tiene todo: lo
                  que contratan los patrimonios autónomos casi no aparece.
                </li>
                <li>
                  {trayectoria.fuente}, el {fecha(trayectoria.consultado)}.
                </li>
                <li>
                  La historia de un proveedor es la que aparece en SECOP a su nombre. Puede tener experiencia con privados o en consorcios que aquí no se ve: por eso
                  el resultado es una alerta y la decide una persona.
                </li>
                <li>
                  El tope máximo por proveedor de la demo no se aplicó: cada emergencia lo fija según su tamaño. Solo se usó la regla de las {trayectoria.veces} veces y
                  el mínimo de {pesos(trayectoria.topeSinContratos)} para quien no tiene contratos previos.
                </li>
              </ul>
            </div>
            <div>
              <h3 className="text-[17px] font-semibold text-tinta">Reglas que no se pueden probar con datos públicos</h3>
              <ul className={`mt-4 ${rows}`}>
                {datos.noSePuede.map((item) => (
                  <li key={item.regla} className="py-4">
                    <p className="text-[15.5px] font-medium text-tinta">{item.regla}</p>
                    <p className="mt-1 text-[14.5px] leading-relaxed text-niebla">{item.porque}</p>
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-[14.5px] leading-relaxed text-niebla">
                Son justo las que Tres Llaves agrega: el precio de cada cosa, la factura y el recibido de la comunidad quedan registrados antes de pagar.
              </p>
            </div>
          </div>
        </Capitulo>
      </div>
    </>
  );
}
