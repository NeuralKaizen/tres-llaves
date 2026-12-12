import Image from "next/image";

import { foto } from "@/lib/fotos";

/**
 * Una foto real que llena su contenedor (el contenedor necesita `relative` y alto). `veil` oscurece para poner
 * texto encima; `credit` muestra el autor y la licencia, obligatorio en las CC BY. Dentro de un enlace (una tarjeta
 * que lleva a otra página) usa `credit="texto"`: el crédito se ve igual, pero sin un enlace dentro de otro.
 */
export function Foto({
  id,
  sizes = "100vw",
  priority = false,
  veil = "none",
  credit = true,
  className = "",
  imgClassName = "",
}: {
  id: string;
  sizes?: string;
  priority?: boolean;
  veil?: "none" | "soft" | "bottom" | "strong" | "left";
  credit?: boolean | "texto";
  className?: string;
  imgClassName?: string;
}) {
  const info = foto(id);
  const veils = {
    none: "",
    soft: "bg-black/25",
    bottom: "bg-gradient-to-t from-black/80 via-black/25 to-transparent",
    strong: "bg-black/60",
    left: "bg-gradient-to-r from-black/75 via-black/35 to-transparent",
  };
  return (
    <div className={`absolute inset-0 overflow-hidden ${className}`}>
      <Image src={info.src} alt={info.alt} fill sizes={sizes} priority={priority} className={`object-cover ${imgClassName}`} style={{ objectPosition: info.focus }} />
      {veil !== "none" ? <div aria-hidden className={`absolute inset-0 ${veils[veil]}`} /> : null}
      {credit === "texto" ? (
        <span className="absolute right-3 bottom-2.5 z-10 max-w-[70%] truncate text-[11px] text-white/60">
          Foto: {info.author}, {info.license}. {info.place}
        </span>
      ) : credit ? (
        <a
          href={info.url}
          target="_blank"
          rel="noreferrer"
          className="absolute right-3 bottom-2.5 z-10 max-w-[70%] truncate text-[11px] text-white/60 transition-colors hover:text-white"
        >
          Foto: {info.author}, {info.license}. {info.place}
        </a>
      ) : null}
    </div>
  );
}
