// Dónde queda cada municipio de las emergencias de la demo: código DANE y el centro del municipio, tomados de la
// foto de datos públicos (src/data/publico/foto.json, que los trae del censo). Solo para dibujar el mapa.

export interface Coordenada {
  /** Código DANE del municipio. */
  codigo: string;
  lat: number;
  lng: number;
}

export const COORDENADAS: Record<string, Coordenada> = {
  // Terremoto de 2026, Chocó
  tado: { codigo: "27787", lat: 5.2661, lng: -76.3311 },
  istmina: { codigo: "27361", lat: 4.7398, lng: -76.8692 },
  palmar: { codigo: "27660", lat: 4.9587, lng: -76.28 },
  novita: { codigo: "27491", lat: 4.8534, lng: -76.6182 },
  condoto: { codigo: "27205", lat: 5.0737, lng: -76.5275 },
  // La Mojana, Sucre
  majagual: { codigo: "70429", lat: 8.5461, lng: -74.7104 },
  guaranda: { codigo: "70265", lat: 8.3839, lng: -74.6762 },
  "san-marcos": { codigo: "70708", lat: 8.5892, lng: -75.1725 },
  // Atrato, Chocó
  quibdo: { codigo: "27001", lat: 5.939, lng: -76.6637 },
  bojaya: { codigo: "27099", lat: 6.4747, lng: -77.0993 },
  "medio-atrato": { codigo: "27425", lat: 6.0339, lng: -76.6735 },
};
