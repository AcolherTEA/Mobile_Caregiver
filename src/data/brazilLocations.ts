import raw from "./brazilMunicipalities.json";

export type BrazilState = { sigla: string; nome: string };

type Catalog = {
  states: BrazilState[];
  municipalitiesByUf: Record<string, string[]>;
};

const catalog = raw as Catalog;

export const BRAZIL_STATES: BrazilState[] = catalog.states;

export const BRAZIL_STATE_OPTIONS = BRAZIL_STATES.map((s) => ({
  value: s.sigla,
  label: `${s.sigla} — ${s.nome}`,
}));

export function municipalitiesForUf(uf: string): string[] {
  return catalog.municipalitiesByUf[uf] ?? [];
}

export function municipalityOptionsForUf(uf: string) {
  return municipalitiesForUf(uf).map((name) => ({ value: name, label: name }));
}

/** Persistência: "Fortaleza - CE" (evita ambiguidade entre UFs). */
export function formatMunicipality(name: string, uf: string): string {
  return `${name.trim()} - ${uf.trim().toUpperCase()}`;
}

export function isValidMunicipality(name: string, uf: string): boolean {
  const list = municipalitiesForUf(uf.toUpperCase());
  const needle = name.trim().toLowerCase();
  return list.some((m) => m.toLowerCase() === needle);
}

export type ResolvedMunicipality = { uf: string; name: string };

/** Interpreta valor salvo (com ou sem UF) contra o catálogo IBGE. */
export function resolveStoredMunicipality(stored: string): ResolvedMunicipality | null {
  const value = stored.trim();
  if (!value) return null;

  const withUf = value.match(/^(.*?)\s*-\s*([A-Za-z]{2})$/);
  if (withUf) {
    const name = withUf[1].trim();
    const uf = withUf[2].toUpperCase();
    if (isValidMunicipality(name, uf)) return { name, uf };
  }

  const needle = value.toLowerCase();
  const matches: ResolvedMunicipality[] = [];
  for (const [uf, names] of Object.entries(catalog.municipalitiesByUf)) {
    for (const name of names) {
      if (name.toLowerCase() === needle) matches.push({ uf, name });
    }
  }
  if (matches.length === 1) return matches[0];
  return null;
}
