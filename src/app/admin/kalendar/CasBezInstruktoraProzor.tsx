'use client';

import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';

export type CasBezInstruktoraInfo = {
  id: string;
  clientId: string | null;
  ime: string;
  /** Npr. „pon 15.12. 14:45“. */
  kada: string;
  vrsta: string | null;
  ucionica: string | null;
  napomena: string | null;
  /** Opis plaćanja (x/6, nije plaćeno…) ili null. */
  placanje: string | null;
};

/**
 * Prozorčić za čas bez instruktora (klik na isprekidanu karticu kad nijedan mod nije uključen): detalji
 * časa i dugmad – Dodeli instruktora, Profil deteta, Obriši. Takav čas nema svoju stranicu (to je
 * zahtev na čekanju), pa se sve radi ovde.
 */
export default function CasBezInstruktoraProzor({
  cas,
  instruktori,
  onClose,
  onDodeli,
  onObrisi,
}: {
  cas: CasBezInstruktoraInfo;
  instruktori: { id: string; ime: string; prezime: string }[];
  onClose: () => void;
  /** Vraća poruku greške ili null kad je uspelo. */
  onDodeli: (instructorId: string, izuzetak: boolean) => Promise<string | null>;
  onObrisi: () => Promise<string | null>;
}) {
  const naslovId = useId();
  const [instruktor, setInstruktor] = useState('');
  const [izuzetak, setIzuzetak] = useState(false);
  const [radi, setRadi] = useState<'dodeli' | 'obrisi' | null>(null);
  const [greska, setGreska] = useState<string | null>(null);

  useEffect(() => {
    const naTaster = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !radi) onClose();
    };
    document.addEventListener('keydown', naTaster);
    return () => document.removeEventListener('keydown', naTaster);
  }, [onClose, radi]);

  const dodeli = async () => {
    if (!instruktor || radi) return;
    setRadi('dodeli');
    setGreska(null);
    const g = await onDodeli(instruktor, izuzetak);
    setRadi(null);
    if (g) setGreska(g);
    else onClose();
  };

  const obrisi = async () => {
    if (radi) return;
    if (!confirm(`Trajno obrisati čas bez instruktora (${cas.ime}, ${cas.kada})? Ništa neće ostati na kalendaru.`)) return;
    setRadi('obrisi');
    setGreska(null);
    const g = await onObrisi();
    setRadi(null);
    if (g) setGreska(g);
    else onClose();
  };

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div
      role="presentation"
      className="fixed inset-0 z-[1100] flex items-end justify-center bg-stone-900/40 p-4 sm:items-center"
      onClick={(e) => {
        e.stopPropagation();
        if (!radi) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={naslovId}
        className="w-full max-w-md rounded-2xl bg-white p-5 text-left text-stone-800 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id={naslovId} className="text-base font-semibold text-stone-900">
              Čas bez instruktora
            </h2>
            <p className="mt-0.5 text-sm text-stone-600">
              <strong className="text-stone-800">{cas.ime}</strong> · {cas.kada}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={!!radi}
            aria-label="Zatvori"
            className="rounded-md px-2 py-1 text-lg leading-none text-stone-500 hover:bg-stone-100 hover:text-stone-800 disabled:opacity-40"
          >
            ✕
          </button>
        </div>

        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-xl bg-amber-50 px-3 py-2.5 text-sm">
          <dt className="text-stone-500">Vrsta</dt>
          <dd className="font-medium">{cas.vrsta ?? 'bez vrste'}</dd>
          <dt className="text-stone-500">Učionica</dt>
          <dd className="font-medium">{cas.ucionica ?? 'bez učionice'}</dd>
          {cas.placanje && (
            <>
              <dt className="text-stone-500">Plaćanje</dt>
              <dd className="whitespace-pre-wrap font-medium">{cas.placanje}</dd>
            </>
          )}
          {cas.napomena && (
            <>
              <dt className="text-stone-500">Napomena</dt>
              <dd className="whitespace-pre-wrap">{cas.napomena}</dd>
            </>
          )}
        </dl>

        <div className="mt-4">
          <label htmlFor={`${naslovId}-instr`} className="block text-sm font-medium text-stone-700">
            Dodeli instruktora
          </label>
          <div className="mt-1 flex gap-2">
            <select
              id={`${naslovId}-instr`}
              value={instruktor}
              onChange={(e) => setInstruktor(e.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-2 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-300"
            >
              <option value="">— izaberite instruktora —</option>
              {instruktori.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.ime} {i.prezime}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={dodeli}
              disabled={!instruktor || !!radi}
              className="shrink-0 rounded-lg bg-amber-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-amber-700 disabled:opacity-50"
            >
              {radi === 'dodeli' ? 'Dodeljujem…' : 'Dodeli'}
            </button>
          </div>
          <label className="mt-1.5 flex cursor-pointer items-center gap-2 text-xs text-stone-600">
            <input type="checkbox" checked={izuzetak} onChange={(e) => setIzuzetak(e.target.checked)} className="h-4 w-4 accent-violet-600" />
            Izuzetak: dupliranje predavača (instruktor u tom bloku već ima čas)
          </label>
        </div>

        {greska && (
          <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
            {greska}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-stone-100 pt-4">
          {cas.clientId && (
            <Link
              href={`/admin/klijenti/${cas.clientId}`}
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-800 hover:bg-stone-50"
            >
              Profil deteta →
            </Link>
          )}
          <button
            type="button"
            onClick={obrisi}
            disabled={!!radi}
            className="ml-auto rounded-lg px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            {radi === 'obrisi' ? 'Brišem…' : 'Obriši čas'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
