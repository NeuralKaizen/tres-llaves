// Clases compartidas: así se ven igual los botones, los campos, los títulos y las tarjetas en todas las páginas.
// Regla de color: neutro para todo; bosque para la marca y lo que giró, maíz para lo que espera, alerta para lo frenado.

/** Ancho de lectura de todas las páginas. */
export const container = "mx-auto w-full max-w-[78rem] px-6 lg:px-10";

/* ---------- Tipografía ---------- */

/** El titular de una portada con foto. */
export const display = "font-display text-[clamp(3.2rem,6.4vw,6.4rem)] leading-[0.94] font-semibold tracking-[-0.045em]";

/** El título de una página. */
export const pageTitle = "font-display text-[clamp(2.6rem,4.6vw,4.4rem)] leading-[0.98] font-semibold tracking-[-0.04em] text-tinta";

/** El título de una sección dentro de una página. */
export const sectionTitle = "font-display text-[clamp(1.8rem,2.7vw,2.5rem)] leading-[1.04] font-semibold tracking-[-0.032em] text-tinta";

/** El título de un bloque dentro de una sección. */
export const blockTitle = "font-display text-[22px] leading-[1.15] font-semibold tracking-[-0.022em] text-tinta";

/** El párrafo que abre una página o sección. */
export const lead = "text-[clamp(1.05rem,1.35vw,1.25rem)] leading-[1.55] text-niebla";

/** Texto corriente. */
export const body = "text-[16px] leading-[1.6] text-tinta";

/** Etiqueta corta sobre un dato: en letra normal, nunca en mayúsculas. */
export const label = "text-[14px] font-medium text-niebla";

/** Un número grande. */
export const figure = "num font-display font-semibold tracking-[-0.035em] text-tinta";

/* ---------- Botones ---------- */

type ButtonVariant = "primary" | "go" | "secondary" | "ghost" | "light" | "outlineLight" | "danger";
type ButtonSize = "sm" | "md" | "lg";

const variants: Record<ButtonVariant, string> = {
  /** La acción principal de una pantalla. */
  primary: "bg-tinta text-white hover:bg-noche",
  /** Girar una llave, aprobar, liberar: la acción que hace avanzar un pago. */
  go: "bg-bosque-700 text-white hover:bg-bosque-800",
  secondary: "bg-white text-tinta ring-1 ring-inset ring-linea hover:ring-humo",
  ghost: "text-tinta hover:bg-piedra",
  /** Sobre una foto. */
  light: "bg-white text-tinta hover:bg-white/85",
  outlineLight: "text-white ring-1 ring-inset ring-white/40 hover:bg-white/10 hover:ring-white/70",
  danger: "bg-white text-alerta ring-1 ring-inset ring-alerta/30 hover:bg-alerta-50",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-10 px-4 text-[14px] gap-1.5",
  md: "h-12 px-6 text-[15px] gap-2",
  lg: "h-14 px-7 text-[16px] gap-2.5",
};

export function button({ variant = "primary", size = "md" }: { variant?: ButtonVariant; size?: ButtonSize } = {}) {
  return `group inline-flex shrink-0 items-center justify-center rounded-full font-semibold transition-[background-color,box-shadow,color,transform] duration-300 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 ${variants[variant]} ${sizes[size]}`;
}

/* ---------- Superficies ---------- */

/**
 * Una tarjeta es un objeto: un pago, una oferta, una factura. No se usa para agrupar texto
 * y nunca va una tarjeta dentro de otra.
 */
export const card = "rounded-[24px] bg-white shadow-[0_1px_0_rgba(23,33,31,0.04),0_24px_60px_-36px_rgba(23,33,31,0.28)]";

/** Lista de filas separadas por una línea fina: la forma por defecto de mostrar varias cosas. */
export const rows = "divide-y divide-linea border-y border-linea";

/* ---------- Campos ---------- */

export const field =
  "h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-tinta ring-1 ring-inset ring-linea outline-none transition-shadow duration-200 placeholder:text-humo hover:ring-humo focus:ring-2 focus:ring-tinta aria-[invalid=true]:ring-alerta";

export const fieldLabel = "mb-2 block text-[14px] font-medium text-tinta";

/* ---------- Etiquetas de estado ---------- */

export type Tone = "ok" | "espera" | "alerta" | "neutral";

const tones: Record<Tone, string> = {
  ok: "bg-bosque-50 text-bosque-700",
  espera: "bg-maiz-50 text-maiz-800",
  alerta: "bg-alerta-50 text-alerta",
  neutral: "bg-piedra text-niebla",
};

export function chip(tone: Tone = "neutral") {
  return `inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold whitespace-nowrap ${tones[tone]}`;
}

/** El punto de color de un estado. */
export const dot: Record<Tone, string> = {
  ok: "bg-bosque-600",
  espera: "bg-maiz-400",
  alerta: "bg-alerta",
  neutral: "bg-humo",
};

/** Píldora de filtro. */
export function pill(active: boolean) {
  return `inline-flex h-10 items-center gap-2 rounded-full px-4 text-[14px] font-medium transition-colors duration-200 ${
    active ? "bg-tinta text-white" : "bg-white text-tinta ring-1 ring-inset ring-linea hover:ring-humo"
  }`;
}
