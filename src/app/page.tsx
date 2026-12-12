import { ArrowRight, FileCheck2, KeyRound, Landmark, PackageCheck, ShieldCheck, Wallet } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { HeroPanel } from "@/components/inicio/hero-panel";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { button, card, eyebrow, iconTile, sectionTitle } from "@/lib/ui";

const KEY_CARDS = [
  {
    icon: Wallet,
    name: "La llave del cupo",
    text: "Hay plata en el rubro y la asignación está aprobada. Si el rubro llegó a su tope, el sistema no deja asignar.",
    sources: ["Cupos del fondo", "Firma del ordenador del gasto"],
    href: "/tablero",
    cta: "Ver los cupos",
  },
  {
    icon: ShieldCheck,
    name: "La llave de los datos",
    text: "El proveedor existe, tiene trayectoria y no tiene sanciones. Su factura es única y su precio no se sale de la mediana.",
    sources: ["RUES", "DIAN", "SECOP", "Contraloría", "Jev"],
    href: "/facturas",
    cta: "Ver las alertas",
  },
  {
    icon: PackageCheck,
    name: "La llave del recibido",
    text: "Quien recibió confirma con un código lo que llegó. Si llegó incompleto, el pago no sale y lo revisa una persona.",
    sources: ["Junta de acción comunal", "SMS o WhatsApp"],
    href: "/recibidos",
    cta: "Confirmar una entrega",
  },
];

const CYCLE = [
  { icon: Landmark, title: "Proveedor validado", text: "Se inscribe y se revisa contra fuentes oficiales.", href: "/proveedores" },
  { icon: Wallet, title: "Rubro con tope", text: "Cada rubro es un porcentaje del total comprometido.", href: "/tablero" },
  { icon: KeyRound, title: "Asignación con cupo", text: "Descuenta del cupo y se parte en entregas.", href: "/asignaciones" },
  { icon: FileCheck2, title: "Factura verificada", text: "CUFE único, precio justo, sin pasar lo asignado.", href: "/facturas" },
  { icon: PackageCheck, title: "Recibido confirmado", text: "La comunidad confirma lo que llegó.", href: "/recibidos" },
];

export default function Home() {
  return (
    <>
      <main className="relative z-10 overflow-clip rounded-b-[36px] bg-papel pb-28 shadow-[0_30px_60px_-30px_rgba(6,39,36,0.35)] md:rounded-b-[48px]">
        <section className="relative isolate min-h-[100svh] overflow-hidden rounded-b-[36px] bg-bosque-950 md:min-h-[860px] md:rounded-b-[48px]">
          <Image
            src="/fotos/bodega.jpg"
            alt="Bodega con cajas de ayuda humanitaria clasificadas por tipo"
            fill
            preload
            sizes="100vw"
            className="-z-10 object-cover"
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-bosque-950/90 via-bosque-950/60 to-bosque-950/25" />
          <div className="absolute inset-x-0 bottom-0 -z-10 h-2/3 bg-gradient-to-t from-bosque-950/85 to-transparent" />
          <SiteHeader variant="overlay" />

          <div className="mx-auto grid min-h-[100svh] max-w-[1320px] items-end gap-10 px-5 pt-40 pb-20 sm:px-8 md:min-h-[860px] lg:grid-cols-[minmax(0,1fr)_25rem] lg:px-12 lg:pb-24">
            <div className="text-white">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-[13px] font-medium ring-1 ring-white/20 backdrop-blur-md">
                <KeyRound className="size-3.5 text-maiz-400" aria-hidden />
                Gasto de la emergencia
              </span>
              <h1 className="mt-6 max-w-[15ch] font-display text-[clamp(2.9rem,6.4vw,5.6rem)] leading-[0.98] font-semibold tracking-[-0.045em]">
                Ningún peso se gira sin sus tres llaves
              </h1>
              <p className="mt-6 max-w-[50ch] text-[18px] leading-relaxed text-white/80">
                Revisamos cada pago antes de que salga: que haya cupo en el rubro, que el proveedor y su factura estén
                limpios, y que quien recibió confirme que llegó.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link href="/tablero" className={button({ variant: "light", size: "lg" })}>
                  Ver el tablero
                </Link>
                <Link href="/proveedores" className={button({ variant: "outlineLight", size: "lg" })}>
                  Inscribir un proveedor
                  <ArrowRight className="size-[18px] transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </div>
            </div>
            <div className="pb-8 lg:pb-10">
              <HeroPanel />
            </div>
          </div>
          <p className="absolute top-1/2 right-3 hidden origin-right -translate-y-1/2 rotate-90 text-[11px] text-white/45 md:block">
            Foto: A1C James Salellas, U.S. Air Force. Dominio público
          </p>
        </section>

        <section aria-labelledby="llaves" className="mx-auto max-w-[1240px] px-5 pt-24 sm:px-8">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <div>
              <p className={eyebrow}>Cómo funciona</p>
              <h2 id="llaves" className={`${sectionTitle} mt-3 max-w-[22ch] text-[clamp(2rem,3.6vw,3rem)]`}>
                Cada entrega se paga solo cuando giran sus tres llaves
              </h2>
            </div>
            <p className="max-w-[44ch] text-[16px] leading-relaxed text-niebla">
              Si una regla frena una llave, la plata se queda en la caja y la decide una persona. Su razón queda escrita
              en la bitácora.
            </p>
          </div>
          <ul className="mt-10 grid gap-4 md:grid-cols-3">
            {KEY_CARDS.map((item) => (
              <li key={item.name} className={`${card} flex flex-col p-7`}>
                <span className={`${iconTile} size-12`}>
                  <item.icon className="size-[22px]" aria-hidden />
                </span>
                <h3 className="mt-6 font-display text-[24px] font-semibold tracking-[-0.03em]">{item.name}</h3>
                <p className="mt-2 text-[15.5px] leading-relaxed text-niebla">{item.text}</p>
                <ul className="mt-5 flex flex-wrap gap-1.5">
                  {item.sources.map((source) => (
                    <li key={source} className="rounded-full bg-papel px-2.5 py-1 text-[12.5px] font-medium text-niebla ring-1 ring-inset ring-linea">
                      {source}
                    </li>
                  ))}
                </ul>
                <Link href={item.href} className="group mt-auto flex items-center gap-1.5 pt-7 text-[15px] font-semibold text-bosque-800">
                  {item.cta}
                  <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="ciclo" className="mx-auto max-w-[1240px] px-5 pt-24 sm:px-8">
          <div className="overflow-hidden rounded-[32px] bg-bosque-900 p-7 text-white md:p-10">
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
              <div>
                <p className="text-[12px] font-semibold tracking-[0.14em] text-maiz-400 uppercase">El ciclo completo</p>
                <h2 id="ciclo" className="mt-3 max-w-[24ch] font-display text-[clamp(1.8rem,3vw,2.5rem)] leading-[1.05] font-semibold tracking-[-0.03em]">
                  Del proveedor al pago, todo en una sola plataforma
                </h2>
              </div>
              <p className="max-w-[40ch] text-[15.5px] leading-relaxed text-white/70">
                Para el fondo público y para cada actor que se sume: gobernación, cooperación, ONG y empresas.
              </p>
            </div>
            <ol className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {CYCLE.map((step, index) => (
                <li key={step.title}>
                  <Link
                    href={step.href}
                    className="group flex h-full flex-col rounded-[22px] bg-white/[0.06] p-5 ring-1 ring-white/10 transition-colors duration-300 hover:bg-white/[0.11]"
                  >
                    <span className="flex items-center justify-between">
                      <span className="grid size-10 place-items-center rounded-xl bg-white/10 text-maiz-400">
                        <step.icon className="size-[19px]" aria-hidden />
                      </span>
                      <span className="num font-display text-[15px] font-semibold text-white/40">{index + 1}</span>
                    </span>
                    <span className="mt-5 font-display text-[18px] font-semibold tracking-[-0.02em]">{step.title}</span>
                    <span className="mt-1.5 text-[14px] leading-snug text-white/65">{step.text}</span>
                  </Link>
                </li>
              ))}
            </ol>
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-[22px] bg-maiz-400 px-6 py-5 text-bosque-950">
              <p className="font-display text-[19px] font-semibold tracking-[-0.02em]">
                Cuando giran las tres llaves, se gira el pago.
              </p>
              <Link href="/asignaciones" className={button({ variant: "primary", size: "sm" })}>
                Ver los pagos en curso
              </Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
