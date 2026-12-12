// Pasa las respuestas de Croma a lo crudo que guardamos: solo los campos que usamos.

import type { Funding, RawContract, RawMunicipality } from "./tipos";

/** Lo que trae Croma por contrato y nos interesa (la respuesta tiene muchos más campos). */
export interface CromaContract {
  id: string;
  platform?: string | null;
  entity?: string | null;
  entity_nit?: string | null;
  entity_order?: string | null;
  entity_level?: string | null;
  entity_department?: string | null;
  entity_city?: string | null;
  location?: string | null;
  execution_locations?: string | null;
  provider?: string | null;
  provider_document?: string | null;
  provider_document_type?: string | null;
  object?: string | null;
  modality?: string | null;
  modality_justification?: string | null;
  contract_type?: string | null;
  status?: string | null;
  value?: number | null;
  value_with_additions?: number | null;
  paid_value?: number | null;
  invoiced_value?: number | null;
  sign_date?: string | null;
  url?: string | null;
  funding_national_budget?: number | null;
  funding_participations?: number | null;
  funding_royalties?: number | null;
  funding_own_territorial?: number | null;
  funding_credit?: number | null;
  funding_other?: number | null;
}

export interface CromaCensus {
  territory_code: string;
  territory_name: string;
  department_code: string;
  department_name: string;
  latitude: number | null;
  longitude: number | null;
  area_km2?: number | null;
  population: { total: number };
  households: number;
  dwellings: { total: number };
  services: { no_water: number; no_electricity: number };
}

export interface CromaIpm {
  territory_code: string;
  ipm: number | null;
  ipm_urban?: number | null;
  ipm_rural?: number | null;
}

const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);

function fundingOf(contract: CromaContract): Funding | null {
  const funding: Funding = {
    nacional: num(contract.funding_national_budget) ?? 0,
    participaciones: num(contract.funding_participations) ?? 0,
    regalias: num(contract.funding_royalties) ?? 0,
    propios: num(contract.funding_own_territorial) ?? 0,
    credito: num(contract.funding_credit) ?? 0,
    otros: num(contract.funding_other) ?? 0,
  };
  return Object.values(funding).some((value) => value > 0) ? funding : null;
}

export function compactContract(contract: CromaContract, hit: string): RawContract {
  return {
    id: contract.id,
    platform: contract.platform ?? null,
    entity: contract.entity ?? null,
    entityNit: contract.entity_nit ?? null,
    entityOrder: contract.entity_order ?? contract.entity_level ?? null,
    entityDepartment: contract.entity_department ?? null,
    entityCity: contract.entity_city ?? null,
    location: contract.location ?? null,
    executionLocations: contract.execution_locations ?? null,
    provider: contract.provider ?? null,
    providerDocument: contract.provider_document ?? null,
    providerDocumentType: contract.provider_document_type ?? null,
    object: contract.object ?? null,
    modality: contract.modality ?? null,
    justification: contract.modality_justification ?? null,
    contractType: contract.contract_type ?? null,
    status: contract.status ?? null,
    value: num(contract.value) ?? 0,
    valueWithAdditions: num(contract.value_with_additions),
    paid: num(contract.paid_value),
    invoiced: num(contract.invoiced_value),
    signDate: contract.sign_date ?? null,
    url: contract.url ?? null,
    funding: fundingOf(contract),
    hits: [hit],
  };
}

export function compactMunicipality(census: CromaCensus, ipm?: CromaIpm): RawMunicipality {
  return {
    code: census.territory_code,
    name: census.territory_name,
    departmentCode: census.department_code,
    department: census.department_name,
    lat: census.latitude ?? 0,
    lng: census.longitude ?? 0,
    areaKm2: census.area_km2 ?? null,
    population: census.population.total,
    households: census.households,
    dwellings: census.dwellings.total,
    noWater: census.services.no_water,
    noElectricity: census.services.no_electricity,
    ipm: ipm?.ipm ?? null,
    ipmUrban: ipm?.ipm_urban ?? null,
    ipmRural: ipm?.ipm_rural ?? null,
  };
}
