'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { updateAppSetting } from '@/app/admin/actions';
import { REDOSLED_PREDAVACA_KLJUC, REDOSLED_TERMINA_KLJUC, type RedosledTermina } from '@/lib/kalendar-redosled';

type Predavac = { id: string; ime: string; prezime: string; color: string | null };

const OPCIJE: { vrednost: RedosledTermina; naslov: string; opis: string }[] = [
  { vrednost: 'predavac', naslov: 'Po predavaču', opis: 'Predavači uvek istim redom – redosled se podešava ispod.' },
  { vrednost: 'ucionica', naslov: 'Po učionici', opis: 'Učionice abecedno (npr. 1-Buzan pa 2-Sperry), kao ranije.' },
];

/** Admin → Podešavanja: redosled termina u istom vremenu + redosled („težina“) predavača. */
export default function RedosledTerminaIzbor({
  pocetniRedosled,
  pocetniPredavaci,
}: {
  pocetniRedosled: RedosledTermina;
  /** Aktivni predavači, već poređani po sačuvanom redosledu. */
  pocetniPredavaci: Predavac[];
}) {
  const router = useRouter();
  const [redosled, setRedosled] = useState<RedosledTermina>(pocetniRedosled);
  const [predavaci, setPredavaci] = useState<Predavac[]>(pocetniPredavaci);
  const [cuva, startCuvanje] = useTransition();

  const sacuvaj = (kljuc: string, vrednost: string, vrati: () => void, poruka: string) => {
    startCuvanje(async () => {
      const res = await updateAppSetting(kljuc, vrednost);
      if (res.error) {
        vrati();
        toast.error(res.error);
        return;
      }
      toast.success(poruka, { id: 'redosled-termina' });
      router.refresh();
    });
  };

  const izaberi = (v: RedosledTermina) => {
    if (v === redosled || cuva) return;
    const pre = redosled;
    setRedosled(v);
    sacuvaj(REDOSLED_TERMINA_KLJUC, v, () => setRedosled(pre), 'Redosled termina je sačuvan.');
  };

  const pomeri = (i: number, smer: -1 | 1) => {
    const j = i + smer;
    if (cuva || j < 0 || j >= predavaci.length) return;
    const pre = predavaci;
    const novo = [...predavaci];
    [novo[i], novo[j]] = [novo[j], novo[i]];
    setPredavaci(novo);
    sacuvaj(REDOSLED_PREDAVACA_KLJUC, JSON.stringify(novo.map((p) => p.id)), () => setPredavaci(pre), 'Redosled predavača je sačuvan.');
  };

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Redosled termina u istom vremenu">
        {OPCIJE.map((o) => {
          const aktivna = redosled === o.vrednost;
          return (
            <button
              key={o.vrednost}
              type="button"
              role="radio"
              aria-checked={aktivna}
              disabled={cuva}
              onClick={() => izaberi(o.vrednost)}
              className={`rounded-lg border-2 p-3 text-left transition-colors disabled:opacity-60 ${
                aktivna ? 'border-amber-500 bg-amber-50' : 'border-stone-200 bg-white hover:border-stone-400'
              }`}
            >
              <span className="flex items-center gap-2 text-sm font-semibold text-stone-800">
                <span className={`inline-block h-3.5 w-3.5 rounded-full border-2 ${aktivna ? 'border-amber-600 bg-amber-500' : 'border-stone-400'}`} />
                {o.naslov}
              </span>
              <span className="mt-1 block text-xs text-stone-500">{o.opis}</span>
            </button>
          );
        })}
      </div>

      {redosled === 'predavac' && (
        <div className="mt-4">
          <p className="text-sm font-medium text-stone-700">Redosled predavača (prvi je gore/levo u svakom vremenu)</p>
          {predavaci.length === 0 ? (
            <p className="mt-2 text-sm text-stone-500">Nema aktivnih predavača.</p>
          ) : (
            <ol className="mt-2 divide-y divide-stone-100 rounded-lg border border-stone-200">
              {predavaci.map((p, i) => (
                <li key={p.id} className="flex items-center gap-2 px-3 py-1.5 text-sm">
                  <span className="w-5 text-right tabular-nums text-stone-400">{i + 1}.</span>
                  <span className="inline-block h-4 w-4 shrink-0 rounded border border-stone-300" style={{ backgroundColor: p.color ?? '#0d9488' }} />
                  <span className="min-w-0 flex-1 truncate text-stone-800">
                    {p.ime} {p.prezime}
                  </span>
                  <button
                    type="button"
                    onClick={() => pomeri(i, -1)}
                    disabled={cuva || i === 0}
                    aria-label={`Pomeri ${p.ime} ${p.prezime} gore`}
                    className="rounded border border-stone-300 px-2 py-0.5 text-stone-700 hover:bg-stone-100 disabled:opacity-30"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => pomeri(i, 1)}
                    disabled={cuva || i === predavaci.length - 1}
                    aria-label={`Pomeri ${p.ime} ${p.prezime} dole`}
                    className="rounded border border-stone-300 px-2 py-0.5 text-stone-700 hover:bg-stone-100 disabled:opacity-30"
                  >
                    ↓
                  </button>
                </li>
              ))}
            </ol>
          )}
          <p className="mt-1 text-xs text-stone-500">Novi predavač ide na kraj liste dok ga ne pomerite. Svaki klik odmah čuva.</p>
        </div>
      )}
    </div>
  );
}
