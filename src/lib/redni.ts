/**
 * „x/y“ plaćenog časa iz rpc redni_broj_casova / redni_broj_casova_klijenta: [x, y] ili [x, y, z].
 *  x = koji je čas po redu u svom paketu (x > y = nije plaćeno – paket je potrošen),
 *  y = veličina paketa (6, ili 1 za „samo ovaj čas“) – od migracije 063 nikad zbir više paketa,
 *  z = zbir oznaka: 1 = na ovom času je zanemarena dupla oznaka „plaćeno“ (063), 2 = plaćanje je preneto
 *      sa ranijeg časa – npr. „samo ovaj čas“ sa otkazanog časa (064).
 */
export type Redni = [number, number] | [number, number, number];

export function nijePlacen(redni: Redni | null | undefined): boolean {
  return !!redni && redni[0] > redni[1];
}

/** Na ovom času je zanemarena dupla oznaka „plaćeno“ – upozorenje da se proveri i ukloni. */
export function imaDupluOznaku(redni: Redni | null | undefined): boolean {
  return !!redni && redni.length > 2 && ((redni[2] ?? 0) & 1) === 1;
}

/** Plaćanje ovog časa je preneto sa ranijeg časa (otkazan ili pomeren) – ovaj čas je već plaćen. */
export function jePreneto(redni: Redni | null | undefined): boolean {
  return !!redni && redni.length > 2 && ((redni[2] ?? 0) & 2) === 2;
}

/** Poruka uz preneto plaćanje (oblačić, profil). */
export const PRENETO_TEKST =
  'Plaćanje je preneto: oznaka „plaćeno“ je bila na ranijem času deteta koji je otkazan ili pomeren (ili ga je zauzelo ranije preneto plaćanje), pa važi od ovog časa. Ovaj čas je već plaćen.';

/** Poruka uz duplu oznaku (oblačić, profil). */
export const DUPLA_OZNAKA_TEKST =
  'Na ovom času je dva puta označeno „plaćeno“ (ili je čas već bio plaćen). Druga oznaka je zanemarena – ne produžava plaćanje. Novih 6 može tek od prvog časa posle 6. plaćenog. Uklonite suvišnu oznaku (mod Označi plaćeno ili profil deteta).';

/** Poruka kad nova oznaka „plaćeno“ nije upisana jer je od tog časa već plaćeno (postaviPlacenePakete → odbijeno). */
export function porukaOdbijenoPlaceno(broj: number): string {
  return `${broj === 1 ? 'Oznaka „plaćeno“ nije dodata' : `${broj} oznake „plaćeno“ nisu dodate`} – od tog časa je već plaćeno. Novih 6 može tek od prvog časa posle 6. plaćenog.`;
}
