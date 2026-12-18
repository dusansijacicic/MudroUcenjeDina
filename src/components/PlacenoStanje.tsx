import { DUPLA_OZNAKA_TEKST, PRENETO_TEKST, imaDupluOznaku, jePreneto, type Redni } from '@/lib/redni';

/**
 * Koji je ovo čas po redu u svom plaćenom paketu i koliko plaćenih ostaje posle njega.
 * redni = [x, y] (ili [x, y, 1] uz duplu oznaku) iz rpc redni_broj_casova – x = čas po redu u paketu,
 * y = veličina paketa (uvek do 6, migracija 063).
 */
export default function PlacenoStanje({ redni }: { redni: Redni }) {
  const [x, y] = redni;
  const dupla = (
    <>
      {imaDupluOznaku(redni) && (
        <span className="rounded bg-amber-400 px-2 py-0.5 text-xs font-bold text-amber-950" title={DUPLA_OZNAKA_TEKST}>
          ⚠ dupla oznaka plaćeno
        </span>
      )}
      {x <= y && jePreneto(redni) && (
        <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800" title={PRENETO_TEKST}>
          ↪ preneto sa otkazanog časa
        </span>
      )}
    </>
  );
  if (x > y) {
    return (
      <>
        {dupla}
        <span className="rounded bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">! Nije plaćeno – paket od {y} je potrošen</span>
      </>
    );
  }
  if (x === y) {
    return (
      <>
        {dupla}
        <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">{x}/{y} · poslednji plaćeni</span>
      </>
    );
  }
  return (
    <>
      {dupla}
      <span className="rounded bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700 tabular-nums">
        {x}/{y} plaćenih · preostalo još {y - x}
      </span>
    </>
  );
}
