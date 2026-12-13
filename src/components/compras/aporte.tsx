"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";

import { Cifra } from "@/components/base/cifra";
import { PageIntro } from "@/components/base/seccion";
import { usePanel } from "@/components/shell/panel-shell";
import { bolsaDe, gastoPor, misPagos, plural, type Gasto } from "@/lib/compras";
import { actorName } from "@/lib/datos";
import { useDemo } from "@/lib/demo";
import { dateLong, dateShort, money, percent, pesos, rubroName, type RubroId } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";
import { obrasDeLaEntidad } from "@/lib/obras/datos";
import { useObra } from "@/lib/obras/flujo";
import { blockTitle, dot, pill, rows } from "@/lib/ui";

import { Capitulo, LinkButton, SaldoBar, SoloLectura } from "./partes";

/** Barras de lo asignado por rubro o por municipio: girado, en espera y frenado, contra el más grande. Al cambiar de vista, crecen y se reordenan. */
function Barras({ items }: { items: Gasto[] }) {
  const reduce = useReducedMotion();
  const max = Math.max(...items.map((item) => item.assigned), 1);
  return (
    <ul className={rows}>
      <AnimatePresence initial={false} mode="popLayout">
        {items.map((item, index) => (
          <motion.li
            key={item.id}
            layout={!reduce}
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduce ? undefined : { opacity: 0 }}
            transition={{ duration: 0.45, ease: easeSalida }}
            className="grid items-center gap-x-10 gap-y-3 py-6 md:grid-cols-[14rem_minmax(0,1fr)_9rem]"
          >
            <span className="min-w-0">
              <span className="block text-[17px] font-semibold text-tinta">{item.name}</span>
              <span className="block text-[13.5px] text-niebla">
                {percent(item.paid, item.assigned)} % girado
                {item.frenado > 0 ? `, ${money(item.frenado)} frenados` : ""}
              </span>
            </span>
            <motion.span
              className="flex h-4 overflow-hidden rounded-full"
              initial={reduce ? false : { width: 0 }}
              animate={{ width: `${Math.max((item.assigned / max) * 100, 2)}%` }}
              transition={{ duration: 0.9, delay: reduce ? 0 : index * 0.06, ease: easeSalida }}
              aria-hidden
            >
              {[
                { value: item.paid, bar: "bg-bosque-700" },
                { value: item.espera, bar: "bg-maiz-400" },
                { value: item.frenado, bar: "bg-alerta" },
              ].map((part, partIndex) =>
                part.value > 0 ? (
                  <span key={partIndex} className={`h-full ${part.bar} ${partIndex > 0 ? "border-l-2 border-white" : ""}`} style={{ width: `${(part.value / item.assigned) * 100}%` }} />
                ) : null,
              )}
            </motion.span>
            <span className="num text-right font-display text-[22px] font-semibold tracking-[-0.025em] text-tinta md:order-none">{money(item.assigned)}</span>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

/** Mi aporte: cuánto pusiste, con qué respaldo, lo que te confiaron, en qué se fue y lo que te queda. */
export function MiAporte() {
  const { account, view, emergencia } = usePanel();
  const demo = useDemo();
  const actor = account.actor ?? "";
  const closed = emergencia.status === "cerrada";
  const bolsa = bolsaDe(view, actor);
  const obra = useObra(obrasDeLaEntidad(account.actor, emergencia.id)[0]?.id);
  const own = view.aportes.filter((aporte) => aporte.actor === actor);
  const entrusted = view.aportes.filter((aporte) => aporte.via === actor);
  const donations = entrusted.some((aporte) => aporte.actor === "personas")
    ? demo.donations.filter((donation) => donation.emergencia === emergencia.id)
    : [];
  const pagos = misPagos(view, actor);
  const [por, setPor] = useState<"rubro" | "municipio">("rubro");
  const porRubro = gastoPor(pagos, "rubro", (id) => rubroName(id as RubroId));
  const porMunicipio = gastoPor(pagos, "municipio", (id) => emergencia.municipios.find((municipio) => municipio.id === id)?.name ?? id);
  const necesidadName = (id?: string) => {
    const necesidad = view.necesidades.find((item) => item.id === id);
    return necesidad ? `${rubroName(necesidad.rubro)} en ${necesidad.municipioName}` : undefined;
  };

  return (
    <>
      <PageIntro
        title="Lo que pusiste y en qué se fue"
        lead="Tu aporte entra a la caja de la emergencia y lo ejecutas tú. Cada peso que sale lleva sus tres llaves y un folio común."
        aside={
          <div className="lg:w-[24rem]">
            <Cifra
              size="xl"
              label="Aportaste"
              value={bolsa.aportado}
              note={
                entrusted.length
                  ? `Y manejas ${money(bolsa.manages)} con lo que te confiaron`
                  : `Ya asignaste ${money(bolsa.assigned)} y te quedan ${money(bolsa.balance)}`
              }
            />
          </div>
        }
      />

      {closed ? <SoloLectura /> : null}

      <Capitulo rule id="respaldo" title="Con qué respaldo" lead="Cada peso comprometido tiene un documento detrás. Así cualquiera puede saber de dónde salió.">
        <ul className={rows}>
          {own.map((aporte) => (
            <li key={aporte.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8 gap-y-1 py-6 md:grid-cols-[13rem_minmax(0,1fr)_10rem] md:px-3">
              <span className="num text-[14px] text-niebla">{dateLong(aporte.date)}</span>
              <span className="min-w-0">
                <span className="block text-[16px] font-semibold text-tinta">{aporte.backing}</span>
                {aporte.note ? <span className="block text-[14px] text-niebla">{aporte.note}</span> : null}
              </span>
              <span className="num text-right font-display text-[22px] font-semibold tracking-[-0.025em] text-tinta">{money(aporte.amount)}</span>
            </li>
          ))}
        </ul>
      </Capitulo>

      {entrusted.length > 0 ? (
        <Capitulo
          tone="piedra"
          id="confiaron"
          title="Lo que te confiaron"
          lead="Plata de otros que tú ejecutas. Se suma a tu saldo y respondes por ella igual que por la tuya."
        >
          <ul className={rows}>
            {entrusted.map((aporte) => (
              <li key={aporte.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8 gap-y-1 py-6 md:grid-cols-[13rem_minmax(0,1fr)_10rem] md:px-3">
                <span className="num text-[14px] text-niebla">Desde el {dateShort(aporte.date)}</span>
                <span className="min-w-0">
                  <span className="block text-[16px] font-semibold text-tinta">{actorName(aporte.actor)}</span>
                  <span className="block text-[14px] text-niebla">
                    {aporte.backing}
                    {aporte.note ? `. ${aporte.note}` : ""}
                  </span>
                </span>
                <span className="num text-right font-display text-[22px] font-semibold tracking-[-0.025em] text-tinta">{money(aporte.amount)}</span>
              </li>
            ))}
          </ul>
          {donations.length > 0 ? (
            <div className="mt-12">
              <h3 className={blockTitle}>Las donaciones que entraron en esta demo</h3>
              <p className="mt-2 text-[15px] text-niebla">{plural(donations.length, "donación ya está sumada", "donaciones ya están sumadas")} arriba.</p>
              <ul className={`mt-5 ${rows}`}>
                {donations.map((donation) => (
                  <li key={donation.code} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8 py-4 md:grid-cols-[13rem_minmax(0,1fr)_10rem] md:px-3">
                    <span className="num text-[14px] text-niebla">{dateShort(donation.at)}</span>
                    <span className="min-w-0 text-[15px] text-tinta">
                      {donation.name ?? "Una persona"}
                      {necesidadName(donation.necesidad) ? <span className="text-niebla"> para {necesidadName(donation.necesidad)?.toLowerCase()}</span> : null}
                    </span>
                    <span className="num text-right text-[16px] font-semibold text-tinta">{pesos(donation.pesos)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Capitulo>
      ) : null}

      <Capitulo
        tone="white"
        id="gasto"
        title="En qué se fue tu plata"
        lead={`Asignaste ${money(bolsa.assigned)} en ${plural(pagos.filter((pago) => !pago.rejected).length, "pago", "pagos")}. Cada barra se compara contra la más grande.`}
        action={
          pagos.length > 0 ? (
            <div className="flex gap-2" role="group" aria-label="Ver el gasto">
              {(["rubro", "municipio"] as const).map((value) => (
                <button key={value} type="button" className={pill(por === value)} aria-pressed={por === value} onClick={() => setPor(value)}>
                  Por {value}
                </button>
              ))}
            </div>
          ) : undefined
        }
      >
        <div className="mb-6 flex flex-wrap gap-x-8 gap-y-2 text-[14px] text-niebla">
          {[
            { label: "Girado", tone: dot.ok },
            { label: "Espera una llave", tone: dot.espera },
            { label: "Frenado", tone: dot.alerta },
          ].map((item) => (
            <span key={item.label} className="inline-flex items-center gap-2">
              <span className={`size-2.5 rounded-full ${item.tone}`} aria-hidden />
              {item.label}
            </span>
          ))}
        </div>
        {pagos.length === 0 ? <p className="text-[16px] text-niebla">Todavía no has asignado nada en esta emergencia.</p> : <Barras items={por === "rubro" ? porRubro : porMunicipio} />}
      </Capitulo>

      {obra ? (
        <Capitulo
          tone="piedra"
          id="obra"
          title="Tu contrato de obra va aparte"
          lead={`El contrato de obra ${obra.obra.contrato.numero} tiene su propio registro presupuestal, del ${dateLong(obra.obra.contrato.registro)}: sus ${money(obra.obra.valor)} quedaron separados y no salen de tu saldo para comprar.`}
          action={<LinkButton href="/compras/obras/expediente">Ver el expediente del contrato</LinkButton>}
        >
          <div className="grid gap-8 sm:grid-cols-3">
            <Cifra size="md" tone="ok" label="Pagado por hitos" value={obra.giradoValor} note={`${Math.round(obra.girado)} % del contrato, con acta aprobada y factura igual al acta`} />
            <Cifra size="md" label="Falta por pagar" value={obra.obra.valor - obra.giradoValor} note="Sale hito por hito, nunca antes de la obra" />
            <Cifra size="md" label="Valor del contrato" value={obra.obra.valor} note={`${obra.obra.title}, ${Math.round(obra.comprobado)} % comprobado en el sitio`} />
          </div>
        </Capitulo>
      ) : null}

      <Capitulo
        id="queda"
        title="Lo que te queda"
        lead={closed ? "La emergencia cerró: lo que quedó sin asignar no se gastó." : "Tu saldo para comprar lo que todavía falta en el territorio."}
        action={closed || account.firma ? undefined : <LinkButton href="/compras/comprar" variant="primary">Publicar una convocatoria</LinkButton>}
      >
        <Cifra size="xl" label={closed ? "Quedó sin asignar" : "Tu saldo"} value={bolsa.balance} note={`De ${money(bolsa.manages)} que manejas`} />
        <SaldoBar bolsa={bolsa} wide className="mt-10" />
      </Capitulo>
    </>
  );
}
