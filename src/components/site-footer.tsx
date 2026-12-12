import { NavLink } from "@/components/motion/curtain";

import { Logo, NAV } from "@/components/brand";

export function SiteFooter() {
  return (
    <footer className="sticky bottom-0 z-0 bg-bosque-950 text-white">
      <div className="mx-auto grid max-w-[1320px] gap-10 px-5 pt-24 pb-12 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr] lg:px-12">
        <div>
          <Logo light />
          <p className="mt-5 max-w-[42ch] text-[15px] leading-relaxed text-white/70">
            Ningún peso de la emergencia se gira sin sus tres llaves: cupo en el rubro, proveedor y factura validados, y
            el recibido de quien recibe.
          </p>
        </div>
        <nav aria-label="Secciones del pie">
          <p className="text-[12px] font-semibold tracking-[0.14em] text-white/50 uppercase">La plataforma</p>
          <ul className="mt-4 space-y-2.5 text-[15px]">
            {NAV.map((item) => (
              <li key={item.href}>
                <NavLink href={item.href} className="text-white/80 transition-colors hover:text-maiz-400">
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="text-[13.5px] leading-relaxed text-white/60">
          <p className="text-[12px] font-semibold tracking-[0.14em] text-white/50 uppercase">Sobre este prototipo</p>
          <p className="mt-4">
            Hecho en el GovTech Hackathon 2026 para el reto de gasto de la emergencia. Actores, proveedores, montos y
            facturas son de ejemplo. Las consultas a la DIAN y al RUES están simuladas.
          </p>
          <p className="mt-3">Fotos: A1C James Salellas, U.S. Air Force, y Cpl. Lydia Gordon, U.S. Marine Corps. Dominio público.</p>
        </div>
      </div>
    </footer>
  );
}
