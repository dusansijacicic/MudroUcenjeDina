'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { updateAppSetting } from '@/app/admin/actions';
import { BOJE_KALENDARA_KLJUC, OKVIR_UDEO, POZADINA_UDEO, svetlaBoja, type BojeKalendara } from '@/lib/kalendar-boje';

const PRIMER_PREDAVAC = '#7c3aed';
const PRIMER_UCIONICA = '#0ea5e9';

/** Mali primer kartica (termin sa predavačem + čas bez instruktora) za izabrani izgled. */
function Primer({ izgled }: { izgled: BojeKalendara }) {
  const uBoji = izgled === 'predavac';
  return (
    <div className="mt-2 grid gap-1.5 text-[11px] leading-tight">
      <div
        className={`overflow-hidden rounded-md border${uBoji ? '' : ' border-stone-200 bg-white'}`}
        style={uBoji ? { backgroundColor: svetlaBoja(PRIMER_PREDAVAC, POZADINA_UDEO), borderColor: svetlaBoja(PRIMER_PREDAVAC, OKVIR_UDEO) } : undefined}
      >
        <div className="flex justify-between gap-1 px-1.5 py-0.5">
          <span className="font-semibold" style={{ color: PRIMER_PREDAVAC }}>Ana P.</span>
          <span className={`rounded px-1${uBoji ? ' bg-white/70 text-stone-700' : ' bg-stone-100 text-stone-600'}`}>uč. 2</span>
        </div>
        <div className="px-1.5 py-0.5 font-semibold text-stone-900" style={uBoji ? { borderLeft: '3px solid #f59e0b' } : { backgroundColor: '#fef3c7', borderLeft: '3px solid #f59e0b' }}>
          Marko M.
        </div>
      </div>
      <div className={`overflow-hidden rounded-md border-2 border-dashed${uBoji ? ' border-stone-400 bg-stone-100' : ' border-amber-400 bg-white'}`}>
        <div className={`flex justify-between gap-1 px-1.5 py-0.5${uBoji ? ' bg-stone-200/70' : ' bg-amber-50'}`}>
          <span className={`font-semibold${uBoji ? ' text-stone-600' : ' text-amber-700'}`}>bez instruktora</span>
          <span
            className={`rounded px-1${uBoji ? ' bg-white font-bold' : ' bg-stone-100 text-stone-600'}`}
            style={uBoji ? { color: PRIMER_UCIONICA } : undefined}
          >
            uč. 3
          </span>
        </div>
        <div className="px-1.5 py-0.5 font-semibold text-stone-900" style={uBoji ? { borderLeft: '3px solid #3b82f6' } : { backgroundColor: '#dbeafe', borderLeft: '3px solid #3b82f6' }}>
          Jovana J.
        </div>
      </div>
    </div>
  );
}

const OPCIJE: { vrednost: BojeKalendara; naslov: string; opis: string }[] = [
  {
    vrednost: 'predavac',
    naslov: 'Po predavaču',
    opis: 'Pozadina termina je svetlija boja predavača. Čas bez instruktora je siv, a naziv učionice je u boji učionice.',
  },
  {
    vrednost: 'belo',
    naslov: 'Belo (kao ranije)',
    opis: 'Bela kartica, boja predavača samo na imenu; deca u redovima naizmeničnih boja.',
  },
];

export default function BojeKalendaraIzbor({ pocetna }: { pocetna: BojeKalendara }) {
  const router = useRouter();
  const [izabrano, setIzabrano] = useState<BojeKalendara>(pocetna);
  const [cuva, startCuvanje] = useTransition();

  const izaberi = (v: BojeKalendara) => {
    if (v === izabrano || cuva) return;
    const pre = izabrano;
    setIzabrano(v);
    startCuvanje(async () => {
      const res = await updateAppSetting(BOJE_KALENDARA_KLJUC, v);
      if (res.error) {
        setIzabrano(pre);
        toast.error(res.error);
        return;
      }
      toast.success('Boje na kalendaru su sačuvane.');
      router.refresh();
    });
  };

  return (
    <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Boje na kalendaru">
      {OPCIJE.map((o) => {
        const aktivna = izabrano === o.vrednost;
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
            <Primer izgled={o.vrednost} />
          </button>
        );
      })}
    </div>
  );
}
