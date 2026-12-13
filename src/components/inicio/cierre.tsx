"use client";

import { ArrowUpRight } from "lucide-react";
import { AnimatePresence, motion, useMotionTemplate, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "motion/react";
import Link from "next/link";
import { useRef, useState } from "react";

import { Foto } from "@/components/base/foto";
import { usePinned } from "@/components/motion/pinned";
import { foto } from "@/lib/fotos";
import { easeSalida } from "@/lib/motion";
import { container } from "@/lib/ui";

/** Scroll que dura la hoja fija: la foto se abre en la primera mitad y las puertas entran en la segunda. */
const RECORRIDO = 1100;
/** La foto de entrada: una entrega de agua, con la fila de vecinos y la mesa donde se firma la lista. */
const FOTO_ENTRADA = "comunidad";

const PUERTAS = [
  {
    title: "Sigo la plata",
    who: "Ciudadanía, prensa y control",
    text: "Cada pago con su folio, su precio y por qué se frenó. Sin cuenta.",
    href: "/emergencias/terremoto-2026",
    action: "Ver el terremoto",
    foto: "oficina",
  },
  {
    title: "Recibí una entrega",
    who: "Junta de acción comunal o alcaldía",
    text: "Confirma lo que llegó con el código de seis números. Sin eso, el pago no sale.",
    href: "/confirmar",
    action: "Confirmar una entrega",
    foto: "comunidad-2",
  },
  {
    title: "Vendo",
    who: "Empresas",
    text: "Inscríbete, postúlate a las convocatorias abiertas y sigue cuándo te pagan cada entrega.",
    href: "/entrar?cuenta=empresa-nueva&siguiente=/proveedor/empresa",
    action: "Inscribir mi empresa",
    foto: "descarga",
  },
  {
    title: "Compro o coordino",
    who: "Entidades que ponen o manejan plata",
    text: "Fija topes, asigna compras, firma cupos y decide los pagos frenados.",
    href: "/entrar",
    action: "Entrar a mi panel",
    foto: "bodega",
  },
];

type PuertaInfo = (typeof PUERTAS)[number];

const FOTOS = [FOTO_ENTRADA, ...PUERTAS.map((puerta) => puerta.foto)];
const TITULO = "¿Quién eres?";
const LEAD = "Todos ven la misma plata y los mismos folios. Elige por dónde entrar: lo público no pide cuenta.";

/*
 * El cierre de la portada. En escritorio la hoja se queda fija: una foto de una entrega se abre desde una ventana hasta
 * llenar la pantalla y abajo entran las cuatro puertas, una por cada quien llega. Pasar sobre una puerta cambia la foto
 * por la de ese trabajo. En celular o con movimiento reducido, cada puerta es una tarjeta con su foto.
 */
export function Cierre() {
  const pinned = usePinned();
  return pinned ? <CierreFijo /> : <CierreSuelto />;
}

function CierreFijo() {
  const hoja = useRef<HTMLElement>(null);
  const { scrollYProgress: p } = useScroll({ target: hoja, offset: ["start start", "end end"] });
  // La ventana empieza a abrirse mientras la hoja llega arriba y termina en la primera mitad del recorrido
  const { scrollYProgress: llegada } = useScroll({ target: hoja, offset: ["start end", "start start"] });
  const apertura = useTransform([llegada, p], ([a, b]: number[]) => Math.min(a * 0.35 + b * 1.3, 1));
  const arriba = useTransform(apertura, [0, 1], [15, 0]);
  const lado = useTransform(apertura, [0, 1], [27, 0]);
  const radio = useTransform(apertura, [0, 1], [36, 0]);
  const recorte = useMotionTemplate`inset(${arriba}% ${lado}% ${arriba}% ${lado}% round ${radio}px)`;
  const zoom = useTransform(apertura, [0, 1], [1.28, 1]);
  const velo = useTransform(apertura, [0, 1], [0.55, 1]);
  const escalaTitulo = useTransform(apertura, [0, 1], [0.78, 1]);
  const subeTitulo = useTransform(p, [0.45, 0.75], [0, -40]);
  const lead = useTransform(p, [0.5, 0.65], [0, 1]);
  const linea = useTransform(p, [0.52, 0.8], [0, 1]);

  const [encima, setEncima] = useState<number | null>(null);
  const fotoActual = encima === null ? FOTO_ENTRADA : PUERTAS[encima].foto;

  // El menú superior se vuelve claro cuando la foto ya pasa por detrás de él
  const [oscuro, setOscuro] = useState(false);
  useMotionValueEvent(apertura, "change", (value) => {
    const ahora = value > 0.55;
    if (ahora === oscuro) return;
    setOscuro(ahora);
    requestAnimationFrame(() => window.dispatchEvent(new Event("tres-llaves:fondo")));
  });

  return (
    <section ref={hoja} id="quien-eres" aria-label="¿Quién eres?" className="relative" style={{ height: `calc(100svh + ${RECORRIDO}px)` }}>
      <div className="sticky top-0 h-svh overflow-hidden" data-fondo={oscuro ? "oscuro" : undefined}>
        <motion.div className="absolute inset-0 bg-noche" style={{ clipPath: recorte }}>
          <motion.div className="absolute inset-0" style={{ scale: zoom }}>
            {FOTOS.map((id) => (
              <div
                key={id}
                className={`absolute inset-0 transition-[opacity,transform] duration-[900ms] ease-out ${id === fotoActual ? "scale-100 opacity-100" : "scale-[1.04] opacity-0"}`}
              >
                <Foto id={id} sizes="100vw" credit={false} />
              </div>
            ))}
          </motion.div>
          <div aria-hidden className="absolute inset-0 bg-black/30" />
          <motion.div
            aria-hidden
            className="absolute inset-0 bg-[radial-gradient(42%_30%_at_50%_31%,rgba(6,39,36,0.75),transparent_75%),linear-gradient(to_bottom,rgba(6,39,36,0.7),rgba(6,39,36,0.3)_40%,rgba(6,39,36,0.97)_80%)]"
            style={{ opacity: velo }}
          />
        </motion.div>

        <div className={`${container} relative flex h-full flex-col items-center pt-[22svh] pb-9 text-center text-white`}>
          <motion.h2
            className="font-display text-[clamp(4.5rem,8vw,7.5rem)] leading-[0.92] font-semibold tracking-[-0.05em]"
            style={{ scale: escalaTitulo, y: subeTitulo }}
          >
            {TITULO}
          </motion.h2>
          <motion.p className="mt-4 max-w-[34rem] text-[18px] leading-relaxed text-white/80" style={{ opacity: lead, y: subeTitulo }}>
            {LEAD}
          </motion.p>

          <div className="relative mt-auto w-full">
            <motion.span aria-hidden className="absolute inset-x-0 top-0 h-px origin-left bg-white/30" style={{ scaleX: linea }} />
            <ul className="grid grid-cols-4 text-left" onMouseLeave={() => setEncima(null)}>
              {PUERTAS.map((puerta, index) => (
                <PuertaFija key={puerta.title} puerta={puerta} index={index} p={p} activa={encima === index} onActivar={() => setEncima(index)} />
              ))}
            </ul>
          </div>
        </div>

        <motion.p className="absolute right-4 bottom-3 z-10 text-[11px] text-white/50" style={{ opacity: lead }}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={fotoActual} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
              <CreditoFoto id={fotoActual} />
            </motion.span>
          </AnimatePresence>
        </motion.p>
      </div>
    </section>
  );
}

/** Una columna del pie de la foto. Entra en su turno; al pasar sobre ella sube una hoja papel desde abajo. */
function PuertaFija({
  puerta,
  index,
  p,
  activa,
  onActivar,
}: {
  puerta: PuertaInfo;
  index: number;
  p: MotionValue<number>;
  activa: boolean;
  onActivar: () => void;
}) {
  const inicio = 0.56 + index * 0.06;
  const opacity = useTransform(p, [inicio, inicio + 0.14], [0, 1]);
  const y = useTransform(p, [inicio, inicio + 0.18], [64, 0]);
  const pointerEvents = useTransform(opacity, (value) => (value > 0.6 ? "auto" : "none"));
  const tono = (claro: string, oscuro: string) => `transition-colors duration-300 ${activa ? oscuro : claro}`;
  return (
    <motion.li style={{ opacity, y, pointerEvents }} className={index > 0 ? "border-l border-white/15" : ""}>
      <Link href={puerta.href} onMouseEnter={onActivar} onFocus={onActivar} className="relative flex h-[16.5rem] flex-col overflow-hidden px-7 pt-6 pb-7 outline-none">
        <span
          aria-hidden
          className={`absolute inset-0 origin-bottom bg-papel transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${activa ? "scale-y-100" : "scale-y-0"}`}
        />
        <span className="relative flex items-center justify-between">
          <span className={`num text-[13px] ${tono("text-white/55", "text-niebla")}`}>0{index + 1}</span>
          <span className={`grid size-8 place-items-center rounded-full ${tono("bg-white/15 text-white", "bg-bosque-700 text-white")}`}>
            <ArrowUpRight className={`size-4 transition-transform duration-300 ${activa ? "translate-x-px -translate-y-px" : ""}`} aria-hidden />
          </span>
        </span>
        <span className={`relative mt-5 block text-[13px] ${tono("text-white/55", "text-niebla")}`}>{puerta.who}</span>
        <span className={`relative mt-1 block font-display text-[28px] leading-[1.02] font-semibold tracking-[-0.035em] whitespace-nowrap ${tono("text-white", "text-tinta")}`}>
          {puerta.title}
        </span>
        <span className={`relative mt-3 block max-w-[17rem] text-[14.5px] leading-snug ${tono("text-white/65", "text-niebla")}`}>{puerta.text}</span>
        <span className={`relative mt-auto text-[14.5px] font-semibold ${tono("text-white", "text-bosque-700")}`}>{puerta.action}</span>
      </Link>
    </motion.li>
  );
}

function CierreSuelto() {
  return (
    <section id="quien-eres" aria-label="¿Quién eres?" data-fondo="oscuro" className="relative overflow-hidden bg-bosque-950 text-white">
      <div className="relative h-[56svh] min-h-[22rem]">
        <Foto id={FOTO_ENTRADA} sizes="100vw" credit={false} />
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(6,39,36,0.35),rgba(6,39,36,0.2)_40%,#062724)]" />
        <div className={`${container} absolute inset-x-0 bottom-0 pb-2`}>
          <h2 className="font-display text-[clamp(3.2rem,13vw,5rem)] leading-[0.95] font-semibold tracking-[-0.05em]">{TITULO}</h2>
          <p className="mt-4 max-w-[30rem] text-[17px] leading-relaxed text-white/80">{LEAD}</p>
        </div>
      </div>
      <div className={`${container} pt-8 pb-14`}>
        <ul className="grid gap-3 sm:grid-cols-2">
          {PUERTAS.map((puerta, index) => (
            <motion.li
              key={puerta.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.6, ease: easeSalida }}
            >
              <Link href={puerta.href} className="block overflow-hidden rounded-[24px] bg-white/[0.07] ring-1 ring-white/12 transition-colors hover:bg-white/[0.12]">
                <span className="relative block h-28">
                  <Foto id={puerta.foto} sizes="(min-width: 640px) 50vw, 100vw" credit={false} />
                  <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-bosque-950/80 to-transparent" />
                  <span className="num absolute top-3 left-4 text-[12px] text-white/80">0{index + 1}</span>
                </span>
                <span className="block p-5 pt-4">
                  <span className="block text-[12.5px] text-white/55">{puerta.who}</span>
                  <span className="mt-1 block font-display text-[26px] leading-tight font-semibold tracking-[-0.03em]">{puerta.title}</span>
                  <span className="mt-2 block text-[14.5px] leading-snug text-white/70">{puerta.text}</span>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-[14.5px] font-semibold">
                    {puerta.action}
                    <ArrowUpRight className="size-4" aria-hidden />
                  </span>
                </span>
              </Link>
            </motion.li>
          ))}
        </ul>
        <p className="mt-8 text-[11px] leading-relaxed text-white/45">
          Fotos:{" "}
          {FOTOS.map((id, index) => (
            <span key={id}>
              {index > 0 ? " · " : ""}
              <CreditoFoto id={id} corto />
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}

/** El crédito de la foto, que su licencia pide visible. */
function CreditoFoto({ id, corto = false }: { id: string; corto?: boolean }) {
  const info = foto(id);
  return (
    <a href={info.url} target="_blank" rel="noreferrer" className="transition-colors hover:text-white">
      {corto ? "" : "Foto: "}
      {info.author}, {info.license}. {info.place}
    </a>
  );
}
