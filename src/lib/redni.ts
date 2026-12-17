/**
 * „x/y“ plaćenog časa iz rpc redni_broj_casova / redni_broj_casova_klijenta: [x, y] ili [x, y, 1].
 *  x = koji je čas po redu u svom paketu (x > y = nije plaćeno – paket je potrošen),
 *  y = veličina paketa (6, ili 1 za „samo ovaj čas“) – od migracije 063 nikad zbir više paketa,
 *  1 = na ovom času je zanemarena dupla oznaka „plaćeno“ (pala je na već plaćen čas – ne produžava plaćanje).
 */
export type Redni = [number, number] | [number, number, number];

export function nijePlacen(redni: Redni | null | undefined): boolean {
  return !!redni && redni[0] > redni[1];
}

/** Na ovom času je zanemarena dupla oznaka „plaćeno“ – upozorenje da se proveri i ukloni. */
export function imaDupluOznaku(redni: Redni | null | undefined): boolean {
  return !!redni && redni.length > 2 && redni[2] === 1;
}

/** Poruka uz duplu oznaku (oblačić, profil). */
export const DUPLA_OZNAKA_TEKST =
  'Na ovom času je dva puta označeno „plaćeno“ (ili je čas već bio plaćen). Druga oznaka je zanemarena – ne produžava plaćanje. Novih 6 može tek od prvog časa posle 6. plaćenog. Uklonite suvišnu oznaku (mod Označi plaćeno ili profil deteta).';

/** Poruka kad nova oznaka „plaćeno“ nije upisana jer je od tog časa već plaćeno (postaviPlacenePakete → odbijeno). */
export function porukaOdbijenoPlaceno(broj: number): string {
  return `${broj === 1 ? 'Oznaka „plaćeno“ nije dodata' : `${broj} oznake „plaćeno“ nisu dodate`} – od tog časa je već plaćeno. Novih 6 može tek od prvog časa posle 6. plaćenog.`;
}
