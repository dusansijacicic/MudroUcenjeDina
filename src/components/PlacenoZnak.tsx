/**
 * Znak plaćanja na kalendaru, umesto crvenih okvira i natpisa: crveni trougao sa „!“ = čas nije plaćen
 * (paket potrošen), zeleni krug sa „✓“ = plaćen. uUglu: u gornjem desnom uglu reda deteta (roditelj mora
 * imati position: relative i malo mesta desno); inače u redu teksta (npr. otkazan čas, gde su u uglu ✎ ✕).
 */
export default function PlacenoZnak({
  neplacen,
  uUglu = true,
  naslov,
  className = '',
}: {
  neplacen: boolean;
  uUglu?: boolean;
  naslov?: string;
  className?: string;
}) {
  const oznaka = naslov ?? (neplacen ? 'Nije plaćeno' : 'Plaćeno');
  return (
    <span
      role="img"
      aria-label={oznaka}
      className={`${uUglu ? 'pointer-events-none absolute right-0.5 top-0.5 leading-none' : 'inline-flex shrink-0 self-center leading-none'} ${className}`}
    >
      {neplacen ? (
        <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden focusable="false">
          <path d="M8 1.3 15.3 14.4H.7Z" fill="#dc2626" stroke="#fff" strokeWidth="1" strokeLinejoin="round" />
          <rect x="7.1" y="5.4" width="1.8" height="5" rx=".9" fill="#fff" />
          <circle cx="8" cy="12.2" r="1" fill="#fff" />
        </svg>
      ) : (
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden focusable="false">
          <circle cx="8" cy="8" r="7.2" fill="#16a34a" stroke="#fff" strokeWidth="1" />
          <path d="M4.7 8.3 7 10.5 11.3 5.8" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}
