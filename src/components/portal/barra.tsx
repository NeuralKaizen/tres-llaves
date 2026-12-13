"use client";

// La barra del portal: blanca, de arriba abajo, como el menú flotante de la portada. Arriba el logo y la emergencia
// en una tarjeta con su foto, como las del carrusel; en el medio las secciones con sus números; abajo tu llave,
// explicada en una línea, y tu cuenta. En el celular baja y se vuelve una píldora con íconos.

import { Check, ChevronDown, KeyRound, LogOut, Repeat2, Settings, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { KeyMark } from "@/components/base/llaves";
import { statusText } from "@/components/shell/emergencia-band";
import type { Emergencia } from "@/lib/datos";
import { setEmergencia, signOut } from "@/lib/demo";
import { iniciales } from "@/lib/portal/cuentas";

import { flyoutSurface, useFlyout } from "./flyout";

const foto = (emergencia: Emergencia) => `/fotos/${emergencia.photo}.jpg`;

/** La lista de emergencias de la cuenta, en el panel oscuro que sale de la barra. */
function ListaEmergencias({ current, options, close }: { current: Emergencia; options: Emergencia[]; close: () => void }) {
  return (
    <>
      <p className="px-3 pt-2 pb-1.5 text-[12.5px] text-white/50">Tus emergencias</p>
      {options.map((option) => {
        const selected = option.id === current.id;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => {
              setEmergencia(option.id);
              close();
            }}
            className={`flex w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left transition-colors ${selected ? "bg-white/10" : "hover:bg-white/6"}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={foto(option)} alt="" className="size-10 shrink-0 rounded-full object-cover" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14.5px] font-medium">{option.name}</span>
              <span className="block text-[12.5px] text-white/55">{statusText(option)}</span>
            </span>
            {selected ? <Check className="size-4 text-white/80" aria-hidden /> : null}
          </button>
        );
      })}
    </>
  );
}

/** La emergencia que estás viendo: su foto, su estado y dónde fue. Con "Cambiar" se elige otra. */
function TarjetaEmergencia({ current, options }: { current: Emergencia; options: Emergencia[] }) {
  const { open, toggle, close, ref } = useFlyout();
  const puede = options.length > 1;
  const contenido = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={foto(current)} alt="" className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
      <span className="absolute inset-0 bg-[linear-gradient(180deg,rgba(15,21,19,0.1)_30%,rgba(15,21,19,0.82))]" />
      {puede ? (
        <span className="absolute top-2.5 right-2.5 inline-flex h-7 items-center gap-1 rounded-full bg-white/90 pr-2.5 pl-3 text-[12.5px] font-semibold text-tinta">
          Cambiar
          <ChevronDown className={`size-3.5 transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden />
        </span>
      ) : null}
      <span className="absolute inset-x-3.5 bottom-3 text-white">
        <span className="flex items-center gap-1.5 text-[12.5px] font-medium text-white/90">
          <span className={`size-[7px] rounded-full ${current.status === "activa" ? "bg-white" : "bg-white/50"}`} />
          {statusText(current)}
        </span>
        <span className="mt-1 block font-display text-[19px] leading-[1.08] font-semibold tracking-[-0.025em]">{current.name}</span>
        <span className="mt-1 block text-[12.5px] text-white/80">
          {current.place}, {current.municipios.length} municipios
        </span>
      </span>
    </>
  );
  const marco = "group relative block h-[178px] w-full overflow-hidden rounded-[20px] bg-noche text-left";
  if (!puede) return <div className={`${marco} mt-[18px]`}>{contenido}</div>;
  return (
    <div ref={ref} className="relative mt-[18px]">
      <button type="button" onClick={toggle} aria-expanded={open} aria-label={`Emergencia: ${current.name}. Cambiar de emergencia`} className={marco}>
        {contenido}
      </button>
      {open ? (
        <div className={`absolute top-0 left-[calc(100%+20px)] z-50 w-[320px] ${flyoutSurface}`}>
          <ListaEmergencias current={current} options={options} close={close} />
        </div>
      ) : null}
    </div>
  );
}

/** Una sección de la barra. El número de al lado va en maíz cuando te toca algo a ti. */
export interface ItemMenu {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Activa solo en su ruta exacta, no en las de abajo. */
  exact?: boolean;
  conteo?: number;
  toca?: boolean;
  /** Las vistas de la sección: se ven debajo de ella cuando está abierta. La primera es la propia sección. */
  sub?: { href: string; label: string; exact?: boolean }[];
}

/** Quién entró: su nombre, su papel y su llave, dicha en una línea. */
export interface Quien {
  name: string;
  papel: string;
  llave: string;
  llaveQue: string;
  /** La configuración de la cuenta, si tiene. */
  config?: { href: string; label: string };
  /** A dónde se va para cambiar de cuenta y a dónde se cae al salir. */
  cambiar: string;
  salida: string;
}

const propia = (pathname: string, item: { href: string; exact?: boolean }) =>
  item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
export const activo = (pathname: string, item: ItemMenu) => (item.sub ? item.sub.some((sub) => propia(pathname, sub)) : propia(pathname, item));

function Item({ item }: { item: ItemMenu }) {
  const pathname = usePathname();
  const active = activo(pathname, item);
  const Icon = item.icon;
  const toca = Boolean(item.toca && item.conteo);
  return (
    <>
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        aria-label={toca ? `${item.label}: ${item.conteo} te tocan` : undefined}
        className={`flex h-[46px] items-center gap-3 rounded-full px-3.5 text-[15px] font-medium transition-colors duration-200 ${
          active ? "bg-tinta text-white" : "text-tinta hover:bg-papel"
        }`}
      >
        <Icon className={`size-[18px] ${active ? "text-white" : "text-niebla"}`} strokeWidth={2} aria-hidden />
        {item.label}
        {item.conteo ? (
          <span
            className={`num ml-auto ${
              toca ? "grid h-6 min-w-6 place-items-center rounded-full bg-maiz-100 px-1.5 text-[12.5px] font-semibold text-maiz-800" : `text-[13px] ${active ? "text-white/70" : "text-niebla"}`
            }`}
          >
            {item.conteo}
          </span>
        ) : null}
      </Link>
      {active && item.sub && item.sub.length > 1 ? (
        <ul className="mt-1 mb-1.5 ml-[26px] grid gap-0.5 border-l border-linea pl-3">
          {item.sub.map((sub) => {
            const actual = propia(pathname, sub);
            return (
              <li key={sub.href}>
                <Link
                  href={sub.href}
                  aria-current={actual ? "page" : undefined}
                  className={`block rounded-full px-3 py-1.5 text-[14px] transition-colors ${actual ? "font-semibold text-tinta" : "text-niebla hover:text-tinta"}`}
                >
                  {sub.label}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </>
  );
}

/** Tu cuenta: el avatar con tus iniciales y un menú para cambiar de cuenta o salir. */
function MenuCuenta({ quien, arriba = true }: { quien: Quien; arriba?: boolean }) {
  const { open, toggle, ref } = useFlyout();
  const router = useRouter();
  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={`Tu cuenta: ${quien.name}`}
        className="grid size-10 place-items-center rounded-full bg-tinta text-[13px] font-semibold tracking-wide text-white transition-colors hover:bg-noche"
      >
        {iniciales(quien.name)}
      </button>
      {open ? (
        <div className={`absolute z-50 w-[260px] ${arriba ? "bottom-[calc(100%+12px)] left-0" : "right-0 bottom-[calc(100%+14px)]"} ${flyoutSurface}`}>
          <Link href={quien.cambiar} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[14px] transition-colors hover:bg-white/6">
            <Repeat2 className="size-4 text-white/60" aria-hidden />
            Cambiar de cuenta
          </Link>
          <button
            type="button"
            onClick={() => {
              signOut();
              router.push(quien.salida);
            }}
            className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-[14px] transition-colors hover:bg-white/6"
          >
            <LogOut className="size-4 text-white/60" aria-hidden />
            Salir
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function Barra({ quien, menu, emergencia, options }: { quien: Quien; menu: ItemMenu[]; emergencia: Emergencia; options: Emergencia[] }) {
  const pathname = usePathname();
  const config = quien.config;
  return (
    <>
      <aside
        aria-label="Tu panel"
        className="fixed inset-y-3 left-3 z-40 hidden w-[256px] flex-col overflow-y-auto rounded-[28px] bg-white px-3.5 pt-[18px] pb-3.5 shadow-[0_1px_0_rgba(23,33,31,0.04),0_24px_60px_-36px_rgba(23,33,31,0.28)] lg:flex"
        data-lenis-prevent
      >
        <Link href="/" className="flex items-center gap-2.5 self-start rounded-xl px-1.5 py-0.5 font-display text-[18px] font-semibold tracking-[-0.02em] text-tinta">
          <KeyMark className="size-9" />
          Tres Llaves
        </Link>

        <TarjetaEmergencia current={emergencia} options={options} />

        <nav aria-label="Secciones" className="mt-[22px]">
          <ul className="grid gap-0.5">
            {menu.map((item) => (
              <li key={item.href}>
                <Item item={item} />
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-auto pt-4">
          <div className="rounded-[20px] bg-papel p-3.5">
            <p className="flex items-center gap-2 text-[14px] font-semibold text-tinta">
              <KeyRound className="size-4 text-maiz-800" aria-hidden />
              {quien.llave}
            </p>
            <p className="mt-1 text-[13px] leading-[1.45] text-niebla">{quien.llaveQue}</p>
          </div>
        </div>
        <div className="mt-2.5 flex items-center gap-2.5 p-1.5">
          <MenuCuenta quien={quien} />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] leading-snug font-semibold text-tinta">{quien.name}</p>
            <p className="text-[12.5px] text-niebla">{quien.papel}</p>
          </div>
          {config ? (
            <Link
              href={config.href}
              aria-label={config.label}
              aria-current={propia(pathname, config) ? "page" : undefined}
              className="grid size-9 shrink-0 place-items-center rounded-full text-niebla transition-colors hover:bg-papel hover:text-tinta aria-[current=page]:bg-tinta aria-[current=page]:text-white"
            >
              <Settings className="size-[18px]" aria-hidden />
            </Link>
          ) : null}
        </div>
      </aside>

      <BarraMovil quien={quien} menu={menu} emergencia={emergencia} options={options} />
    </>
  );
}

/** En el celular: una píldora blanca abajo, con la foto de la emergencia, las secciones y tu cuenta. Si no caben,
 * se desliza de lado. */
function BarraMovil({ quien, menu, emergencia, options }: { quien: Quien; menu: ItemMenu[]; emergencia: Emergencia; options: Emergencia[] }) {
  const pathname = usePathname();
  const { open, toggle, close, ref } = useFlyout();
  return (
    <nav
      aria-label="Secciones"
      className="fixed inset-x-3 bottom-3 z-40 flex h-16 items-center gap-1 rounded-full bg-white px-2.5 shadow-[0_1px_0_rgba(23,33,31,0.04),0_20px_50px_-20px_rgba(23,33,31,0.45)] lg:hidden"
    >
      <div ref={ref} className="relative shrink-0">
        <button type="button" onClick={toggle} aria-expanded={open} aria-label={`Emergencia: ${emergencia.name}. Cambiar de emergencia`} className="block size-11 overflow-hidden rounded-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={foto(emergencia)} alt="" className="size-full object-cover" />
        </button>
        {open ? (
          <div className={`absolute bottom-[calc(100%+14px)] left-0 z-50 w-[300px] ${flyoutSurface}`}>
            <ListaEmergencias current={emergencia} options={options} close={close} />
          </div>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-1 justify-around gap-1 overflow-x-auto [scrollbar-width:none]">
        {menu.map((item) => {
          const active = activo(pathname, item);
          const Icon = item.icon;
          const conteo = item.toca ? item.conteo : undefined;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
              className={`relative grid size-11 shrink-0 place-items-center rounded-full transition-colors ${active ? "bg-tinta text-white" : "text-niebla"}`}
            >
              <Icon className="size-[19px]" aria-hidden />
              {conteo ? (
                <span className="num absolute -top-0.5 -right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-maiz-400 px-1 text-[11px] font-semibold text-tinta ring-2 ring-white">
                  {conteo}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>
      <MenuCuenta quien={quien} arriba={false} />
    </nav>
  );
}
