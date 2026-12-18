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

/** Isto vreme kroz uzastopne dane (redom; dan bez termina je prazan niz): predavač koji tu ima čas i
 * sledećeg dana (pa i dalje) ide gore, da mu termini budu u istoj liniji iz dana u dan – kao da se
 * nadovezuju. Zatim ko je tu više dana, pa `ostalo` (težina iz Podešavanja, učionica). */
export function poredajUNizu<T extends { instructor_id: string }>(dani: T[][], ostalo: (a: T, b: T) => number): T[][] {
  const prisutni = dani.map((d) => new Set(d.map((t) => t.instructor_id)));
  const uNizu = new Map<string, number>();
  const dana = new Map<string, number>();
  prisutni.forEach((ovde, i) =>
    ovde.forEach((id) => {
      dana.set(id, (dana.get(id) ?? 0) + 1);
      if (i > 0 && prisutni[i - 1].has(id)) uNizu.set(id, (uNizu.get(id) ?? 0) + 1);
    })
  );
  const poredi = (a: T, b: T) =>
    (uNizu.get(b.instructor_id) ?? 0) - (uNizu.get(a.instructor_id) ?? 0) ||
    (dana.get(b.instructor_id) ?? 0) - (dana.get(a.instructor_id) ?? 0) ||
    ostalo(a, b);
  return dani.map((d) => [...d].sort(poredi));
}

/** Mesto u jednom vremenu jednog dana: termin, ili prazno mesto (prazno: true) visine termina `term` –
 * da termin ispod njega bude u istoj liniji kao isti predavač prethodnog dana. */
export type MestoUVremenu<T> = { term: T; prazno: boolean };

/** Kao poredajUNizu, ali predavač koji je bio i prethodnog dana UVEK ostaje u istom redu: ako je red iznad
 * njega tog dana prazan, tu ide prazno mesto (npr. pon: Dina; uto: Dina, Mirjana; sre: [prazno], Mirjana).
 * Novi predavači tog dana popunjavaju prvo prazne redove odozgo. */
export function rasporediUTrake<T extends { instructor_id: string }>(dani: T[][], ostalo: (a: T, b: T) => number): MestoUVremenu<T>[][] {
  const rezultat: MestoUVremenu<T>[][] = [];
  let juce = new Map<string, number>();
  poredajUNizu(dani, ostalo).forEach((dan, i) => {
    const trake: (T | undefined)[] = [];
    const danas = new Map<string, number>();
    const novi: T[] = [];
    for (const t of dan) {
      const red = juce.get(t.instructor_id);
      if (red !== undefined && !danas.has(t.instructor_id)) {
        trake[red] = t;
        danas.set(t.instructor_id, red);
      } else novi.push(t);
    }
    let slobodan = 0;
    for (const t of novi) {
      while (trake[slobodan] !== undefined) slobodan++;
      trake[slobodan] = t;
      if (!danas.has(t.instructor_id)) danas.set(t.instructor_id, slobodan);
    }
    const prethodni = rezultat[i - 1] ?? [];
    const mesta: MestoUVremenu<T>[] = [];
    for (let red = 0; red < trake.length; red++) {
      const t = trake[red];
      // Prazan red postoji samo ispod predavača koji nastavlja od juče – juče je taj red bio popunjen (ili
      // i sam prazan), pa prazno mesto dobija njegovu visinu.
      if (t) mesta.push({ term: t, prazno: false });
      else mesta.push({ term: prethodni[red]?.term ?? (trake.find(Boolean) as T), prazno: true });
    }
    rezultat.push(mesta);
    juce = danas;
  });
  return rezultat;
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
