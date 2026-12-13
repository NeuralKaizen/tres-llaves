"use client";

import { ArrowDown, ArrowUpRight, KeyRound } from "lucide-react";
import { AnimatePresence, motion, useMotionValue, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { reasonOf } from "@/components/emergencia/pago-frenado";
import { usePinned } from "@/components/motion/pinned";
import { useDemo } from "@/lib/demo";
import { foto } from "@/lib/fotos";
import { dateShort, money, number, pesos, type KeyId } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";
import { container } from "@/lib/ui";
import { vistaOf, type Pago, type Vista } from "@/lib/vista";

import { Grano } from "./grano";
import { Origen } from "./origen";

/** El pago que cuenta el recorrido: agua para Tadó, entrega 2, que pasó por las tres llaves y se giró. */
const FOLIO = "TL-TER-0102";

/** Ancho del recibo y espacio hasta la primera tarjeta: ahí está la "puerta" por la que pasa cada paso. */
const RECIBO = 336;
const PUERTA = RECIBO + 44;

interface Paso {
  id: string;
  title: string;
  who: string;
  key?: KeyId;
  text: string;
  /** Cuándo no gira esa llave, con un caso de la demo. */
  noGira?: { text: string; href: string };
  meta?: string;
  photo?: string;
}

const KEY_NAME: Record<KeyId, string> = { cupo: "Cupo", datos: "Datos", recibido: "Recibido" };

function pasosDe(view: Vista, pago: Pago): Paso[] {
  const { asignacion, entrega, necesidad, municipio, provider } = pago;
  const place = municipio?.name ?? "el municipio";
  const base = `/emergencias/${view.emergencia.id}`;
  const porFolio = (folio: string) => {
    const item = view.pagos.find((candidate) => candidate.entrega.folio === folio);
    return item ? { item, reason: reasonOf(item) } : null;
  };
  const repetida = porFolio("TL-TER-0110");
  const incompleta = porFolio("TL-TER-0134");
  const sinCupo = view.convocatorias.find((item) => item.status === "abierta" && view.rubros.find((rubro) => rubro.id === item.rubro)?.blocked);

  return [
    {
      id: "pide",
      title: "La alcaldía pide",
      who: `Alcaldía de ${place}`,
      text: necesidad
        ? `Su evaluación de daños dice que ${number(necesidad.families)} familias necesitan ${number(necesidad.qty)} ${necesidad.unit}. Toda compra tiene que responder a un pedido así.`
        : "Registra lo que necesita su territorio.",
      meta: necesidad ? `${dateShort(necesidad.date)}. ${necesidad.source}` : undefined,
      photo: "albergue",
    },
    {
      id: "cupo",
      title: "El ordenador del gasto firma el cupo",
      who: pago.buyer,
      key: "cupo",
      text: `Su equipo le compra ${number(asignacion.entregas.reduce((total, item) => total + item.qty, 0))} ${asignacion.unit} a ${provider?.name ?? "un proveedor"}, a ${pesos(asignacion.unitPrice)} cada uno. Otra persona, el ordenador del gasto, revisa que el rubro de agua tenga tope libre y firma.`,
      noGira: sinCupo
        ? {
            text: `Si el rubro ya usó su tope. Así se detuvo una compra de ${money(sinCupo.estimate)} en ${sinCupo.unit} para ${sinCupo.necesidadVista?.municipioName ?? "un municipio"}.`,
            href: `${base}/convocatorias`,
          }
        : undefined,
      meta: dateShort(asignacion.date),
      photo: "oficina",
    },
    {
      id: "datos",
      title: "El proveedor factura",
      who: provider?.name ?? "El proveedor",
      key: "datos",
      text: entrega.invoice
        ? `Sube la factura ${entrega.invoice.number} por ${money(entrega.invoice.total)}. La plataforma la busca en la DIAN, revisa que no se haya cobrado en otro pago y compara el precio con lo pactado.`
        : "Sube su factura electrónica.",
      noGira:
        repetida && entrega.invoice
          ? {
              text: `Si la factura ya se cobró. Días después, la misma ${entrega.invoice.number} se presentó otra vez en ${repetida.item.municipio?.name ?? "otro municipio"}: ${money(repetida.item.entrega.amount)} frenados en ${repetida.item.entrega.folio}.`,
              href: `${base}/pagos/${repetida.item.entrega.folio}`,
            }
          : undefined,
      meta: entrega.invoice ? dateShort(entrega.invoice.date) : undefined,
      photo: "bodega",
    },
    {
      id: "recibido",
      title: "La comunidad confirma",
      who: `Junta de acción comunal de ${place}`,
      key: "recibido",
      text: `Le llega un SMS con un código de seis números. Cuando cuentan los ${number(entrega.qty)} ${asignacion.unit}, escriben el código y la última llave gira.`,
      noGira: incompleta
        ? {
            text: `Si llegó menos. En ${incompleta.item.municipio?.name ?? "otro municipio"} la junta reportó que faltaban kits y el pago ${incompleta.item.entrega.folio} quedó frenado hasta que lo decida una persona.`,
            href: `${base}/pagos/${incompleta.item.entrega.folio}`,
          }
        : undefined,
      meta: entrega.received ? dateShort(entrega.received.date) : undefined,
      photo: "comunidad",
    },
    {
      id: "gira",
      title: "La caja paga",
      who: "Con las tres llaves giradas",
      text: `La caja le paga ${money(entrega.amount)} a ${(provider?.name ?? "el proveedor").replace(/\.$/, "")}. El pago queda público con su folio, el mismo para quien compra, el proveedor, SECOP y cualquier persona.`,
      meta: entrega.paid ? dateShort(entrega.paid) : undefined,
    },
  ];
}

/** Tramos del scroll, en píxeles: la frase se lee, el negro se deshace en grano y al final el pago girado se queda quieto. */
const ORIGEN = 520;
const DISUELVE = 440;
const CIERRE = 420;
/** Scroll con el recibo vacío a la vista, entre el grano y la primera tarjeta. */
const PAUSA = 100;
/** La pista recorre su entrada en esta fracción del scroll que le tomaría a la par: entra más rápido y frena. */
const ENTRA = 0.6;
/** El negro de la pantalla de origen; el grano lo pinta con este mismo color. */
const NOCHE = "#0f1513";

const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1);

/*
 * Por qué existe Tres Llaves y cómo viaja un peso, en una sola hoja fija. Primero una frase sobre negro que se lee al
 * bajar. Luego un borde de grano sube rápido de abajo hacia arriba y descubre el recorrido: el recibo del pago con sus
 * llaves vacías y los pasos que entran de lado. Cada paso pasa por el borde del recibo y, cuando llega el de una llave,
 * esa llave gira. Al final cae el sello de girado.
 */
export function Recorrido() {
  const demo = useDemo();
  const view = vistaOf("terremoto-2026", demo);
  const pago = view.pagos.find((item) => item.entrega.folio === FOLIO);
  const pinned = usePinned();

  const section = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const recibo = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState({ offsets: [] as number[], last: 0, enter: 1600, scale: 1 });
  const [stage, setStage] = useState(0);
  const [oscuro, setOscuro] = useState(true);
  const [listo, setListo] = useState(false);
  const lleno = useMotionValue(1);

  // La pista sale del borde derecho cuando el negro ya se fue (y el recibo vacío se alcanzó a ver). Entra rápido y va
  // frenando hasta quedar a la par del scroll justo cuando la primera tarjeta llega a la puerta, sin saltos de velocidad.
  const llegada = ORIGEN + DISUELVE + PAUSA;
  const tramo = Math.max(layout.enter - PUERTA, 1);
  const entrada = tramo * ENTRA;
  const inicio = llegada + entrada;
  const total = inicio + layout.last + CIERRE;
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  const px = useTransform(scrollYProgress, [0, 1], [0, total]);
  const x = useTransform(px, (value) => {
    if (value >= inicio) return PUERTA - Math.min(value - inicio, layout.last);
    const u = Math.max(value - llegada, 0);
    const v0 = (2 * tramo) / entrada - 1;
    return layout.enter - (v0 * u + ((1 - v0) * u * u) / (2 * entrada));
  });

  const reveal = useTransform(px, [0, ORIGEN], [0, 1]);
  const grano = useTransform(px, [ORIGEN, ORIGEN + DISUELVE], [0, 1]);
  // El texto negro se va antes de que el grano llegue a él; el recorrido sube un poco mientras aparece
  const salida = useTransform(grano, [0, 0.45], [1, 0]);
  const salidaY = useTransform(grano, [0, 0.45], [0, -24]);
  const subeY = useTransform(grano, [0, 1], [28, 0]);
  const subeScale = useTransform(grano, [0, 1], [0.985, 1]);
  const velo = useTransform(grano, (value) => (value >= 1 ? "hidden" : "visible"));
  // La invitación junto al recibo se apaga cuando llega la primera tarjeta
  const gancho = useTransform(x, (value) => clamp01((value - PUERTA - 240) / 320));

  // La barra de arriba sigue clara mientras el negro cubre su franja
  useMotionValueEvent(grano, "change", (value) => setOscuro(value < 0.74));
  useEffect(() => {
    window.dispatchEvent(new Event("tres-llaves:fondo"));
  }, [oscuro, pinned]);

  // Dónde queda cada tarjeta en la pista, cuánto hay que correr para que la última llegue a la puerta y desde dónde entra
  useEffect(() => {
    const node = track.current;
    const box = area.current;
    if (!node || !box || !pinned) return;
    const measure = () => {
      const offsets = (Array.from(node.children) as HTMLElement[]).map((card) => card.offsetLeft);
      // En una pantalla baja el recibo se achica para caber en el alto que le queda, en vez de cortarse abajo
      const alto = recibo.current?.offsetHeight ?? 0;
      const scale = alto > 0 ? Math.min(1, Math.max(0.7, box.clientHeight / alto)) : 1;
      setLayout({ offsets, last: offsets[offsets.length - 1] ?? 0, enter: window.innerWidth - box.getBoundingClientRect().left + 40, scale });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    observer.observe(box);
    if (recibo.current) observer.observe(recibo.current);
    return () => observer.disconnect();
  }, [pinned]);

  // El paso que está en la puerta: el último cuya tarjeta ya entró buena parte
  useMotionValueEvent(x, "change", (value) => {
    let current = 0;
    layout.offsets.forEach((offset, index) => {
      if (offset + value <= PUERTA + 260) current = index + 1;
    });
    setStage(current);
  });

  if (!pago) return null;
  const pasos = pasosDe(view, pago);
  // Sin fijar (celular o movimiento reducido) el recibo se muestra completo
  const reached = pinned ? stage : pasos.length;
  // Las tarjetas se cortan contra el borde del recibo, como si entraran en él
  const mask = `linear-gradient(to right, transparent ${PUERTA - 8}px, black ${PUERTA + 24}px)`;

  return (
    <div
      id="como-funciona"
      className="relative"
      // Fijo, se queda quieto una pantalla más al final: es lo que tarda en subir encima la hoja de la maqueta
      style={pinned && layout.last > 0 ? { height: `calc(200svh + ${Math.round(total * 1.1)}px)` } : undefined}
    >
      {/* El tramo del recorrido, sin esa pantalla de más: con él se mide el scroll */}
      <div
        ref={section}
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0"
        style={{ height: pinned && layout.last > 0 ? `calc(100svh + ${Math.round(total * 1.1)}px)` : "100%" }}
      />
      {pinned ? null : (
        <div className="bg-noche" data-fondo="oscuro">
          <Origen reveal={lleno} />
        </div>
      )}

      <div className={pinned ? "sticky top-0 h-svh overflow-hidden" : "py-24"}>
        {pinned ? (
          <motion.div aria-hidden={!oscuro} data-fondo={oscuro ? "oscuro" : undefined} className="pointer-events-none absolute inset-0 z-30" style={{ visibility: velo }}>
            {listo ? null : <div className="absolute inset-0 bg-noche" />}
            <Grano progress={grano} color={NOCHE} onReady={() => setListo(true)} />
            <motion.div className="relative h-full" style={{ opacity: salida, y: salidaY }}>
              <Origen reveal={reveal} />
            </motion.div>
          </motion.div>
        ) : null}

        <motion.section
          aria-labelledby="recorrido-titulo"
          className={pinned ? "flex h-full origin-top flex-col pt-[124px] pb-10 [@media(max-height:820px)]:pt-[100px] [@media(max-height:820px)]:pb-6" : undefined}
          style={pinned ? { y: subeY, scale: subeScale } : undefined}
        >
          <div className={`${container} flex flex-wrap items-end justify-between gap-x-12 gap-y-6`}>
            <div className="max-w-[40rem]">
              <h2 id="recorrido-titulo" className="font-display text-[clamp(2.4rem,4vw,3.6rem)] leading-[1] font-semibold tracking-[-0.04em] text-tinta">
                Así viaja un peso
              </h2>
              <p className="mt-4 text-[17px] leading-relaxed text-niebla [@media(max-height:820px)]:mt-2 [@media(max-height:820px)]:text-[15.5px]">
                Un pago del terremoto, del pedido de la alcaldía al giro. Cada llave la gira alguien distinto y ninguna se salta.
              </p>
            </div>
            <Pasos pasos={pasos} stage={reached} pinned={pinned} />
          </div>

          <div ref={area} className={`${container} relative mt-10 min-h-0 flex-1 [@media(max-height:820px)]:mt-6`}>
            {pinned ? (
              <>
                <div ref={recibo} className="absolute top-0 left-6 z-20 origin-top-left lg:left-10" style={{ width: RECIBO, transform: layout.scale < 1 ? `scale(${layout.scale})` : undefined }}>
                  <Recibo pago={pago} stage={reached} />
                </div>
                <motion.div className="absolute top-10 max-w-[28rem]" style={{ left: `calc(2.5rem + ${PUERTA + 24}px)`, opacity: gancho }}>
                  <Gancho />
                </motion.div>
              </>
            ) : (
              <div className="mb-12 max-w-[24rem]">
                <Recibo pago={pago} stage={reached} />
              </div>
            )}

            <div
              // La máscara cubre también lo que sobresale a la derecha: la caja se alarga 100vw y el relleno lo compensa
              className={pinned ? "-mr-[100vw] h-full pr-[100vw]" : undefined}
              style={pinned ? { maskImage: mask, WebkitMaskImage: mask, maskRepeat: "no-repeat", WebkitMaskRepeat: "no-repeat" } : undefined}
            >
              <motion.div ref={track} className={pinned ? "flex h-full w-max gap-7" : "grid gap-6 md:grid-cols-2"} style={pinned ? { x } : undefined}>
                {pasos.map((paso, index) => (
                  <Estacion
                    key={paso.id}
                    paso={paso}
                    number={index + 1}
                    x={x}
                    pinned={pinned}
                    offset={layout.offsets[index] ?? 0}
                    final={paso.id === "gira"}
                    href={paso.id === "gira" ? `/emergencias/${pago.emergencia}/pagos/${pago.entrega.folio}` : undefined}
                    folio={pago.entrega.folio}
                  />
                ))}
              </motion.div>
            </div>
          </div>
        </motion.section>
      </div>
    </div>
  );
}

/** Los cinco pasos arriba a la derecha: se marcan a medida que pasan. */
function Pasos({ pasos, stage, pinned }: { pasos: Paso[]; stage: number; pinned: boolean }) {
  return (
    <ol className="hidden gap-1.5 lg:flex" aria-label="Pasos del pago">
      {pasos.map((paso, index) => {
        const done = !pinned || index + 1 <= stage;
        const current = pinned && index + 1 === stage;
        return (
          <li key={paso.id} className="w-[6.5rem]">
            <span className="block h-1 overflow-hidden rounded-full bg-tinta/10" aria-hidden>
              <motion.span
                className={`block h-full origin-left rounded-full ${paso.id === "gira" ? "bg-bosque-700" : "bg-tinta"}`}
                initial={false}
                animate={{ scaleX: done ? 1 : 0 }}
                transition={{ duration: 0.6, ease: easeSalida }}
              />
            </span>
            <span className={`mt-2 block text-[13px] transition-colors duration-300 ${current ? "font-semibold text-tinta" : done ? "text-tinta" : "text-humo"}`}>
              {index + 1}. {paso.key ? KEY_NAME[paso.key] : paso.id === "pide" ? "El pedido" : "Se gira"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Junto al recibo vacío, antes de que entren los pasos. */
function Gancho() {
  return (
    <>
      <p className="font-display text-[clamp(1.6rem,2.3vw,2.1rem)] leading-[1.12] font-semibold tracking-[-0.025em] text-tinta">
        Este pago empieza sin ninguna llave girada.
      </p>
      <p className="mt-4 flex items-center gap-2 text-[16px] text-niebla">
        <ArrowDown className="size-4" aria-hidden />
        Baja para ver quién gira cada una.
      </p>
    </>
  );
}

/** Un paso del pago. Su foto se corre un poco más lento que la tarjeta, como si estuviera más lejos. */
function Estacion({
  paso,
  number: n,
  x,
  pinned,
  offset,
  final,
  href,
  folio,
}: {
  paso: Paso;
  number: number;
  x: MotionValue<number>;
  pinned: boolean;
  offset: number;
  final: boolean;
  href?: string;
  folio: string;
}) {
  const left = useTransform(x, (value) => offset + value);
  // Al pasar por el borde del recibo se corta y se apaga, como si entrara en él
  const opacity = useTransform(left, [PUERTA - 320, PUERTA - 20], [0, 1]);
  const photoX = useTransform(left, [PUERTA, PUERTA + 1100], [0, 70]);
  const info = paso.photo ? foto(paso.photo) : null;

  return (
    <motion.article
      style={pinned ? { opacity } : undefined}
      className={`flex h-full w-full shrink-0 flex-col overflow-hidden rounded-[30px] lg:w-[34rem] ${
        final ? "bg-bosque-900 text-white" : "bg-white text-tinta shadow-[0_1px_0_rgba(23,33,31,0.04),0_30px_60px_-40px_rgba(23,33,31,0.35)]"
      }`}
    >
      {info ? (
        <div className={`relative overflow-hidden ${pinned ? "min-h-0 flex-[0_1_38%]" : "h-52 shrink-0"}`}>
          <motion.div className="absolute -inset-x-20 inset-y-0" style={pinned ? { x: photoX } : undefined}>
            <Image src={info.src} alt={info.alt} fill sizes="34rem" className="object-cover" style={{ objectPosition: info.focus }} />
          </motion.div>
          <span className="absolute top-5 left-5 grid size-10 place-items-center rounded-full bg-white text-[16px] font-semibold text-tinta">{n}</span>
          <a
            href={info.url}
            target="_blank"
            rel="noreferrer"
            className="absolute right-3 bottom-2 max-w-[80%] truncate text-[10.5px] text-white/75 transition-colors hover:text-white"
          >
            Foto: {info.author}, {info.license}
          </a>
        </div>
      ) : null}

      <div className={`flex flex-col p-8 [@media(max-height:820px)]:p-6 ${info && pinned ? "flex-[1_0_auto]" : "flex-1"}`}>
        {final ? <span className="grid size-10 place-items-center rounded-full bg-white text-[16px] font-semibold text-tinta">{n}</span> : null}
        <p className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] ${final ? "mt-6 text-white/70" : "text-niebla"}`}>
          <span className={`font-semibold ${final ? "text-white" : "text-tinta"}`}>{paso.who}</span>
          {paso.key ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-piedra px-2.5 py-1 text-[12.5px] font-medium text-tinta">
              <KeyRound className="size-3.5" aria-hidden /> Gira la llave de {KEY_NAME[paso.key]}
            </span>
          ) : null}
        </p>
        <h3 className="mt-3 font-display text-[28px] leading-[1.05] font-semibold tracking-[-0.03em] [@media(max-height:820px)]:text-[24px]">{paso.title}</h3>
        <p className={`mt-3 text-[15.5px] leading-relaxed [@media(max-height:820px)]:text-[14.5px] ${paso.noGira || final ? "mb-5" : ""} ${final ? "text-white/80" : "text-niebla"}`}>{paso.text}</p>

        {paso.noGira ? (
          <Link href={paso.noGira.href} className={`group mt-auto block rounded-2xl bg-alerta-50 px-4 py-3 transition-colors hover:bg-alerta-100`}>
            <span className="flex items-center justify-between gap-3 text-[13px] font-semibold text-alerta">
              No gira
              <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
            </span>
            <span className="mt-1 block text-[14px] leading-snug text-tinta">{paso.noGira.text}</span>
          </Link>
        ) : null}

        {final && href ? (
          <Link href={href} className="group mt-auto inline-flex items-center gap-2 self-start rounded-full bg-white px-5 py-3 text-[15px] font-semibold text-tinta transition-colors hover:bg-white/85">
            Ver el pago {folio}
            <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
          </Link>
        ) : null}

        {paso.meta ? <p className={`mt-4 text-[12.5px] ${final ? "text-white/55" : "text-humo"}`}>{paso.meta}</p> : null}
      </div>
    </motion.article>
  );
}

/* ---------- El recibo ---------- */

const ESTADO = ["Ninguna llave", "Pedido de la alcaldía", "Espera la factura", "Espera el recibido", "Listo para girar", "Con sus tres llaves"];

/** El recibo del pago: se va llenando y sus llaves giran a medida que pasan los pasos. */
function Recibo({ pago, stage }: { pago: Pago; stage: number }) {
  const { asignacion, entrega, provider, municipio } = pago;
  const turned = { cupo: stage >= 2, datos: stage >= 3, recibido: stage >= 4 };
  const paid = stage >= 5;
  return (
    <div className="recibo-borde relative bg-white p-7 pb-9 shadow-[0_1px_0_rgba(23,33,31,0.04),0_40px_70px_-40px_rgba(23,33,31,0.45)]">
      <div className="flex items-center justify-between gap-3 text-[13px]">
        <span className="num font-medium text-niebla">{entrega.folio}</span>
        <Cambia value={ESTADO[Math.min(stage, 5)]} className={`rounded-full px-2.5 py-1 font-medium ${paid ? "bg-bosque-100 text-bosque-800" : "bg-piedra text-tinta"}`} />
      </div>

      <p className="mt-5 h-[48px] font-display text-[44px] leading-none font-semibold tracking-[-0.04em]">
        <span className="num text-tinta">{money(entrega.amount)}</span>
      </p>
      <p className="mt-2 text-[14px] text-niebla">
        {asignacion.title}, entrega {entrega.n}
      </p>

      <dl className="mt-5 space-y-2 border-t border-linea pt-4 text-[13.5px]">
        <Dato label="Para" value={`${number(entrega.qty)} ${asignacion.unit} en ${municipio?.name ?? ""}`} show />
        <Dato label="Compra" value={pago.buyer} show={stage >= 2} />
        <Dato label="Vende" value={provider?.name ?? ""} show={stage >= 2} />
        <Dato label="Factura" value={entrega.invoice ? `${entrega.invoice.number}, ${dateShort(entrega.invoice.date)}` : ""} show={stage >= 3} />
        <Dato label="Recibió" value={entrega.received ? `${number(entrega.received.qty)}, el ${dateShort(entrega.received.date)}` : ""} show={stage >= 4} />
      </dl>

      <ol className="mt-6 grid grid-cols-3 gap-2 border-t border-linea pt-5">
        {(["cupo", "datos", "recibido"] as const).map((key) => (
          <Ranura key={key} name={KEY_NAME[key]} turned={turned[key]} />
        ))}
      </ol>

      <AnimatePresence>
        {paid ? (
          <motion.div
            key="sello"
            className="pointer-events-none absolute top-[3.7rem] right-6 rounded-xl border-2 border-bosque-700 px-3 py-1.5 text-center text-bosque-700"
            initial={{ opacity: 0, scale: 1.7, rotate: -14 }}
            animate={{ opacity: 1, scale: 1, rotate: -8 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 380, damping: 20 }}
          >
            <span className="block font-display text-[22px] leading-none font-semibold tracking-[-0.02em]">Girado</span>
            {entrega.paid ? <span className="mt-1 block text-[11.5px] font-medium">{dateShort(entrega.paid)}</span> : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function Cambia({ value, className = "" }: { value: string; className?: string }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={value}
        className={`inline-block ${className}`}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.28, ease: easeSalida }}
      >
        {value}
      </motion.span>
    </AnimatePresence>
  );
}

function Dato({ label, value, show }: { label: string; value: string; show: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-niebla">{label}</dt>
      <dd className="min-w-0 truncate text-right font-medium">
        <Cambia value={show ? value : "Falta"} className={show ? "text-tinta" : "text-humo"} />
      </dd>
    </div>
  );
}

/** Una llave del recibo: el hueco punteado se llena y la llave da un cuarto de vuelta. */
function Ranura({ name, turned }: { name: string; turned: boolean }): ReactNode {
  return (
    <li className="flex flex-col items-center gap-2 text-center">
      <span className="relative grid size-14 place-items-center">
        <span className={`absolute inset-0 rounded-full border-2 border-dashed transition-colors duration-300 ${turned ? "border-transparent" : "border-humo"}`} />
        <motion.span
          className="absolute inset-0 rounded-full bg-bosque-700"
          initial={false}
          animate={{ scale: turned ? 1 : 0.3, opacity: turned ? 1 : 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
        />
        <motion.span
          className="relative"
          initial={false}
          animate={{ rotate: turned ? 90 : 0, color: turned ? "#ffffff" : "#a7aba8" }}
          transition={{ type: "spring", stiffness: 220, damping: 13, delay: turned ? 0.08 : 0 }}
        >
          <KeyRound className="size-6" strokeWidth={2} aria-hidden />
        </motion.span>
      </span>
      <span className="text-[14px] font-semibold text-tinta">{name}</span>
      <span className={`text-[12px] ${turned ? "text-bosque-700" : "text-humo"}`}>{turned ? "Giró" : "Sin girar"}</span>
    </li>
  );
}
