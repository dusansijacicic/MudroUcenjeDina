'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';

export type KlijentOpcija = {
  id: string;
  ime: string;
  prezime: string;
  godiste?: number | null;
  datumTestiranja?: string | null;
};

function formatDatum(iso: string): string {
  const d = new Date(iso + 'T12:00:00');
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('sr-Latn-RS');
}

function kratkoIme(c: KlijentOpcija): string {
  return [c.ime, c.prezime].map((x) => (x ?? '').trim()).filter(Boolean).join(' ') || '—';
}

function opis(c: KlijentOpcija): string {
  const dodatak: string[] = [];
  if (c.godiste != null) dodatak.push(`(${c.godiste})`);
  if (c.datumTestiranja) dodatak.push(formatDatum(c.datumTestiranja));
  return dodatak.length > 0 ? `${kratkoIme(c)} ${dodatak.join(', ')}` : kratkoIme(c);
}

type Props = {
  clients: KlijentOpcija[];
  ariaLabel: string;
  className?: string;
} & (
  | { visestruko?: false; value: string; onChange: (id: string) => void }
  | { visestruko: true; value: string[]; onChange: (ids: string[]) => void }
);

/**
 * Izbor deteta (ili više dece) u jednom polju: kuca se ime, lista se otvara ispod samo dok se bira.
 * Za trake gde nema mesta za celu listu (npr. „Zakaži više časova“ u zamrznutoj traci kalendara).
 */
export default function KlijentIzborKompaktno(props: Props) {
  const { clients, ariaLabel, className = '' } = props;
  const [otvoren, setOtvoren] = useState(false);
  const [upit, setUpit] = useState('');
  const [aktivni, setAktivni] = useState(0);
  const korenRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listaId = useId();

  const izabrani = props.visestruko ? props.value : props.value ? [props.value] : [];

  const sortirani = useMemo(
    () => [...clients].sort((a, b) => kratkoIme(a).localeCompare(kratkoIme(b), 'sr-Latn-RS')),
    [clients]
  );
  const nadjeni = useMemo(() => {
    const q = upit.trim().toLowerCase();
    return q ? sortirani.filter((c) => kratkoIme(c).toLowerCase().includes(q)) : sortirani;
  }, [sortirani, upit]);

  // Klik bilo gde van polja i liste zatvara listu.
  useEffect(() => {
    if (!otvoren) return;
    const van = (e: PointerEvent) => {
      if (korenRef.current && !korenRef.current.contains(e.target as Node)) {
        setOtvoren(false);
        setUpit('');
      }
    };
    document.addEventListener('pointerdown', van);
    return () => document.removeEventListener('pointerdown', van);
  }, [otvoren]);

  const zatvori = () => {
    setOtvoren(false);
    setUpit('');
    inputRef.current?.blur();
  };

  const izaberi = (id: string) => {
    if (props.visestruko) {
      props.onChange(props.value.includes(id) ? props.value.filter((x) => x !== id) : [...props.value, id]);
    } else {
      props.onChange(id === props.value ? '' : id);
      zatvori();
    }
  };

  const prikaz = (() => {
    const imena = izabrani
      .map((id) => clients.find((c) => c.id === id))
      .filter((c): c is KlijentOpcija => !!c)
      .map((c) => (props.visestruko ? kratkoIme(c) : opis(c)));
    if (imena.length <= 2) return imena.join(', ');
    return `${imena.length} dece: ${imena.slice(0, 2).join(', ')}…`;
  })();

  const aktivniIndeks = Math.min(aktivni, Math.max(0, nadjeni.length - 1));

  return (
    <div ref={korenRef} className={`relative ${className}`}>
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={otvoren}
        aria-controls={listaId}
        aria-autocomplete="list"
        autoComplete="off"
        spellCheck={false}
        title={prikaz || undefined}
        value={otvoren ? upit : prikaz}
        placeholder={otvoren ? 'Kucaj ime…' : props.visestruko ? 'Deca (grupa)…' : 'Dete…'}
        onFocus={() => {
          setOtvoren(true);
          setUpit('');
          setAktivni(0);
        }}
        onChange={(e) => {
          setUpit(e.target.value);
          setOtvoren(true);
          setAktivni(0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOtvoren(true);
            setAktivni(Math.min(aktivniIndeks + 1, nadjeni.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setAktivni(Math.max(aktivniIndeks - 1, 0));
          } else if (e.key === 'Enter') {
            const c = nadjeni[aktivniIndeks];
            if (otvoren && c) {
              e.preventDefault();
              izaberi(c.id);
            }
          } else if (e.key === 'Escape') {
            zatvori();
          }
        }}
        className={`w-full truncate rounded-lg border py-1.5 pl-3 pr-7 text-sm text-stone-900 placeholder:text-stone-500 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
          izabrani.length > 0 && !otvoren ? 'border-amber-400 bg-amber-50 font-medium' : 'border-stone-300 bg-white'
        }`}
      />
      {izabrani.length > 0 && !otvoren ? (
        <button
          type="button"
          aria-label="Ukloni izbor"
          onClick={() => (props.visestruko ? props.onChange([]) : props.onChange(''))}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded px-1 text-xs leading-none text-stone-500 hover:text-red-600"
        >
          ✕
        </button>
      ) : (
        <span aria-hidden className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-stone-400">
          ▼
        </span>
      )}
      {otvoren && (
        <div
          id={listaId}
          role="listbox"
          aria-multiselectable={props.visestruko || undefined}
          className="absolute left-0 top-full z-50 mt-1 max-h-72 w-[min(22rem,calc(100vw-2rem))] overflow-y-auto overscroll-y-contain rounded-lg border border-stone-300 bg-white py-1 shadow-xl"
        >
          {props.visestruko && izabrani.length > 0 && (
            <div className="flex items-center justify-between border-b border-stone-100 px-3 pb-1.5 pt-0.5 text-xs text-stone-600">
              <span>Izabrano: {izabrani.length}</span>
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => props.onChange([])}
                className="font-medium text-stone-500 hover:text-red-600"
              >
                Skini sve
              </button>
            </div>
          )}
          {nadjeni.length === 0 ? (
            <p className="px-3 py-3 text-center text-sm text-stone-500">
              {clients.length === 0 ? 'Nema klijenata.' : 'Nema rezultata.'}
            </p>
          ) : (
            nadjeni.map((c, i) => {
              const izabran = izabrani.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  role="option"
                  aria-selected={izabran}
                  // Fokus ostaje u polju (lista se ne zatvara pre klika).
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => izaberi(c.id)}
                  onMouseEnter={() => setAktivni(i)}
                  className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm ${i === aktivniIndeks ? 'bg-stone-100' : ''} ${
                    izabran ? 'font-semibold text-amber-900' : 'text-stone-900'
                  }`}
                >
                  {props.visestruko && (
                    <span
                      aria-hidden
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[11px] leading-none ${
                        izabran ? 'border-amber-600 bg-amber-600 text-white' : 'border-stone-400 bg-white'
                      }`}
                    >
                      {izabran ? '✓' : ''}
                    </span>
                  )}
                  <span className="min-w-0 truncate">{opis(c)}</span>
                  {!props.visestruko && izabran && <span className="ml-auto text-amber-700">✓</span>}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
