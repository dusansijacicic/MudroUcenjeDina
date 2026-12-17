'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { postaviPlacenePakete } from '@/app/admin/actions';
import { porukaOdbijenoPlaceno } from '@/lib/redni';

/**
 * „Označi narednih 6 kao plaćeno“ od izabranog časa – isto što i mod Označi plaćeno na kalendaru, bez
 * traženja tog časa. Uz to „samo ovaj čas“. Klik ne otvara termin ispod (zaustavlja se).
 * malo: sitna dugmad „💰 6 od ovde“ / „samo ovaj“ – na svakom neplaćenom času profila (i održanom).
 */
export default function OznaciPlacenoDugme({
  clientId,
  termTypeId,
  datum,
  slot,
  opis,
  kompaktno = false,
  malo = false,
}: {
  clientId: string;
  termTypeId: string | null;
  datum: string;
  slot: number;
  /** Npr. „pon 24.11. 14:45“ – za potvrdu. */
  opis: string;
  kompaktno?: boolean;
  malo?: boolean;
}) {
  const router = useRouter();
  const [radi, setRadi] = useState(false);

  const oznaci = async (e: React.MouseEvent, brojCasova: number) => {
    e.preventDefault();
    e.stopPropagation();
    const tekst = brojCasova === 1 ? `Označiti samo čas ${opis} kao plaćen?` : `Označiti ${brojCasova} časova kao plaćene, počev od časa ${opis}?`;
    if (!confirm(tekst)) return;
    setRadi(true);
    const res = await postaviPlacenePakete([{ clientId, termTypeId, date: datum, slotIndex: slot, brojCasova }], []);
    setRadi(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    if (res.odbijeno?.length) {
      toast.error(porukaOdbijenoPlaceno(res.odbijeno.length), { duration: 7000 });
      router.refresh();
      return;
    }
    toast.success(res.dodato ? (brojCasova === 1 ? 'Plaćen je taj čas.' : `Plaćeno ${brojCasova} časova od ${opis}.`) : 'Od tog časa oznaka „plaćeno“ već postoji.');
    router.refresh();
  };

  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 ${kompaktno ? '' : 'mt-2'}`}>
      <button
        type="button"
        onClick={(e) => oznaci(e, 6)}
        disabled={radi}
        className={`rounded-lg bg-emerald-600 font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50 ${
          malo ? 'px-2 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
        }`}
      >
        {radi ? 'Upisujem…' : malo ? '💰 6 od ovde' : '💰 Označi narednih 6 kao plaćeno'}
      </button>
      <button
        type="button"
        onClick={(e) => oznaci(e, 1)}
        disabled={radi}
        className={`rounded-lg border border-emerald-300 bg-white font-medium text-emerald-800 hover:bg-emerald-50 disabled:opacity-50 ${
          malo ? 'px-1.5 py-1 text-[11px]' : 'px-2 py-1.5 text-xs'
        }`}
      >
        {malo ? 'samo ovaj' : 'samo ovaj čas'}
      </button>
    </span>
  );
}
