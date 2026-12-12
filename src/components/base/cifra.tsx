import { CountUp } from "@/components/motion/reveal";
import { money } from "@/lib/llaves";
import { dot, figure, label as labelClass, type Tone } from "@/lib/ui";

const SIZES = {
  xl: "text-[clamp(3rem,5.4vw,5.2rem)] leading-[0.95]",
  lg: "text-[clamp(2.2rem,3.4vw,3.2rem)] leading-none",
  md: "text-[28px] leading-none",
};

/**
 * Un número grande con su etiqueta. Si es plata, cuenta hasta su valor al entrar en pantalla y se mueve cuando
 * cambia. `tone` pone un punto de color solo si el número es un estado (girado, en espera, frenado).
 */
export function Cifra({
  label,
  value,
  format = money,
  note,
  tone,
  size = "lg",
  dark = false,
}: {
  label: string;
  value: number;
  format?: (value: number) => string;
  note?: string;
  tone?: Tone;
  size?: keyof typeof SIZES;
  dark?: boolean;
}) {
  return (
    <div className="min-w-0">
      <p className={`flex items-center gap-2 ${dark ? "text-[14px] font-medium text-white/65" : labelClass}`}>
        {tone ? <span className={`size-2 rounded-full ${dot[tone]}`} aria-hidden /> : null}
        {label}
      </p>
      <p className={`mt-2.5 ${figure} ${SIZES[size]} ${dark ? "text-white" : ""}`}>
        <CountUp value={value} format={format} />
      </p>
      {note ? <p className={`mt-2 text-[14px] leading-snug ${dark ? "text-white/60" : "text-niebla"}`}>{note}</p> : null}
    </div>
  );
}
