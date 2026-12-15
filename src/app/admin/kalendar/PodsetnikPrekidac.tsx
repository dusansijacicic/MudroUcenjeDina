'use client';

import { createContext, useContext } from 'react';

/**
 * Kvačica u zaglavlju kalendara („Kalendar (svi instruktori)“): da li se prikazuje žuta traka sa datumima
 * časova bez instruktora/učionice. Zaglavlje pravi server (page.tsx), a stanje drži AdminCalendarView –
 * povezani su ovim kontekstom (AdminCalendarView ga daje oko zaglavlja).
 */
export const PodsetnikKontekst = createContext<{ prikazan: boolean; broj: number; promeni: () => void } | null>(null);

export default function PodsetnikPrekidac() {
  const ctx = useContext(PodsetnikKontekst);
  if (!ctx) return null;
  const { prikazan, broj, promeni } = ctx;
  return (
    <label
      className={`inline-flex cursor-pointer select-none items-center gap-1.5 rounded-lg border px-2.5 py-1 text-sm ${
        broj > 0 ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-stone-200 bg-white text-stone-500'
      }`}
      title="Žuta traka sa datumima časova bez instruktora/učionice (pamti se za ovaj uređaj)"
    >
      <input type="checkbox" checked={prikazan} onChange={promeni} className="h-4 w-4 accent-amber-600" />
      Prikaži časove bez instruktora
      <span
        className={`rounded-full px-1.5 text-xs font-semibold tabular-nums ${broj > 0 ? 'bg-amber-200 text-amber-900' : 'bg-stone-100 text-stone-500'}`}
      >
        {broj}
      </span>
    </label>
  );
}
