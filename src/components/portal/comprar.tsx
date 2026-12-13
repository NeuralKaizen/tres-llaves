"use client";

// Los pasos de quien compra, en el orden en que pasan: Necesidades (qué falta y publicar la convocatoria) y
// Convocatorias (las ofertas que llegaron y elegir una). El ordenador del gasto ve las convocatorias sin botones:
// él no publica ni elige, firma la orden que resulta.

import { Gavel, MapPin, Megaphone, PackageOpen } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useState } from "react";

import { StateIcon } from "@/components/base/llaves";
import { itemSugerido, nuevaConvocatoriaId, precioSugerido, revisarPublicacion } from "@/lib/compras";
import { actorName, HOY } from "@/lib/datos";
import { addConvocatoria } from "@/lib/demo";
import { addDays, dateLong, dateShort, money, number, type Check } from "@/lib/llaves";
import { firmanteDe } from "@/lib/portal/cuentas";
import { cerrar, cupoDe, ejecutorDeFuente, minuscula, sinEleccion } from "@/lib/portal/modelo";
import { worst } from "@/lib/revisiones";
import { button, field, fieldLabel } from "@/lib/ui";
import type { ConvocatoriaVista, NecesidadVista, Vista } from "@/lib/vista";

import { Dividido, SinDetalle } from "./con-folio";
import { DetalleConvocatoria, FilaConvocatoria, useConvocatoria } from "./convocatoria";
import { useFolio } from "./folio";
import { DondeFalta, TuCupo } from "./inicio-ejecutor";
import { FilaLista, Tarjeta } from "./piezas";
import { Encabezado, useAncho, usePortal } from "./shell";

const DIAS = [3, 5, 7, 10, 15];

/** Todas las convocatorias que ejecuta esta cuenta: abiertas y con oferta elegida. */
export function convocatoriasDelEjecutor(view: Vista, actor: string | undefined): ConvocatoriaVista[] {
  return view.convocatorias.filter((convocatoria) => ejecutorDeFuente(view.emergencia.id, convocatoria.buyer) === actor);
}

/* ---------- Publicar ---------- */

/** El nombre de cada revisión según cómo salió, para leerla de un vistazo. */
function tituloRevision(check: Check, rubro: string, fuente: string): string {
  const ok = check.state === "girada";
  if (check.source === "Necesidades del territorio") return ok ? "Nadie más lo está comprando" : "Sería una compra repetida";
  if (check.source === "Cupo dinámico") return ok ? `Hay cupo en ${rubro.toLowerCase()}` : `${rubro} no tiene cupo para esto`;
  if (check.source === "Aportes") return ok ? `Alcanza el cupo de ${fuente}` : `No alcanza el cupo de ${fuente}`;
  return check.text;
}

/** Publicar una convocatoria para lo que falta: qué, cuánto, a qué precio, con qué cupo y por cuántos días. Las
 * revisiones giran mientras se escribe; si alguna frena, no se puede publicar. */
function Publicar({ necesidad }: { necesidad: NecesidadVista }) {
  const { view, cuenta } = usePortal();
  const router = useRouter();
  const rubro = view.rubros.find((item) => item.id === necesidad.rubro);
  const sugerido = precioSugerido(view, necesidad.rubro, necesidad.unit);
  const balanceDe = (fuente: string) => view.actores.find((item) => item.actor.id === fuente)?.balance ?? 0;
  const fuentes = cupoDe(view, cuenta.actor ?? "").tramos.map((tramo) => tramo.actor);
  const [fuente, setFuente] = useState(() => [...fuentes].sort((a, b) => balanceDe(b) - balanceDe(a))[0] ?? cuenta.actor ?? "");
  const [item, setItem] = useState(() => itemSugerido(view, necesidad.rubro, necesidad.unit));
  const [qtyText, setQtyText] = useState(String(Math.max(necesidad.pending, 0)));
  const [priceText, setPriceText] = useState(sugerido.price ? String(sugerido.price) : "");
  const [days, setDays] = useState(7);
  const [enviando, setEnviando] = useState(false);

  const qty = Math.floor(Number(qtyText) || 0);
  const refPrice = Math.round(Number(priceText) || 0);
  const estimate = (qty * refPrice) / 1e6;
  const falta = !item.trim() ? "Escribe qué vas a comprar" : qty < 1 ? "Escribe cuántas unidades" : refPrice < 1 ? "Escribe el precio de referencia por unidad" : null;
  const checks = falta ? [] : revisarPublicacion(view, necesidad, qty, refPrice, balanceDe(fuente));
  const puede = !falta && worst(checks) === "girada" && !enviando;
  const cubierto = Math.min(necesidad.covered, necesidad.qty);
  const abierto = Math.min(necesidad.open, necesidad.qty - cubierto);
  const cierra = addDays(HOY, days);
  const deDonde =
    sugerido.where === "base"
      ? `Sugerido: la mediana de la base de precios, con ${number(sugerido.n)} compras`
      : sugerido.where === "esta"
        ? `Sugerido: la mediana de lo que se pagó en esta emergencia`
        : sugerido.where === "otras"
          ? `Sugerido: la mediana de lo que se pagó en otras emergencias`
          : "No hay con qué comparar: escríbelo tú";

  const publicar = () => {
    if (!puede) return;
    setEnviando(true);
    const id = nuevaConvocatoriaId(necesidad.id);
    addConvocatoria(
      { id, emergencia: view.emergencia.id, necesidad: necesidad.id, buyer: fuente, item: item.trim(), unit: necesidad.unit, qty, refPrice, opened: HOY, closes: cierra, status: "abierta" },
      cuenta.name,
      `Publicó la convocatoria de ${number(qty)} ${necesidad.unit} para ${necesidad.municipioName}: costaría unos ${money(estimate)}`,
    );
    router.push(`/portal/ejecutor/convocatorias?convocatoria=${id}&publicada=1`);
  };

  return (
    <form
      noValidate
      className="pb-6"
      onSubmit={(event) => {
        event.preventDefault();
        publicar();
      }}
    >
      <div className="px-6 pt-5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[14px] font-medium text-niebla">Convocatoria nueva</span>
          <span className="inline-flex h-7 items-center rounded-full bg-piedra px-3 text-[13px] font-semibold text-niebla">Sin publicar</span>
        </div>
        <p className="num mt-3.5 font-display text-[40px] leading-none font-semibold tracking-[-0.045em] text-tinta">{falta ? "$—" : money(estimate)}</p>
        <p className="mt-1.5 text-[15px] text-niebla">
          {rubro?.name ?? "Compra"} en {necesidad.municipioName}, a precio de referencia
        </p>
        <div className="mt-4 flex h-2 w-full overflow-hidden rounded-full bg-piedra" aria-hidden>
          <span className="h-full bg-tinta" style={{ width: `${(cubierto / necesidad.qty) * 100}%` }} />
          <span className="h-full bg-[repeating-linear-gradient(135deg,var(--color-humo)_0_4px,transparent_4px_8px)]" style={{ width: `${(abierto / necesidad.qty) * 100}%` }} />
        </div>
        <p className="mt-2 text-[13px] leading-[1.45] text-niebla">
          Pidieron {number(necesidad.qty)} {necesidad.unit} para {number(necesidad.families)} familias. {cerrar(`Faltan ${number(necesidad.pending)}${abierto > 0 ? `; ${number(abierto)} ya están en convocatoria` : ""}`)}{" "}
          {necesidad.source}, {dateShort(necesidad.date)}.
        </p>
      </div>

      <div className="mt-5 grid gap-x-4 gap-y-4 border-t border-dashed border-linea px-6 pt-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="item" className={fieldLabel}>
            Qué compras
          </label>
          <input id="item" className={field} value={item} onChange={(event) => setItem(event.target.value)} autoComplete="off" />
        </div>
        <div>
          <label htmlFor="qty" className={fieldLabel}>
            Cuántas unidades
          </label>
          <input id="qty" className={`${field} num`} inputMode="numeric" value={qtyText} onChange={(event) => setQtyText(event.target.value.replace(/\D/g, ""))} />
        </div>
        <div>
          <label htmlFor="precio" className={fieldLabel}>
            Precio de referencia
          </label>
          <input id="precio" className={`${field} num`} inputMode="numeric" value={priceText} onChange={(event) => setPriceText(event.target.value.replace(/\D/g, ""))} />
        </div>
        <p className="-mt-2 text-[12.5px] leading-[1.45] text-niebla sm:col-span-2">{deDonde}. Por unidad, en pesos.</p>
        {fuentes.length > 1 ? (
          <div className="sm:col-span-2">
            <label htmlFor="fuente" className={fieldLabel}>
              Con qué cupo
            </label>
            <select id="fuente" className={field} value={fuente} onChange={(event) => setFuente(event.target.value)}>
              {fuentes.map((actor) => (
                <option key={actor} value={actor}>
                  {actorName(actor)}, quedan {money(Math.max(balanceDe(actor), 0))}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <fieldset className="sm:col-span-2">
          <legend className={fieldLabel}>Recibe ofertas por</legend>
          <div className="flex flex-wrap gap-2">
            {DIAS.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={days === n}
                onClick={() => setDays(n)}
                className={`h-9 rounded-full px-4 text-[14px] font-medium transition-colors ${days === n ? "bg-tinta text-white" : "bg-papel text-tinta hover:bg-piedra"}`}
              >
                {n} días
              </button>
            ))}
          </div>
          <p className="mt-2 text-[12.5px] text-niebla">Cierra el {dateLong(cierra)}.</p>
        </fieldset>
      </div>

      <div className="mt-5 border-t border-dashed border-linea px-6 pt-5">
        <h3 className="text-[14.5px] font-semibold text-tinta">Antes de publicar</h3>
        <ul className="mt-2.5 space-y-2.5">
          {(falta ? [{ text: falta, state: "espera" as const, source: "" }] : checks).map((check) => (
            <li key={`${check.source}-${check.text}`} className="flex items-start gap-2.5">
              <StateIcon state={check.state} className="mt-px size-5 shrink-0" />
              <span className="min-w-0 text-[13.5px] leading-[1.45]">
                <span className="font-medium text-tinta">{falta ? falta : tituloRevision(check, rubro?.name ?? "El rubro", actorName(fuente))}</span>
                {!falta && check.state !== "girada" ? <span className="block text-niebla">{cerrar(check.text)}</span> : null}
              </span>
            </li>
          ))}
        </ul>
        <button type="submit" disabled={!puede} className={`${button({ variant: "go", size: "md" })} mt-5 w-full`}>
          <Megaphone className="size-4" aria-hidden />
          Publicar la convocatoria
        </button>
        <p className="mt-2.5 text-center text-[12.5px] leading-[1.45] text-niebla">Sale en la página pública y los proveedores inscritos pueden postularse.</p>
      </div>
    </form>
  );
}

/* ---------- Necesidades ---------- */

function Necesidades() {
  const { view, cuenta, cerrada } = usePortal();
  const { param, poner } = useFolio();
  const ancho = useAncho();
  const municipio = view.emergencia.municipios.find((item) => item.id === param("municipio"));
  const en = municipio ? ` en ${municipio.name}` : "";
  const delMunicipio = (necesidad: NecesidadVista) => !municipio || necesidad.municipio === municipio.id;
  const sinCubrir = view.necesidades.filter((necesidad) => necesidad.pending > 0 && delMunicipio(necesidad)).sort((a, b) => b.pending / b.qty - a.pending / a.qty);
  const enConvocatoria = view.necesidades.filter((necesidad) => necesidad.pending === 0 && necesidad.open > 0 && delMunicipio(necesidad));
  // Sin elección, la primera que se puede comprar: la de un rubro que todavía tiene cupo libre.
  const conCupo = (necesidad: NecesidadVista) => {
    const delRubro = view.rubros.find((item) => item.id === necesidad.rubro);
    return Boolean(delRubro && !delRubro.blocked && delRubro.free > 0);
  };
  const id = param("necesidad") ?? (ancho ? (sinCubrir.find(conCupo) ?? sinCubrir[0])?.id : undefined);
  const actual = view.necesidades.find((necesidad) => necesidad.id === id);
  const rubro = (id: string) => view.rubros.find((item) => item.id === id)?.name ?? "Compra";
  const publica = !cuenta.firma && !cerrada;

  return (
    <>
      <Encabezado
        title="Necesidades"
        lead={
          publica
            ? "Lo que pidieron las alcaldías y nadie está comprando. Elige una y publica la convocatoria: los proveedores se postulan y tú eliges la oferta."
            : "Lo que pidieron las alcaldías y nadie está comprando todavía."
        }
      />
      <div className="mb-5 grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.12fr)]">
        <DondeFalta className="md:col-span-2" seleccion={municipio?.id} onElegir={(id) => poner("municipio", id)} />
        <TuCupo className="md:col-span-2 xl:col-span-1" enlace={false} />
      </div>
      <Dividido
        detalle={
          actual && publica && actual.pending > 0 ? (
            <Publicar key={actual.id} necesidad={actual} />
          ) : (
            <SinDetalle icon={PackageOpen} title={sinCubrir.length ? "Elige lo que vas a comprar" : `Todo lo que pidieron${en} tiene quien lo compre`}>
              {sinCubrir.length ? "Aquí armas la convocatoria: qué, cuánto, a qué precio y por cuántos días." : "Cuando una alcaldía pida algo nuevo, aparece en la lista."}
            </SinDetalle>
          )
        }
      >
        <Tarjeta
          title={`Lo que nadie está comprando${en}`}
          count={sinCubrir.length}
          actions={
            municipio ? (
              <button type="button" onClick={() => poner("municipio", null)} className="text-[13.5px] font-medium text-niebla transition-colors hover:text-tinta">
                Ver todos los municipios
              </button>
            ) : undefined
          }
        >
          {sinCubrir.length === 0 ? (
            <p className="px-6 pb-6 text-[14.5px] text-niebla">Todo lo que pidieron{en} tiene compra o convocatoria.</p>
          ) : (
            <ul className="px-3 pb-3">
              {sinCubrir.map((necesidad) => (
                <li key={necesidad.id}>
                  <FilaLista
                    icon={PackageOpen}
                    tone="neutral"
                    title={`${rubro(necesidad.rubro)} en ${necesidad.municipioName}`}
                    sub={`Pidieron ${number(necesidad.qty)} ${necesidad.unit} para ${number(necesidad.families)} familias`}
                    selected={actual?.id === necesidad.id}
                    onClick={() => poner("necesidad", necesidad.id)}
                    right={
                      <>
                        <span className="num block text-[15px] font-semibold text-tinta">{number(necesidad.pending)}</span>
                        <span className="mt-0.5 block text-[13px] text-niebla">sin comprar</span>
                      </>
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>

        {enConvocatoria.length > 0 ? (
          <Tarjeta title={`En convocatoria${en}`} count={enConvocatoria.length}>
            <p className="-mt-1 px-6 pb-2 text-[13.5px] text-niebla">Ya tienen convocatoria abierta: no hace falta publicar otra.</p>
            <ul className="px-3 pb-3">
              {enConvocatoria.map((necesidad) => {
                const convocatoria = view.convocatorias.find((item) => item.necesidad === necesidad.id && item.status === "abierta");
                const ejecutor = convocatoria ? ejecutorDeFuente(view.emergencia.id, convocatoria.buyer) : undefined;
                const tuya = ejecutor === cuenta.actor;
                const fila = (
                  <FilaLista
                    icon={Gavel}
                    tone={tuya ? "espera" : "neutral"}
                    title={`${rubro(necesidad.rubro)} en ${necesidad.municipioName}`}
                    sub={`${number(necesidad.open)} ${necesidad.unit} en convocatoria${convocatoria ? `, ${convocatoria.ofertas.length === 1 ? "una oferta" : `${convocatoria.ofertas.length} ofertas`}` : ""}`}
                    right={
                      tuya ? (
                        <span className="text-[13.5px] font-medium text-tinta">Ver ofertas</span>
                      ) : ejecutor ? (
                        <span className="text-[13px] text-niebla">La compra {actorName(ejecutor)}</span>
                      ) : undefined
                    }
                  />
                );
                return (
                  <li key={necesidad.id}>
                    {tuya && convocatoria ? (
                      <Link href={`/portal/ejecutor/convocatorias?convocatoria=${convocatoria.id}`} className="block rounded-[18px] transition-colors hover:bg-papel">
                        {fila}
                      </Link>
                    ) : (
                      fila
                    )}
                  </li>
                );
              })}
            </ul>
          </Tarjeta>
        ) : null}
      </Dividido>
    </>
  );
}

export function NecesidadesPage() {
  return (
    <Suspense>
      <Necesidades />
    </Suspense>
  );
}

/* ---------- Convocatorias ---------- */

function Convocatorias() {
  const { view, cuenta, cerrada } = usePortal();
  const { param } = useFolio();
  const todas = convocatoriasDelEjecutor(view, cuenta.actor);
  // Primero las que tienen una oferta que se puede elegir; las que no, después, con su razón.
  const porElegir = todas
    .filter((convocatoria) => convocatoria.status === "abierta" && convocatoria.ofertas.length > 0)
    .sort((a, b) => Number(Boolean(sinEleccion(view, a))) - Number(Boolean(sinEleccion(view, b))));
  const elegiblesN = porElegir.filter((convocatoria) => !sinEleccion(view, convocatoria)).length;
  const esperan = todas.filter((convocatoria) => convocatoria.status === "abierta" && convocatoria.ofertas.length === 0);
  const elegidas = todas.filter((convocatoria) => convocatoria.status !== "abierta");
  const { actual, elegir } = useConvocatoria([...porElegir, ...esperan, ...elegidas]);
  const elige = !cuenta.firma && !cerrada;
  const firmante = firmanteDe(cuenta.actor ?? "")?.name;

  const lead = cuenta.firma
    ? "Las convocatorias de tu entidad y las ofertas que llegaron. Tú no eliges: cuando se elige una oferta, su orden te llega para firmar."
    : elegiblesN > 0
      ? `${elegiblesN === 1 ? "Una convocatoria tiene" : `${elegiblesN} convocatorias tienen`} ofertas por elegir. La orden de la que elijas la firma ${firmante ? `el ${minuscula(firmante)}` : "tu ordenador del gasto"}.`
      : "Lo que publicaste y las ofertas que llegaron. Cuando llegue una, la eliges aquí.";

  const grupo = (title: string, lista: ConvocatoriaVista[], vacio?: string) =>
    lista.length === 0 && !vacio ? null : (
      <Tarjeta title={title} count={lista.length}>
        {lista.length === 0 ? (
          <p className="px-6 pb-6 text-[14.5px] text-niebla">{vacio}</p>
        ) : (
          <ul className="px-3 pb-3">
            {lista.map((convocatoria) => (
              <FilaConvocatoria
                key={convocatoria.id}
                convocatoria={convocatoria}
                selected={actual?.id === convocatoria.id}
                onClick={() => elegir(convocatoria.id)}
                bloqueo={convocatoria.status === "abierta" ? sinEleccion(view, convocatoria) : undefined}
              />
            ))}
          </ul>
        )}
      </Tarjeta>
    );

  return (
    <>
      <Encabezado
        title="Convocatorias"
        lead={lead}
        actions={
          elige ? (
            <Link href="/portal/ejecutor/necesidades" className={button({ variant: "secondary", size: "sm" })}>
              <MapPin className="size-4" aria-hidden />
              Publicar otra
            </Link>
          ) : undefined
        }
      />
      <Dividido
        detalle={
          actual ? (
            <DetalleConvocatoria key={actual.id} convocatoria={actual} view={view} eligeQuien={elige ? cuenta.name : undefined} publicada={param("publicada") === "1"} />
          ) : (
            <SinDetalle icon={Gavel} title={todas.length ? "Elige una convocatoria" : "No hay convocatorias"}>
              {todas.length ? "Aquí ves sus ofertas, de la más barata a la más cara." : elige ? "Publica una desde Necesidades." : "Cuando tu entidad publique una, aparece aquí."}
            </SinDetalle>
          )
        }
      >
        {grupo(cuenta.firma ? "Con ofertas" : "Ofertas por elegir", porElegir, cuenta.firma ? "Ninguna convocatoria tiene ofertas todavía." : "Ninguna convocatoria tiene ofertas por elegir.")}
        {grupo("Esperan ofertas", esperan)}
        {grupo("Con oferta elegida", elegidas)}
      </Dividido>
    </>
  );
}

export function ConvocatoriasPage() {
  return (
    <Suspense>
      <Convocatorias />
    </Suspense>
  );
}
