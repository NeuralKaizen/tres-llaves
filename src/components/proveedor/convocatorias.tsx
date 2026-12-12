"use client";

import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { Cifra } from "@/components/base/cifra";
import { CheckList } from "@/components/base/llaves";
import { Empty, PageIntro } from "@/components/base/seccion";
import { Rise } from "@/components/motion/reveal";
import { EMERGENCIAS, HOY } from "@/lib/datos";
import { addOferta, setEmergencia } from "@/lib/demo";
import { dateLong, dateShort, money, number, pesos, rubroName, type Provider } from "@/lib/llaves";
import { buscarConvocatoria, convocatoriasAbiertas, ofertaId } from "@/lib/proveedor/panel";
import { revisarOferta, worst } from "@/lib/revisiones";
import { blockTitle, button, card, rows } from "@/lib/ui";
import { providerRoom, type ConvocatoriaVista, type Vista } from "@/lib/vista";

import { Campo, NumeroInput } from "./campos";
import { Encabezado, Franja } from "./capitulo";
import { plural, SinInscripcion, useProveedor } from "./comun";
import { ConvocatoriaFila, tituloConvocatoria, unidadConvocatoria } from "./convocatoria-fila";
import { PrecioRegla } from "./precio-regla";

/** Convocatorias: lo que la emergencia está comprando, primero lo de tus rubros. Con `?convocatoria=` abre el formulario. */
export function ProveedorConvocatorias() {
  const { account, nit, provider, emergencia, view, demo } = useProveedor();
  const id = useSearchParams().get("convocatoria");
  const found = id ? buscarConvocatoria(demo, id) : undefined;
  const allowed = found ? account.emergencias.includes(found.emergencia) : false;
  const elsewhere = Boolean(found && allowed && found.emergencia !== emergencia.id);

  // Si el enlace es de otra emergencia, el panel se cambia a esa.
  const target = found && elsewhere ? found.emergencia : undefined;
  useEffect(() => {
    if (target) setEmergencia(target);
  }, [target]);

  if (id) {
    const back = (
      <Link href="/proveedor/convocatorias" className="mt-10 inline-flex items-center gap-2 text-[14.5px] font-medium text-niebla transition-colors hover:text-tinta">
        <ArrowLeft className="size-4" aria-hidden />
        Todas las convocatorias
      </Link>
    );
    const convocatoria = view.convocatorias.find((item) => item.id === id);
    if (!found || !allowed) {
      const other = found ? EMERGENCIAS.find((item) => item.id === found.emergencia) : undefined;
      return (
        <div>
          {back}
          <div className="py-16">
            <Empty title={found ? "Esa convocatoria es de otra emergencia" : "No encontramos esa convocatoria"}>
              {other ? `Es de ${other.name.toLowerCase()}, que tu cuenta no ve. ` : "Puede que el enlace esté incompleto. "}
              Mira las convocatorias abiertas de esta emergencia.
            </Empty>
          </div>
        </div>
      );
    }
    if (elsewhere || !convocatoria) return <div className="min-h-[60svh]" />;
    return (
      <div>
        {back}
        <Postularse key={convocatoria.id} convocatoria={convocatoria} provider={provider} nit={nit} view={view} />
      </div>
    );
  }

  const { mias, otras } = convocatoriasAbiertas(view, provider);
  const rubros = provider?.rubros.map((rubro) => rubroName(rubro).toLowerCase()).join(" y ") ?? "";
  const postulada = (convocatoria: ConvocatoriaVista) => Boolean(nit && convocatoria.ofertas.some((oferta) => oferta.provider === nit));
  const lista = (items: ConvocatoriaVista[]) => (
    <ul className={rows}>
      {items.map((convocatoria) => (
        <ConvocatoriaFila key={convocatoria.id} convocatoria={convocatoria} postulada={postulada(convocatoria)} />
      ))}
    </ul>
  );

  return (
    <div>
      <PageIntro
        title="Lo que la emergencia está comprando"
        lead={`Te postulas con tu precio, tu cantidad y en cuántos días entregas. Antes de enviar ves lo que revisa la plataforma${provider ? ", y primero salen las de tus rubros" : ""}.`}
      />

      {emergencia.status !== "activa" ? (
        <Franja tono="blanco" id="cerrada" ultima>
          <Encabezado id="cerrada" title="Esta emergencia ya cerró" lead="No tiene convocatorias abiertas. Cambia de emergencia arriba para ver lo que se está comprando." />
        </Franja>
      ) : provider ? (
        <>
          <Franja tono="blanco" id="mias" ultima={otras.length === 0}>
            <Encabezado
              id="mias"
              title={`De ${rubros}`}
              lead={mias.length ? `${plural(mias.length, "convocatoria abierta", "convocatorias abiertas")} de lo que vendes.` : undefined}
            />
            {mias.length ? (
              lista(mias)
            ) : (
              <Empty title={`No hay convocatorias de ${rubros} abiertas`}>Cuando quien compra publique una, aparece aquí y en tu página de hoy.</Empty>
            )}
          </Franja>
          {otras.length ? (
            <Franja tono="piedra" id="otras" ultima>
              <Encabezado id="otras" title="De otros rubros" lead="Puedes postularte, pero quien compra verá que no es lo que vendes de costumbre." />
              {lista(otras)}
            </Franja>
          ) : null}
        </>
      ) : (
        <Franja tono="blanco" id="abiertas" ultima>
          <Encabezado id="abiertas" title="Abiertas ahora" lead="Para postularte necesitas inscribir tu empresa. Te lleva unos minutos y vuelves aquí." />
          {mias.length + otras.length ? lista([...mias, ...otras]) : <Empty title="No hay convocatorias abiertas">Vuelve pronto: aquí aparecen cuando quien compra publica una.</Empty>}
        </Franja>
      )}
    </div>
  );
}

interface Form {
  unitPrice: string;
  qty: string;
  days: string;
}

/** El formulario para postularse a una convocatoria, con la revisión en vivo antes de enviar. */
function Postularse({ convocatoria, provider, nit, view }: { convocatoria: ConvocatoriaVista; provider: Provider | undefined; nit: string | undefined; view: Vista }) {
  const previa = nit ? convocatoria.ofertas.find((oferta) => oferta.provider === nit) : undefined;
  const [form, setForm] = useState<Form>({
    unitPrice: previa ? String(previa.unitPrice) : "",
    qty: String(previa?.qty ?? convocatoria.qty),
    days: String(previa?.days ?? 7),
  });
  const [sent, setSent] = useState(false);
  const unidad = unidadConvocatoria(convocatoria);
  const titulo = tituloConvocatoria(convocatoria);
  const otras = convocatoria.ofertas.filter((oferta) => oferta.provider !== nit).length;

  const intro = (
    <PageIntro
      title={titulo}
      lead={`Compra ${convocatoria.buyerName}. El precio de referencia es ${pesos(convocatoria.refPrice)} por ${unidad}: ${convocatoria.ref.origen === "base" ? "la mediana de la base de precios" : "la mediana de facturas y de SECOP"}. Cierra el ${dateLong(convocatoria.closes)}.`}
      aside={
        <Cifra
          label="A precio de referencia"
          value={convocatoria.estimate}
          note={otras ? `${plural(otras, "oferta más", "ofertas más")} hasta ahora` : "Nadie más se ha postulado"}
        />
      }
    />
  );

  if (convocatoria.status !== "abierta") {
    return (
      <div>
        {intro}
        <Franja tono="blanco" ultima>
          <Empty
            title="Esta convocatoria ya se asignó"
            action={
              <Link href="/proveedor/postulaciones" className={button({ variant: "secondary" })}>
                Ver mis postulaciones
              </Link>
            }
          >
            Si te postulaste, en Mis postulaciones ves a quién se la asignaron y a qué precio.
          </Empty>
        </Franja>
      </div>
    );
  }

  if (!provider || !nit) {
    return (
      <div>
        {intro}
        <Franja tono="blanco" ultima>
          <SinInscripcion title="Inscribe tu empresa para postularte" siguiente={`/proveedor/convocatorias?convocatoria=${convocatoria.id}`}>
            Revisamos tu NIT en segundos y vuelves a esta convocatoria con tu tope listo.
          </SinInscripcion>
        </Franja>
      </div>
    );
  }

  const unitPrice = Number(form.unitPrice || 0);
  const qty = Number(form.qty || 0);
  const days = Number(form.days || 0);
  const ready = unitPrice > 0 && qty > 0 && days > 0;
  const room = providerRoom(provider, view);
  const checks = ready
    ? revisarOferta(
        { unitPrice, qty },
        { provider, ref: convocatoria.ref, origen: convocatoria.base, unit: convocatoria.unit, wanted: convocatoria.qty, start: view.emergencia.start, alreadyAssigned: room.assigned },
      )
    : [];
  const state = worst(checks);
  const amount = (qty * unitPrice) / 1e6;
  const municipio = convocatoria.necesidadVista?.municipioName ?? "el territorio";

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    addOferta(
      { id: ofertaId(convocatoria.id, nit), emergencia: view.emergencia.id, convocatoria: convocatoria.id, provider: nit, unitPrice, qty, days, date: HOY },
      provider.name,
      `Se postuló a ${number(qty)} ${convocatoria.unit} para ${municipio}: ${pesos(unitPrice)} por ${unidad}, entrega en ${days} días`,
    );
    setSent(true);
  };

  return (
    <div>
      {intro}
      <Franja tono="piedra" ultima>
        {sent ? (
          <Rise when="mount" y={12} className={`${card} p-7 md:p-10`}>
            <div className="grid gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12">
              <div>
                <div className="flex items-start gap-4">
                  <span className="mt-1 grid size-9 shrink-0 place-items-center rounded-full bg-bosque-700 text-white" aria-hidden>
                    <Check className="size-5" strokeWidth={2.6} />
                  </span>
                  <div>
                    <h2 id="oferta-titulo" className={blockTitle}>
                      Enviaste tu oferta
                    </h2>
                    <p className="mt-2 text-[16px] leading-snug text-tinta">
                      {pesos(unitPrice)} por {unidad}, {number(qty)} {convocatoria.unit}, entrega en {days} días: {money(amount)}.
                    </p>
                    <p className="mt-2 text-[15px] leading-snug text-niebla">
                      {convocatoria.buyerName} la ve junto a las demás y decide antes del {dateShort(convocatoria.closes)}. En Mis postulaciones ves si te la asignan.
                    </p>
                  </div>
                </div>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Link href="/proveedor/postulaciones" className={button()}>
                    Ver mis postulaciones
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </Link>
                  <Link href="/proveedor/convocatorias" className={button({ variant: "secondary" })}>
                    Ver otras convocatorias
                  </Link>
                </div>
              </div>
              <div className="lg:border-l lg:border-linea lg:pl-12">
                <p className="text-[15px] font-semibold text-tinta">Lo que ve quien compra junto a tu oferta</p>
                <div className="mt-5">
                  <CheckList checks={checks} />
                </div>
              </div>
            </div>
          </Rise>
        ) : (
          <form onSubmit={submit} noValidate className={`${card} p-7 md:p-10`}>
            <div className="grid gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12">
              <div>
                <h2 id="oferta-titulo" className={blockTitle}>
                  Tu oferta
                </h2>
                <p className="mt-1.5 text-[15px] text-niebla">
                  {previa ? `Ya te postulaste el ${dateShort(previa.date)}. Si la envías otra vez, reemplaza la anterior.` : `Pide ${number(convocatoria.qty)} ${convocatoria.unit}. Puedes ofrecer menos.`}
                </p>
                <div className="mt-7 grid gap-5 sm:grid-cols-2">
                  <Campo id="precio" label="Precio unitario" hint={`La referencia es ${pesos(convocatoria.refPrice)}`}>
                    <NumeroInput id="precio" value={form.unitPrice} onChange={(value) => setForm((current) => ({ ...current, unitPrice: value }))} prefix="$" placeholder="0" />
                  </Campo>
                  <Campo id="cantidad" label="Cantidad" hint={`Pide ${number(convocatoria.qty)}`}>
                    <NumeroInput id="cantidad" value={form.qty} onChange={(value) => setForm((current) => ({ ...current, qty: value }))} suffix={convocatoria.unit.split(" ")[0]} />
                  </Campo>
                  <Campo id="dias" label="Días de entrega" hint="Desde que te asignen">
                    <NumeroInput id="dias" value={form.days} onChange={(value) => setForm((current) => ({ ...current, days: value.slice(0, 3) }))} suffix="días" />
                  </Campo>
                </div>
                <div className="mt-8 border-t border-linea pt-6">
                  <p className="text-[14px] font-medium text-niebla">Tu precio frente a la referencia</p>
                  <PrecioRegla refPrice={convocatoria.refPrice} tolerance={convocatoria.ref.tolerance} unidad={unidad} marcas={[{ label: "Tú", price: unitPrice, kind: "tu" }]} />
                </div>
                <div className="flex flex-wrap items-end justify-between gap-5 border-t border-linea pt-6">
                  <div>
                    <p className="text-[14px] font-medium text-niebla">Total de tu oferta</p>
                    <p className="num mt-1 font-display text-[28px] leading-none font-semibold tracking-[-0.03em] text-tinta">{amount > 0 ? money(amount) : "Falta el precio"}</p>
                  </div>
                  <button type="submit" disabled={!ready} className={button({ size: "lg" })}>
                    Enviar mi oferta
                  </button>
                </div>
              </div>
              <div className="lg:border-l lg:border-linea lg:pl-12" aria-live="polite">
                <p className="text-[15px] font-semibold text-tinta">Lo que revisa la plataforma</p>
                {ready ? (
                  <>
                    <div className="mt-5">
                      <CheckList checks={checks} />
                    </div>
                    <p className={`mt-6 text-[14.5px] leading-snug ${state === "girada" ? "text-bosque-700" : "font-medium text-alerta"}`}>
                      {state === "girada"
                        ? "Pasa todo: quien compra la ve sin alertas."
                        : "Puedes enviarla, pero quien compra la verá con esta alerta y es difícil que la elija."}
                    </p>
                  </>
                ) : (
                  <p className="mt-4 text-[15px] leading-relaxed text-niebla">
                    Escribe tu precio por {unidad}. Antes de enviar ves si pasa de la referencia, si te alcanza el tope y si la cantidad cuadra.
                  </p>
                )}
                <p className="mt-6 text-[13px] text-niebla">
                  Tu tope en esta emergencia: {money(room.cap)}. Ya tienes asignados {money(room.assigned)}; te quedan {money(room.room)}.
                </p>
              </div>
            </div>
          </form>
        )}
      </Franja>
    </div>
  );
}
