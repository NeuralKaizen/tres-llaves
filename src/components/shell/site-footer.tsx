import Link from "next/link";

import { EMERGENCIAS } from "@/lib/datos";
import { container } from "@/lib/ui";

import { Logo } from "./logo";

const COLUMNS = [
  {
    title: "Emergencias",
    links: EMERGENCIAS.map((emergencia) => ({ href: `/emergencias/${emergencia.id}`, label: emergencia.name })),
  },
  {
    title: "Participa",
    links: [
      { href: "/confirmar", label: "Confirma una entrega u obra" },
      { href: "/portal?registro", label: "Postula tu empresa" },
    ],
  },
  {
    title: "La plataforma",
    links: [
      { href: "/como-funciona", label: "Cómo funciona" },
      { href: "/trazabilidad", label: "Trazabilidad" },
      { href: "/portal", label: "Entrar" },
      { href: "/creditos", label: "Créditos de las fotos" },
    ],
  },
];

/** `pegado` quita el margen de arriba: para páginas que terminan en una foto a todo lo ancho. */
export function SiteFooter({ pegado = false }: { pegado?: boolean }) {
  return (
    <footer className={`${pegado ? "" : "mt-24"} border-t border-linea bg-white`}>
      <div className={`${container} grid gap-12 py-16 lg:grid-cols-[1.3fr_repeat(3,1fr)]`}>
        <div className="max-w-[22rem]">
          <Logo />
          <p className="mt-5 text-[15px] leading-relaxed text-niebla">
            Ningún peso de una emergencia se gira sin sus tres llaves: cupo en el rubro, datos verificados y el recibido de quien recibe.
          </p>
        </div>
        {COLUMNS.map((column) => (
          <div key={column.title}>
            <p className="text-[14px] font-semibold text-tinta">{column.title}</p>
            <ul className="mt-4 space-y-3">
              {column.links.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className="text-[15px] text-niebla transition-colors hover:text-tinta">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className={container}>
        <div className="flex flex-wrap justify-between gap-4 border-t border-linea py-6 text-[13px] text-niebla">
        <p>Prototipo para el GovTech Hackathon 2026, reto de gasto de la emergencia. Actores, cifras y pagos son de ejemplo; DIAN y RUES están simulados.</p>
        <p>Fotos reales de Wikimedia Commons, con licencia libre.</p>
        </div>
      </div>
    </footer>
  );
}
