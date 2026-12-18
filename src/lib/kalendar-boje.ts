/** Izgled termina na admin kalendaru (Admin → Podešavanja → Boje na kalendaru). Važi za celu aplikaciju. */
export type BojeKalendara = 'predavac' | 'belo';

/** Ključ u app_settings. */
export const BOJE_KALENDARA_KLJUC = 'kalendar_boje';

/** 'predavac' = pozadina termina u (svetlijoj) boji predavača, čas bez instruktora siv a učionica obojena.
 * 'belo' = raniji izgled: bela kartica, boja predavača samo na imenu. */
export const BOJE_KALENDARA_PODRAZUMEVANO: BojeKalendara = 'predavac';

export function parseBojeKalendara(v: string | null | undefined): BojeKalendara {
  return v === 'belo' || v === 'predavac' ? v : BOJE_KALENDARA_PODRAZUMEVANO;
}

/** Koliko boje predavača ima u pozadini termina i u okviru (ostalo je belo). Dovoljno jako da se 6 boja
 * jasno razlikuje, a imena dece i dalje lako čitaju. */
export const POZADINA_UDEO = 0.22;
export const OKVIR_UDEO = 0.55;

function uRgb(boja: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(boja.trim());
  if (!m) return null;
  const hex = m[1].length === 3 ? m[1].replace(/./g, (c) => c + c) : m[1];
  const n = parseInt(hex, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Boja pomešana sa belom – udeo 0..1 je koliko ostaje od boje (0.15 = vrlo svetlo, kao blagi hover). */
export function svetlaBoja(boja: string, udeo: number): string {
  const rgb = uRgb(boja);
  if (!rgb) return `color-mix(in srgb, ${boja} ${Math.round(udeo * 100)}%, white)`;
  const [r, g, b] = rgb.map((c) => Math.round(c * udeo + 255 * (1 - udeo)));
  return `rgb(${r} ${g} ${b})`;
}

/** Ista boja, samo dovoljno tamna da se tekst u njoj čita na svetloj pozadini (npr. žuta učionica). */
export function bojaZaTekst(boja: string): string {
  const rgb = uRgb(boja);
  if (!rgb) return boja;
  const svetlina = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
  if (svetlina <= 0.55) return boja;
  const [r, g, b] = rgb.map((c) => Math.round((c * 0.55) / svetlina));
  return `rgb(${r} ${g} ${b})`;
}
