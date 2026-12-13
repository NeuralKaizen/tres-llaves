"use client";

// Las pantallas del contratista, una por cosa que hace: reportar el día, facturar cada hito con su acta aprobada
// y consultar el expediente. No escribe porcentajes ni discute precios: dice cuánto ejecutó y factura lo del acta.

import { Camera, MapPin } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Empty, PageIntro } from "@/components/base/seccion";
import { Capitulo } from "@/components/compras/partes";
import { usePanel } from "@/components/shell/panel-shell";
import { nowIso } from "@/lib/demo";
import { dateLong, money, pesos } from "@/lib/llaves";
import type { HitoVista, ObraVista } from "@/lib/obras/calculo";
import { obraDelContratista } from "@/lib/obras/datos";
import { facturar, NUMERO_FACTURA, reducirFoto, reportar, useObra } from "@/lib/obras/flujo";
import type { Obra } from "@/lib/obras/tipos";
import { button, field, fieldLabel, pill, rows } from "@/lib/ui";

import { Expediente } from "./expediente";
import { Alertas, Dias, Hitos, ReporteFila, Ruta } from "./partes";

function Formulario({ vista, who }: { vista: ObraVista; who: string }) {
  const { obra, hoy } = vista;
  const abiertos = vista.hitos.filter((hito) => hito.confirmado + hito.pendiente < hito.qty);
  const [trabajado, setTrabajado] = useState(true);
  const [texto, setTexto] = useState("");
  const [motivo, setMotivo] = useState("");
  const [hitoId, setHitoId] = useState(abiertos[0]?.id ?? "");
  const [cantidad, setCantidad] = useState("");
  const [personal, setPersonal] = useState("");
  const [maquinaria, setMaquinaria] = useState("");
  const [foto, setFoto] = useState<{ src: string; at: string } | null>(null);
  const [lugar, setLugar] = useState<{ lat: number; lng: number } | null>(null);
  const [aviso, setAviso] = useState("");

  const hito = abiertos.find((item) => item.id === hitoId);
  const falta = hito ? hito.qty - hito.confirmado - hito.pendiente : 0;
  const qty = Number(cantidad.replace(",", "."));
  const qtyOk = cantidad === "" || (Number.isFinite(qty) && qty >= 0 && qty <= falta);
  const listo = trabajado ? texto.trim().length >= 10 && Boolean(hito) && qtyOk && Number(personal) > 0 : motivo.trim().length >= 10;

  const guardar = () => {
    if (!listo) return;
    reportar(
      obra,
      trabajado
        ? {
            id: `${obra.id}-${hoy}`,
            obra: obra.id,
            fecha: hoy,
            trabajado: true,
            texto: texto.trim(),
            hito: hitoId,
            cantidad: cantidad === "" ? 0 : qty,
            personal: Number(personal),
            ...(maquinaria.trim() ? { maquinaria: maquinaria.trim() } : {}),
            ...(foto ? { foto: foto.src, fotoAt: foto.at } : {}),
            ...(lugar ? { lugar } : {}),
          }
        : { id: `${obra.id}-${hoy}`, obra: obra.id, fecha: hoy, trabajado: false, motivo: motivo.trim(), texto: "No se trabajó", personal: 0 },
      who,
    );
  };

  return (
    <form
      className="grid max-w-[46rem] gap-7"
      onSubmit={(event) => {
        event.preventDefault();
        guardar();
      }}
    >
      <div className="flex flex-wrap gap-2" role="group" aria-label="¿Se trabajó hoy?">
        <button type="button" className={pill(trabajado)} aria-pressed={trabajado} onClick={() => setTrabajado(true)}>
          Hoy se trabajó
        </button>
        <button type="button" className={pill(!trabajado)} aria-pressed={!trabajado} onClick={() => setTrabajado(false)}>
          Hoy no se trabajó
        </button>
      </div>

      {trabajado ? (
        <>
          <div>
            <label htmlFor="obra-texto" className={fieldLabel}>
              Qué se hizo hoy
            </label>
            <textarea id="obra-texto" value={texto} onChange={(event) => setTexto(event.target.value)} rows={3} placeholder="Se fundió la zapata 11 y se armó el hierro de la 12" className={`${field} h-auto py-3 leading-relaxed`} />
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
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
                Cuánto quedó terminado hoy{hito ? `, en ${hito.unit}` : ""}
              </label>
              <input id="obra-cantidad" inputMode="decimal" value={cantidad} onChange={(event) => setCantidad(event.target.value)} placeholder="0" aria-invalid={!qtyOk} className={field} />
              {hito ? (
                <p className={`mt-2 text-[13.5px] leading-snug ${qtyOk ? "text-niebla" : "text-alerta"}`}>
                  {qtyOk ? `Faltan ${falta} ${hito.unit} por reportar. Deja 0 si hoy se adelantó trabajo pero no se terminó ninguna.` : `No puede ser más de ${falta}: es lo que falta de este hito.`}
                </p>
              ) : null}
            </div>
            <div>
              <label htmlFor="obra-personal" className={fieldLabel}>
                Cuántas personas trabajaron
              </label>
              <input id="obra-personal" inputMode="numeric" value={personal} onChange={(event) => setPersonal(event.target.value.replace(/\D/g, ""))} placeholder="14" className={field} />
            </div>
            <div>
              <label htmlFor="obra-maquinaria" className={fieldLabel}>
                Maquinaria, si hubo
              </label>
              <input id="obra-maquinaria" value={maquinaria} onChange={(event) => setMaquinaria(event.target.value)} placeholder="Mezcladora y vibrador" className={field} />
            </div>
          </div>
          <div>
            <p className={fieldLabel}>Foto de hoy</p>
            <div className="flex flex-wrap items-center gap-3">
              <label className={`${button({ variant: "secondary" })} cursor-pointer`}>
                <Camera className="size-4" aria-hidden />
                {foto ? "Cambiar la foto" : "Tomar o subir una foto"}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    setAviso("");
                    reducirFoto(file)
                      .then((src) => setFoto({ src, at: nowIso() }))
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
                    () => setAviso("No se pudo tomar la ubicación. El reporte se puede guardar sin ella."),
                    { timeout: 8000 },
                  );
                }}
              >
                <MapPin className="size-4" aria-hidden />
                {lugar ? "Ubicación tomada" : "Añadir dónde estoy"}
              </button>
            </div>
            {foto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={foto.src} alt="La foto que vas a subir" className="mt-4 max-h-[16rem] rounded-[16px] object-cover" />
            ) : null}
            <p className="mt-2 text-[13.5px] leading-snug text-niebla" role="status">
              {aviso || "La foto queda con la hora en que se subió. Cualquiera la puede ver en la página pública de la obra."}
            </p>
          </div>
        </>
      ) : (
        <div>
          <label htmlFor="obra-motivo" className={fieldLabel}>
            Por qué no se trabajó
          </label>
          <input id="obra-motivo" value={motivo} onChange={(event) => setMotivo(event.target.value)} placeholder="Lluvia fuerte todo el día" className={field} />
          <p className="mt-2 text-[13.5px] text-niebla">Un día sin trabajo con su motivo no es una falta. Un día sin reporte sí queda a la vista.</p>
        </div>
      )}

      <div>
        <button type="submit" disabled={!listo} className={button({ variant: "go", size: "lg" })}>
          Guardar el reporte de hoy
        </button>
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
  reportar: { title: "El reporte de cada día", lead: "Dices qué se hizo, en qué parte de la obra y cuánto quedó terminado. La interventoría lo confirma en el sitio." },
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
        title={hoyReporte ? "Ya reportaste hoy" : "El reporte de hoy"}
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
        {hoyReporte ? (
          <ul className={rows}>
            <ReporteFila reporte={hoyReporte} />
          </ul>
        ) : (
          <Formulario vista={vista} who={account.name} />
        )}
      </Capitulo>

      {vista.alertas.length > 0 ? (
        <Capitulo id="alertas" title="Lo que se ve desde afuera" lead="Estas alertas también están en la página pública de la obra.">
          <Alertas vista={vista} />
        </Capitulo>
      ) : null}

      <Capitulo
        tone={vista.alertas.length > 0 ? "white" : "papel"}
        id="dias"
        title="Día por día"
        lead={`${vista.sinReporte} días hábiles sin reporte desde que empezó la obra.`}
        action={
          <Link href={`/emergencias/${obra.emergencia}/obra`} className={button({ variant: "secondary", size: "sm" })}>
            Ver la página pública de la obra
          </Link>
        }
      >
        <Dias vista={vista} />
        <ul className={`${rows} mt-10`}>
          {vista.reportes.slice(0, 6).map((reporte) => (
            <ReporteFila key={reporte.id} reporte={reporte} />
          ))}
        </ul>
      </Capitulo>
    </>
  );
}
