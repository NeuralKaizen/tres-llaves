import { DondeFalta } from "@/components/inicio/donde-falta";
import { Portada } from "@/components/inicio/portada";
import { Recorrido } from "@/components/inicio/recorrido";
import { SiteFooter } from "@/components/shell/site-footer";
import { SiteHeader } from "@/components/shell/site-header";

/**
 * La portada sigue el recorrido de GeoAid en cuatro secciones (ver docs/portada-v3.md): el carrusel de emergencias,
 * el viaje de un peso de lado, el mapa 3D del terremoto y el cierre. Falta el cierre.
 */
export default function Inicio() {
  return (
    <>
      <SiteHeader overlay />
      <main>
        <Portada>
          <Recorrido />
          <DondeFalta />
        </Portada>
      </main>
      <SiteFooter />
    </>
  );
}
