import { KeyRound } from "lucide-react";
import { NavLink } from "@/components/motion/curtain";

export const NAV = [
  { href: "/tablero", label: "Tablero" },
  { href: "/asignaciones", label: "Asignaciones" },
  { href: "/giros", label: "Giros" },
  { href: "/proveedores", label: "Proveedores" },
  { href: "/facturas", label: "Facturas" },
  { href: "/recibidos", label: "Recibidos" },
];

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <NavLink href="/" className="flex shrink-0 items-center gap-2.5 rounded-full">
      <span className={`grid size-9 place-items-center rounded-xl ${light ? "bg-white/15 ring-1 ring-white/25" : "bg-bosque-800"}`}>
        <KeyRound className="size-[18px] text-maiz-400" strokeWidth={2.2} aria-hidden />
      </span>
      <span className={`font-display text-[19px] font-semibold tracking-[-0.03em] ${light ? "text-white" : "text-tinta"}`}>
        Tres Llaves
      </span>
    </NavLink>
  );
}
