"use client";

// Las pantallas del contratista, una por cosa que hace: reportar el día, facturar cada hito con su acta aprobada
// y consultar el expediente. No escribe porcentajes ni discute precios: dice cuánto ejecutó y factura lo del acta.

import { Camera, Fingerprint, MapPin, X } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { Empty, PageIntro } from "@/components/base/seccion";
import { Capitulo } from "@/components/compras/partes";
import { usePanel } from "@/components/shell/panel-shell";
import { dateLong, money, pesos } from "@/lib/llaves";
import type { HitoVista, ObraVista } from "@/lib/obras/calculo";
import { obraDelContratista } from "@/lib/obras/datos";
import { facturar, NUMERO_FACTURA, reducirFoto, reportar, useObra } from "@/lib/obras/flujo";
import type { Clima, Cuadrilla, FotoObra, Obra } from "@/lib/obras/tipos";
import { button, card, field, fieldLabel, pill, rows } from "@/lib/ui";

import { Expediente } from "./expediente";
import { CLIMAS, ClimaIcon, climaLabel, CuadrillaPuntos, DiaADia, Folio, folioNumero, OFICIOS } from "./folio";
import { Alertas, Hitos, Ruta } from "./partes";
import { Notas } from "./seguimiento";

const VACIA: Cuadrilla = { direccion: 2, oficiales: 0, ayudantes: 0, operadores: 0, sst: 0 };
const MAX_FOTOS = 3;

/** Un paso del folio: su número, su título y sus campos. */
function Paso({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-x-8 gap-y-5 border-t border-linea px-6 py-7 sm:px-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <legend className="sr-only">{title}</legend>
      <p className="flex items-baseline gap-3 text-[16px] font-semibold text-tinta" aria-hidden>
        <span className="num font-display text-[20px] font-semibold text-humo">{n}</span>
        {title}
      </p>
      <div className="grid min-w-0 gap-5">{children}</div>
    </fieldset>
  );
}

/**
 * El folio de hoy, en el orden en que un residente lo llena al cerrar la jornada: el tiempo, lo que se hizo, con
 * quién y con qué, la seguridad, las fotos y la firma. Firmado, ya no se edita.
 */
/**
 * La hora del sello: el día de la demo con la hora real del reloj, en hora de Colombia. Así el folio de hoy queda
 * firmado hoy aunque la demo viva en una fecha fija.
 */
const sello = (dia: string) => `${dia}T${new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone: "America/Bogota" }).format(new Date())}-05:00`;

function Formulario({ vista, who }: { vista: ObraVista; who: string }) {
  const { obra, hoy } = vista;
  const abiertos = vista.hitos.filter((hito) => hito.confirmado + hito.pendiente < hito.qty);
  const [trabajado, setTrabajado] = useState(true);
  const [texto, setTexto] = useState("");
  const [motivo, setMotivo] = useState("");
  const [hitoId, setHitoId] = useState(abiertos[0]?.id ?? "");
  const [cantidad, setCantidad] = useState("");
  const [cuadrilla, setCuadrilla] = useState<Cuadrilla>(VACIA);
  const [maquinaria, setMaquinaria] = useState("");
  const [materiales, setMateriales] = useState("");
  const [manana, setManana] = useState<Clima>("seco");
  const [tarde, setTarde] = useState<Clima>("seco");
  const [desde, setDesde] = useState("07:00");
  const [hasta, setHasta] = useState("17:00");
  const [charla, setCharla] = useState(true);
  const [incidentes, setIncidentes] = useState(0);
  const [sstNota, setSstNota] = useState("");
  const [ambiental, setAmbiental] = useState("");
  const [novedades, setNovedades] = useState("");
  const [fotos, setFotos] = useState<FotoObra[]>([]);
  const [lugar, setLugar] = useState<{ lat: number; lng: number } | null>(null);
  const [acepto, setAcepto] = useState(false);
  const [aviso, setAviso] = useState("");

  const hito = abiertos.find((item) => item.id === hitoId);
  const falta = hito ? hito.qty - hito.confirmado - hito.pendiente : 0;
  const qty = Number(cantidad.replace(",", "."));
  const qtyOk = cantidad === "" || (Number.isFinite(qty) && qty >= 0 && qty <= falta);
  const personal = OFICIOS.reduce((total, oficio) => total + cuadrilla[oficio.id], 0);
  const sstOk = incidentes === 0 || sstNota.trim().length >= 10;
  const listo = acepto && (trabajado ? texto.trim().length >= 10 && Boolean(hito) && qtyOk && personal > 0 && sstOk : motivo.trim().length >= 10);
  const numero = vista.reportes.length + 1;
  // Firma el residente de obra, con nombre propio: es la persona que responde por lo que dice el folio.
  const firma = { por: obra.residente, cargo: "Residente de obra", at: "" };

  const guardar = () => {
    if (!listo) return;
    const base = { id: `${obra.id}-${hoy}`, obra: obra.id, fecha: hoy, clima: { manana, tarde }, firma: { ...firma, at: sello(hoy) } };
    reportar(
      obra,
      trabajado
        ? {
            ...base,
            trabajado: true,
            texto: texto.trim(),
            hito: hitoId,
            cantidad: cantidad === "" ? 0 : qty,
            personal,
            cuadrilla,
            jornada: { desde, hasta },
            sst: { charla, incidentes, ...(sstNota.trim() ? { nota: sstNota.trim() } : {}) },
            ...(maquinaria.trim() ? { maquinaria: maquinaria.trim() } : {}),
            ...(materiales.trim() ? { materiales: materiales.trim() } : {}),
            ...(ambiental.trim() ? { ambiental: ambiental.trim() } : {}),
            ...(novedades.trim() ? { novedades: novedades.trim() } : {}),
            ...(fotos.length ? { fotos } : {}),
            ...(lugar ? { lugar } : {}),
          }
        : { ...base, trabajado: false, motivo: motivo.trim(), texto: "No se trabajó", personal: 0, sst: { charla: false, incidentes: 0 } },
      who,
    );
  };

  const climas = (id: string, label: string, value: Clima, set: (clima: Clima) => void) => (
    <div role="group" aria-label={`El tiempo en la ${label}`}>
      <p className={fieldLabel}>En la {label}</p>
      <div className="flex flex-wrap gap-2">
        {CLIMAS.map((clima) => (
          <button key={`${id}-${clima}`} type="button" aria-pressed={value === clima} onClick={() => set(clima)} className={pill(value === clima)}>
            <ClimaIcon clima={clima} />
            <span className="first-letter:uppercase">{climaLabel(clima).replace("con ", "")}</span>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <form
      className={`${card} overflow-hidden`}
      onSubmit={(event) => {
        event.preventDefault();
        guardar();
      }}
    >
      <header className="grid gap-x-8 gap-y-4 px-6 py-5 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:px-8">
        <p className="flex items-baseline gap-2.5">
          <span className="text-[13px] font-medium text-niebla">Folio</span>
          <span className="num font-display text-[40px] leading-none font-semibold tracking-[-0.04em] text-tinta">{folioNumero(numero)}</span>
        </p>
        <div className="min-w-0">
          <p className="text-[17px] font-semibold text-tinta first-letter:uppercase">{dateLong(hoy)}</p>
          <p className="mt-1 text-[13.5px] text-niebla">
            {obra.title}. Contrato {obra.contrato.numero}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="¿Se trabajó hoy?">
          <button type="button" className={pill(trabajado)} aria-pressed={trabajado} onClick={() => setTrabajado(true)}>
            Hoy se trabajó
          </button>
          <button type="button" className={pill(!trabajado)} aria-pressed={!trabajado} onClick={() => setTrabajado(false)}>
            Hoy no se trabajó
          </button>
        </div>
      </header>

      <Paso n={1} title="El tiempo y la jornada">
        <div className="grid gap-5 xl:grid-cols-2">
          {climas("manana", "mañana", manana, setManana)}
          {climas("tarde", "tarde", tarde, setTarde)}
        </div>
        {trabajado ? (
          <div className="grid max-w-[22rem] grid-cols-2 gap-4">
            <div>
              <label htmlFor="obra-desde" className={fieldLabel}>
                Se empezó a las
              </label>
              <input id="obra-desde" type="time" value={desde} onChange={(event) => setDesde(event.target.value)} className={field} />
            </div>
            <div>
              <label htmlFor="obra-hasta" className={fieldLabel}>
                Se terminó a las
              </label>
              <input id="obra-hasta" type="time" value={hasta} onChange={(event) => setHasta(event.target.value)} className={field} />
            </div>
          </div>
        ) : null}
      </Paso>

      {trabajado ? (
        <>
          <Paso n={2} title="Lo que se hizo">
            <div>
              <label htmlFor="obra-texto" className={fieldLabel}>
                Qué se hizo hoy
              </label>
              <textarea id="obra-texto" value={texto} onChange={(event) => setTexto(event.target.value)} rows={3} placeholder="Se armaron las columnas del eje B y se levantaron muros del costado norte" className={`${field} h-auto py-3 leading-relaxed`} />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="obra-hito" className={fieldLabel}>
                  En qué parte de la obra
                </label>
                <select id="obra-hito" value={hitoId} onChange={(event) => setHitoId(event.target.value)} className={field}>
                  {abiertos.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="obra-cantidad" className={fieldLabel}>
                  Cuánto quedó terminado{hito ? `, en ${hito.unit}` : ""}
                </label>
                <input id="obra-cantidad" inputMode="decimal" value={cantidad} onChange={(event) => setCantidad(event.target.value)} placeholder="0" aria-invalid={!qtyOk} className={field} />
              </div>
            </div>
            {hito ? (
              <p className={`-mt-2 text-[13.5px] leading-snug ${qtyOk ? "text-niebla" : "text-alerta"}`}>
                {qtyOk
                  ? `Faltan ${falta} ${hito.unit} por reportar. Deja 0 si se adelantó trabajo pero no se terminó ninguna. No escribes porcentajes: el avance sale de lo que la interventoría mida.`
                  : `No puede ser más de ${falta}: es lo que falta de este hito.`}
              </p>
            ) : null}
          </Paso>

          <Paso n={3} title="Con quién y con qué">
            <div>
              <p className={fieldLabel}>
                Personal en la obra: <span className="num">{personal}</span> personas
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {OFICIOS.map((oficio) => (
                  <div key={oficio.id}>
                    <label htmlFor={`cuadrilla-${oficio.id}`} className="mb-1.5 block text-[13px] text-niebla">
                      {oficio.label}
                    </label>
                    <input
                      id={`cuadrilla-${oficio.id}`}
                      inputMode="numeric"
                      value={cuadrilla[oficio.id] === 0 ? "" : String(cuadrilla[oficio.id])}
                      onChange={(event) => setCuadrilla({ ...cuadrilla, [oficio.id]: Math.min(99, Number(event.target.value.replace(/\D/g, "")) || 0) })}
                      placeholder="0"
                      className={`${field} num`}
                    />
                  </div>
                ))}
              </div>
              {personal > 0 ? (
                <div className="mt-4">
                  <CuadrillaPuntos cuadrilla={cuadrilla} />
                </div>
              ) : null}
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="obra-maquinaria" className={fieldLabel}>
                  Maquinaria y equipos
                </label>
                <input id="obra-maquinaria" value={maquinaria} onChange={(event) => setMaquinaria(event.target.value)} placeholder="Mezcladora y andamios" className={field} />
              </div>
              <div>
                <label htmlFor="obra-materiales" className={fieldLabel}>
                  Materiales que entraron
                </label>
                <input id="obra-materiales" value={materiales} onChange={(event) => setMateriales(event.target.value)} placeholder="600 bloques y 20 bultos de cemento" className={field} />
              </div>
            </div>
          </Paso>

          <Paso n={4} title="Seguridad y entorno">
            <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
              <label className="inline-flex items-center gap-3 text-[15px] text-tinta">
                <input type="checkbox" checked={charla} onChange={(event) => setCharla(event.target.checked)} className="size-5 accent-[var(--color-bosque-700)]" />
                Se dio la charla de seguridad
              </label>
              <label className="inline-flex items-center gap-3 whitespace-nowrap text-[15px] text-tinta">
                Incidentes o accidentes
                <input inputMode="numeric" value={String(incidentes)} onChange={(event) => setIncidentes(Math.min(20, Number(event.target.value.replace(/\D/g, "")) || 0))} aria-label="Número de incidentes o accidentes" className={`${field} num w-20`} />
              </label>
            </div>
            {incidentes > 0 ? (
              <div>
                <label htmlFor="obra-sst" className={fieldLabel}>
                  Qué pasó y qué se hizo
                </label>
                <input id="obra-sst" value={sstNota} onChange={(event) => setSstNota(event.target.value)} aria-invalid={!sstOk} placeholder="Golpe en la mano, atendido en el sitio y reportado a la ARL" className={field} />
              </div>
            ) : null}
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="obra-ambiental" className={fieldLabel}>
                  Escombros y residuos, si salieron
                </label>
                <input id="obra-ambiental" value={ambiental} onChange={(event) => setAmbiental(event.target.value)} placeholder="12 m³ a la escombrera municipal" className={field} />
              </div>
              <div>
                <label htmlFor="obra-novedades" className={fieldLabel}>
                  Novedades
                </label>
                <input id="obra-novedades" value={novedades} onChange={(event) => setNovedades(event.target.value)} placeholder="Visitas, instrucciones recibidas, suspensiones" className={field} />
              </div>
            </div>
          </Paso>

          <Paso n={5} title="Registro fotográfico">
            <div className="flex flex-wrap items-center gap-3">
              <label className={`${button({ variant: "secondary" })} cursor-pointer ${fotos.length >= MAX_FOTOS ? "pointer-events-none opacity-40" : ""}`}>
                <Camera className="size-4" aria-hidden />
                {fotos.length ? "Añadir otra foto" : "Tomar o subir una foto"}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  disabled={fotos.length >= MAX_FOTOS}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (!file) return;
                    setAviso("");
                    reducirFoto(file, 760)
                      .then((src) => setFotos((actuales) => [...actuales, { src, at: sello(hoy) }].slice(0, MAX_FOTOS)))
                      .catch(() => setAviso("No se pudo leer esa foto. Prueba con otra."));
                  }}
                />
              </label>
              <button
                type="button"
                className={button({ variant: "ghost" })}
                onClick={() => {
                  if (!navigator.geolocation) return setAviso("Este navegador no da la ubicación.");
                  navigator.geolocation.getCurrentPosition(
                    (position) => setLugar({ lat: position.coords.latitude, lng: position.coords.longitude }),
                    () => setAviso("No se pudo tomar la ubicación. El folio se puede firmar sin ella."),
                    { timeout: 8000 },
                  );
                }}
              >
                <MapPin className="size-4" aria-hidden />
                {lugar ? "Ubicación tomada" : "Añadir dónde estoy"}
              </button>
            </div>
            {fotos.length > 0 ? (
              <ul className="grid max-w-[34rem] grid-cols-3 gap-3">
                {fotos.map((item, index) => (
                  <li key={item.at} className="relative aspect-[4/3] overflow-hidden rounded-[14px] bg-piedra">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.src} alt={`Foto ${index + 1} que vas a subir`} className="size-full object-cover" />
                    <button type="button" onClick={() => setFotos(fotos.filter((_, n) => n !== index))} className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full bg-white text-tinta" aria-label={`Quitar la foto ${index + 1}`}>
                      <X className="size-4" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="text-[13.5px] leading-snug text-niebla" role="status">
              {aviso || `Hasta ${MAX_FOTOS} fotos. Quedan con la hora en que se subieron, y las dos últimas de cada jornada las ve cualquiera en el mapa y en la página pública de la obra.`}
            </p>
          </Paso>
        </>
      ) : (
        <Paso n={2} title="Por qué no se trabajó">
          <div>
            <label htmlFor="obra-motivo" className={fieldLabel}>
              El motivo
            </label>
            <input id="obra-motivo" value={motivo} onChange={(event) => setMotivo(event.target.value)} placeholder="Lluvia fuerte todo el día" className={field} />
            <p className="mt-2 text-[13.5px] text-niebla">Un día sin trabajo con su motivo no es una falta. Un día sin folio sí queda a la vista.</p>
          </div>
        </Paso>
      )}

      <div className="grid gap-5 border-t border-linea bg-papel/60 px-6 py-7 sm:px-8">
        <label className="flex max-w-[46rem] items-start gap-3 text-[15px] leading-snug text-tinta">
          <input type="checkbox" checked={acepto} onChange={(event) => setAcepto(event.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[var(--color-bosque-700)]" />
          <span>
            Yo, <span className="font-semibold">{obra.residente}</span>, residente de obra de {who}, firmo este folio. Sé que una vez firmado no se edita ni se borra: lo que haya que corregir va en el folio de otro día o en la respuesta a una
            anotación.
          </span>
        </label>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <button type="submit" disabled={!listo} className={button({ variant: "go", size: "lg" })}>
            <Fingerprint className="size-5" aria-hidden />
            Firmar y sellar el folio {folioNumero(numero)}
          </button>
          <p className="max-w-[26rem] text-[13.5px] leading-snug text-niebla">Al firmar, el folio queda encadenado con el anterior y le llega a la interventoría para que lo mida en el sitio.</p>
        </div>
      </div>
    </form>
  );
}

const enMillones = (valor: number) => valor.toLocaleString("es-CO", { maximumFractionDigits: 2 });

/** La factura de un hito: solo se puede presentar con su acta parcial aprobada, y tiene que cobrar lo del acta. */
function Facturar({ obra, hito, who, onPago }: { obra: Obra; hito: HitoVista; who: string; onPago: (texto: string) => void }) {
  const acta = hito.acta;
  const [numero, setNumero] = useState("");
  const [valor, setValor] = useState(acta ? enMillones(acta.valor) : "");
  if (!acta) {
    return (
      <li className="py-6">
        <p className="text-[17px] font-semibold text-tinta">{hito.name}</p>
        <p className="mt-1 max-w-[46rem] text-[15px] leading-snug text-niebla">
          Está completo y confirmado en el sitio. Todavía no lo puedes facturar: falta que la interventoría apruebe su acta parcial. La factura se presenta con el acta, no antes.
        </p>
      </li>
    );
  }
  const monto = Number(valor.replace(/\./g, "").replace(",", "."));
  const numeroOk = NUMERO_FACTURA.test(numero.trim().toUpperCase());
  const listo = numeroOk && Number.isFinite(monto) && monto > 0;
  return (
    <li className="py-6">
      <p className="text-[17px] font-semibold text-tinta">{hito.name}</p>
      <p className="mt-1 max-w-[46rem] text-[15px] leading-snug text-niebla">
        Acta parcial {acta.numero}, aprobada por la interventoría el {dateLong(acta.fecha)}: {acta.cantidad} {hito.unit} a {pesos(hito.precio)} por {hito.unitOne ?? hito.unit}, el precio pactado: {money(acta.valor)}.
      </p>
      {hito.estado === "frenado" && hito.factura ? (
        <p className="mt-4 max-w-[46rem] rounded-[20px] bg-alerta-50 px-5 py-4 text-[15px] leading-snug text-alerta" role="alert">
          Tu factura {hito.factura.numero} quedó frenada: cobra {money(hito.factura.valor)} y el acta es por {money(acta.valor)}. Presenta una factura igual al acta.
        </p>
      ) : null}
      <form
        className="mt-5 grid max-w-[46rem] gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          if (!listo) return;
          const codigo = numero.trim().toUpperCase();
          if (facturar(obra, hito.id, codigo, monto, who)) onPago(`La factura ${codigo} es igual al acta parcial ${acta.numero}: salió tu pago de ${money(acta.valor)} por «${hito.name}».`);
          setNumero("");
        }}
      >
        <div>
          <label htmlFor={`factura-${hito.id}`} className={fieldLabel}>
            Número de la factura
          </label>
          <input id={`factura-${hito.id}`} value={numero} onChange={(event) => setNumero(event.target.value)} placeholder="CSJ-0450" aria-invalid={numero !== "" && !numeroOk} className={field} />
        </div>
        <div>
          <label htmlFor={`valor-${hito.id}`} className={fieldLabel}>
            Valor, en millones de pesos
          </label>
          <input id={`valor-${hito.id}`} inputMode="decimal" value={valor} onChange={(event) => setValor(event.target.value)} className={field} />
        </div>
        <button type="submit" disabled={!listo} className={button({ variant: "go" })}>
          Presentar la factura
        </button>
      </form>
      <p className="mt-2 text-[13.5px] text-niebla">El valor ya viene con lo que dice el acta. Si cobras otra cosa, la factura se frena.</p>
    </li>
  );
}

export type SeccionContratista = "reportar" | "facturas" | "expediente";

const INTRO: Record<SeccionContratista, { title: string; lead: string }> = {
  reportar: { title: "La bitácora de tu obra", lead: "Un folio por día, firmado por el residente: qué se hizo, cuánto, con quién, con qué y cómo se ve. La interventoría lo mide en el sitio." },
  facturas: { title: "Actas y facturas", lead: "Una factura por hito, con su acta parcial aprobada por la interventoría. El precio es el del contrato: no se vuelve a discutir." },
  expediente: { title: "El expediente del contrato", lead: "Todo lo que se firmó antes de empezar y lo que la obra va dejando. Lo ven igual el contratista, la interventoría y quien contrata." },
};

/** La obra, para quien la construye. Cada sección es una pestaña del menú. */
export function ObraContratista({ seccion = "reportar" }: { seccion?: SeccionContratista }) {
  const { account, nit, emergencia } = usePanel();
  const vista = useObra(obraDelContratista(nit)?.id);
  const [pago, setPago] = useState<string | null>(null);

  if (!vista || vista.obra.emergencia !== emergencia.id) {
    return (
      <>
        <PageIntro title="La bitácora de tu obra" lead="Si te asignan una obra de reconstrucción, aquí reportas cada día lo que se hizo." />
        <div className="py-16">
          <Empty title="No tienes obras en esta emergencia">Las obras se pagan por hito, con acta aprobada por la interventoría y factura igual al acta. Cuando tengas una, su bitácora aparece aquí.</Empty>
        </div>
      </>
    );
  }

  const { obra } = vista;
  const hoyReporte = vista.reportes.find((item) => item.fecha === vista.hoy);
  const porCobrar = vista.hitos.filter((hito) => hito.estado === "por-acta" || hito.estado === "por-factura" || hito.estado === "frenado");
  const porFacturar = porCobrar.filter((hito) => hito.estado !== "por-acta");
  const porResponder = vista.notas.filter((nota) => !nota.respuesta);
  const intro = <PageIntro title={INTRO[seccion].title} lead={`${obra.title}. ${INTRO[seccion].lead}`} />;

  if (seccion === "expediente") {
    return (
      <>
        {intro}
        <div className="border-t border-linea py-14 lg:py-16">
          <Expediente vista={vista} />
        </div>
      </>
    );
  }

  if (seccion === "facturas") {
    return (
      <>
        {intro}
        {pago ? (
          <p className="mb-10 rounded-[20px] bg-bosque-50 px-6 py-5 text-[16px] leading-snug text-bosque-800" role="status">
            {pago}
          </p>
        ) : null}
        <Capitulo
          tone="white"
          id="facturas"
          title={porFacturar.length ? "Tus facturas por presentar" : "No tienes facturas por presentar"}
          lead={porCobrar.length ? "La factura se presenta con el acta, no antes. Si cobra otra cosa que el acta, se frena." : "Cuando la interventoría apruebe el acta parcial de un hito, aquí presentas su factura."}
        >
          {porCobrar.length ? (
            <ul className={rows}>
              {porCobrar.map((hito) => (
                <Facturar key={`${hito.id}-${hito.acta?.id ?? "sin-acta"}`} obra={obra} hito={hito} who={account.name} onPago={setPago} />
              ))}
            </ul>
          ) : (
            <p className="text-[16px] text-niebla">
              {vista.hitos.some((hito) => hito.estado === "por-junta")
                ? `«${vista.hitos.find((hito) => hito.estado === "por-junta")?.name}» ya está confirmado en el sitio y espera a la junta del barrio; con su confirmación, la interventoría aprueba el acta y aquí presentas la factura.`
                : "Para que un hito llegue aquí tiene que estar completo, confirmado en el sitio y por la junta del barrio."}{" "}
              <Link href="/proveedor/obra" className="font-medium text-tinta underline decoration-humo underline-offset-4 hover:decoration-tinta">
                Reportar el día de hoy
              </Link>
            </p>
          )}
        </Capitulo>
        <Capitulo id="hitos" title="Cuándo sale cada pago" lead={vista.siguiente ? `El siguiente es «${vista.siguiente.name}»: ${money(vista.siguiente.valor)} cuando tenga acta aprobada y factura igual al acta.` : "Todos los hitos están pagados."}>
          <Hitos vista={vista} />
        </Capitulo>
        <Capitulo tone="white" id="ruta" title="Cómo se paga tu obra" lead="El camino completo, en el orden en que pasa. Lo tuyo es reportar y facturar con el acta.">
          <Ruta vista={vista} yo="contratista" />
        </Capitulo>
      </>
    );
  }

  return (
    <>
      {intro}
      <Capitulo
        tone="white"
        id="hoy"
        title={hoyReporte ? "El folio de hoy ya está firmado" : "El folio de hoy"}
        lead={
          hoyReporte
            ? hoyReporte.estado === "confirmado"
              ? "La interventoría ya lo confirmó en el sitio: cuenta como avance."
              : hoyReporte.estado === "no-coincide"
                ? "La interventoría dejó escrito que no coincide con lo que encontró. No cuenta como avance hasta que se corrija."
                : "Queda esperando a que la interventoría lo confirme en su próxima visita. Mientras tanto no cuenta como avance."
            : `${dateLong(vista.hoy)}.${vista.racha > 0 ? ` Llevas ${vista.racha} días seguidos sin reportar: esos días ya no se pueden llenar y se ven en la página pública.` : ""}`
        }
        action={
          porFacturar.length ? (
            <Link href="/proveedor/obra/facturas" className={button({ size: "sm" })}>
              {porFacturar.length === 1 ? "Tienes una factura por presentar" : `Tienes ${porFacturar.length} facturas por presentar`}
            </Link>
          ) : undefined
        }
      >
        {hoyReporte ? <Folio reporte={hoyReporte} /> : <Formulario vista={vista} who={account.name} />}
      </Capitulo>

      {porResponder.length > 0 ? (
        <Capitulo
          id="anotaciones"
          title={porResponder.length === 1 ? "Tienes una anotación por responder" : `Tienes ${porResponder.length} anotaciones por responder`}
          lead="Las dejó la interventoría o la supervisión de la entidad en la bitácora. Tu respuesta queda escrita y quien la pidió la cierra."
        >
          <Notas vista={vista} rol="contratista" who={vista.obra.residente} soloAbiertas />
        </Capitulo>
      ) : null}

      {vista.alertas.length > 0 ? (
        <Capitulo tone={porResponder.length > 0 ? "white" : "papel"} id="alertas" title="Lo que se ve desde afuera" lead="Estas alertas también las ven la interventoría, la entidad y la página pública de la obra.">
          <Alertas vista={vista} />
        </Capitulo>
      ) : null}

      <Capitulo
        tone="piedra"
        id="dias"
        title="Tu bitácora, folio por folio"
        lead={`${vista.reportes.length} folios firmados y ${vista.sinReporte} días hábiles sin folio desde el acta de inicio. Toca un día para abrir su folio.`}
        action={
          <Link href={`/emergencias/${obra.emergencia}/obra`} className={button({ variant: "secondary", size: "sm" })}>
            Ver la página pública de la obra
          </Link>
        }
      >
        <DiaADia vista={vista} />
      </Capitulo>

      {vista.notas.length > porResponder.length ? (
        <Capitulo tone="white" id="anotaciones-todas" title="Todas las anotaciones" lead="Lo que te han pedido, lo que respondiste y cuándo se cerró.">
          <Notas vista={vista} rol="contratista" who={vista.obra.residente} />
        </Capitulo>
      ) : null}
    </>
  );
}
