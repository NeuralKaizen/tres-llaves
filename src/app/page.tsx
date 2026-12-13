import { Cierre } from "@/components/inicio/cierre";
import { DondeFalta } from "@/components/inicio/donde-falta";
import { Portada } from "@/components/inicio/portada";
import { Recorrido } from "@/components/inicio/recorrido";
import { SiteFooter } from "@/components/shell/site-footer";
import { SiteHeader } from "@/components/shell/site-header";

/**
 * La portada sigue el recorrido de GeoAid (ver docs/proceso/portada-v3.md): el carrusel de emergencias, el viaje de un peso de
 * lado, la maqueta de papel de dónde falta ayuda y el cierre, con una puerta para cada quien llega. «Sigue la plata»
 * salió de la portada: sus cinco paradas viven en /trazabilidad (components/trazabilidad/sigue-la-plata.tsx).
 */
export default function Inicio() {
  return (
    <>
      <SiteHeader overlay />
      <main>
        <Portada>
          <Recorrido />
          <DondeFalta />
          <Cierre />
        </Portada>
      </main>
      <SiteFooter pegado />
    </>
  );
}
