// Clases compartidas para que botones, campos, tarjetas y etiquetas se vean igual en todas las páginas.

type ButtonVariant = "primary" | "accent" | "secondary" | "ghost" | "light" | "outlineLight" | "danger";
type ButtonSize = "sm" | "md" | "lg";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-bosque-800 text-white hover:bg-bosque-700",
  accent: "bg-maiz-400 text-bosque-950 hover:brightness-105",
  secondary: "bg-white text-bosque-800 ring-1 ring-inset ring-linea hover:ring-bosque-200",
  ghost: "text-bosque-800 hover:bg-bosque-50",
  light: "bg-white text-bosque-900 hover:bg-maiz-400",
  outlineLight: "text-white ring-1 ring-inset ring-white/40 hover:bg-white/10 hover:ring-white/70",
  danger: "bg-white text-alerta ring-1 ring-inset ring-alerta/30 hover:bg-alerta-50",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-10 px-4 text-[14px] gap-1.5",
  md: "h-12 px-6 text-[15px] gap-2",
  lg: "h-14 px-7 text-base gap-2.5",
};

export function button({ variant = "primary", size = "md" }: { variant?: ButtonVariant; size?: ButtonSize } = {}) {
  return `group inline-flex shrink-0 items-center justify-center rounded-full font-semibold transition-[background-color,box-shadow,color,filter,transform] duration-300 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 ${variants[variant]} ${sizes[size]}`;
}

/** Tarjeta blanca sobre el fondo papel. */
export const card = "rounded-[28px] bg-white ring-1 ring-linea";

/** Tarjeta oscura para lo que más importa de una sección. */
export const darkCard = "rounded-[28px] bg-bosque-900 text-white";

/** Caja de un campo de texto. */
export const fieldBox =
  "w-full rounded-2xl bg-white px-4 text-[15px] text-tinta ring-1 ring-inset ring-linea outline-none transition-shadow duration-300 placeholder:text-niebla/70 hover:ring-bosque-200 focus:ring-2 focus:ring-bosque-600 aria-[invalid=true]:ring-alerta";

/** Etiqueta pequeña en mayúsculas sobre los títulos. */
export const eyebrow = "text-[12px] font-semibold uppercase tracking-[0.14em] text-bosque-600";

/** Título de página. */
export const pageTitle =
  "font-display text-[clamp(2.4rem,4.6vw,3.6rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-tinta";

/** Título de sección dentro de una página. */
export const sectionTitle =
  "font-display text-[clamp(1.6rem,2.6vw,2.2rem)] font-semibold leading-[1.05] tracking-[-0.03em] text-tinta";

/** Píldora de filtro; la activa va en bosque. */
export function pill(active: boolean) {
  return `inline-flex h-11 items-center gap-2 rounded-full px-4 text-[14.5px] font-medium transition-colors duration-200 ${
    active ? "bg-bosque-800 text-white" : "bg-white text-tinta ring-1 ring-inset ring-linea hover:ring-bosque-200"
  }`;
}

/** Ficha cuadrada para un ícono. */
export const iconTile = "grid size-11 shrink-0 place-items-center rounded-2xl bg-bosque-50 text-bosque-800";

type ChipTone = "ok" | "warn" | "alert" | "neutral" | "example";

const chipTones: Record<ChipTone, string> = {
  ok: "bg-bosque-50 text-bosque-700",
  warn: "bg-maiz-50 text-maiz-800",
  alert: "bg-alerta-50 text-alerta",
  neutral: "bg-papel text-niebla ring-1 ring-inset ring-linea",
  example: "bg-maiz-100/70 text-maiz-800",
};

const dotTones: Record<ChipTone, string> = {
  ok: "bg-bosque-600",
  warn: "bg-maiz-400",
  alert: "bg-alerta",
  neutral: "bg-niebla/60",
  example: "",
};

export function chip(tone: ChipTone) {
  return `inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12.5px] font-medium ${chipTones[tone]}`;
}

export function dot(tone: ChipTone) {
  return `size-1.5 shrink-0 rounded-full ${dotTones[tone]}`;
}
