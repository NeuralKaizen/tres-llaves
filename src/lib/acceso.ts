// El ingreso de la demo: usuario y contraseña de mentira. No hay servidor de cuentas ni se guarda ninguna
// contraseña: el usuario dice qué cuenta abrir y la contraseña solo tiene que tener la forma de una.
// En producción esto lo hace un proveedor de identidad (por ejemplo, el de la entidad o GOV.CO).

import { ACCOUNTS, type Account } from "@/lib/cuentas";
import type { Session } from "@/lib/demo";
import type { Provider } from "@/lib/llaves";
import { digitsOf, dvNit, esInventada, formatNit, isValidNit, sameNit } from "@/lib/proveedor/inscripcion";

/** Largo mínimo de la contraseña de la demo. */
export const CLAVE_MINIMA = 6;

/** El dominio de los correos de las cuentas de ejemplo. */
const DOMINIO = "tresllaves.demo";

/** Con qué usuario entra una cuenta de ejemplo: su NIT si es una empresa, si no un correo de la demo. */
export const usuarioDe = (account: Account) => account.nit ?? `${account.id}@${DOMINIO}`;

export type Ingreso = { ok: true; session: Session; account: Account } | { ok: false; error: string; campo: "usuario" | "clave" };

/**
 * A qué cuenta entra un usuario. Sirve el correo de una cuenta de ejemplo o el NIT de cualquier empresa inscrita
 * (las de ejemplo y las que se inscribieron en este navegador).
 */
export function ingresar(usuario: string, clave: string, inscritas: Provider[]): Ingreso {
  const quien = usuario.trim().toLowerCase();
  if (!quien) return { ok: false, campo: "usuario", error: "Escribe tu correo o el NIT de tu empresa" };
  if (clave.length < CLAVE_MINIMA) return { ok: false, campo: "clave", error: `La contraseña tiene al menos ${CLAVE_MINIMA} caracteres` };

  const porCorreo = ACCOUNTS.find((account) => !account.nit && usuarioDe(account) === quien);
  if (porCorreo) return { ok: true, account: porCorreo, session: { account: porCorreo.id } };

  if (digitsOf(quien).length >= 9 && !quien.includes("@")) {
    const conCuenta = ACCOUNTS.find((account) => account.nit && sameNit(account.nit, quien));
    if (conCuenta) return { ok: true, account: conCuenta, session: { account: conCuenta.id, nit: conCuenta.nit } };
    const empresa = inscritas.find((provider) => sameNit(provider.nit, quien));
    // Una empresa inscrita sin cuenta de ejemplo entra con la cuenta de las empresas nuevas y su NIT.
    const nueva = ACCOUNTS.find((account) => account.id === "empresa-nueva");
    if (empresa && nueva) return { ok: true, account: nueva, session: { account: nueva.id, nit: empresa.nit } };
    return { ok: false, campo: "usuario", error: "Ese NIT no está inscrito. Si eres proveedor, regístrate" };
  }
  return { ok: false, campo: "usuario", error: "No hay una cuenta con ese usuario. Prueba con una de las cuentas de la demo" };
}

export type Registro = { ok: true; nit: string } | { ok: false; error: string; campo: "nit" | "correo" | "clave" };

/** Revisa el registro de una empresa: un NIT con su dígito de verificación, un correo y una contraseña. */
export function registrar(nit: string, correo: string, clave: string, inscritas: Provider[]): Registro {
  if (!isValidNit(nit)) return { ok: false, campo: "nit", error: "Escribe los 9 dígitos del NIT y el de verificación" };
  // Primero si ya está inscrita: las empresas de ejemplo tienen NIT inventados, sin un dígito de verificación real.
  const ya = inscritas.find((provider) => sameNit(provider.nit, nit));
  if (ya) return { ok: false, campo: "nit", error: `${ya.name} ya está inscrita: entra con su NIT` };
  // Las empresas inventadas de la demo no tienen un dígito de verificación real; los NIT reales sí se revisan.
  if (!esInventada(nit) && dvNit(digitsOf(nit).slice(0, 9)) !== Number(digitsOf(nit)[9])) {
    return { ok: false, campo: "nit", error: "El dígito de verificación no corresponde a ese NIT" };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) return { ok: false, campo: "correo", error: "Escribe un correo de contacto" };
  if (clave.length < CLAVE_MINIMA) return { ok: false, campo: "clave", error: `La contraseña tiene al menos ${CLAVE_MINIMA} caracteres` };
  return { ok: true, nit: formatNit(nit) };
}
