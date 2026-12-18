/** Redosled termina u istom vremenu na admin kalendaru (Admin → Podešavanja). Važi za celu aplikaciju. */
export type RedosledTermina = 'predavac' | 'ucionica';

/** Ključevi u app_settings. */
export const REDOSLED_TERMINA_KLJUC = 'kalendar_redosled';
/** JSON niz id-jeva predavača – mesto u nizu je „težina“ (ko je gore, prikazuje se prvi). */
export const REDOSLED_PREDAVACA_KLJUC = 'kalendar_redosled_predavaca';

export const REDOSLED_TERMINA_PODRAZUMEVANO: RedosledTermina = 'predavac';

export function parseRedosledTermina(v: string | null | undefined): RedosledTermina {
  return v === 'predavac' || v === 'ucionica' ? v : REDOSLED_TERMINA_PODRAZUMEVANO;
}

function sacuvaniIdjevi(v: string | null | undefined): string[] {
  if (!v) return [];
  try {
    const niz: unknown = JSON.parse(v);
    return Array.isArray(niz) ? niz.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** Predavači po sačuvanom redosledu; oni kojih nema u njemu (npr. novi predavač) idu posle, abecedno po prezimenu. */
export function poredajPredavace<T extends { id: string; ime?: string | null; prezime?: string | null }>(
  instruktori: T[],
  sacuvano: string | null | undefined
): T[] {
  const mesto = new Map(sacuvaniIdjevi(sacuvano).map((id, i) => [id, i]));
  const abecedno = (a: T, b: T) =>
    `${a.prezime ?? ''} ${a.ime ?? ''}`.localeCompare(`${b.prezime ?? ''} ${b.ime ?? ''}`, 'sr-Latn-RS');
  return [...instruktori].sort((a, b) => {
    const ma = mesto.get(a.id);
    const mb = mesto.get(b.id);
    if (ma !== undefined && mb !== undefined) return ma - mb;
    if (ma !== undefined) return -1;
    if (mb !== undefined) return 1;
    return abecedno(a, b);
  });
}
