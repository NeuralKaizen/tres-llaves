import { Leccion } from "@/components/inicio/leccion";
import { LlavesSeccion } from "@/components/inicio/llaves-seccion";
import { Participa } from "@/components/inicio/participa";
import { Porque } from "@/components/inicio/porque";
import { Portada } from "@/components/inicio/portada";
import { Viaje } from "@/components/inicio/viaje";
import { SiteFooter } from "@/components/shell/site-footer";
import { SiteHeader } from "@/components/shell/site-header";

/**
 * La portada se lee por capítulos, cada uno con su carácter: la promesa sobre la foto, el problema en oscuro, el
 * viaje de un peso con el recibo fijo, las tres llaves en blanco, la lección de la emergencia cerrada y cómo
 * participar.
 */
export default function Inicio() {
  return (
    <>
      <SiteHeader overlay />
      <main>
        <Portada />
        <Porque />
        <Viaje />
        <LlavesSeccion />
        <Leccion />
        <Participa />
      </main>
      <SiteFooter />
    </>
  );
}
