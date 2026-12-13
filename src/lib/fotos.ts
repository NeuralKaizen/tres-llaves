// Fotos documentales reales, todas de Wikimedia Commons con licencia libre. Ninguna es del terremoto de
// la demo: ilustran la ayuda humanitaria. Las CC BY y CC BY-SA exigen crédito visible: usa <Foto> con
// `credit`, y todas están en /creditos. Detalle completo en public/fotos/CREDITOS.md.

export interface FotoInfo {
  src: string;
  alt: string;
  /** Punto de la foto que debe quedar visible al recortar, como object-position. */
  focus: string;
  author: string;
  license: string;
  url: string;
  /** Dónde se tomó, en pocas palabras. */
  place: string;
}

const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file}`;

export const FOTOS = {
  "rio-2": {
    src: "/fotos/rio-2.jpg",
    alt: "Vista aérea de Bahía Solano: selva sobre la ladera, muelles y lanchas en el agua",
    focus: "50% 55%",
    author: "Juan Tamayo, MinTransporte",
    license: "Dominio público",
    url: commons("20250813_Bah%C3%ADa_Solano_modernizaci%C3%B3n_del_aer%C3%B3dromo-Juan_Tamayo-MinTrasporte_(2).jpg"),
    place: "Bahía Solano, Chocó",
  },
  rio: {
    src: "/fotos/rio.jpg",
    alt: "Canoas sobre el río en Guapi, con una casa de madera sobre pilotes y un cielo amplio",
    focus: "40% 60%",
    author: "Angeles2023",
    license: "CC BY-SA 4.0",
    url: commons("Guapi,_Cauca,_un_destino_en_busca_de_un_puerto.jpg"),
    place: "Guapi, Cauca",
  },
  lancha: {
    src: "/fotos/lancha.jpg",
    alt: "Puerto fluvial de Timbiquí: barcos de carga y lanchas descargando mercancía",
    focus: "50% 70%",
    author: "Angeles2023",
    license: "CC BY-SA 4.0",
    url: commons("Mercado_en_el_R%C3%ADo_Timbiqui,_Cauca.jpg"),
    place: "Timbiquí, Cauca",
  },
  "lancha-2": {
    src: "/fotos/lancha-2.jpg",
    alt: "Canoas al pie de un barranco de tierra roja; cajas de ayuda suben por una escalera hacia la comunidad",
    focus: "50% 60%",
    author: "Marinha do Brasil",
    license: "CC BY-SA 2.0",
    url: commons("Opera%C3%A7%C3%A3o_Estiagem_2023_(53365504937).jpg"),
    place: "Amazonas, Brasil",
  },
  "agua-2": {
    src: "/fotos/agua-2.jpg",
    alt: "Paquetes de agua embotellada apilados en un centro de acopio después de un sismo",
    focus: "50% 65%",
    author: "Gobierno de la Ciudad de México",
    license: "CC0",
    url: commons("Centro_de_Acopio_CDMX_-i---i-_(37137361750).jpg"),
    place: "Ciudad de México, sismo de 2017",
  },
  agua: {
    src: "/fotos/agua.jpg",
    alt: "Bidones de agua potable con tapas verdes",
    focus: "50% 50%",
    author: "Artigas Pessio",
    license: "CC BY-SA 4.0",
    url: commons("Entrega_de_bidones_de_agua_a_ONAJPU_-_20230609dicimouyap0045.jpg"),
    place: "Montevideo, Uruguay",
  },
  albergue: {
    src: "/fotos/albergue.jpg",
    alt: "Albergue bajo una carpa blanca: familias y voluntarios comen en mesas largas",
    focus: "50% 70%",
    author: "Gobierno de la Ciudad de México",
    license: "CC0",
    url: commons("Albergue_Delegaci%C3%B3n_Coyoac%C3%A1n_-i---i-_(37641260741).jpg"),
    place: "Ciudad de México, sismo de 2017",
  },
  mercados: {
    src: "/fotos/mercados.jpg",
    alt: "Mercados familiares apilados en la cubierta de un barco de ayuda",
    focus: "45% 55%",
    author: "Marinha do Brasil",
    license: "CC BY-SA 2.0",
    url: commons("Opera%C3%A7%C3%A3o_Estiagem_2023_(53365503372).jpg"),
    place: "Amazonas, Brasil",
  },
  salud: {
    src: "/fotos/salud.jpg",
    alt: "Una trabajadora de salud revisa cajas de medicamentos",
    focus: "60% 45%",
    author: "Tech. Sgt. Ryan Green, U.S. Air Force",
    license: "Dominio público",
    url: commons("LAMAT25-_Essential_medical_supplies_boost_patient_care_in_Saint_Lucia_(8887427).jpg"),
    place: "Santa Lucía",
  },
  "salud-2": {
    src: "/fotos/salud-2.jpg",
    alt: "Brigada médica: personal de salud atiende a dos pacientes en una mesa",
    focus: "50% 55%",
    author: "Seaman Jasmin L. Aquino, U.S. Navy",
    license: "Dominio público",
    url: commons(
      "Continuing_Promise_2024_medical_professionals_provide_care_in_Chino,_Colombia_in_collaboration_with_the_U_S_National_Guard_State_Partnership_Program_(SPP)_and_the_Colombian_Armed_Forces_(8582275).jpg",
    ),
    place: "Colombia",
  },
  aseo: {
    src: "/fotos/aseo.jpg",
    alt: "Kit de aseo de emergencia: balde, platón, dos bidones y jabones",
    focus: "45% 60%",
    author: "Oxfam East Africa",
    license: "CC BY 2.0",
    url: commons("An_Oxfam_hygiene_kit_(7550591314).jpg"),
    place: "Kenia",
  },
  "aseo-2": {
    src: "/fotos/aseo-2.jpg",
    alt: "Voluntarias arman bolsas de kits de higiene desde cajas",
    focus: "55% 50%",
    author: "Petty Officer 1st Class Ryan McLearnon, U.S. Navy",
    license: "Dominio público",
    url: commons("Pacific_Partnership_members_prepare_hygiene_kits_(8569072).jpg"),
    place: "Filipinas",
  },
  comunidad: {
    src: "/fotos/comunidad.jpg",
    alt: "Entrega de bidones de agua: vecinos en fila y una mesa donde se firma la lista",
    focus: "55% 60%",
    author: "DFID, UK Department for International Development",
    license: "CC BY 2.0",
    url: commons("Distributing_jerrycans_in_Santo_Nino,_Leyte,_Philippines_(11252770806).jpg"),
    place: "Leyte, Filipinas",
  },
  "comunidad-2": {
    src: "/fotos/comunidad-2.jpg",
    alt: "Un hombre firma en la mesa de registro mientras una funcionaria revisa la lista",
    focus: "45% 55%",
    author: "DFID, UK Department for International Development",
    license: "CC BY 2.0",
    url: commons("Registering_the_need_for_help_in_Mali_(8509954733).jpg"),
    place: "Bamako, Malí",
  },
  oficina: {
    src: "/fotos/oficina.jpg",
    alt: "Dos personas revisan la lista impresa de los insumos que se entregan, entre cajas",
    focus: "40% 40%",
    author: "Tech. Sgt. Ryan Green, U.S. Air Force",
    license: "Dominio público",
    url: commons("LAMAT25-_Essential_medical_supplies_boost_patient_care_in_Saint_Lucia_(8887422).jpg"),
    place: "Santa Lucía",
  },
  bodega: {
    src: "/fotos/bodega.jpg",
    alt: "Bodega de ayudas con cajas apiladas y personas organizándolas",
    focus: "50% 55%",
    author: "Fuerzas Armadas de EE. UU.",
    license: "Dominio público",
    url: "https://commons.wikimedia.org",
    place: "Centro de acopio",
  },
  descarga: {
    src: "/fotos/descarga.jpg",
    alt: "Personas descargan cajas de ayuda de un camión",
    focus: "45% 55%",
    author: "Fuerzas Armadas de EE. UU.",
    license: "Dominio público",
    url: "https://commons.wikimedia.org",
    place: "Centro de acopio",
  },
  // Las fotos de ejemplo de la bitácora de obra: obras reales, pero ninguna es la de la demo.
  "obra-cerramiento": {
    src: "/fotos/obra-cerramiento.jpg",
    alt: "Calle en obra, con la vía excavada, un tubo de alcantarillado y polisombra verde cerrando el frente de trabajo",
    focus: "25% 65%",
    author: "Felipe Restrepo Acosta",
    license: "CC BY-SA 4.0",
    url: commons("2018_Santa_Marta_(Colombia)_-_Calle_13_con_carrera_5,_obras_p%C3%BAblicas.jpg"),
    place: "Santa Marta, Colombia",
  },
  "obra-demolicion": {
    src: "/fotos/obra-demolicion.jpg",
    alt: "Retroexcavadora amarilla descarga escombros junto a una casa de un piso dañada, entre muros derrumbados",
    focus: "45% 50%",
    author: "Ben Edwards, USAID",
    license: "Dominio público",
    url: commons("Pouring_Rubble_(5532374297).jpg"),
    place: "Puerto Príncipe, Haití",
  },
  "obra-excavacion": {
    src: "/fotos/obra-excavacion.jpg",
    alt: "Un obrero dentro del hueco excavado a mano para la zapata de una columna saca tierra con un canasto",
    focus: "55% 50%",
    author: "Khaosaming",
    license: "CC BY-SA 3.0",
    url: commons("Thai_House_Column_Pit.JPG"),
    place: "Trat, Tailandia",
  },
  "obra-concreto": {
    src: "/fotos/obra-concreto.jpg",
    alt: "Cuatro obreros mezclan concreto y lo vacían con baldes en la cimentación, entre columnas y malla de hierro",
    focus: "55% 55%",
    author: "Khaosaming",
    license: "CC BY-SA 3.0",
    url: commons("Thai_House_Concrete_Mix_Pour.JPG"),
    place: "Trat, Tailandia",
  },
  "obra-columnas": {
    src: "/fotos/obra-columnas.jpg",
    alt: "Construcción de un piso con muros de ladrillo a media altura y el hierro de las columnas a la vista",
    focus: "50% 45%",
    author: "Bukulu Steven",
    license: "CC BY-SA 4.0",
    url: commons("House_Construction_01.jpg"),
    place: "Uganda",
  },
  "obra-muros": {
    src: "/fotos/obra-muros.jpg",
    alt: "Un albañil pega bloques de concreto en un muro interior, rodeado de muros de bloque ya levantados",
    focus: "45% 50%",
    author: "Khaosaming",
    license: "CC BY-SA 3.0",
    url: commons("Thai_House_Wall.JPG"),
    place: "Trat, Tailandia",
  },
  "obra-estructura-2": {
    src: "/fotos/obra-estructura-2.jpg",
    alt: "Parrilla de hierro de una zapata con el arranque de la columna amarrado, dentro de la excavación",
    focus: "50% 50%",
    author: "Manu4ster",
    license: "CC BY-SA 4.0",
    url: commons("Engineers_at_the_Construction_Site_14.jpg"),
    place: "Uganda",
  },
} satisfies Record<string, FotoInfo>;

export type FotoId = keyof typeof FOTOS;

export const foto = (id: string): FotoInfo => (FOTOS as Record<string, FotoInfo>)[id] ?? FOTOS["rio-2"];

/** La foto que mejor muestra cada rubro. */
export const RUBRO_FOTO = {
  agua: "agua-2",
  albergue: "albergue",
  salud: "salud",
  alimentacion: "mercados",
  aseo: "aseo",
} as const satisfies Record<string, FotoId>;
