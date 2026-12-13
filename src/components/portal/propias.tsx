"use client";

// La sección propia de cada papel: Comprar (ejecutor), Mi plata (financiador) y Vender (proveedor). Todas con la
// misma forma: la plata arriba, las listas debajo y, a la derecha, el detalle de lo que elegiste.

import { Building2, CircleCheck, CircleX, Gavel, Users, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { PhaseChip } from "@/components/base/llaves";
import { dateShort, money, number, pesos } from "@/lib/llaves";
import { cupoDe, ejecutorDe, fuenteDe, plataDe, type Tramo } from "@/lib/portal/modelo";
import { chip } from "@/lib/ui";
import { providerRoom, type Pago, type Vista } from "@/lib/vista";

import { Barra, partesDe, Resumen } from "./cifras";
import { Dividido, SinDetalle } from "./con-folio";
import { DetalleConvocatoria, FilaConvocatoria, tituloConvocatoria, useConvocatoria } from "./convocatoria";
import { FilaLista, Tarjeta } from "./piezas";
import { Encabezado, usePortal } from "./shell";

/* ---------- Piezas ---------- */

/** Una fila de plata: de quién es (o quién la ejecuta), su barra y lo que queda libre. */
function FilaPlata({ tramo, icon }: { tramo: Tramo; icon: LucideIcon }) {
  return (
    <FilaLista
      icon={icon}
      tone="neutral"
      title={tramo.nombre}
      sub={
        <span className="block pt-1.5">
          <Barra partes={partesDe(tramo)} className="h-1.5 max-w-[22rem]" />
          <span className="mt-1.5 block">
            Puso {money(tramo.delegado)}, asignado {money(tramo.asignado)}, girado {money(tramo.girado)}
          </span>
        </span>
      }
      right={
        <>
          <span className="num block text-[15px] font-semibold text-tinta">{money(tramo.libre)}</span>
          <span className="mt-0.5 block text-[13px] text-niebla">libres</span>
        </>
      }
    />
  );
}

/* ---------- Mi plata ---------- */

function FilaPago({ pago, right }: { pago: Pago; right: ReactNode }) {
  const router = useRouter();
  const frenado = pago.phase === "frenada";
  return (
    <li>
      <FilaLista
        icon={frenado ? CircleX : CircleCheck}
        tone={frenado ? "alerta" : "ok"}
        title={pago.asignacion.title}
        sub={
          <>
            <span className="num">{pago.entrega.folio}</span>, {pago.provider?.name ?? "sin proveedor"}
          </>
        }
        onClick={() => router.push(`/portal/financiador/pagos?folio=${pago.entrega.folio}`)}
        right={right}
      />
    </li>
  );
}

function Movimientos({ pagos, titulo = "En qué va tu plata", vacio = "Con tu plata todavía no ha girado ningún pago." }: { pagos: Pago[]; titulo?: string; vacio?: string }) {
  const vivos = pagos.filter((pago) => !pago.rejected);
  const frenados = vivos.filter((pago) => pago.phase === "frenada");
  const girados = vivos
    .filter((pago) => pago.phase === "pagada")
    .sort((a, b) => (b.entrega.paid ?? "").localeCompare(a.entrega.paid ?? ""))
    .slice(0, 6);
  return (
    <div className="pb-4">
      <header className="px-6 pt-5">
        <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-tinta">{titulo}</h2>
        <p className="mt-1 text-[13.5px] text-niebla">Un clic abre el folio con su orden, su factura y su recibido.</p>
      </header>
      {frenados.length > 0 ? (
        <section className="mt-4">
          <h3 className="flex items-center gap-2 px-6 text-[14px] font-semibold text-tinta">
            Frenados <span className="num text-niebla">{frenados.length}</span>
          </h3>
          <ul className="mt-1 px-3">
            {frenados.map((pago) => (
              <FilaPago key={pago.entrega.id} pago={pago} right={<PhaseChip phase={pago.phase} />} />
            ))}
          </ul>
        </section>
      ) : null}
      <section className="mt-4">
        <h3 className="px-6 text-[14px] font-semibold text-tinta">Lo último que giró</h3>
        {girados.length === 0 ? (
          <p className="px-6 pt-2 text-[14px] text-niebla">{vacio}</p>
        ) : (
          <ul className="mt-1 px-3">
            {girados.map((pago) => (
              <FilaPago
                key={pago.entrega.id}
                pago={pago}
                right={
                  <>
                    <span className="num block text-[14.5px] font-semibold text-tinta">{money(pago.entrega.amount)}</span>
                    <span className="mt-0.5 block text-[13px] text-niebla">{pago.entrega.paid ? dateShort(pago.entrega.paid) : ""}</span>
                  </>
                }
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** El reparto por rubro: cuánto giró, cuánto está asignado y cuánto queda libre en cada uno. */
function Rubros({ view, nota = "Ninguna orden gira el Cupo si su rubro ya no tiene plata libre." }: { view: Vista; nota?: string }) {
  return (
    <Tarjeta title="Reparto por rubro" count={view.rubros.length}>
      <p className="-mt-1 px-6 pb-3 text-[13.5px] text-niebla">{nota}</p>
      <ul className="px-6 pb-4">
        {view.rubros.map((rubro) => (
          <li key={rubro.id} className="grid grid-cols-[minmax(0,150px)_1fr_auto] items-center gap-4 border-t border-linea py-3">
            <p className="truncate text-[14.5px] text-tinta">
              {rubro.name} <span className="num text-niebla">{rubro.pct}&nbsp;%</span>
            </p>
            <Barra
              partes={[
                { label: "Girado", value: rubro.paid, tone: "ok" },
                { label: "Asignado sin girar", value: Math.max(0, rubro.assigned - rubro.paid), tone: "asignado" },
                { label: "Libre", value: rubro.free, tone: "neutral" },
              ]}
              className="h-2"
            />
            <p className="num min-w-[7.5rem] text-right text-[14px] text-tinta">
              {rubro.blocked ? <span className={chip("alerta")}>Sin cupo</span> : <>{money(rubro.free)} libres</>}
            </p>
          </li>
        ))}
      </ul>
    </Tarjeta>
  );
}

export function PlataPage() {
  const { view, cuenta } = usePortal();
  const plata = plataDe(view, cuenta.actor ?? "");
  const pagos = view.pagos.filter((pago) => fuenteDe(pago) === cuenta.actor);

  return (
    <>
      <Encabezado title="Mi plata" lead="Lo que pusiste en esta emergencia, quién la ejecuta y en qué va." />
      <Dividido detalle={<Movimientos pagos={pagos} />}>
        <Resumen
          label="Pusiste"
          value={plata.total.delegado}
          partes={partesDe(plata.total, "Sin asignar")}
          nota="La plata sigue en la caja hasta que giran las tres llaves de cada entrega."
        />

        <Tarjeta title="Quién la ejecuta" count={plata.tramos.length}>
          {plata.tramos.length === 0 ? (
            <p className="px-6 pb-6 text-[14.5px] text-niebla">En esta emergencia no pusiste plata.</p>
          ) : (
            <ul className="px-3 pb-3">
              {plata.tramos.map((tramo) => (
                <li key={tramo.actor}>
                  <FilaPlata tramo={tramo} icon={Building2} />
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>

        {cuenta.actor === "fondo" ? <Rubros view={view} /> : null}
      </Dividido>
    </>
  );
}

/* ---------- Mi cupo ---------- */

/** El cupo del ejecutor: lo que le delegó cada financiador, lo que asignó y lo que le queda; al lado, en qué van sus
 * pagos. Quien compra y el ordenador del gasto ven lo mismo. */
export function CupoPage() {
  const { view, cuenta } = usePortal();
  const cupo = cupoDe(view, cuenta.actor ?? "");
  const pagos = view.pagos.filter((pago) => ejecutorDe(pago) === cuenta.actor);
  return (
    <>
      <Encabezado
        title={cuenta.firma ? "El cupo" : "Mi cupo"}
        lead="Lo que te delegó cada financiador en esta emergencia, lo que ya se asignó y lo que queda. La plata no pasa por ti: sale de la caja al proveedor cuando giran las tres llaves."
      />
      <Dividido detalle={<Movimientos pagos={pagos} titulo="En qué va tu cupo" vacio="Con tu cupo todavía no ha girado ningún pago." />}>
        <Resumen
          label="Te delegaron"
          value={cupo.total.delegado}
          partes={partesDe(cupo.total, "Sin asignar")}
          nota="Lo asignado cuenta desde que se elige la oferta."
        />
        <Tarjeta title="Quién lo pone" count={cupo.tramos.length}>
          {cupo.tramos.length === 0 ? (
            <p className="px-6 pb-6 text-[14.5px] text-niebla">En esta emergencia nadie te ha delegado cupo.</p>
          ) : (
            <ul className="px-3 pb-3">
              {cupo.tramos.map((tramo) => (
                <li key={tramo.actor}>
                  <FilaPlata tramo={tramo} icon={Building2} />
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
        <Rubros view={view} nota="El reparto lo fija el Fondo nacional. Ninguna oferta se puede elegir si su rubro ya no tiene plata libre." />
      </Dividido>
    </>
  );
}

/* ---------- Vender ---------- */

function Vender() {
  const { view, nit } = usePortal();
  const router = useRouter();
  const abiertas = view.convocatorias.filter((convocatoria) => convocatoria.status === "abierta");
  const { actual, elegir } = useConvocatoria(abiertas);
  const provider = nit ? view.providers.find((item) => item.nit === nit) : undefined;
  const room = provider ? providerRoom(provider, view) : undefined;
  const mias = view.convocatorias.flatMap((convocatoria) => convocatoria.ofertas.filter((oferta) => oferta.provider === nit).map((oferta) => ({ convocatoria, oferta })));

  return (
    <>
      <Encabezado title="Vender" lead="Las convocatorias abiertas y tus postulaciones. Quien ejecuta elige entre las ofertas que pasan la revisión." />
      <Dividido
        detalle={
          actual ? (
            <DetalleConvocatoria key={actual.id} convocatoria={actual} view={view} nit={nit ?? "sin-inscribir"} />
          ) : (
            <SinDetalle icon={Gavel} title="Elige una convocatoria">
              Aquí ves qué piden, a qué precio de referencia y hasta cuándo.
            </SinDetalle>
          )
        }
      >
        {room ? (
          <Resumen
            label="Tu tope en esta emergencia"
            value={room.cap}
            partes={[
              { label: "Ya asignado", value: room.assigned, tone: "asignado" },
              { label: "Te queda", value: room.room, tone: "neutral" },
            ]}
            nota={room.rule}
          />
        ) : (
          <Tarjeta>
            <FilaLista
              icon={Building2}
              tone="neutral"
              title="Primero inscribe tu empresa"
              sub="Con el NIT, el RUT y el representante legal. Después te puedes postular."
              onClick={() => router.push("/proveedor/empresa?siguiente=/portal/proveedor")}
              right={<span className="text-[13.5px] font-medium text-tinta">Inscribirme</span>}
            />
          </Tarjeta>
        )}

        <Tarjeta title="Convocatorias abiertas" count={abiertas.length}>
          <ul className="px-3 pb-3">
            {abiertas.map((convocatoria) => (
              <FilaConvocatoria key={convocatoria.id} convocatoria={convocatoria} selected={actual?.id === convocatoria.id} onClick={() => elegir(convocatoria.id)} />
            ))}
          </ul>
        </Tarjeta>

        {nit ? (
          <Tarjeta title="Tus postulaciones" count={mias.length}>
            {mias.length === 0 ? (
              <p className="px-6 pb-6 text-[14.5px] text-niebla">Todavía no te postulas a ninguna convocatoria.</p>
            ) : (
              <ul className="px-3 pb-3">
                {mias.map(({ convocatoria, oferta }) => (
                  <li key={oferta.id}>
                    <FilaLista
                      icon={Users}
                      tone={convocatoria.status === "abierta" ? "espera" : "neutral"}
                      title={tituloConvocatoria(convocatoria)}
                      sub={`Ofreciste ${number(oferta.qty)} a ${pesos(oferta.unitPrice)}`}
                      right={<span className={chip(convocatoria.status === "abierta" ? "espera" : "neutral")}>{convocatoria.status === "abierta" ? "Abierta" : "Cerrada"}</span>}
                    />
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>
        ) : null}
      </Dividido>
    </>
  );
}

export function VenderPage() {
  return (
    <Suspense>
      <Vender />
    </Suspense>
  );
}
