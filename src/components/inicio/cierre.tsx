"use client";

import { ArrowUpRight } from "lucide-react";
import { useLenis } from "lenis/react";
import { AnimatePresence, motion, useInView, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type Variants } from "motion/react";
import Link from "next/link";
import { Fragment, useRef, useState } from "react";

import { Foto } from "@/components/base/foto";
import { usePinned } from "@/components/motion/pinned";
import { foto } from "@/lib/fotos";
import { easeEntrada, easeSalida } from "@/lib/motion";
import { container } from "@/lib/ui";

import { MESA } from "./guion";

/** Scroll que dura la hoja fija: la foto se abre hasta `ABRE` y en el resto se leen y se tocan las puertas. */
const RECORRIDO = 1200;
/** Escala de la tarjeta de la foto mientras sube la hoja; desde ahí se abre hasta llenar la pantalla. */
const TARJETA = 0.6;
/** Punto del tramo fijo en el que la foto ya llenó la pantalla y entran las puertas. */
const ABRE = 0.45;
/** La foto de entrada: una entrega de agua, con la fila de vecinos y la mesa donde se firma la lista. */
const FOTO_ENTRADA = "comunidad";

const PUERTAS = [
  {
    title: "Sigo la plata",
    who: "Ciudadanía, prensa y control",
    text: "De quién la puso a dónde llegó, cada pago con su folio y la bitácora sellada de los giros. Sin cuenta.",
    href: "/trazabilidad",
    action: "Seguir la plata",
    foto: "oficina",
  },
  {
    title: "Recibí una entrega",
    who: "Junta de acción comunal o alcaldía",
    text: "Confirma lo que llegó, o la parte de una obra que ves hecha, con el código de seis números. Sin eso, el pago no sale.",
    href: "/confirmar",
    action: "Confirmar una entrega",
    foto: "comunidad-2",
  },
  {
    title: "Vendo",
    who: "Empresas",
    text: "Inscríbete, postúlate a las convocatorias abiertas y sigue cuándo te pagan cada entrega.",
    href: "/portal?registro",
    action: "Inscribir mi empresa",
    foto: "descarga",
  },
  {
    title: "Compro o coordino",
    who: "Entidades que ponen o manejan plata",
    text: "Fija topes, asigna compras, firma cupos y decide los pagos frenados.",
    href: "/portal",
    action: "Entrar a mi panel",
    foto: "bodega",
  },
];

type PuertaInfo = (typeof PUERTAS)[number];

const FOTOS = [FOTO_ENTRADA, ...PUERTAS.map((puerta) => puerta.foto)];
const TITULO = "¿Quién eres?";
const LEAD = "Todos ven la misma plata y los mismos folios. Elige por dónde entrar: lo público no pide cuenta.";

const PALABRAS: Variants = { oculto: {}, visto: { transition: { staggerChildren: 0.06, delayChildren: 0.1 } } };
const PALABRA: Variants = {
  oculto: { y: "108%", rotate: 4 },
  visto: { y: "0%", rotate: 0, transition: { duration: 1, ease: easeSalida } },
};
/** Las puertas entran una tras otra cuando la foto se abre y se van rápido si se devuelve el scroll. */
const PUERTA: Variants = {
  oculta: { opacity: 0, y: 70, transition: { duration: 0.35, ease: easeEntrada } },
  abierta: (index: number) => ({ opacity: 1, y: 0, transition: { duration: 0.95, delay: index * 0.1, ease: easeSalida } }),
};
/** Las líneas de cada puerta heredan su estado; `custom` es cuánto esperan. */
const LINEA: Variants = {
  oculta: { opacity: 0, y: 14, transition: { duration: 0.2 } },
  abierta: (espera: number) => ({ opacity: 1, y: 0, transition: { duration: 0.7, delay: 0.25 + espera, ease: easeSalida } }),
};

/*
 * El cierre de la portada, con el movimiento del cierre de GeoAid. En escritorio llega detrás de la maqueta, sobre la
 * misma mesa, una foto de una entrega en una tarjeta; se queda fija y la foto se abre hasta llenar la pantalla. El título
 * entra palabra por palabra. Con la
 * foto abierta entran, una tras otra, las cuatro puertas, una por cada quien llega. Pasar sobre una puerta cambia la foto
 * por la de ese trabajo. En celular o con movimiento reducido, cada puerta es una tarjeta con su foto.
 */
export function Cierre() {
  const pinned = usePinned();
  return pinned ? <CierreFijo /> : <CierreSuelto />;
}

function CierreFijo() {
  const hoja = useRef<HTMLElement>(null);
  const lenis = useLenis();
  const { scrollYProgress: p } = useScroll({ target: hoja, offset: ["start start", "end end"] });
  // Como en GeoAid, la tarjeta es más grande que la pantalla y solo se anima su escala: animar el recorte o el radio
  // hacía saltar el scroll
  const escala = useTransform(p, [0, ABRE], [TARJETA, 1]);
  const zoom = useTransform(p, [0, ABRE], [1.28, 1]);
  const textoY = useTransform(p, [0, ABRE], [36, 0]);
  const sombra = useTransform(p, [ABRE - 0.14, ABRE + 0.04], [0, 1]);

  const [abierta, setAbierta] = useState(false);
  const [encima, setEncima] = useState<number | null>(null);
  const fotoActual = encima === null ? FOTO_ENTRADA : PUERTAS[encima].foto;

  // El menú superior se vuelve claro cuando la foto ya pasa por detrás de él
  const [oscuro, setOscuro] = useState(false);
  useMotionValueEvent(p, "change", (value) => {
    setAbierta(value >= ABRE - 0.02);
    const ahora = value > ABRE * 0.6;
    if (ahora === oscuro) return;
    setOscuro(ahora);
    requestAnimationFrame(() => window.dispatchEvent(new Event("tres-llaves:fondo")));
  });

  // Si alguien llega con el teclado a una puerta antes de que se abra la foto, el scroll lo lleva a donde ya se ve
  const mostrarAlEnfocar = () => {
    const nodo = hoja.current;
    if (abierta || !nodo) return;
    const destino = nodo.getBoundingClientRect().top + window.scrollY + RECORRIDO * (ABRE + 0.08);
    if (lenis) lenis.scrollTo(destino, { duration: 1.2 });
    else window.scrollTo({ top: destino, behavior: "smooth" });
  };

  return (
    <section
      ref={hoja}
      id="quien-eres"
      aria-label="¿Quién eres?"
      // En la misma capa que la maqueta y después de ella, para tapar la sombra que su hoja deja hacia abajo
      className="relative z-10"
      // Sin hoja que suba encima: la maqueta se va con el scroll y detrás llega la foto en una tarjeta sobre la misma
      // mesa; al llegar arriba se queda fija y la foto se abre
      style={{ height: `calc(100svh + ${RECORRIDO}px)`, backgroundColor: MESA }}
    >
      <div className="sticky top-0 h-svh overflow-hidden" data-fondo={oscuro ? "oscuro" : "claro"}>
        <motion.div className="absolute -inset-14 overflow-hidden rounded-[48px] bg-noche will-change-transform" style={{ scale: escala }}>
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

          {/* Velos: el de arriba acompaña al título desde el principio; el de abajo llega con las puertas */}
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div className="absolute inset-0 bg-black/25" />
            <div className="absolute inset-0 bg-[radial-gradient(42%_30%_at_50%_31%,rgba(6,39,36,0.7),transparent_75%)]" />
            <div className="absolute inset-x-0 top-0 h-[55%] bg-gradient-to-b from-bosque-950/85 via-bosque-950/40 to-transparent" />
            <motion.div className="absolute inset-x-0 bottom-0 h-[72%] bg-gradient-to-t from-bosque-950 via-bosque-950/60 to-transparent" style={{ opacity: sombra }} />
          </div>

          {/* Lo de adentro ocupa justo la pantalla dentro de la tarjeta, que es más grande */}
          <div className="absolute inset-14">
            <div className={`${container} flex h-full flex-col items-center pt-[22svh] pb-9 text-center text-white`}>
              <motion.div style={{ y: textoY }}>
                <Titulo
                  claseTitulo="font-display text-[clamp(4.5rem,8vw,7.5rem)] leading-[0.92] font-semibold tracking-[-0.05em]"
                  claseLead="mx-auto mt-4 max-w-[34rem] text-[18px] leading-relaxed text-white/80"
                />
              </motion.div>

              <div className="relative mt-auto w-full" onFocusCapture={mostrarAlEnfocar}>
                <motion.span
                  aria-hidden
                  className="absolute inset-x-0 top-0 h-px origin-left bg-white/30"
                  initial={false}
                  animate={{ scaleX: abierta ? 1 : 0 }}
                  transition={abierta ? { duration: 1.1, ease: easeSalida } : { duration: 0.3, ease: easeEntrada }}
                />
                <ul className={`grid grid-cols-4 text-left ${abierta ? "" : "pointer-events-none"}`} onMouseLeave={() => setEncima(null)}>
                  {PUERTAS.map((puerta, index) => (
                    <PuertaFija key={puerta.title} puerta={puerta} index={index} abierta={abierta} activa={encima === index} onActivar={() => setEncima(index)} />
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <motion.p className="absolute right-[4.5rem] bottom-[4.25rem] z-10 text-[11px] text-white/50" style={{ opacity: sombra }}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={fotoActual} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                <CreditoFoto id={fotoActual} />
              </motion.span>
            </AnimatePresence>
          </motion.p>
        </motion.div>
      </div>
    </section>
  );
}

/** El título entra palabra por palabra, como en GeoAid, la primera vez que se ve; el texto llega detrás. */
function Titulo({ claseTitulo, claseLead }: { claseTitulo: string; claseLead: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const visto = useInView(ref, { once: true, amount: 0.6 });
  const reducir = useReducedMotion();
  const listo = visto || reducir;
  return (
    <div ref={ref}>
      <motion.h2 variants={PALABRAS} initial={reducir ? "visto" : "oculto"} animate={listo ? "visto" : "oculto"} className={claseTitulo}>
        {TITULO.split(" ").map((texto, index) => (
          <Fragment key={texto}>
            {index > 0 ? " " : null}
            <span className="-my-[0.14em] inline-block overflow-hidden py-[0.14em] align-bottom">
              <motion.span variants={PALABRA} className="inline-block origin-bottom-left">
                {texto}
              </motion.span>
            </span>
          </Fragment>
        ))}
      </motion.h2>
      <motion.p
        className={claseLead}
        initial={reducir ? false : { opacity: 0, y: 16 }}
        animate={listo ? { opacity: 1, y: 0 } : undefined}
        transition={{ duration: 0.9, delay: 0.55, ease: easeSalida }}
      >
        {LEAD}
      </motion.p>
    </div>
  );
}

/** Una columna del pie de la foto. Entra en su turno cuando la foto se abre; al pasar sobre ella sube una hoja papel. */
function PuertaFija({
  puerta,
  index,
  abierta,
  activa,
  onActivar,
}: {
  puerta: PuertaInfo;
  index: number;
  abierta: boolean;
  activa: boolean;
  onActivar: () => void;
}) {
  const tono = (claro: string, oscuro: string) => `transition-colors duration-300 ${activa ? oscuro : claro}`;
  // Cada línea de la puerta entra detrás de la anterior, después de la puerta
  const turno = (linea: number) => index * 0.1 + linea * 0.07;
  return (
    <motion.li
      variants={PUERTA}
      custom={index}
      initial="oculta"
      animate={abierta ? "abierta" : "oculta"}
      className={index > 0 ? "border-l border-white/15" : ""}
    >
      <Link href={puerta.href} onMouseEnter={onActivar} onFocus={onActivar} className="relative flex h-[16.5rem] flex-col overflow-hidden px-7 pt-6 pb-7 outline-none">
        <span
          aria-hidden
          className={`absolute inset-0 origin-bottom bg-papel transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${activa ? "scale-y-100" : "scale-y-0"}`}
        />
        <motion.span variants={LINEA} custom={turno(0)} className="relative flex items-center justify-between">
          <span className={`num text-[13px] ${tono("text-white/55", "text-niebla")}`}>0{index + 1}</span>
          <span className={`grid size-8 place-items-center rounded-full ${tono("bg-white/15 text-white", "bg-bosque-700 text-white")}`}>
            <ArrowUpRight className={`size-4 transition-transform duration-300 ${activa ? "translate-x-px -translate-y-px" : ""}`} aria-hidden />
          </span>
        </motion.span>
        <motion.span variants={LINEA} custom={turno(1)} className={`relative mt-5 block text-[13px] ${tono("text-white/55", "text-niebla")}`}>
          {puerta.who}
        </motion.span>
        <motion.span
          variants={LINEA}
          custom={turno(2)}
          className={`relative mt-1 block font-display text-[28px] leading-[1.02] font-semibold tracking-[-0.035em] whitespace-nowrap ${tono("text-white", "text-tinta")}`}
        >
          {puerta.title}
        </motion.span>
        <motion.span variants={LINEA} custom={turno(3)} className={`relative mt-3 block max-w-[17rem] text-[14.5px] leading-snug ${tono("text-white/65", "text-niebla")}`}>
          {puerta.text}
        </motion.span>
        <motion.span variants={LINEA} custom={turno(4)} className={`relative mt-auto text-[14.5px] font-semibold ${tono("text-white", "text-bosque-700")}`}>
          {puerta.action}
        </motion.span>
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
          <Titulo
            claseTitulo="font-display text-[clamp(3.2rem,13vw,5rem)] leading-[0.95] font-semibold tracking-[-0.05em]"
            claseLead="mt-4 max-w-[30rem] text-[17px] leading-relaxed text-white/80"
          />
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
