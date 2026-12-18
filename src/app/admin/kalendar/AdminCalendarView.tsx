'use client';

import { DUPLA_OZNAKA_TEKST, PRENETO_TEKST, imaDupluOznaku, jePreneto, porukaOdbijenoPlaceno, type Redni } from '@/lib/redni';
import { createContext, useContext, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useKalendarRealtime } from '@/lib/use-kalendar-realtime';
import CalendarProgress from '@/components/CalendarProgress';
import { unavailableCalendarStarts } from '@/lib/calendar-availability';
import toast from 'react-hot-toast';
import { TIME_SLOTS, AUTO_SPILLOVER_NAPOMENA, slotsNeeded } from '@/lib/constants';
import Link from 'next/link';
import {
  moveTermAsAdmin,
  swapTermsAsAdmin,
  copyTermToSlotsAsAdmin,
  deleteTermsAsAdmin,
  deleteOtkazaniTermin,
  createBulkZahteviAsAdmin,
  createBulkTermsAsAdmin,
  assignInstructorToTermsAsAdmin,
  assignClassroomToTermsAsAdmin,
  assignInstructorToZahteviAsAdmin,
  assignClassroomToZahteviAsAdmin,
  assignTermTypeToTermsAsAdmin,
  assignTermTypeToZahteviAsAdmin,
  blockSlotsAsAdmin,
  unblockSlotAsAdmin,
  postaviPlacenePakete,
  vratiBezInstruktoraAsAdmin,
  otkaziCasoveAsAdmin,
  postaviPlacenoTestiranjaAsAdmin,
  postaviPlacenoOtkazanihAsAdmin,
  sakrijPodsetnikBezInstruktoraAsAdmin,
  postaviNapomenuAsAdmin,
  type BlokiranTermin,
  type PlaceniPaket,
} from '@/app/admin/actions';
import { moveZahtevAsAdmin, copyZahtevToSlotsAsAdmin, swapSaZahtevomAsAdmin } from './zahtevi-actions';
import KlijentIzborKompaktno from '@/components/KlijentIzborKompaktno';
import { PodsetnikKontekst } from './PodsetnikPrekidac';
import StickyBar from '@/components/StickyBar';
import KalendarVeza from '@/components/KalendarVeza';
import Oblacic, { OblacicDugme, OblacicRed } from '@/components/Oblacic';
import BrzoPlacenoDugme from './BrzoPlacenoDugme';
import UrediOtkazanCas from '@/components/UrediOtkazanCas';
import CasBezInstruktoraProzor from './CasBezInstruktoraProzor';
import ZumKalendara from '@/components/ZumKalendara';
import PlacenoZnak from '@/components/PlacenoZnak';
import useStickyThead from '@/components/useStickyThead';
import { REDOSLED_TERMINA_PODRAZUMEVANO, rasporediUTrake, type MestoUVremenu, type RedosledTermina } from '@/lib/kalendar-redosled';
import { BOJE_KALENDARA_PODRAZUMEVANO, OKVIR_UDEO, POZADINA_UDEO, bojaZaTekst, svetlaBoja, type BojeKalendara } from '@/lib/kalendar-boje';
import { NAREDNIH_NEDELJA_COOKIE, NAREDNIH_NEDELJA_DEFAULT, NAREDNIH_NEDELJA_MAX, PODSETNIK_COOKIE, nazivNedelje } from '@/lib/kalendar-nedelje';

const DAY_NAMES = ['Pon', 'Uto', 'Sre', 'Čet', 'Pet', 'Sub', 'Ned'];

export type OtkazaniTerminCalendar = {
  id: string;
  client_ime: string;
  client_prezime?: string | null;
  instructor_ime?: string | null;
  instructor_prezime?: string | null;
  term_date: string;
  slot_index: number;
  term_type_naziv?: string | null;
  placeno: boolean;
  /** Zašto je čas otkazan (migracija 059). */
  razlog?: string | null;
  /** [x, y] – naplaćen otkazan čas se računa u plaćene časove deteta (059); null ako se ne broji. */
  redni?: Redni | null;
};

/** Zahtev (zahtevi_za_cas) na čekanju, bez instruktora – prikazan na kalendaru samo informativno
 * ("Više termina" mod ih pravi umesto pravih termina); preuzima ih predavač na Dashboard → Zahtevi. */
export type PendingZahtevCalendar = {
  id: string;
  date: string;
  slot_index: number;
  client_ime: string;
  client_prezime?: string | null;
  term_type_naziv?: string | null;
  classroom_naziv?: string | null;
  /** Boja učionice (Admin → Učionice) – naziv učionice na času bez instruktora je u toj boji. */
  classroom_boja?: string | null;
  client_id?: string | null;
  term_type_id?: string | null;
  /** [x, y] – i čas zakazan bez instruktora ima svoj redni broj od plaćenih (migracija 047). */
  redni?: Redni | null;
  /** Napomena (migracija 060) – na kalendaru samo u oblačiću. */
  napomena?: string | null;
};

/** Duži čas bez instruktora (npr. 55 min) zauzima i sledeće vreme – prikazuje se kao nastavak, isto
 * kao kod pravog termina (tamo ga pravi baza tek kad čas dobije instruktora). */
type ZahtevNastavak = { key: string; zahtevId: string; ime: string; trajanje: number; zahtev: PendingZahtevCalendar };

/** Stavka izabrana u modovima Swap/Copy/Premesti – pravi termin ili čas bez instruktora (zahtev). */
type IzabranaStavka = { vrsta: 'termin' | 'zahtev'; id: string; label: string; testiranje?: boolean };

function zahtevLabel(z: PendingZahtevCalendar): string {
  return `${formatShortDate(z.date)} ${TIME_SLOTS[z.slot_index] ?? ''} · ${z.client_ime}${z.client_prezime ? ` ${z.client_prezime}` : ''} · čeka predavača`;
}

export type PotentialClientCalendar = {
  id: string;
  ime: string;
  prezime?: string | null;
  ime_roditelja?: string | null;
  mobilni_roditelja?: string | null;
  status: string;
  /** Testiranje plaćeno (migracija 054). */
  placeno?: boolean | null;
};

export type AdminTerm = {
  id: string;
  instructor_id: string;
  date: string;
  slot_index: number;
  classroom?: { id: string; naziv: string; color?: string | null } | null;
  instructor?: { id: string; ime: string; prezime: string; color?: string | null } | null;
  term_category?: { id: string; naziv: string; is_testing: boolean } | null;
  predavanja?: Array<{
    id: string;
    client_id?: string;
    term_type_id?: string | null;
    client?: { id: string; ime: string; prezime: string } | null;
    term_type?: { naziv: string } | { naziv: string }[] | null;
    /** [x, y] – x-ti čas deteta te vrste od y plaćenih (migracija 047); null ako nije poznato. */
    redni?: Redni | null;
  }>;
  potential_clients?: PotentialClientCalendar[];
  /** Napomena termina – koristi se i za prepoznavanje automatski kreiranog "dvočas" bloka. */
  napomena?: string | null;
  /** Ako je setovan, ovo je nastavak (ručni ili automatski blok) roditeljskog termina. */
  nastavak_of_term_id?: string | null;
  /** Izuzetak „dupliranje predavača“ (062): predavač u ovom bloku ima još jedan čas. */
  dozvoli_preklapanje?: boolean;
};

/** Automatski kreiran "blokirajući" termin za dvočas – prazan, samo zauzima sledeći slot. */
function isAutoSpillover(term: AdminTerm): boolean {
  return !!term.nastavak_of_term_id && term.napomena === AUTO_SPILLOVER_NAPOMENA && (term.predavanja ?? []).length === 0;
}

/** Kontekst za "Swap"/"Copy"/"Delete" mod i akcije nad otkazanim terminima – prosleđen direktno od
 * AdminCalendarView do AdminCellContent, bez prljanja potpisa AdminWeekView/AdminDayView koji ovo
 * stanje ne koriste, samo ga prenose dalje. */
type SwapContextValue = {
  swapMode: boolean;
  isSelected: (termId: string) => 'first' | 'second' | null;
  onSelectTerm: (term: AdminTerm) => void;
  onDeleteOtkazani: (id: string) => void;
  /** Klik na otkazan čas (bez aktivnog moda): prozor za naknadnu naplatu i razlog/komentar. */
  onUrediOtkazan: (ot: OtkazaniTerminCalendar) => void;
  /** Klik na čas bez instruktora kad nijedan mod nije uključen – prozorčić sa detaljima i dugmadima. */
  onOtvoriZahtev: (z: PendingZahtevCalendar) => void;
  copyMode: boolean;
  copySourceId: string | null;
  onSelectCopySource: (term: AdminTerm) => void;
  isCopyTargetSelected: (date: string, slot: number) => boolean;
  onToggleCopyTarget: (date: string, slot: number) => void;
  deleteMode: boolean;
  isMarkedForDelete: (termId: string) => boolean;
  onToggleDeleteSelect: (termId: string) => void;
  isOtkazaniMarkedForDelete: (id: string) => boolean;
  onToggleOtkazaniDeleteSelect: (id: string) => void;
  isZahtevMarkedForDelete: (zahtevId: string) => boolean;
  onToggleZahtevDeleteSelect: (zahtevId: string) => void;
  bulkMode: boolean;
  isBulkSelected: (date: string, slot: number) => boolean;
  onToggleBulkSlot: (date: string, slot: number) => void;
  /** Instruktor izabran u "Zakaži više časova" ('' = bez) – vremena kada on ne radi se ne mogu izabrati. */
  bulkInstructorId: string;
  isBulkUnavailable: (date: string, slot: number) => boolean;
  blockMode: boolean;
  isBlockSelected: (date: string, slot: number) => boolean;
  onToggleBlockSlot: (date: string, slot: number) => void;
  getBlocked: (date: string, slot: number) => BlokiranTermin | undefined;
  /** Blokade samo za pojedine instruktore u ovom slotu (ostali mogu da rade). */
  getInstructorBlocks: (date: string, slot: number) => BlokiranTermin[];
  onUnblock: (id: string) => void;
  assignMode: boolean;
  isMarkedForAssign: (termId: string) => boolean;
  onToggleAssignSelect: (termId: string) => void;
  isZahtevMarkedForAssign: (zahtevId: string) => boolean;
  onToggleAssignZahtevSelect: (zahtevId: string) => void;
  /** Sve učionice (za "Zakaži više časova" – da svaki slot pokaže koje su još slobodne u njemu). */
  classroomsList: { id: string; naziv: string }[];
  /** Mod „Označi plaćeno“: klik na dete = plaćeno od tog časa (taj + 5 sledećih te vrste, ili samo taj čas). */
  paidMode: boolean;
  /** Čekirano „samo ovaj čas“ – nove oznake pokrivaju jedan čas umesto paketa od 6. */
  paidSamoJedan: boolean;
  /** Koliko časova pokriva postojeća oznaka (id iz getPaketStart). */
  getPaketBroj: (paketId: string) => number | undefined;
  paidSelectionState: (key: string) => 'dodaj' | 'ukloni' | null;
  onTogglePaid: (pick: PaidPick) => void;
  /** Klik na ceo termin (ili njegov nastavak): bira svu decu u njemu; ako su sva već izabrana – poništava. */
  onTogglePaidMany: (picks: PaidPick[]) => void;
  /** Id oznake plaćanja koja počinje baš na ovom času deteta te vrste. */
  getPaketStart: (clientId: string | null | undefined, termTypeId: string | null | undefined, date: string, slot: number) => string | undefined;
  /** Mod „Otkaži“: klik na dete (ili zahtev) ga označi za otkazivanje; ključ "p:id" ili "z:id". */
  cancelMode: boolean;
  isCancelSelected: (key: string) => boolean;
  onToggleCancel: (key: string, label: string) => void;
  /** Mod „Premesti“ (tablet, umesto prevlačenja): izabere se termin, pa novo mesto. */
  moveMode: boolean;
  moveSourceId: string | null;
  onSelectMoveSource: (term: AdminTerm) => void;
  isMoveTarget: (date: string, slot: number) => boolean;
  onSelectMoveTarget: (date: string, slot: number) => void;
  /** Časovi bez instruktora (zahtevi) u Swap/Copy/Premesti – isto kao pravi termini. */
  isZahtevSwapSelected: (zahtevId: string) => boolean;
  onSelectZahtevSwap: (z: PendingZahtevCalendar) => void;
  copySourceZahtevId: string | null;
  onSelectCopySourceZahtev: (z: PendingZahtevCalendar) => void;
  moveSourceZahtevId: string | null;
  onSelectMoveSourceZahtev: (z: PendingZahtevCalendar) => void;
  /** Nastavci dužih časova bez instruktora koji padaju u ovo vreme. */
  getZahtevNastavci: (date: string, slot: number) => ZahtevNastavak[];
  /** Termin po id-u – klik na „Nastavak dužeg časa“ u modu bira sam čas. */
  getTermById: (id: string) => AdminTerm | undefined;
};
const BEZ_NASTAVAKA: ZahtevNastavak[] = [];
const SwapContext = createContext<SwapContextValue>({
  swapMode: false,
  isSelected: () => null,
  onSelectTerm: () => {},
  onDeleteOtkazani: () => {},
  onUrediOtkazan: () => {},
  onOtvoriZahtev: () => {},
  copyMode: false,
  copySourceId: null,
  onSelectCopySource: () => {},
  isCopyTargetSelected: () => false,
  onToggleCopyTarget: () => {},
  deleteMode: false,
  isMarkedForDelete: () => false,
  onToggleDeleteSelect: () => {},
  isOtkazaniMarkedForDelete: () => false,
  onToggleOtkazaniDeleteSelect: () => {},
  isZahtevMarkedForDelete: () => false,
  onToggleZahtevDeleteSelect: () => {},
  bulkMode: false,
  isBulkSelected: () => false,
  onToggleBulkSlot: () => {},
  bulkInstructorId: '',
  isBulkUnavailable: () => false,
  blockMode: false,
  isBlockSelected: () => false,
  onToggleBlockSlot: () => {},
  getBlocked: () => undefined,
  getInstructorBlocks: () => [],
  onUnblock: () => {},
  assignMode: false,
  isMarkedForAssign: () => false,
  onToggleAssignSelect: () => {},
  isZahtevMarkedForAssign: () => false,
  onToggleAssignZahtevSelect: () => {},
  classroomsList: [],
  paidMode: false,
  paidSamoJedan: false,
  getPaketBroj: () => undefined,
  paidSelectionState: () => null,
  onTogglePaid: () => {},
  onTogglePaidMany: () => {},
  getPaketStart: () => undefined,
  cancelMode: false,
  isCancelSelected: () => false,
  onToggleCancel: () => {},
  moveMode: false,
  moveSourceId: null,
  onSelectMoveSource: () => {},
  isMoveTarget: () => false,
  onSelectMoveTarget: () => {},
  isZahtevSwapSelected: () => false,
  onSelectZahtevSwap: () => {},
  copySourceZahtevId: null,
  onSelectCopySourceZahtev: () => {},
  moveSourceZahtevId: null,
  onSelectMoveSourceZahtev: () => {},
  getZahtevNastavci: () => BEZ_NASTAVAKA,
  getTermById: () => undefined,
});

/** Izbor u modu Dodeli: izabrani časovi se vraćaju u zahteve bez instruktora (a ne "ne menjaj instruktora"). */
const BEZ_INSTRUKTORA = '__bez__';

/** Mali „čip“ u traci modova: izabran termin/mesto (sa ✕), ili sivo šta treba kliknuti. */
function IzborCip({
  tekst,
  prazno,
  ton = 'amber',
  naslov,
  onUkloni,
}: {
  tekst?: string | null;
  prazno: string;
  ton?: 'amber' | 'zeleno';
  naslov?: string;
  onUkloni?: () => void;
}) {
  if (!tekst) return <span className="text-stone-400">{prazno}</span>;
  return (
    <span
      title={naslov ? `${tekst}\n${naslov}` : tekst}
      className={`inline-flex max-w-[18rem] items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${
        ton === 'zeleno' ? 'border-emerald-400 bg-emerald-50 text-emerald-900' : 'border-amber-400 bg-amber-50 text-amber-900'
      }`}
    >
      <span className="truncate">{tekst}</span>
      {onUkloni && (
        <button type="button" aria-label="Poništi izbor" onClick={onUkloni} className="shrink-0 leading-none text-stone-500 hover:text-red-600">
          ✕
        </button>
      )}
    </span>
  );
}

/** Čas deteta izabran u modu „Označi plaćeno“ (predavanje „p:id“ ili zahtev „z:id“). paketId = već
 * postoji oznaka baš od ovog časa → izbor znači da se ona uklanja. */
type PaidPick = {
  key: string;
  clientId: string;
  termTypeId: string | null;
  date: string;
  slot: number;
  label: string;
  paketId?: string;
  /** Dete sa testiranja ("t:id") – plaćanje je na detetu, bez paketa; ukloni = već je plaćeno. */
  testiranje?: boolean;
  /** Otkazan čas ("o:id") – oznaka „naplaćeno“ na otkazanom času; ukloni = već je naplaćen. */
  otkazan?: boolean;
  ukloni?: boolean;
};

type TermPredavanje = NonNullable<AdminTerm['predavanja']>[number];

/** Izbor za dete u času (oznaka „plaćeno od ovog časa“); null ako čas nema dete. */
function paidPickPredavanje(
  term: AdminTerm,
  p: TermPredavanje,
  getPaketStart: SwapContextValue['getPaketStart']
): PaidPick | null {
  const clientId = p.client_id ?? p.client?.id ?? null;
  if (!clientId) return null;
  const ime = p.client ? `${p.client.ime ?? ''} ${p.client.prezime ?? ''}`.trim() || '—' : '—';
  const tt = p.term_type;
  const vrsta = Array.isArray(tt) ? tt[0]?.naziv : tt?.naziv;
  const termTypeId = p.term_type_id ?? null;
  return {
    key: `p:${p.id}`,
    clientId,
    termTypeId,
    date: term.date,
    slot: term.slot_index,
    label: `${ime}${vrsta ? ` (${vrsta})` : ''}`,
    paketId: getPaketStart(clientId, termTypeId, term.date, term.slot_index),
  };
}

/** Izbor za dete na testiranju (plaćanje se pamti na detetu, migracija 054). */
function paidPickTestiranje(term: AdminTerm, pc: PotentialClientCalendar): PaidPick {
  const ime = `${pc.ime ?? ''}${pc.prezime ? ` ${pc.prezime}` : ''}`;
  return {
    key: `t:${pc.id}`,
    clientId: pc.id,
    termTypeId: null,
    date: term.date,
    slot: term.slot_index,
    label: `${ime} (testiranje)`,
    testiranje: true,
    ukloni: !!pc.placeno,
  };
}

/** Sve što se u terminu može označiti kao plaćeno – klik na termin (ili njegov nastavak) bira svu decu u njemu. */
function paidPicksForTerm(term: AdminTerm, getPaketStart: SwapContextValue['getPaketStart']): PaidPick[] {
  if (isTestingTerm(term)) return (term.potential_clients ?? []).map((pc) => paidPickTestiranje(term, pc));
  return (term.predavanja ?? []).flatMap((p) => paidPickPredavanje(term, p, getPaketStart) ?? []);
}

type SwapFields = { termin: boolean; instruktor: boolean; ucionica: boolean; klijent: boolean };

/** Optimistička primena zamene na lokalnu listu termina – ekran se ažurira odmah, pre nego što
 * server potvrdi. Ogledalo swap_terms() SQL funkcije za polja koja ova komponenta uopšte renderuje
 * (datum/slot/instruktor/učionica/radionice); server ostaje jedini izvor istine za sudare i dvočas
 * spillover, pa router.refresh() posle uspeha uskladi sve što optimistička verzija nije mogla znati. */
function applySwapOptimistically(terms: AdminTerm[], aId: string, bId: string, fields: SwapFields): AdminTerm[] {
  const a = terms.find((t) => t.id === aId);
  const b = terms.find((t) => t.id === bId);
  if (!a || !b) return terms;
  const canSwapKlijent = fields.klijent && (a.predavanja ?? []).length === 1 && (b.predavanja ?? []).length === 1;
  const newA: AdminTerm = {
    ...a,
    date: fields.termin ? b.date : a.date,
    slot_index: fields.termin ? b.slot_index : a.slot_index,
    instructor_id: fields.instruktor ? b.instructor_id : a.instructor_id,
    instructor: fields.instruktor ? b.instructor : a.instructor,
    classroom: fields.ucionica ? b.classroom : a.classroom,
    predavanja: canSwapKlijent ? b.predavanja : a.predavanja,
  };
  const newB: AdminTerm = {
    ...b,
    date: fields.termin ? a.date : b.date,
    slot_index: fields.termin ? a.slot_index : b.slot_index,
    instructor_id: fields.instruktor ? a.instructor_id : b.instructor_id,
    instructor: fields.instruktor ? a.instructor : b.instructor,
    classroom: fields.ucionica ? a.classroom : b.classroom,
    predavanja: canSwapKlijent ? a.predavanja : b.predavanja,
  };
  return terms.map((t) => (t.id === aId ? newA : t.id === bId ? newB : t));
}

/** Skraćeno ime instruktora (inicijali) za tablet/telefon kartice – isti obrazac kao print/PDF. */
function shortInstructorLabel(ime: string, prezime: string): string {
  const a = (ime ?? '').trim().charAt(0).toUpperCase();
  const b = (prezime ?? '').trim().charAt(0).toUpperCase();
  return `${a}${b}` || '—';
}

/** Skraćeno ime učionice (npr. "1-Buzan" → "1") za uske ekrane. Bez crtice vraća naziv nepromenjen. */
function shortClassroomLabel(naziv: string): string {
  const idx = naziv.indexOf('-');
  return idx > 0 ? naziv.slice(0, idx) : naziv;
}

function swapTermLabel(term: AdminTerm): string {
  const d = new Date(term.date + 'T12:00:00');
  const dateLabel = `${d.getDate()}.${d.getMonth() + 1}.`;
  const time = TIME_SLOTS[term.slot_index] ?? `slot ${term.slot_index}`;
  const instructorName = term.instructor ? `${term.instructor.ime} ${term.instructor.prezime}` : '—';
  const classroomName = term.classroom?.naziv ?? 'bez učionice';
  return `${dateLabel} ${time} · ${instructorName} · ${classroomName}`;
}

function getMonday(dateStr: string): string {
  const d = new Date(dateStr + 'T12:00:00');
  const dow = d.getDay();
  d.setDate(d.getDate() - (dow === 0 ? 6 : dow - 1));
  return d.toISOString().slice(0, 10);
}

function formatShortDate(dateStr: string): string {
  const d = new Date(dateStr + 'T12:00:00');
  return `${d.getDate()}.${d.getMonth() + 1}.`;
}

function getWeekDates(start: string): string[] {
  const dates: string[] = [];
  const d = new Date(start + 'T12:00:00');
  for (let i = 0; i < 7; i++) {
    const x = new Date(d);
    x.setDate(d.getDate() + i);
    dates.push(x.toISOString().slice(0, 10));
  }
  return dates;
}

function shiftDays(iso: string, days: number): string {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Prikazani period + Prethodna/Sledeća – stoji u zamrznutoj traci alata, da ostane vidljivo dok se skroluje.
 * U nedeljnom prikazu i izbor: koliko narednih nedelja se prikazuje posle prikazane. */
function PeriodNav({
  view,
  startOfWeek,
  singleDay,
  monthStart,
  base,
  linkSuffix,
  narednih,
  onNarednih,
  ucitava,
}: {
  view: string;
  startOfWeek: string;
  singleDay?: string;
  monthStart?: string;
  base: string;
  linkSuffix: string;
  narednih: number;
  onNarednih: (n: number) => void;
  ucitava: boolean;
}) {
  let label: string;
  let prevHref: string;
  let nextHref: string;
  let prevText = '← Prethodni';
  let nextText = 'Sledeći →';
  if (view === 'dan' && singleDay) {
    label = new Date(singleDay + 'T12:00:00').toLocaleDateString('sr-Latn-RS', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    prevHref = `${base}?view=dan&day=${shiftDays(singleDay, -1)}${linkSuffix}`;
    nextHref = `${base}?view=dan&day=${shiftDays(singleDay, 1)}${linkSuffix}`;
  } else if (view === 'mesec' && monthStart) {
    const first = new Date(monthStart + 'T12:00:00');
    const shiftMonth = (n: number) => {
      const d = new Date(first);
      d.setMonth(d.getMonth() + n);
      return d.toISOString().slice(0, 7);
    };
    label = first.toLocaleDateString('sr-Latn-RS', { month: 'long', year: 'numeric' });
    prevHref = `${base}?view=mesec&month=${shiftMonth(-1)}${linkSuffix}`;
    nextHref = `${base}?view=mesec&month=${shiftMonth(1)}${linkSuffix}`;
  } else {
    // Nedeljni prikaz: prikazana nedelja + `narednih` narednih, jedna ispod druge.
    const d1 = new Date(startOfWeek + 'T12:00:00');
    const end = new Date(shiftDays(startOfWeek, 7 * (narednih + 1) - 1) + 'T12:00:00');
    label = `${d1.getDate()}.${d1.getMonth() + 1}. – ${end.getDate()}.${end.getMonth() + 1}.${end.getFullYear()}`;
    prevHref = `${base}?view=nedelja&week=${shiftDays(startOfWeek, -7)}${linkSuffix}`;
    nextHref = `${base}?view=nedelja&week=${shiftDays(startOfWeek, 7)}${linkSuffix}`;
    prevText = '← Prethodna';
    nextText = 'Sledeća →';
  }
  const btn = 'px-3 py-1.5 min-h-[44px] md:min-h-0 inline-flex items-center rounded-lg bg-stone-200 text-stone-700 text-sm hover:bg-stone-300';
  return (
    // Dan na telefonu ima svoju traku dana ispod, pa se ovde krije da se ne duplira.
    <div className={`${view === 'dan' ? 'hidden md:flex' : 'flex'} flex-wrap items-center gap-2`}>
      <span className="font-medium text-stone-700 text-sm capitalize tabular-nums mr-1">{label}</span>
      <Link prefetch={false} href={prevHref} className={btn}>{prevText}</Link>
      <Link prefetch={false} href={nextHref} className={btn}>{nextText}</Link>
      {view === 'nedelja' && (
        <label className="flex items-center gap-2 text-sm text-stone-600">
          <span className="whitespace-nowrap">Narednih nedelja</span>
          <select
            value={narednih}
            onChange={(e) => onNarednih(Number(e.target.value))}
            className="min-h-[44px] rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-sm font-semibold text-stone-800 md:min-h-0"
          >
            {Array.from({ length: NAREDNIH_NEDELJA_MAX + 1 }, (_, n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
          {ucitava && <span className="text-xs text-stone-400">učitavam…</span>}
        </label>
      )}
    </div>
  );
}

function formatWeekLabel(start: string): string {
  const d = new Date(start + 'T12:00:00');
  const end = new Date(d);
  end.setDate(d.getDate() + 6);
  return `${d.getDate()}.${d.getMonth() + 1}. – ${end.getDate()}.${end.getMonth() + 1}.${end.getFullYear()}`;
}

/** Isti redosled učionica u svakom slotu (npr. uvek 1-Buzan pa 2-Sperry) – bez učionice na kraju. */
function porediUcionice(a: AdminTerm, b: AdminTerm): number {
  const an = a.classroom?.naziv;
  const bn = b.classroom?.naziv;
  if (!an && !bn) return 0;
  if (!an) return 1;
  if (!bn) return -1;
  return an.localeCompare(bn, 'sr-Latn-RS');
}

type SortTermina = (terms: AdminTerm[]) => AdminTerm[];

/** celija: termini jednog vremena jednog dana. red: isto vreme kroz dane nedelje (redom, i dani bez termina
 * kao prazni) – za svaki dan termine poređane, sa eventualnim praznim mestima (Po predavaču). */
type RedosledTerminaFn = { celija: SortTermina; red: (dani: AdminTerm[][]) => MestoUVremenu<AdminTerm>[][] };

const bezPraznih = (terms: AdminTerm[]) => terms.map((term) => ({ term, prazno: false }));
const sortByClassroom: SortTermina = (terms) => [...terms].sort(porediUcionice);
const PO_UCIONICI: RedosledTerminaFn = { celija: sortByClassroom, red: (dani) => dani.map((d) => bezPraznih(sortByClassroom(d))) };

/** Redosled termina u istom vremenu (Admin → Podešavanja): po predavaču – mesto predavača u listi iz
 * Podešavanja je njegova „težina“ – zatim po učionici; ili po učionici pa po predavaču. */
function napraviRedosledTermina(redosled: RedosledTermina, redosledPredavaca: string[]): RedosledTerminaFn {
  const tezina = new Map(redosledPredavaca.map((id, i) => [id, i]));
  const porediPredavace = (a: AdminTerm, b: AdminTerm) =>
    (tezina.get(a.instructor_id) ?? Number.MAX_SAFE_INTEGER) - (tezina.get(b.instructor_id) ?? Number.MAX_SAFE_INTEGER);
  if (redosled === 'ucionica') {
    const celija: SortTermina = (terms) => [...terms].sort((a, b) => porediUcionice(a, b) || porediPredavace(a, b));
    return { celija, red: (dani) => dani.map((d) => bezPraznih(celija(d))) };
  }
  const poTezini = (a: AdminTerm, b: AdminTerm) => porediPredavace(a, b) || porediUcionice(a, b);
  // Isto vreme kroz nedelju: isti predavač u uzastopnim danima ostaje u istoj liniji, i uz prazno mesto
  // iznad njega ako treba (vidi rasporediUTrake).
  return { celija: (terms) => [...terms].sort(poTezini), red: (dani) => rasporediUTrake(dani, poTezini) };
}

const SortTerminaContext = createContext<RedosledTerminaFn>(PO_UCIONICI);
const BEZ_REDOSLEDA_PREDAVACA: string[] = [];

function termsByKey(terms: AdminTerm[], date: string, slot: number, sortTermina: SortTermina): AdminTerm[] {
  return sortTermina(terms.filter((t) => t.date === date && t.slot_index === slot));
}

/** Abecedno sortira po imenu+prezimenu ("sr-Latn-RS") – koristi se svuda gde se prikazuje raspored dece. */
function sortByFullName<T>(items: T[], getName: (item: T) => string): T[] {
  return [...items].sort((a, b) => getName(a).localeCompare(getName(b), 'sr-Latn-RS'));
}

/** Abecedno sortirana lista imena u termin-kartici na kalendaru – ako ima više od `threshold` polaznika,
 * prikazuje se samo prvih `threshold` + dugme "+ N ostalih" (klik proširuje, bez napuštanja kartice). */
function TruncatedNameList({
  items,
  threshold = 3,
  itemClassName,
}: {
  items: { key: string; content: React.ReactNode }[];
  threshold?: number;
  itemClassName: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? items : items.slice(0, threshold);
  const restCount = items.length - visible.length;
  return (
    <>
      {visible.map((it) => (
        <li key={it.key} className={itemClassName}>
          {it.content}
        </li>
      ))}
      {restCount > 0 && (
        <li>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setExpanded(true);
            }}
            className="px-2 py-0.5 text-[11px] font-medium text-stone-500 underline decoration-dotted hover:text-stone-800"
          >
            + {restCount} ostalih
          </button>
        </li>
      )}
      {expanded && items.length > threshold && (
        <li>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setExpanded(false);
            }}
            className="px-2 py-0.5 text-[11px] font-medium text-stone-500 underline decoration-dotted hover:text-stone-800"
          >
            Prikaži manje
          </button>
        </li>
      )}
    </>
  );
}

const DEFAULT_COLOR = '#0d9488';

const DEFAULT_MAX_TERMINA_PO_SLOTU = 4;

const NO_BLOCKED_SLOTS: BlokiranTermin[] = [];
const NO_PAKETI: PlaceniPaket[] = [];

// Traži se prvi VIDLJIV element – desktop i tablet tabela su obe u DOM-u.
function firstVisible(selector: string): HTMLElement | null {
  return Array.from(document.querySelectorAll<HTMLElement>(selector)).find((el) => el.offsetParent !== null) ?? null;
}

/** Klik na datum u traci "termini bez instruktora/učionice" vodi tačno do tog zahteva (bez animacije). */
function scrollToZahtev(d: string): boolean {
  const visible = firstVisible(`[data-zahtev-date="${d}"]`);
  if (!visible) return false;
  visible.scrollIntoView({ behavior: 'auto', block: 'center' });
  return true;
}

/** Povratak posle "Zakaži termin" (?fokus=datum&slot=N): glatko do te ćelije + kratak ljubičasti
 * bljesak (iste boje kao hover), da se odmah vidi gde je termin upisan. */
function scrollToCell(d: string, slot: number): boolean {
  const cell = firstVisible(`td[data-date="${d}"][data-slot="${slot}"]`);
  if (!cell) return false;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  cell.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center', inline: 'center' });
  if (!reduceMotion) {
    const on = { boxShadow: 'inset 0 0 0 3px rgb(126 34 206 / 0.6)', backgroundColor: 'rgb(147 51 234 / 0.16)' };
    cell.animate(
      [on, { ...on, offset: 0.6 }, { boxShadow: 'inset 0 0 0 3px rgb(126 34 206 / 0)', backgroundColor: 'rgb(147 51 234 / 0)' }],
      { duration: 3000, delay: 350, easing: 'ease-out' }
    );
  }
  return true;
}

export default function AdminCalendarView({
  headerContent,
  terms: termsProp,
  otkazaniTermini: otkazaniTerminiProp = [],
  startOfWeek,
  singleDay,
  monthStart,
  view,
  maxTerminaPoSlotu = DEFAULT_MAX_TERMINA_PO_SLOTU,
  clients = [],
  termTypes = [],
  termCategories = [],
  instructorsList = [],
  classroomsList = [],
  pendingZahtevi: pendingZahteviProp = [],
  allPendingZahteviDates = [],
  focusDate,
  focusSlot,
  blockedSlots: blockedSlotsProp = NO_BLOCKED_SLOTS,
  filterQuery = '',
  filterClientId = null,
  placeniPaketi = NO_PAKETI,
  paketiMigracija = true,
  narednihNedelja = NAREDNIH_NEDELJA_DEFAULT,
  trenutnaNedelja,
  zum = 1,
  podsetnikOtvoren: podsetnikOtvorenProp = false,
  bojeKalendara = BOJE_KALENDARA_PODRAZUMEVANO,
  redosledTermina = REDOSLED_TERMINA_PODRAZUMEVANO,
  redosledPredavaca = BEZ_REDOSLEDA_PREDAVACA,
}: {
  /** Naslov/filteri/legenda iznad kalendara (server-renderovani deo iz page.tsx). */
  headerContent?: React.ReactNode;
  terms: AdminTerm[];
  otkazaniTermini?: OtkazaniTerminCalendar[];
  startOfWeek: string;
  singleDay?: string;
  monthStart?: string;
  view: string;
  /** Iz Admin → Podešavanja; koliko paralelnih termina u istom vremenu */
  maxTerminaPoSlotu?: number;
  /** Za "Više termina" mod (masovno zakazivanje bez instruktora/učionice, preko zahteva). */
  clients?: { id: string; ime: string; prezime: string; godiste?: number | null; datumTestiranja?: string | null }[];
  termTypes?: { id: string; naziv: string; opis: string | null; trajanje_minuta?: number | null }[];
  /** Za "Zakaži više časova" u grupnom modu – da se izabere odgovarajuća (grupna) kategorija termina. */
  termCategories?: { id: string; naziv: string; jedan_klijent_po_terminu: boolean; is_testing?: boolean; is_nastavak?: boolean }[];
  /** Za "Dodeli instruktora"/"Dodeli učionicu" module. */
  instructorsList?: { id: string; ime: string; prezime: string }[];
  classroomsList?: { id: string; naziv: string }[];
  /** Zahtevi na čekanju (bez instruktora) – informativni prikaz na kalendaru. */
  pendingZahtevi?: PendingZahtevCalendar[];
  /** SVI zahtevi na čekanju (bez obzira na trenutno prikazanu nedelju) – za notifikaciju gore. */
  allPendingZahteviDates?: string[];
  /** ?fokus=YYYY-MM-DD – posle klika na datum u traci zahteva, skroluje se do tog zahteva. */
  focusDate?: string;
  /** ?slot=N uz ?fokus – posle "Zakaži termin" glatko skroluje do te ćelije (datum + vreme) i kratko je istakne. */
  focusSlot?: number;
  /** Blokirani slotovi u prikazanom opsegu (Admin → Blokiraj termin(e)). */
  blockedSlots?: BlokiranTermin[];
  /** Aktivni filteri kao "&instructor=…&client=…" – dodaju se na svaki link perioda da filter ostane uključen. */
  filterQuery?: string;
  /** Filter po detetu – mesečni prikaz tada ispisuje sve termine tog deteta (bez skraćivanja). */
  filterClientId?: string | null;
  /** Oznake „plaćeno od ovog časa“ koje počinju u prikazanom periodu (migracija 049). */
  placeniPaketi?: PlaceniPaket[];
  /** false = tabela placeni_paketi još ne postoji (migracija 049 nije pokrenuta). */
  paketiMigracija?: boolean;
  /** Nedeljni prikaz: koliko narednih nedelja je učitano (kolačić, izbor na kalendaru). */
  narednihNedelja?: number;
  /** Ponedeljak trenutne nedelje (po Beogradu) – za nazive "Ova nedelja", "Sledeća nedelja"… */
  trenutnaNedelja: string;
  /** Zum kalendara (kolačić, po uređaju) – manji = više termina na ekranu. */
  zum?: number;
  /** Kvačica u zaglavlju: da li se prikazuje traka sa datumima časova bez instruktora (kolačić, po uređaju). */
  podsetnikOtvoren?: boolean;
  /** Admin → Podešavanja → Boje na kalendaru: pozadina termina u boji predavača ili bela (raniji izgled). */
  bojeKalendara?: BojeKalendara;
  /** Admin → Podešavanja: termini u istom vremenu po predavaču ili po učionici. */
  redosledTermina?: RedosledTermina;
  /** Id-jevi predavača po redosledu iz Podešavanja (mesto = težina pri sortiranju po predavaču). */
  redosledPredavaca?: string[];
}) {
  const router = useRouter();
  const [navigating, startNavigation] = useTransition();
  const redosledTerminaFn = useMemo(() => napraviRedosledTermina(redosledTermina, redosledPredavaca), [redosledTermina, redosledPredavaca]);
  const [mutationPending, startMutation] = useTransition();
  const mutationInFlight = useRef(false);
  const [refreshAfterMutation, setRefreshAfterMutation] = useState<number | null>(null);
  const calendarSnapshot = useMemo(() => ({ termsProp, pendingZahteviProp, otkazaniTerminiProp, blockedSlotsProp, allPendingZahteviDates, placeniPaketi }), [termsProp, pendingZahteviProp, otkazaniTerminiProp, blockedSlotsProp, allPendingZahteviDates, placeniPaketi]);

  // "Narednih nedelja" (padajući izbor): manje nedelja se samo sakrije odmah, kolačić pamti izbor za ovaj
  // uređaj, a server odmah učita nedelje koje još nisu bile učitane.
  const [narednih, setNarednih] = useState(narednihNedelja);
  const [ucitavaNedelje, startNedeljeTransition] = useTransition();
  const promeniNarednih = (n: number) => {
    setNarednih(n);
    document.cookie = `${NAREDNIH_NEDELJA_COOKIE}=${n}; path=/; max-age=31536000; samesite=lax`;
    if (n > narednihNedelja) startNedeljeTransition(() => router.refresh());
  };
  const [draggedTermId, setDraggedTermId] = useState<string | null>(null);

  // Traka „bez instruktora“: uključuje se kvačicom u zaglavlju (PodsetnikPrekidac); pamti se po uređaju.
  const [podsetnikOtvoren, setPodsetnikOtvoren] = useState(podsetnikOtvorenProp);
  const promeniPodsetnik = () => {
    const n = !podsetnikOtvoren;
    setPodsetnikOtvoren(n);
    document.cookie = `${PODSETNIK_COOKIE}=${n ? 1 : 0}; path=/; max-age=31536000; samesite=lax`;
  };

  // Lokalna kopija termina – omogućava optimističku primenu swap-a (ekran se menja odmah, pre nego
  // što server potvrdi). Sinhronizuje se sa serverom kad god page.tsx pošalje sveže podatke
  // (nakon router.refresh() ili promene nedelje/dana/meseca).
  const [terms, setTerms] = useState(termsProp);
  useEffect(() => {
    setTerms(termsProp);
  }, [termsProp]);

  const terminPoId = useMemo(() => new Map(terms.map((t) => [t.id, t])), [terms]);

  // Isti obrazac za otkazane termine – omogućava trenutno brisanje sa kalendara.
  const [otkazaniTermini, setOtkazaniTermini] = useState(otkazaniTerminiProp);
  useEffect(() => {
    setOtkazaniTermini(otkazaniTerminiProp);
  }, [otkazaniTerminiProp]);
  // Otkazan čas otvoren za naknadnu izmenu (naplaćen + razlog/komentar); verzija = za osvežavanje posle čuvanja.
  const [uredjujeOtkazan, setUredjujeOtkazan] = useState<{ ot: OtkazaniTerminCalendar; verzija: number } | null>(null);
  const [otvorenZahtev, setOtvorenZahtev] = useState<PendingZahtevCalendar | null>(null);

  const [pendingZahtevi, setPendingZahtevi] = useState(pendingZahteviProp);
  useEffect(() => {
    setPendingZahtevi(pendingZahteviProp);
  }, [pendingZahteviProp]);

  // Duži čas bez instruktora (vrsta duža od 45 min) – nastavak u sledećem vremenu, da se ne zakaže preko njega.
  const zahtevNastavciByKey = useMemo(() => {
    const trajanjeVrste = new Map(termTypes.map((tt) => [tt.id, tt.trajanje_minuta ?? null]));
    const m = new Map<string, ZahtevNastavak[]>();
    for (const z of pendingZahtevi) {
      const trajanje = z.term_type_id ? trajanjeVrste.get(z.term_type_id) : null;
      const n = slotsNeeded(trajanje);
      for (let i = 1; i < n && z.slot_index + i < TIME_SLOTS.length; i++) {
        const k = `${z.date}|${z.slot_index + i}`;
        const stavka: ZahtevNastavak = {
          key: `${z.id}-${i}`,
          zahtevId: z.id,
          ime: `${z.client_ime}${z.client_prezime ? ` ${z.client_prezime}` : ''}`,
          trajanje: trajanje ?? 0,
          zahtev: z,
        };
        m.set(k, [...(m.get(k) ?? []), stavka]);
      }
    }
    return m;
  }, [pendingZahtevi, termTypes]);

  // Posle navigacije na drugu nedelju (?fokus=datum) lokalni pendingZahtevi/termini se osveže tek u
  // narednom renderu – zato se pokušava i kad se oni promene, ali samo jednom po cilju.
  const focusedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (!focusDate) return;
    const key = `${focusDate}|${focusSlot ?? ''}`;
    if (focusedForRef.current === key) return;
    const ok = focusSlot != null ? scrollToCell(focusDate, focusSlot) : scrollToZahtev(focusDate);
    if (ok) focusedForRef.current = key;
  }, [focusDate, focusSlot, pendingZahtevi, terms]);

  const openZahtevDate = (d: string) => {
    const weekEnd = new Date(startOfWeek + 'T12:00:00');
    weekEnd.setDate(weekEnd.getDate() + 7 * (narednihNedelja + 1) - 1);
    const inView = view === 'nedelja' && d >= startOfWeek && d <= weekEnd.toISOString().slice(0, 10);
    if (inView && scrollToZahtev(d)) return;
    focusedForRef.current = null;
    startNavigation(() => router.push(`/admin/kalendar?view=nedelja&week=${getMonday(d)}&fokus=${d}${filterQuery}`));
  };

  // ✕ uz datum u žutoj traci: podsetnik nestaje odmah, a server ga trajno skriva (055).
  const [skriveniPodsetnici, setSkriveniPodsetnici] = useState<Set<string>>(() => new Set());
  const podsetnikDatumi = useMemo(
    () => allPendingZahteviDates.filter((d) => !skriveniPodsetnici.has(d)),
    [allPendingZahteviDates, skriveniPodsetnici]
  );
  const ukloniPodsetnik = async (d: string) => {
    if (!confirm(`Ukloniti podsetnik za ${formatShortDate(d)}?\n\nČasovi bez instruktora tog dana ostaju na kalendaru – briše se samo podsetnik.`)) return;
    setSkriveniPodsetnici((prev) => new Set(prev).add(d));
    const res = await sakrijPodsetnikBezInstruktoraAsAdmin(d);
    if (res.error) {
      setSkriveniPodsetnici((prev) => {
        const next = new Set(prev);
        next.delete(d);
        return next;
      });
      toast.error(res.error);
    }
  };

  const handleDeleteOtkazani = async (id: string) => {
    if (!confirm('Trajno obrisati ovaj otkazani termin sa kalendara?')) return;
    const prev = otkazaniTermini;
    setOtkazaniTermini((list) => list.filter((ot) => ot.id !== id));
    const res = await deleteOtkazaniTermin(id);
    if (res.error) {
      setOtkazaniTermini(prev);
      toast.error(res.error);
    }
  };

  const [swapMode, setSwapMode] = useState(false);
  const [swapFields, setSwapFields] = useState({ termin: false, instruktor: false, ucionica: false, klijent: false });
  const [swapFirst, setSwapFirst] = useState<IzabranaStavka | null>(null);
  const [swapSecond, setSwapSecond] = useState<IzabranaStavka | null>(null);
  const [swapLoading, setSwapLoading] = useState(false);

  const resetSwapSelection = () => {
    setSwapFirst(null);
    setSwapSecond(null);
  };

  const [copyMode, setCopyMode] = useState(false);
  const [copySource, setCopySource] = useState<IzabranaStavka | null>(null);
  const [copyFields, setCopyFields] = useState({ instruktor: true, ucionica: true, klijent: true });
  const [copyTermTypeId, setCopyTermTypeId] = useState('');
  const [copyTargets, setCopyTargets] = useState<Set<string>>(new Set());
  const [copyLoading, setCopyLoading] = useState(false);

  const [deleteMode, setDeleteMode] = useState(false);
  const [deleteSelection, setDeleteSelection] = useState<Set<string>>(new Set());
  // Otkaži: izabrana deca/zahtevi ("p:id" / "z:id" → natpis za čip).
  const [cancelMode, setCancelMode] = useState(false);
  const [cancelSelection, setCancelSelection] = useState<Map<string, string>>(new Map());
  const [cancelLoading, setCancelLoading] = useState(false);
  // Otkaži: razlog i da li je otkazano naplaćeno (računa se u plaćene časove) – za sve izabrane.
  const [cancelRazlog, setCancelRazlog] = useState('');
  const [cancelNaplaceno, setCancelNaplaceno] = useState(false);
  // Premesti: termin koji se premešta i novo mesto.
  const [moveMode, setMoveMode] = useState(false);
  const [moveSource, setMoveSource] = useState<IzabranaStavka | null>(null);
  const [moveTarget, setMoveTarget] = useState<{ date: string; slot: number } | null>(null);
  const [moveLoading, setMoveLoading] = useState(false);
  const [deleteOtkazaniSelection, setDeleteOtkazaniSelection] = useState<Set<string>>(new Set());
  const [deleteZahteviSelection, setDeleteZahteviSelection] = useState<Set<string>>(new Set());
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [bulkMode, setBulkMode] = useState(false);
  // Grupni mod: više dece odjednom u istim slotovima (npr. grupa odraslih koja ima čas svaki dan) –
  // zahteva instruktora (zahtevi_za_cas ne podržavaju grupu, samo jedno dete po zahtevu).
  const [bulkGroupMode, setBulkGroupMode] = useState(false);
  const [bulkClientId, setBulkClientId] = useState('');
  const [bulkGroupClientIds, setBulkGroupClientIds] = useState<string[]>([]);
  const [bulkTermCategoryId, setBulkTermCategoryId] = useState('');
  const [bulkTermTypeId, setBulkTermTypeId] = useState('');
  // Napomena za sve časove koji se zakazuju (u rasporedu samo 💬 + oblačić).
  const [bulkNapomena, setBulkNapomena] = useState('');
  // Prazno = bez instruktora/učionice – pravi se zahtev (kao do sad). Ako se izabere instruktor,
  // pravi se pravi termin (učionica ostaje opciona i u tom slučaju).
  const [bulkInstructorChoice, setBulkInstructorChoice] = useState('');
  const [bulkClassroomChoice, setBulkClassroomChoice] = useState('');
  const [bulkSlots, setBulkSlots] = useState<Set<string>>(new Set());
  const [bulkLoading, setBulkLoading] = useState(false);
  const bulkUnavailable = useMemo(() => {
    const duration = new Map(termTypes.map((type) => [type.id, slotsNeeded(type.trajanje_minuta)]));
    const lessons = [
      ...terms.flatMap((term) => (term.predavanja ?? []).map((p) => ({ clientId: p.client_id ?? p.client?.id ?? '', date: term.date, slot: term.slot_index, slots: duration.get(p.term_type_id ?? '') ?? 1 }))),
      ...pendingZahtevi.map((request) => ({ clientId: request.client_id ?? '', date: request.date, slot: request.slot_index, slots: duration.get(request.term_type_id ?? '') ?? 1 })),
    ];
    return unavailableCalendarStarts(lessons, bulkGroupMode ? bulkGroupClientIds : [bulkClientId], duration.get(bulkTermTypeId) ?? 1);
  }, [terms, pendingZahtevi, termTypes, bulkGroupMode, bulkGroupClientIds, bulkClientId, bulkTermTypeId]);
  // "Zakaži više časova" ne radi optimistički update (kao swap) – nakon potvrde čeka se pravi
  // router.refresh() da bi se novi termini uopšte pojavili. Bez ovoga, "Zakazujem…" nestaje čim
  // server odgovori, ali PRE nego što svež termsProp stigne – admin u međuvremenu otvori mod za
  // sledeće dete i vidi te sveže zakazane termine kao da ih nema (dok se refresh ne završi).
  const bulkRefreshTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (bulkRefreshTimeoutRef.current) {
      clearTimeout(bulkRefreshTimeoutRef.current);
      bulkRefreshTimeoutRef.current = null;
      setBulkLoading(false);
    }
  }, [calendarSnapshot]);

  const grupneKategorije = termCategories.filter((c) => !c.jedan_klijent_po_terminu && !c.is_testing && !c.is_nastavak);

  const [assignMode, setAssignMode] = useState(false);
  const [assignSelection, setAssignSelection] = useState<Set<string>>(new Set());
  const [assignZahteviSelection, setAssignZahteviSelection] = useState<Set<string>>(new Set());
  // Prazno = "bez instruktora"/"bez učionice"/"ne menjaj vrstu" – ne menja se to polje, menja se
  // samo ono što jeste izabrano.
  const [assignInstructorChoice, setAssignInstructorChoice] = useState('');
  const [assignClassroomChoice, setAssignClassroomChoice] = useState('');
  const [assignTermTypeChoice, setAssignTermTypeChoice] = useState('');
  // Napomena za izabrane termine/časove (u rasporedu samo 💬 + oblačić); zameni = umesto dopisivanja.
  const [assignNapomena, setAssignNapomena] = useState('');
  const [assignNapomenaZameni, setAssignNapomenaZameni] = useState(false);
  // Izuzetak „dupliranje predavača“ pri dodeli instruktora (062).
  const [assignIzuzetak, setAssignIzuzetak] = useState(false);
  const [assignLoading, setAssignLoading] = useState(false);

  // Blokiranje termina: izabrani slotovi (date|slot) + zajednička napomena ZAŠTO.
  const [blockMode, setBlockMode] = useState(false);
  const [blockSlots, setBlockSlots] = useState<Set<string>>(new Set());
  const [blockNapomena, setBlockNapomena] = useState('');
  /** '' = blokada za sve instruktore (ceo slot); inače samo za izabranog instruktora. */
  const [blockInstructorId, setBlockInstructorId] = useState('');
  const [blockLoading, setBlockLoading] = useState(false);
  const [blokirani, setBlokirani] = useState(blockedSlotsProp);
  useEffect(() => {
    setBlokirani(blockedSlotsProp);
  }, [blockedSlotsProp]);
  // Blokada za sve zatvara ceo slot; blokade po instruktoru (i stalne nedeljne) se samo prikazuju uz
  // slot – ostali instruktori u to vreme rade normalno.
  const blokiraniByKey = useMemo(
    () => new Map(blokirani.filter((b) => b.instructor_id === null).map((b) => [`${b.date}|${b.slot_index}`, b])),
    [blokirani]
  );
  const instruktorBlokadeByKey = useMemo(() => {
    const m = new Map<string, BlokiranTermin[]>();
    for (const b of blokirani) {
      if (b.instructor_id === null) continue;
      const k = `${b.date}|${b.slot_index}`;
      m.set(k, [...(m.get(k) ?? []), b]);
    }
    return m;
  }, [blokirani]);

  // Označi plaćeno: izabrani časovi dece – dodaje se oznaka od tog časa, ili se postojeća uklanja.
  const [paidMode, setPaidMode] = useState(false);
  const [paidSelection, setPaidSelection] = useState<Map<string, PaidPick>>(new Map());
  const [paidLoading, setPaidLoading] = useState(false);
  const [paidSamoJedan, setPaidSamoJedan] = useState(false);
  const paketBrojById = useMemo(() => new Map(placeniPaketi.map((p) => [p.id, p.broj_casova])), [placeniPaketi]);
  const paketStartByKey = useMemo(
    () => new Map(placeniPaketi.map((p) => [`${p.client_id}|${p.term_type_id ?? ''}|${p.od_datum}|${p.od_slot}`, p.id])),
    [placeniPaketi]
  );
  const getPaketStart = (clientId: string | null | undefined, termTypeId: string | null | undefined, date: string, slot: number) =>
    clientId ? paketStartByKey.get(`${clientId}|${termTypeId ?? ''}|${date}|${slot}`) : undefined;

  // Operacija koja nešto promeni sama vrati osvežen kalendar (revalidatePath na serveru šalje novu
  // stranicu u istom odgovoru). Ručno osvežavanje posle nje je samo još jedno učitavanje istog – ranije
  // je zbog toga svaka operacija učitavala kalendar više puta. Ručno se osvežava samo kao rezerva, ako
  // svež kalendar nije stigao (npr. operacija ništa nije promenila).
  const verzijaPodataka = useRef(0);
  useEffect(() => {
    verzijaPodataka.current += 1;
  }, [calendarSnapshot]);
  const osveziAkoNijeStiglo = (verzijaPre: number) => setRefreshAfterMutation(verzijaPre);

  const refreshCalendar = useKalendarRealtime(
    mutationPending || swapMode || copyMode || deleteMode || bulkMode || assignMode || blockMode || paidMode || cancelMode || moveMode || draggedTermId !== null || swapLoading || copyLoading || deleteLoading || bulkLoading || assignLoading || blockLoading || paidLoading || cancelLoading || moveLoading,
    // Svež kalendar (posle operacije ili osvežavanja) – poruke primljene do tada su već uračunate.
    calendarSnapshot
  );

  useEffect(() => {
    if (mutationPending || refreshAfterMutation === null) return;
    setRefreshAfterMutation(null);
    if (verzijaPodataka.current === refreshAfterMutation) refreshCalendar();
  }, [mutationPending, refreshAfterMutation, refreshCalendar, calendarSnapshot]);

  const runMutation = (action: () => Promise<unknown>) => {
    if (mutationPending || mutationInFlight.current) return;
    mutationInFlight.current = true;
    startMutation(async () => {
      try {
        await action();
      } catch (err) {
        setSwapLoading(false); setCopyLoading(false); setDeleteLoading(false); setBulkLoading(false);
        setAssignLoading(false); setBlockLoading(false); setPaidLoading(false); setCancelLoading(false); setMoveLoading(false);
        toast.error(err instanceof Error ? err.message : 'Operacija nije završena. Pokušajte ponovo.', { duration: 7000 });
      } finally {
        mutationInFlight.current = false;
      }
    });
  };

  // Swap/Copy/Delete/Bulk/Assign/Block su međusobno isključivi – uključivanje jednog gasi ostale da
  // klikovi na kalendaru ne budu dvosmisleni.
  const resetOtherModes = (keep: 'swap' | 'copy' | 'delete' | 'bulk' | 'assign' | 'block' | 'paid' | 'cancel' | 'move') => {
    if (keep !== 'cancel') {
      setCancelMode(false);
      setCancelSelection(new Map());
    }
    if (keep !== 'move') {
      setMoveMode(false);
      setMoveSource(null);
      setMoveTarget(null);
    }
    if (keep !== 'paid') {
      setPaidMode(false);
      setPaidSelection(new Map());
    }
    if (keep !== 'block') {
      setBlockMode(false);
      setBlockSlots(new Set());
    }
    if (keep !== 'swap') {
      setSwapMode(false);
      resetSwapSelection();
    }
    if (keep !== 'copy') {
      setCopyMode(false);
      setCopySource(null);
      setCopyTargets(new Set());
    }
    if (keep !== 'delete') {
      setDeleteMode(false);
      setDeleteSelection(new Set());
      setDeleteOtkazaniSelection(new Set());
      setDeleteZahteviSelection(new Set());
    }
    if (keep !== 'bulk') {
      setBulkMode(false);
      setBulkSlots(new Set());
    }
    if (keep !== 'assign') {
      setAssignMode(false);
      setAssignSelection(new Set());
      setAssignZahteviSelection(new Set());
      setAssignInstructorChoice('');
      setAssignClassroomChoice('');
      setAssignTermTypeChoice('');
    }
  };

  const toggleSwapMode = () => {
    setSwapMode((v) => {
      const next = !v;
      if (next) resetOtherModes('swap');
      return next;
    });
    resetSwapSelection();
  };

  const toggleCopyMode = () => {
    setCopyMode((v) => {
      const next = !v;
      if (next) resetOtherModes('copy');
      return next;
    });
    setCopySource(null);
    setCopyTargets(new Set());
  };

  const toggleDeleteMode = () => {
    setDeleteMode((v) => {
      const next = !v;
      if (next) resetOtherModes('delete');
      return next;
    });
    setDeleteSelection(new Set());
    setDeleteOtkazaniSelection(new Set());
    setDeleteZahteviSelection(new Set());
  };

  const toggleCancelMode = () => {
    setCancelMode((v) => {
      const next = !v;
      if (next) resetOtherModes('cancel');
      return next;
    });
    setCancelSelection(new Map());
    setCancelRazlog('');
    setCancelNaplaceno(false);
  };

  const onToggleCancel = (key: string, label: string) => {
    setCancelSelection((prev) => {
      const next = new Map(prev);
      if (next.has(key)) next.delete(key);
      else next.set(key, label);
      return next;
    });
  };

  const confirmCancel = async () => {
    const verzija = verzijaPodataka.current;
    const keys = [...cancelSelection.keys()];
    if (keys.length === 0) return;
    const naplata = cancelNaplaceno ? ' NAPLAĆENO – računa se u plaćene časove.' : ' Nije naplaćeno.';
    if (!confirm(`Otkazati ${keys.length} čas(ova)?${naplata} Ostaju na kalendaru i na profilu deteta kao „otkazano“.`)) return;
    const predavanjeIds = keys.filter((k) => k.startsWith('p:')).map((k) => k.slice(2));
    const zahtevIds = keys.filter((k) => k.startsWith('z:')).map((k) => k.slice(2));
    const testiranjeIds = keys.filter((k) => k.startsWith('t:')).map((k) => k.slice(2));
    setCancelLoading(true);
    const res = await otkaziCasoveAsAdmin(predavanjeIds, zahtevIds, testiranjeIds, {
      naplaceno: cancelNaplaceno,
      razlog: cancelRazlog.trim() || null,
    });
    setCancelLoading(false);
    if (res.failed.length > 0) {
      toast.error(`Nije otkazano ${res.failed.length}/${keys.length}: ${[...new Set(res.failed.map((f) => f.error))].join(' ')}`);
    } else {
      toast.success(`Otkazano ${res.otkazano}${cancelNaplaceno ? ' (naplaćeno)' : ''}.`);
    }
    setCancelSelection(new Map());
    setCancelRazlog('');
    setCancelNaplaceno(false);
    setCancelMode(false);
    osveziAkoNijeStiglo(verzija);
  };

  const toggleMoveMode = () => {
    setMoveMode((v) => {
      const next = !v;
      if (next) resetOtherModes('move');
      return next;
    });
    setMoveSource(null);
    setMoveTarget(null);
  };

  const izaberiZaPremestanje = (stavka: IzabranaStavka) => {
    setMoveTarget(null);
    setMoveSource((prev) => (prev?.vrsta === stavka.vrsta && prev.id === stavka.id ? null : stavka));
  };
  const onSelectMoveSource = (term: AdminTerm) => izaberiZaPremestanje({ vrsta: 'termin', id: term.id, label: swapTermLabel(term) });
  const onSelectMoveSourceZahtev = (z: PendingZahtevCalendar) => izaberiZaPremestanje({ vrsta: 'zahtev', id: z.id, label: zahtevLabel(z) });

  const onSelectMoveTarget = (date: string, slot: number) => {
    setMoveTarget((prev) => (prev && prev.date === date && prev.slot === slot ? null : { date, slot }));
  };

  // Mod ostaje uključen posle premeštanja – na tabletu se obično premešta više termina zaredom.
  const confirmMove = async () => {
    const verzija = verzijaPodataka.current;
    if (!moveSource || !moveTarget) return;
    setMoveLoading(true);
    const res =
      moveSource.vrsta === 'zahtev'
        ? await moveZahtevAsAdmin(moveSource.id, moveTarget.date, moveTarget.slot)
        : await moveTermAsAdmin(moveSource.id, moveTarget.date, moveTarget.slot);
    setMoveLoading(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(`Premešteno: ${formatShortDate(moveTarget.date)} ${TIME_SLOTS[moveTarget.slot] ?? ''}.`);
    setMoveSource(null);
    setMoveTarget(null);
    osveziAkoNijeStiglo(verzija);
  };

  const toggleBulkMode = () => {
    setBulkMode((v) => {
      const next = !v;
      if (next) resetOtherModes('bulk');
      return next;
    });
    setBulkSlots(new Set());
    setBulkClientId('');
    setBulkGroupMode(false);
    setBulkGroupClientIds([]);
    setBulkTermCategoryId('');
    setBulkInstructorChoice('');
    setBulkClassroomChoice('');
    setBulkTermTypeId('');
    setBulkNapomena('');
  };

  const onToggleDeleteSelect = (termId: string) => {
    setDeleteSelection((prev) => {
      const next = new Set(prev);
      if (next.has(termId)) next.delete(termId);
      else next.add(termId);
      return next;
    });
  };

  const onToggleOtkazaniDeleteSelect = (id: string) => {
    setDeleteOtkazaniSelection((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const onToggleZahtevDeleteSelect = (id: string) => {
    setDeleteZahteviSelection((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const confirmDelete = async () => {
    const verzija = verzijaPodataka.current;
    const total = deleteSelection.size + deleteOtkazaniSelection.size + deleteZahteviSelection.size;
    if (total === 0) return;
    if (!confirm(`Trajno obrisati ${total} termin(a) BEZ TRAGA (ne otkazivanje – ništa neće ostati na kalendaru)?`)) return;
    const termIds = [...deleteSelection];
    const otkazaniIds = [...deleteOtkazaniSelection];
    const zahtevIds = [...deleteZahteviSelection];
    setTerms((list) => list.filter((t) => !deleteSelection.has(t.id)));
    setOtkazaniTermini((list) => list.filter((ot) => !deleteOtkazaniSelection.has(ot.id)));
    setPendingZahtevi((list) => list.filter((z) => !deleteZahteviSelection.has(z.id)));
    setDeleteSelection(new Set());
    setDeleteOtkazaniSelection(new Set());
    setDeleteZahteviSelection(new Set());
    setDeleteMode(false);
    setDeleteLoading(true);
    const { failed } = await deleteTermsAsAdmin(termIds, otkazaniIds, zahtevIds);
    setDeleteLoading(false);
    if (failed.length > 0) {
      toast.error(`Nije obrisano ${failed.length}/${total}.`);
    } else {
      toast.success(`Obrisano ${total}.`);
    }
    osveziAkoNijeStiglo(verzija);
  };

  const onToggleBulkSlot = (date: string, slot: number) => {
    const key = `${date}|${slot}`;
    if (!bulkSlots.has(key) && bulkUnavailable.has(key)) {
      toast.error('Dete već ima čas u ovo vreme.', { duration: 7000 });
      return;
    }
    setBulkSlots((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const confirmBulk = async () => {
    const verzija = verzijaPodataka.current;
    if ([...bulkSlots].some((key) => bulkUnavailable.has(key))) {
      toast.error('Izabrana vremena se preklapaju sa časovima deteta. Uklonite zauzeta vremena.', { duration: 7000 });
      return;
    }
    if (bulkGroupMode) {
      if (bulkGroupClientIds.length === 0 || !bulkInstructorChoice || !bulkTermCategoryId || bulkSlots.size === 0) return;
    } else if (!bulkClientId || bulkSlots.size === 0) {
      return;
    }
    // Vremena izabrana pre nego što je izabran instruktor, a u kojima on ne radi – preskaču se.
    const neRadi = (key: string) =>
      !!bulkInstructorChoice && (instruktorBlokadeByKey.get(key) ?? []).some((b) => b.instructor_id === bulkInstructorChoice);
    const preskoceno = [...bulkSlots].filter(neRadi).length;
    const slots = [...bulkSlots]
      .filter((key) => !neRadi(key))
      .map((key) => {
        const [date, slotStr] = key.split('|');
        return { date, slotIndex: Number(slotStr) };
      });
    if (slots.length === 0) {
      toast.error('Izabrani instruktor ne radi ni u jednom od izabranih vremena.');
      return;
    }
    if (preskoceno > 0) toast(`Preskočeno ${preskoceno} vremena u kojima izabrani instruktor ne radi.`, { icon: '⛔' });
    const instructorId = bulkInstructorChoice;
    const classroomId = bulkClassroomChoice || null;
    const groupClientIds = bulkGroupClientIds;
    const groupCategoryId = bulkTermCategoryId;
    const isGroup = bulkGroupMode;
    const napomena = bulkNapomena.trim() || null;
    setBulkNapomena('');
    setBulkSlots(new Set());
    setBulkMode(false);
    setBulkClientId('');
    setBulkGroupMode(false);
    setBulkGroupClientIds([]);
    setBulkTermCategoryId('');
    setBulkInstructorChoice('');
    setBulkClassroomChoice('');
    setBulkLoading(true);
    if (isGroup) {
      const { failed } = await createBulkTermsAsAdmin(groupClientIds, instructorId, classroomId, bulkTermTypeId || null, slots, groupCategoryId, napomena);
      if (failed.length > 0) {
        toast.error(`Nije zakazano ${failed.length}/${slots.length} – ${failed.map((f) => `${f.date} (${f.error})`).join('; ')}`);
      } else {
        toast.success(`Zakazano ${slots.length} termin(a) za grupu od ${groupClientIds.length}.`);
      }
    } else if (instructorId) {
      const { failed } = await createBulkTermsAsAdmin([bulkClientId], instructorId, classroomId, bulkTermTypeId || null, slots, null, napomena);
      if (failed.length > 0) {
        toast.error(`Nije zakazano ${failed.length}/${slots.length} – ${failed.map((f) => `${f.date} (${f.error})`).join('; ')}`);
      } else {
        toast.success(`Zakazano ${slots.length} termin(a).`);
      }
    } else {
      const { failed } = await createBulkZahteviAsAdmin(bulkClientId, bulkTermTypeId || null, slots, classroomId, napomena);
      if (failed.length > 0) {
        toast.error(`Nije zakazano ${failed.length}/${slots.length} – ${failed.map((f) => `${f.date} (${f.error})`).join('; ')}`);
      } else {
        toast.success(`Kreirano ${slots.length} zahtev(a) – predavači ih vide na svom Dashboard → Zahtevi.`);
      }
    }
    // "Zakazujem…" ostaje vidljivo (i dugme za novo zakazivanje ostaje zaključano) dok sveži
    // termini stvarno ne stignu kroz termsProp – vidi efekat gore. 4s je samo sigurnosna kočnica
    // ako iz nekog razloga refresh ne donese nov niz (da spinner ne ostane zauvek).
    if (bulkRefreshTimeoutRef.current) clearTimeout(bulkRefreshTimeoutRef.current);
    bulkRefreshTimeoutRef.current = setTimeout(() => {
      bulkRefreshTimeoutRef.current = null;
      setBulkLoading(false);
    }, 4000);
    osveziAkoNijeStiglo(verzija);
  };

  const toggleBlockMode = () => {
    setBlockMode((v) => {
      const next = !v;
      if (next) resetOtherModes('block');
      return next;
    });
    setBlockSlots(new Set());
    setBlockNapomena('');
    setBlockInstructorId('');
  };

  const onToggleBlockSlot = (date: string, slot: number) => {
    const key = `${date}|${slot}`;
    setBlockSlots((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  /** Već zakazani termini/zahtevi u izabranim slotovima – ostaju posle blokiranja, treba ih premestiti. */
  const blockConflicts = useMemo(() => {
    const list: { key: string; label: string }[] = [];
    for (const key of blockSlots) {
      const [date, slotStr] = key.split('|');
      const slot = Number(slotStr);
      for (const t of terms) {
        if (t.date !== date || t.slot_index !== slot || isAutoSpillover(t)) continue;
        if (blockInstructorId && t.instructor_id !== blockInstructorId) continue;
        const deca = (t.predavanja ?? [])
          .map((p) => (p.client ? `${p.client.ime} ${p.client.prezime}` : ''))
          .filter(Boolean)
          .join(', ');
        list.push({ key: `t-${t.id}`, label: `${swapTermLabel(t)}${deca ? ` – ${deca}` : ''}` });
      }
      for (const z of pendingZahtevi) {
        if (z.date !== date || z.slot_index !== slot) continue;
        // Časovi bez instruktora ne smetaju blokadi jednog instruktora.
        if (blockInstructorId) continue;
        list.push({
          key: `z-${z.id}`,
          label: `${formatShortDate(z.date)} ${TIME_SLOTS[z.slot_index] ?? ''} · zahtev – ${z.client_ime}${z.client_prezime ? ` ${z.client_prezime}` : ''}`,
        });
      }
    }
    return list;
  }, [blockSlots, terms, pendingZahtevi, blockInstructorId]);

  const confirmBlock = async () => {
    const verzija = verzijaPodataka.current;
    if (blockSlots.size === 0) return;
    if (blockConflicts.length > 0) {
      const ok = window.confirm(
        `U izabranim terminima već je zakazano (${blockConflicts.length}):\n\n` +
          blockConflicts.map((c) => `• ${c.label}`).join('\n') +
          '\n\nAko ipak blokirate, ovi termini OSTAJU i treba ih premestiti (spisak je u Admin → Blokirani termini).\n\nBlokirati ipak?'
      );
      if (!ok) return;
    }
    const slots = [...blockSlots].map((key) => {
      const [date, slotStr] = key.split('|');
      return { date, slotIndex: Number(slotStr) };
    });
    setBlockLoading(true);
    const res = await blockSlotsAsAdmin(slots, blockNapomena, blockInstructorId || null);
    setBlockLoading(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    const zaKoga = blockInstructorId ? instructorsList.find((i) => i.id === blockInstructorId) : null;
    toast.success(`Blokirano ${slots.length} termin(a)${zaKoga ? ` za ${zaKoga.ime} ${zaKoga.prezime}` : ' za sve'}.`);
    setBlockSlots(new Set());
    setBlockNapomena('');
    setBlockInstructorId('');
    setBlockMode(false);
    osveziAkoNijeStiglo(verzija);
  };

  const handleUnblock = async (id: string) => {
    const verzija = verzijaPodataka.current;
    if (!confirm('Odblokirati ovaj termin? Ponovo će moći da se zakazuje.')) return;
    const prev = blokirani;
    setBlokirani((list) => list.filter((b) => b.id !== id));
    const res = await unblockSlotAsAdmin(id);
    if (res.error) {
      setBlokirani(prev);
      toast.error(res.error);
      return;
    }
    toast.success('Termin je odblokiran.');
    osveziAkoNijeStiglo(verzija);
  };

  const togglePaidMode = () => {
    setPaidMode((v) => {
      const next = !v;
      if (next) resetOtherModes('paid');
      return next;
    });
    setPaidSelection(new Map());
    setPaidSamoJedan(false);
  };

  const onTogglePaid = (pick: PaidPick) => {
    setPaidSelection((prev) => {
      const next = new Map(prev);
      if (next.has(pick.key)) next.delete(pick.key);
      else next.set(pick.key, pick);
      return next;
    });
  };

  const onTogglePaidMany = (picks: PaidPick[]) => {
    if (picks.length === 0) {
      toast('U ovom terminu nema deteta – nema koga da se označi kao plaćeno.');
      return;
    }
    setPaidSelection((prev) => {
      const next = new Map(prev);
      const svaIzabrana = picks.every((p) => next.has(p.key));
      for (const p of picks) {
        if (svaIzabrana) next.delete(p.key);
        else if (!next.has(p.key)) next.set(p.key, p);
      }
      return next;
    });
  };

  const confirmPaid = async () => {
    const verzija = verzijaPodataka.current;
    const sve = [...paidSelection.values()];
    if (sve.length === 0) return;
    const testiranja = sve.filter((p) => p.testiranje);
    const otkazani = sve.filter((p) => p.otkazan);
    const izabrano = sve.filter((p) => !p.testiranje && !p.otkazan);
    const dodaj = izabrano
      .filter((p) => !p.paketId)
      .map((p) => ({ clientId: p.clientId, termTypeId: p.termTypeId, date: p.date, slotIndex: p.slot, brojCasova: paidSamoJedan ? 1 : 6 }));
    const ukloni = izabrano.filter((p) => p.paketId).map((p) => p.paketId as string);
    const skidaSe = ukloni.length + testiranja.filter((p) => p.ukloni).length + otkazani.filter((p) => p.ukloni).length;
    if (skidaSe > 0 && !confirm(`Ukloniti ${skidaSe} oznaka „plaćeno“? Ti časovi/testiranja više neće biti plaćeni.`)) return;
    setPaidLoading(true);
    const res = dodaj.length + ukloni.length > 0 ? await postaviPlacenePakete(dodaj, ukloni) : { dodato: 0, uklonjeno: 0 };
    const resT =
      testiranja.length > 0
        ? await postaviPlacenoTestiranjaAsAdmin(testiranja.map((p) => ({ id: p.key.slice(2), placeno: !p.ukloni })))
        : { promenjeno: 0 };
    const resO =
      otkazani.length > 0
        ? await postaviPlacenoOtkazanihAsAdmin(otkazani.map((p) => ({ id: p.key.slice(2), placeno: !p.ukloni })))
        : { promenjeno: 0 };
    setPaidLoading(false);
    const greska =
      ('error' in res ? res.error : undefined) ?? ('error' in resT ? resT.error : undefined) ?? ('error' in resO ? resO.error : undefined);
    if (greska) {
      toast.error(greska);
      return;
    }
    // Oznake na već plaćenom času (pre 7. časa paketa) server ne upisuje – koja deca, da se vidi.
    const odbijeno = 'odbijeno' in res ? res.odbijeno ?? [] : [];
    if (odbijeno.length > 0) {
      const imena = odbijeno.map(
        (o) => izabrano.find((p) => p.clientId === o.clientId && p.date === o.date && p.slot === o.slotIndex)?.label ?? ''
      );
      toast.error(`${porukaOdbijenoPlaceno(odbijeno.length)}${imena.some(Boolean) ? ` (${imena.filter(Boolean).join(', ')})` : ''}`, {
        duration: 8000,
      });
    }
    const testOznaceno = testiranja.filter((p) => !p.ukloni).length;
    const testSkinuto = testiranja.filter((p) => p.ukloni).length;
    const otkOznaceno = otkazani.filter((p) => !p.ukloni).length;
    const otkSkinuto = otkazani.filter((p) => p.ukloni).length;
    if (otkazani.length > 0) {
      const naplacen = new Map(otkazani.map((p) => [p.key.slice(2), !p.ukloni]));
      setOtkazaniTermini((list) => list.map((ot) => (naplacen.has(ot.id) ? { ...ot, placeno: naplacen.get(ot.id) as boolean } : ot)));
    }
    const uradjeno = [
      res.dodato ? `Plaćeno označeno za ${res.dodato} dete/časa (${paidSamoJedan ? 'samo taj čas' : 'po 6 časova'}).` : '',
      res.uklonjeno ? `Uklonjeno oznaka: ${res.uklonjeno}.` : '',
      testOznaceno ? `Plaćeno testiranje: ${testOznaceno}.` : '',
      testSkinuto ? `Skinuto plaćeno sa testiranja: ${testSkinuto}.` : '',
      otkOznaceno ? `Naplaćeno otkazanih: ${otkOznaceno}.` : '',
      otkSkinuto ? `Skinuto naplaćeno sa otkazanih: ${otkSkinuto}.` : '',
    ]
      .filter(Boolean)
      .join(' ');
    // Samo odbijene oznake – poruka o njima je već prikazana.
    if (uradjeno || odbijeno.length === 0) toast.success(uradjeno || 'Ništa novo – te oznake već postoje.');
    setPaidSelection(new Map());
    setPaidMode(false);
    setPaidSamoJedan(false);
    osveziAkoNijeStiglo(verzija);
  };

  const toggleAssignMode = () => {
    setAssignMode((v) => {
      const next = !v;
      if (next) resetOtherModes('assign');
      return next;
    });
    setAssignSelection(new Set());
    setAssignZahteviSelection(new Set());
    setAssignInstructorChoice('');
    setAssignClassroomChoice('');
    setAssignTermTypeChoice('');
    setAssignNapomena('');
    setAssignNapomenaZameni(false);
    setAssignIzuzetak(false);
  };

  const onToggleAssignSelect = (termId: string) => {
    setAssignSelection((prev) => {
      const next = new Set(prev);
      if (next.has(termId)) next.delete(termId);
      else next.add(termId);
      return next;
    });
  };

  const onToggleAssignZahtevSelect = (zahtevId: string) => {
    setAssignZahteviSelection((prev) => {
      const next = new Set(prev);
      if (next.has(zahtevId)) next.delete(zahtevId);
      else next.add(zahtevId);
      return next;
    });
  };

  // "Ne menjaj instruktora"/"ne menjaj učionicu" (prazno) znači da se to polje NE dira – menja se samo
  // ono drugo koje jeste izabrano. Zahtevi: učionica se šalje PRE instruktora, tako da – ako se zahtev
  // ovim potvrđuje u pravi termin (jer je instruktor izabran) – ta učionica stigne pre konverzije.
  // BEZ_INSTRUKTORA: učionica/vrsta se prvo dodele terminima, pa se termini vraćaju u zahteve (sa njima).
  const confirmAssign = async () => {
    const verzija = verzijaPodataka.current;
    const total = assignSelection.size + assignZahteviSelection.size;
    const bezInstruktora = assignInstructorChoice === BEZ_INSTRUKTORA;
    const hasInstructor = !!assignInstructorChoice && !bezInstruktora;
    const hasClassroom = !!assignClassroomChoice;
    const hasTermType = !!assignTermTypeChoice;
    const napomena = assignNapomena.trim();
    const hasNapomena = napomena !== '' || assignNapomenaZameni;
    const napomenaZameni = assignNapomenaZameni;
    const izuzetak = hasInstructor && assignIzuzetak;
    if (total === 0 || (!hasInstructor && !bezInstruktora && !hasClassroom && !hasTermType && !hasNapomena)) return;
    if (hasNapomena && napomenaZameni && napomena === '' && !confirm(`Obrisati napomenu sa ${total} izabranih časova?`)) return;
    if (
      bezInstruktora &&
      !confirm(`Vratiti ${total} izabranih bez instruktora? Svako dete postaje zahtev na čekanju, a termini bez dece se brišu.`)
    ) {
      return;
    }
    const termIds = [...assignSelection];
    const zahtevIds = [...assignZahteviSelection];
    const instructorId = assignInstructorChoice;
    const classroomId = assignClassroomChoice;
    const termTypeId = assignTermTypeChoice;
    setAssignSelection(new Set());
    setAssignZahteviSelection(new Set());
    setAssignMode(false);
    setAssignInstructorChoice('');
    setAssignClassroomChoice('');
    setAssignTermTypeChoice('');
    setAssignNapomena('');
    setAssignNapomenaZameni(false);
    setAssignIzuzetak(false);
    setAssignLoading(true);

    // Napomena prva: čas bez instruktora koji ovde dobija instruktora tako je nosi na termin.
    let napomenaGreska = false;
    if (hasNapomena) {
      const res = await postaviNapomenuAsAdmin(termIds, zahtevIds, napomena || null, napomenaZameni);
      if (res.error) {
        napomenaGreska = true;
        toast.error(`Napomena nije sačuvana: ${res.error}`);
      }
    }
    const samoNapomena = !hasInstructor && !bezInstruktora && !hasClassroom && !hasTermType;

    // Redom, ne istovremeno: svaka izmena termina usklađuje i „nastavak dužeg časa“, a dve istovremene
    // izmene istog termina mogu da obrišu nastavak (ili dete upisano u njega).
    const termCalls: (() => Promise<{ failed: { termId: string; error: string }[] }>)[] = [];
    if (termIds.length > 0) {
      if (hasInstructor) termCalls.push(() => assignInstructorToTermsAsAdmin(instructorId, termIds, izuzetak));
      if (hasClassroom) termCalls.push(() => assignClassroomToTermsAsAdmin(classroomId, termIds));
      if (hasTermType) termCalls.push(() => assignTermTypeToTermsAsAdmin(termTypeId, termIds));
    }
    let zahtevFailed: { zahtevId: string; error: string }[] = [];
    if (zahtevIds.length > 0) {
      if (hasClassroom) {
        const res = await assignClassroomToZahteviAsAdmin(classroomId, zahtevIds);
        zahtevFailed = zahtevFailed.concat(res.failed);
      }
      // Vrsta pre instruktora: dodela instruktora pretvara zahtev u čas, koji tako dobija novu vrstu.
      if (hasTermType) {
        const res = await assignTermTypeToZahteviAsAdmin(termTypeId, zahtevIds);
        zahtevFailed = zahtevFailed.concat(res.failed);
      }
      if (hasInstructor) {
        const res = await assignInstructorToZahteviAsAdmin(instructorId, zahtevIds, izuzetak);
        zahtevFailed = zahtevFailed.concat(res.failed);
      }
    }
    const termResults: { failed: { termId: string; error: string }[] }[] = [];
    for (const poziv of termCalls) termResults.push(await poziv());
    let bezInstruktoraFailed = 0;
    let vraceno = 0;
    if (bezInstruktora) {
      const res = await vratiBezInstruktoraAsAdmin({ termIds, zahtevIds });
      vraceno = res.vraceno;
      bezInstruktoraFailed = res.failed.length;
      if (res.failed.length > 0) toast.error([...new Set(res.failed.map((f) => f.error))].join(' '));
    }
    setAssignLoading(false);
    const failedCount = termResults.reduce((sum, r) => sum + r.failed.length, 0) + zahtevFailed.length + bezInstruktoraFailed;
    if (failedCount > 0) {
      const razlozi = [...new Set([...termResults.flatMap((r) => r.failed.map((f) => f.error)), ...zahtevFailed.map((f) => f.error)])];
      toast.error(`Nije dodeljeno ${failedCount}/${total}: ${razlozi.join(' ')}`, { duration: 12000 });
    } else if (samoNapomena) {
      if (!napomenaGreska) toast.success(napomena ? `Napomena ${napomenaZameni ? 'postavljena' : 'dodata'} za ${total} čas(ova).` : `Napomena obrisana sa ${total} čas(ova).`);
    } else {
      toast.success(bezInstruktora ? `Vraćeno bez instruktora: ${vraceno} čas(ova) – čekaju kao zahtevi.` : `Dodeljeno ${total}${hasNapomena && !napomenaGreska ? ' (i napomena)' : ''}.`);
    }
    osveziAkoNijeStiglo(verzija);
  };

  const izaberiZaKopiranje = (stavka: IzabranaStavka) => {
    setCopySource(stavka);
    setCopyTargets(new Set());
    setCopyTermTypeId('');
  };
  const onSelectCopySource = (term: AdminTerm) =>
    izaberiZaKopiranje({ vrsta: 'termin', id: term.id, label: swapTermLabel(term), testiranje: isTestingTerm(term) });
  const onSelectCopySourceZahtev = (z: PendingZahtevCalendar) => izaberiZaKopiranje({ vrsta: 'zahtev', id: z.id, label: zahtevLabel(z) });

  const onToggleCopyTarget = (date: string, slot: number) => {
    if (!copySource) return;
    const key = `${date}|${slot}`;
    setCopyTargets((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // Čas bez instruktora se uvek kopira sa detetom (i vrstom) – ostaje samo izbor učionice.
  const copyIzZahteva = copySource?.vrsta === 'zahtev';
  const copyIzTestiranja = !!copySource?.testiranje;
  const copyFieldsAnyChecked = copyIzZahteva || copyFields.instruktor || copyFields.ucionica || copyFields.klijent;

  const confirmCopy = async () => {
    const verzija = verzijaPodataka.current;
    if (!copySource || copyTargets.size === 0 || !copyFieldsAnyChecked) return;
    const izvor = copySource;
    const targets = [...copyTargets].map((key) => {
      const [date, slotStr] = key.split('|');
      return { date, slotIndex: Number(slotStr) };
    });
    setCopySource(null);
    setCopyTargets(new Set());
    setCopyMode(false);
    setCopyLoading(true);
    const { failed } =
      izvor.vrsta === 'zahtev'
        ? await copyZahtevToSlotsAsAdmin(izvor.id, targets, { ucionica: copyFields.ucionica }, copyTermTypeId || undefined)
        : await copyTermToSlotsAsAdmin(izvor.id, targets, copyFields, copyTermTypeId || undefined);
    setCopyLoading(false);
    if (failed.length > 0) {
      toast.error(`Nije kopirano ${failed.length}/${targets.length} – ${failed.map((f) => `${f.date} (${f.error})`).join('; ')}`);
    } else {
      toast.success(`Kopirano ${targets.length}.`);
    }
    osveziAkoNijeStiglo(verzija);
  };

  const izaberiZaZamenu = (stavka: IzabranaStavka) => {
    if (!swapFirst) {
      setSwapFirst(stavka);
      return;
    }
    if (stavka.vrsta === swapFirst.vrsta && stavka.id === swapFirst.id) return;
    if (!swapSecond) setSwapSecond(stavka);
  };
  const onSelectTerm = (term: AdminTerm) => izaberiZaZamenu({ vrsta: 'termin', id: term.id, label: swapTermLabel(term) });
  const onSelectZahtevSwap = (z: PendingZahtevCalendar) => izaberiZaZamenu({ vrsta: 'zahtev', id: z.id, label: zahtevLabel(z) });

  const isSelected = (termId: string): 'first' | 'second' | null => {
    if (swapFirst?.vrsta === 'termin' && swapFirst.id === termId) return 'first';
    if (swapSecond?.vrsta === 'termin' && swapSecond.id === termId) return 'second';
    return null;
  };
  const isZahtevSwapSelected = (zahtevId: string) =>
    (swapFirst?.vrsta === 'zahtev' && swapFirst.id === zahtevId) || (swapSecond?.vrsta === 'zahtev' && swapSecond.id === zahtevId);

  const anyFieldChecked = swapFields.termin || swapFields.instruktor || swapFields.ucionica || swapFields.klijent;

  const confirmSwap = async () => {
    const verzija = verzijaPodataka.current;
    if (!swapFirst || !swapSecond || !anyFieldChecked) return;

    // Bar jedna strana je čas bez instruktora – bez optimističkog prikaza, server proverava sve.
    if (swapFirst.vrsta === 'zahtev' || swapSecond.vrsta === 'zahtev') {
      setSwapLoading(true);
      const res = await swapSaZahtevomAsAdmin(
        { vrsta: swapFirst.vrsta, id: swapFirst.id },
        { vrsta: swapSecond.vrsta, id: swapSecond.id },
        swapFields
      );
      setSwapLoading(false);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success('Zamenjeno.');
      resetSwapSelection();
      setSwapMode(false);
      osveziAkoNijeStiglo(verzija);
      return;
    }

    const aId = swapFirst.id;
    const bId = swapSecond.id;
    const prevTerms = terms;

    // Optimistički: ekran se menja odmah, mod se gasi kao da je gotovo – server potvrđuje u
    // pozadini. Ako ipak odbije zamenu (sudar, dvočas blok...), vraćamo prethodno stanje i javljamo.
    setTerms(applySwapOptimistically(terms, aId, bId, swapFields));
    resetSwapSelection();
    setSwapMode(false);

    const res = await swapTermsAsAdmin(aId, bId, swapFields);
    if (res.error) {
      setTerms(prevTerms);
      toast.error(res.error);
      return;
    }
    osveziAkoNijeStiglo(verzija);
  };

  const handleDrop = async (date: string, slot: number) => {
    const verzija = verzijaPodataka.current;
    if (!draggedTermId) return;
    const ok = window.confirm('Da li ste sigurni da želite da premestite ovaj termin na novi datum/vreme?');
    if (!ok) {
      setDraggedTermId(null);
      return;
    }
    // "z:id" = prevučen čas bez instruktora (zahtev).
    const res = draggedTermId.startsWith('z:')
      ? await moveZahtevAsAdmin(draggedTermId.slice(2), date, slot)
      : await moveTermAsAdmin(draggedTermId, date, slot);
    setDraggedTermId(null);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    osveziAkoNijeStiglo(verzija);
  };
  const base = '/admin/kalendar';
  const linkSuffix = filterQuery;

  let body: React.ReactNode;
  if (view === 'dan' && singleDay) {
    body = (
      <AdminDayView
        date={singleDay}
        terms={terms}
        otkazaniTermini={otkazaniTermini}
        pendingZahtevi={pendingZahtevi}
        linkSuffix={linkSuffix}
        base={base}
        draggedTermId={draggedTermId}
        onDropCell={(date, slot) => runMutation(() => handleDrop(date, slot))}
        maxTerminaPoSlotu={maxTerminaPoSlotu}
        zum={zum}
      />
    );
  } else if (view === 'mesec' && monthStart) {
    body = (
      <AdminMonthView
        monthStart={monthStart}
        terms={terms}
        pendingZahtevi={pendingZahtevi}
        showAll={!!filterClientId}
        linkSuffix={linkSuffix}
        base={base}
      />
    );
  } else {
    body = (
      <AdminWeekView
        startOfWeek={startOfWeek}
        brojNedelja={narednih + 1}
        ucitanoNedelja={narednihNedelja + 1}
        trenutnaNedelja={trenutnaNedelja}
        terms={terms}
        otkazaniTermini={otkazaniTermini}
        pendingZahtevi={pendingZahtevi}
        draggedTermId={draggedTermId}
        setDraggedTermId={setDraggedTermId}
        onDropCell={(date, slot) => runMutation(() => handleDrop(date, slot))}
        maxTerminaPoSlotu={maxTerminaPoSlotu}
        zum={zum}
      />
    );
  }

  // Potvrda aktivnog moda stoji i u zamrznutoj traci pored "Print / PDF" – posle klikanja po
  // kalendaru ne mora da se skroluje nazad do panela. Isti uslovi kao dugme u panelu ispod.
  const deleteCount = deleteSelection.size + deleteOtkazaniSelection.size + deleteZahteviSelection.size;
  const deleteDisabled = deleteCount === 0 || deleteLoading;
  const assignCount = assignSelection.size + assignZahteviSelection.size;
  const assignDisabled =
    (!assignInstructorChoice && !assignClassroomChoice && !assignTermTypeChoice && !assignNapomena.trim() && !assignNapomenaZameni) ||
    assignCount === 0 ||
    assignLoading;
  const swapDisabled = !swapFirst || !swapSecond || !anyFieldChecked || swapLoading;
  const copyDisabled = copyTargets.size === 0 || !copyFieldsAnyChecked || copyLoading;
  const bulkDisabled =
    (bulkGroupMode
      ? bulkGroupClientIds.length === 0 || !bulkInstructorChoice || !bulkTermCategoryId || bulkSlots.size === 0
      : !bulkClientId || bulkSlots.size === 0) || bulkLoading;
  const blockDisabled = blockSlots.size === 0 || blockLoading;
  const paidDisabled = paidSelection.size === 0 || paidLoading;
  const cancelDisabled = cancelSelection.size === 0 || cancelLoading;
  const moveDisabled = !moveSource || !moveTarget || moveLoading;
  const activeConfirm = paidMode
    ? { label: `Potvrdi plaćeno (${paidSelection.size})`, disabled: paidDisabled, color: 'bg-emerald-600 hover:bg-emerald-700' }
    : cancelMode
    ? { label: `Potvrdi otkazivanje (${cancelSelection.size})`, disabled: cancelDisabled, color: 'bg-stone-700 hover:bg-stone-800' }
    : moveMode
    ? { label: 'Potvrdi premeštanje', disabled: moveDisabled, color: 'bg-emerald-600 hover:bg-emerald-700' }
    : blockMode
    ? { label: `Blokiraj (${blockSlots.size})`, disabled: blockDisabled, color: 'bg-stone-800 hover:bg-stone-900' }
    : deleteMode
      ? { label: `Potvrdi brisanje (${deleteCount})`, disabled: deleteDisabled, color: 'bg-red-600 hover:bg-red-700' }
      : assignMode
        ? { label: `Potvrdi dodelu (${assignCount})`, disabled: assignDisabled, color: 'bg-emerald-600 hover:bg-emerald-700' }
        : swapMode
          ? { label: 'Potvrdi zamenu', disabled: swapDisabled, color: 'bg-emerald-600 hover:bg-emerald-700' }
          : copyMode
            ? { label: `Potvrdi kopiranje (${copyTargets.size})`, disabled: copyDisabled, color: 'bg-emerald-600 hover:bg-emerald-700' }
            : bulkMode
              ? { label: `Potvrdi zakazivanje (${bulkSlots.size})`, disabled: bulkDisabled, color: 'bg-emerald-600 hover:bg-emerald-700' }
              : null;
  const poljeTrake = 'max-w-[12rem] rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-sm text-stone-800';
  const runActiveConfirm = () => runMutation(async () => {
    if (paidMode) await confirmPaid();
    else if (cancelMode) await confirmCancel();
    else if (moveMode) await confirmMove();
    else if (blockMode) await confirmBlock();
    else if (deleteMode) await confirmDelete();
    else if (assignMode) await confirmAssign();
    else if (swapMode) await confirmSwap();
    else if (copyMode) await confirmCopy();
    else if (bulkMode) await confirmBulk();
  });

  return (
    <SwapContext.Provider
      value={{
        swapMode,
        isSelected,
        onSelectTerm,
        onDeleteOtkazani: (id) => runMutation(() => handleDeleteOtkazani(id)),
        onUrediOtkazan: (ot) => setUredjujeOtkazan({ ot, verzija: verzijaPodataka.current }),
        onOtvoriZahtev: (z) => setOtvorenZahtev(z),
        copyMode,
        copySourceId: copySource?.vrsta === 'termin' ? copySource.id : null,
        onSelectCopySource,
        isCopyTargetSelected: (date: string, slot: number) => copyTargets.has(`${date}|${slot}`),
        onToggleCopyTarget,
        deleteMode,
        isMarkedForDelete: (termId: string) => deleteSelection.has(termId),
        onToggleDeleteSelect,
        isOtkazaniMarkedForDelete: (id: string) => deleteOtkazaniSelection.has(id),
        onToggleOtkazaniDeleteSelect,
        isZahtevMarkedForDelete: (id: string) => deleteZahteviSelection.has(id),
        onToggleZahtevDeleteSelect,
        bulkMode,
        isBulkSelected: (date: string, slot: number) => bulkSlots.has(`${date}|${slot}`),
        onToggleBulkSlot,
        bulkInstructorId: bulkInstructorChoice,
        isBulkUnavailable: (date, slot) => bulkUnavailable.has(`${date}|${slot}`),
        blockMode,
        isBlockSelected: (date: string, slot: number) => blockSlots.has(`${date}|${slot}`),
        onToggleBlockSlot,
        getBlocked: (date: string, slot: number) => blokiraniByKey.get(`${date}|${slot}`),
        getInstructorBlocks: (date: string, slot: number) => instruktorBlokadeByKey.get(`${date}|${slot}`) ?? [],
        onUnblock: (id) => runMutation(() => handleUnblock(id)),
        assignMode,
        isMarkedForAssign: (termId: string) => assignSelection.has(termId),
        onToggleAssignSelect,
        isZahtevMarkedForAssign: (zahtevId: string) => assignZahteviSelection.has(zahtevId),
        onToggleAssignZahtevSelect,
        classroomsList,
        paidMode,
        paidSamoJedan,
        getPaketBroj: (paketId: string) => paketBrojById.get(paketId),
        paidSelectionState: (key: string) => {
          const p = paidSelection.get(key);
          return p ? (p.paketId || p.ukloni ? 'ukloni' : 'dodaj') : null;
        },
        onTogglePaid,
        onTogglePaidMany,
        getPaketStart,
        cancelMode,
        isCancelSelected: (key: string) => cancelSelection.has(key),
        onToggleCancel,
        moveMode,
        moveSourceId: moveSource?.vrsta === 'termin' ? moveSource.id : null,
        onSelectMoveSource,
        isMoveTarget: (date: string, slot: number) => !!moveTarget && moveTarget.date === date && moveTarget.slot === slot,
        onSelectMoveTarget,
        isZahtevSwapSelected,
        onSelectZahtevSwap,
        copySourceZahtevId: copySource?.vrsta === 'zahtev' ? copySource.id : null,
        onSelectCopySourceZahtev,
        moveSourceZahtevId: moveSource?.vrsta === 'zahtev' ? moveSource.id : null,
        onSelectMoveSourceZahtev,
        getZahtevNastavci: (date: string, slot: number) => zahtevNastavciByKey.get(`${date}|${slot}`) ?? BEZ_NASTAVAKA,
        getTermById: (id: string) => terminPoId.get(id),
      }}
    >
      {/* Kvačica „Prikaži časove bez instruktora“ je u zaglavlju (server) – stanje joj se daje kontekstom. */}
      <PodsetnikKontekst.Provider value={{ prikazan: podsetnikOtvoren, broj: podsetnikDatumi.length, promeni: promeniPodsetnik }}>
        {headerContent}
      </PodsetnikKontekst.Provider>
      <CalendarProgress active={navigating || mutationPending} />
      {otvorenZahtev && (
        <CasBezInstruktoraProzor
          cas={{
            id: otvorenZahtev.id,
            clientId: otvorenZahtev.client_id ?? null,
            ime: `${otvorenZahtev.client_ime}${otvorenZahtev.client_prezime ? ` ${otvorenZahtev.client_prezime}` : ''}`,
            kada: `${formatShortDate(otvorenZahtev.date)} ${TIME_SLOTS[otvorenZahtev.slot_index] ?? ''}`,
            vrsta: otvorenZahtev.term_type_naziv ?? null,
            ucionica: otvorenZahtev.classroom_naziv ?? null,
            napomena: otvorenZahtev.napomena ?? null,
            placanje: redniTitle(otvorenZahtev.redni) ?? null,
          }}
          instruktori={instructorsList}
          onClose={() => setOtvorenZahtev(null)}
          onDodeli={async (instructorId, izuzetak) => {
            const verzija = verzijaPodataka.current;
            const { failed } = await assignInstructorToZahteviAsAdmin(instructorId, [otvorenZahtev.id], izuzetak);
            if (failed.length > 0) return failed[0].error;
            const instr = instructorsList.find((i) => i.id === instructorId);
            toast.success(`Dodeljen instruktor${instr ? ` ${instr.ime} ${instr.prezime}` : ''}.`);
            osveziAkoNijeStiglo(verzija);
            return null;
          }}
          onObrisi={async () => {
            const verzija = verzijaPodataka.current;
            const id = otvorenZahtev.id;
            const { failed } = await deleteTermsAsAdmin([], [], [id]);
            if (failed.length > 0) return 'Čas nije obrisan. Pokušajte ponovo.';
            setPendingZahtevi((list) => list.filter((z) => z.id !== id));
            toast.success('Čas bez instruktora je obrisan.');
            osveziAkoNijeStiglo(verzija);
            return null;
          }}
        />
      )}
      {uredjujeOtkazan && (
        <UrediOtkazanCas
          otkazan={{
            id: uredjujeOtkazan.ot.id,
            ime: `${uredjujeOtkazan.ot.client_ime}${uredjujeOtkazan.ot.client_prezime ? ` ${uredjujeOtkazan.ot.client_prezime}` : ''}`,
            kada: `${formatShortDate(uredjujeOtkazan.ot.term_date)} ${TIME_SLOTS[uredjujeOtkazan.ot.slot_index] ?? ''}`,
            vrsta: uredjujeOtkazan.ot.term_type_naziv,
            instruktor: uredjujeOtkazan.ot.instructor_ime
              ? `${uredjujeOtkazan.ot.instructor_ime} ${uredjujeOtkazan.ot.instructor_prezime ?? ''}`.trim()
              : null,
            placeno: uredjujeOtkazan.ot.placeno,
            razlog: uredjujeOtkazan.ot.razlog ?? null,
          }}
          onClose={() => setUredjujeOtkazan(null)}
          onSacuvano={({ placeno, razlog }) => {
            const { ot, verzija } = uredjujeOtkazan;
            setOtkazaniTermini((list) => list.map((x) => (x.id === ot.id ? { ...x, placeno, razlog } : x)));
            // „x/6“ ostalih časova deteta se menja – stiže sa odgovorom akcije; ako ne stigne, osveži.
            osveziAkoNijeStiglo(verzija);
          }}
        />
      )}
      {podsetnikOtvoren && podsetnikDatumi.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <span className="font-semibold">⚠ Časovi bez instruktora/učionice:</span>
          <span className="flex flex-wrap gap-2.5 pt-1">
            {podsetnikDatumi.map((d) => (
              <span key={d} className="relative inline-flex">
                <button
                  type="button"
                  onClick={() => openZahtevDate(d)}
                  className="rounded-full bg-amber-200 py-0.5 pl-2 pr-3.5 font-medium text-amber-900 hover:bg-amber-300"
                >
                  {formatShortDate(d)}{new Date(d + 'T12:00:00').getFullYear()}.
                </button>
                <button
                  type="button"
                  title="Ukloni podsetnik za ovaj dan (časovi ostaju na kalendaru)"
                  aria-label={`Ukloni podsetnik za ${formatShortDate(d)}`}
                  onClick={() => runMutation(() => ukloniPodsetnik(d))}
                  className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full border border-amber-400 bg-white text-[10px] font-bold leading-none text-amber-800 shadow-sm hover:border-red-500 hover:bg-red-500 hover:text-white"
                >
                  ✕
                </button>
              </span>
            ))}
          </span>
        </div>
      )}
      {/* Zamrznuta (sticky) traka: dugmići modova, period sa Prethodna/Sledeća, potvrda aktivnog moda i Print,
          a ispod – u jednom redu – polja uključenog moda (bez objašnjenja), da ostanu vidljiva dok se skroluje. */}
      {/* Dok je neki mod uključen, traka (sa redom njegovih polja) je zamrznuta na svakom ekranu, i na telefonu;
          inače tek od 600px, da na telefonu ne zauzima ekran bez potrebe. */}
      <StickyBar
        enabled
        minWidth={swapMode || copyMode || deleteMode || bulkMode || assignMode || blockMode || paidMode || cancelMode || moveMode ? 0 : 600}
        topOffset={0}
        className="mb-4 rounded-xl border border-stone-200 bg-white p-3"
      >
        <div className="flex items-center gap-3 flex-nowrap overflow-x-auto overscroll-x-contain whitespace-nowrap [&>*]:shrink-0 lg:flex-wrap lg:overflow-visible lg:whitespace-normal">
          <button
            type="button"
            onClick={toggleSwapMode}
            className={`px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg text-sm font-medium ${
              swapMode ? 'bg-amber-600 text-white hover:bg-amber-700' : 'bg-stone-200 text-stone-700 hover:bg-stone-300'
            }`}
          >
            {swapMode ? 'Swap: uključen' : 'Swap'}
          </button>
          {swapLoading && <span className="text-sm text-stone-500">Menjam…</span>}
          <button
            type="button"
            onClick={toggleCopyMode}
            className={`px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg text-sm font-medium ${
              copyMode ? 'bg-amber-600 text-white hover:bg-amber-700' : 'bg-stone-200 text-stone-700 hover:bg-stone-300'
            }`}
          >
            {copyMode ? 'Copy: uključen' : 'Copy'}
          </button>
          {copyLoading && <span className="text-sm text-stone-500">Kopiram…</span>}
          <button
            type="button"
            onClick={toggleMoveMode}
            className={`px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg text-sm font-medium ${
              moveMode ? 'bg-amber-600 text-white hover:bg-amber-700' : 'bg-stone-200 text-stone-700 hover:bg-stone-300'
            }`}
          >
            {moveMode ? 'Premesti: uključeno' : 'Premesti'}
          </button>
          {moveLoading && <span className="text-sm text-stone-500">Premeštam…</span>}
          <button
            type="button"
            onClick={toggleDeleteMode}
            className={`px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg text-sm font-medium ${
              deleteMode ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-stone-200 text-stone-700 hover:bg-stone-300'
            }`}
          >
            {deleteMode ? 'Delete: uključen' : 'Delete'}
          </button>
          {deleteLoading && <span className="text-sm text-stone-500">Brišem…</span>}
          <button
            type="button"
            onClick={toggleCancelMode}
            className={`px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg text-sm font-medium ${
              cancelMode ? 'bg-stone-700 text-white hover:bg-stone-800' : 'bg-stone-200 text-stone-700 hover:bg-stone-300'
            }`}
          >
            {cancelMode ? 'Otkaži: uključeno' : 'Otkaži'}
          </button>
          {cancelLoading && <span className="text-sm text-stone-500">Otkazujem…</span>}
          <button
            type="button"
            onClick={toggleBulkMode}
            disabled={bulkLoading}
            title={bulkLoading ? 'Sačekajte da se prethodno zakazivanje završi i prikaže na kalendaru…' : undefined}
            className={`px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed ${
              bulkMode ? 'bg-amber-600 text-white hover:bg-amber-700' : 'bg-stone-200 text-stone-700 hover:bg-stone-300'
            }`}
          >
            {bulkMode ? 'Zakaži više časova: uključeno' : 'Zakaži više časova'}
          </button>
          {bulkLoading && <span className="text-sm text-stone-500">Zakazujem… (sačekajte da se prikaže na kalendaru)</span>}
          <button
            type="button"
            onClick={toggleAssignMode}
            className={`px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg text-sm font-medium ${
              assignMode ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-stone-200 text-stone-700 hover:bg-stone-300'
            }`}
          >
            {assignMode ? 'Dodeli instruktora/učionicu/vrstu/napomenu: uključeno' : 'Dodeli instruktora/učionicu/vrstu/napomenu'}
          </button>
          {assignLoading && <span className="text-sm text-stone-500">Dodeljujem…</span>}
          <button
            type="button"
            onClick={toggleBlockMode}
            className={`px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg text-sm font-medium ${
              blockMode ? 'bg-stone-800 text-white hover:bg-stone-900' : 'bg-stone-200 text-stone-700 hover:bg-stone-300'
            }`}
          >
            {blockMode ? 'Blokiraj termin(e): uključeno' : 'Blokiraj termin(e)'}
          </button>
          {blockLoading && <span className="text-sm text-stone-500">Blokiram…</span>}
          <button
            type="button"
            onClick={togglePaidMode}
            className={`px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg text-sm font-medium ${
              paidMode ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-stone-200 text-stone-700 hover:bg-stone-300'
            }`}
          >
            {paidMode ? 'Označi plaćeno: uključeno' : 'Označi plaćeno'}
          </button>
          {paidLoading && <span className="text-sm text-stone-500">Upisujem…</span>}
          <div className="ml-auto flex flex-nowrap items-center gap-2 lg:flex-wrap">
            <PeriodNav
              view={view}
              startOfWeek={startOfWeek}
              singleDay={singleDay}
              monthStart={monthStart}
              base={base}
              linkSuffix={linkSuffix}
              narednih={narednih}
              onNarednih={promeniNarednih}
              ucitava={ucitavaNedelje}
            />
            {activeConfirm && (
              <button
                type="button"
                onClick={runActiveConfirm}
                disabled={activeConfirm.disabled}
                className={`px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg text-sm font-semibold text-white shadow-sm disabled:opacity-40 disabled:cursor-not-allowed ${activeConfirm.color}`}
              >
                ✓ {activeConfirm.label}
              </button>
            )}
            {/* Da li ovaj računar uživo prima izmene sa drugih + ručno osvežavanje. */}
            <KalendarVeza onOsvezi={refreshCalendar} />
            <Link prefetch={false}
              href={`/admin/kalendar/print?week=${startOfWeek}`}
              className="hidden md:inline-flex px-3 py-1.5 rounded-lg text-sm font-medium bg-stone-100 text-stone-600 hover:bg-stone-200"
            >
              🖨 Print / PDF
            </Link>
          </div>
        </div>
        {/* Zakaži više časova: sve u jednom redu i zamrznuto zajedno sa trakom – bira se dok se skroluje kalendar.
            Potvrda je „✓ Potvrdi zakazivanje (N)“ desno u traci. */}
        {bulkMode && (
          <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-stone-200 pt-2 text-sm">
            <label className="flex shrink-0 items-center gap-1.5 font-medium text-stone-700" title="Više dece odjednom u istim terminima">
              <input
                type="checkbox"
                checked={bulkGroupMode}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setBulkGroupMode(checked);
                  // Grupa zahteva instruktora (zahtevi_za_cas ne podržavaju grupu) – ako nema
                  // izabranog, uzmi prvog da forma odmah bude ispravna.
                  if (checked && !bulkInstructorChoice) setBulkInstructorChoice(instructorsList[0]?.id ?? '');
                  if (checked && !bulkTermCategoryId) setBulkTermCategoryId(grupneKategorije[0]?.id ?? '');
                }}
              />
              Grupa
            </label>
            {bulkGroupMode ? (
              <KlijentIzborKompaktno
                visestruko
                clients={clients}
                value={bulkGroupClientIds}
                onChange={setBulkGroupClientIds}
                ariaLabel="Deca (grupa)"
                className="w-full sm:w-64"
              />
            ) : (
              <KlijentIzborKompaktno
                clients={clients}
                value={bulkClientId}
                onChange={setBulkClientId}
                ariaLabel="Dete"
                className="w-full sm:w-64"
              />
            )}
            {bulkGroupMode && (
              <select
                aria-label="Kategorija termina"
                title="Kategorija termina"
                value={bulkTermCategoryId}
                onChange={(e) => setBulkTermCategoryId(e.target.value)}
                className={poljeTrake}
              >
                {grupneKategorije.length === 0 && <option value="">— nema grupnih kategorija —</option>}
                {grupneKategorije.map((c) => (
                  <option key={c.id} value={c.id}>{c.naziv}</option>
                ))}
              </select>
            )}
            <select
              aria-label="Vrsta časa"
              title="Vrsta časa (nije obavezno)"
              value={bulkTermTypeId}
              onChange={(e) => setBulkTermTypeId(e.target.value)}
              className={poljeTrake}
            >
              <option value="">— vrsta časa —</option>
              {termTypes.map((tt) => (
                <option key={tt.id} value={tt.id}>{tt.naziv}</option>
              ))}
            </select>
            <select
              aria-label="Instruktor"
              title="Instruktor"
              value={bulkInstructorChoice}
              onChange={(e) => setBulkInstructorChoice(e.target.value)}
              className={poljeTrake}
            >
              {!bulkGroupMode && <option value="">bez instruktora (zahtev)</option>}
              {bulkGroupMode && !bulkInstructorChoice && <option value="">— instruktor —</option>}
              {instructorsList.map((i) => (
                <option key={i.id} value={i.id}>{i.ime} {i.prezime}</option>
              ))}
            </select>
            <select
              aria-label="Učionica"
              title="Učionica"
              value={bulkClassroomChoice}
              onChange={(e) => setBulkClassroomChoice(e.target.value)}
              className={poljeTrake}
            >
              <option value="">bez učionice</option>
              {classroomsList.map((c) => (
                <option key={c.id} value={c.id}>{c.naziv}</option>
              ))}
            </select>
            <input
              id="bulk-napomena"
              type="text"
              aria-label="Napomena za sve izabrane časove"
              title="Napomena za sve izabrane časove (nije obavezno)"
              value={bulkNapomena}
              maxLength={500}
              onChange={(e) => setBulkNapomena(e.target.value)}
              placeholder="Napomena za sve (nije obavezno)"
              className="min-w-[10rem] flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-800"
            />
            {/* Na računaru je „✓ Potvrdi zakazivanje“ desno u traci; na tabletu/telefonu taj red klizi, pa i ovde. */}
            <button
              type="button"
              onClick={() => runMutation(confirmBulk)}
              disabled={bulkDisabled}
              className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40 lg:hidden"
            >
              ✓ Potvrdi ({bulkSlots.size})
            </button>
          </div>
        )}
        {/* Ostali modovi: polja u jednom redu, zamrznuto zajedno sa trakom. Izabrano se vidi na kalendaru, a broj na
            „✓ Potvrdi …“ (objašnjenja su u Uputstvu). Na tabletu/telefonu red ima i svoje dugme za potvrdu,
            jer gornji red tamo klizi bočno. Delete nema polja – na računaru red se ne prikazuje. */}
        {(swapMode || copyMode || deleteMode || assignMode || blockMode || paidMode || cancelMode || moveMode) && (
          <div
            className={`mt-2 flex flex-wrap items-center gap-2 border-t border-stone-200 pt-2 text-sm text-stone-700${
              deleteMode ? ' lg:hidden' : ''
            }`}
          >
            {swapMode && (
              <>
                <span className="text-stone-500">Menja:</span>
                {(
                  [
                    ['termin', 'Termin'],
                    ['instruktor', 'Instruktor'],
                    ['ucionica', 'Učionica'],
                    ['klijent', 'Klijent'],
                  ] as const
                ).map(([k, naziv]) => (
                  <label key={k} className="flex items-center gap-1">
                    <input type="checkbox" checked={swapFields[k]} onChange={(e) => setSwapFields((f) => ({ ...f, [k]: e.target.checked }))} />
                    {naziv}
                  </label>
                ))}
                <IzborCip tekst={swapFirst?.label} prazno="1. kliknite termin" onUkloni={() => setSwapFirst(null)} />
                <span aria-hidden className="text-stone-400">⇄</span>
                <IzborCip tekst={swapSecond?.label} prazno="2. kliknite termin" onUkloni={() => setSwapSecond(null)} />
              </>
            )}
            {copyMode && (
              <>
                <IzborCip
                  tekst={copySource?.label}
                  prazno="1. kliknite termin koji kopirate"
                  naslov={
                    copyIzZahteva
                      ? 'Kopija je opet čas bez instruktora za isto dete.'
                      : copyIzTestiranja
                      ? 'Kopija je novo testiranje (mora imati instruktora).'
                      : undefined
                  }
                  onUkloni={() => {
                    setCopySource(null);
                    setCopyTargets(new Set());
                  }}
                />
                {copySource && (
                  <>
                    <span className="text-stone-500">Kopira:</span>
                    {!copyIzZahteva && (
                      <label className="flex items-center gap-1">
                        <input
                          type="checkbox"
                          checked={copyFields.instruktor}
                          onChange={(e) => setCopyFields((f) => ({ ...f, instruktor: e.target.checked }))}
                        />
                        Instruktor
                      </label>
                    )}
                    <label className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={copyFields.ucionica}
                        onChange={(e) => setCopyFields((f) => ({ ...f, ucionica: e.target.checked }))}
                      />
                      Učionica
                    </label>
                    {!copyIzZahteva && (
                      <label className="flex items-center gap-1">
                        <input
                          type="checkbox"
                          checked={copyFields.klijent}
                          onChange={(e) => setCopyFields((f) => ({ ...f, klijent: e.target.checked }))}
                        />
                        {copyIzTestiranja ? 'Deca sa testiranja' : 'Klijent'}
                      </label>
                    )}
                    {((copyFields.klijent && !copyIzTestiranja) || copyIzZahteva) && (
                      <select
                        aria-label="Vrsta časa kopije"
                        title="Vrsta časa kopije"
                        value={copyTermTypeId}
                        onChange={(e) => setCopyTermTypeId(e.target.value)}
                        className={poljeTrake}
                      >
                        <option value="">vrsta: kao original</option>
                        {termTypes.map((tt) => (
                          <option key={tt.id} value={tt.id}>{tt.naziv}</option>
                        ))}
                      </select>
                    )}
                    <span aria-hidden className="text-stone-400">→</span>
                    <IzborCip
                      tekst={
                        copyTargets.size === 0
                          ? null
                          : `${copyTargets.size} ${copyTargets.size % 10 === 1 && copyTargets.size % 100 !== 11 ? 'mesto' : 'mesta'}`
                      }
                      prazno="2. kliknite prazna mesta"
                      ton="zeleno"
                    />
                  </>
                )}
              </>
            )}
            {moveMode && (
              <>
                <IzborCip tekst={moveSource?.label} prazno="1. kliknite termin koji premeštate" />
                <span aria-hidden className="text-stone-400">→</span>
                <IzborCip
                  tekst={moveTarget ? `${formatShortDate(moveTarget.date)} ${TIME_SLOTS[moveTarget.slot] ?? ''}` : null}
                  prazno="2. kliknite novo mesto"
                  ton="zeleno"
                />
              </>
            )}
            {cancelMode && (
              <>
                <input
                  id="otkazi-razlog"
                  type="text"
                  aria-label="Razlog otkazivanja"
                  value={cancelRazlog}
                  maxLength={300}
                  onChange={(e) => setCancelRazlog(e.target.value)}
                  placeholder="Razlog otkazivanja (nije obavezno)"
                  className="min-w-[10rem] flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-800 sm:max-w-md"
                />
                <label
                  htmlFor="otkazi-naplaceno"
                  className="flex items-center gap-1.5 font-medium"
                  title="Naplaćen otkazan čas se računa u plaćene časove deteta."
                >
                  <input id="otkazi-naplaceno" type="checkbox" checked={cancelNaplaceno} onChange={(e) => setCancelNaplaceno(e.target.checked)} />
                  naplaćeno
                </label>
              </>
            )}
            {assignMode && (
              <>
                <select
                  aria-label="Instruktor"
                  title="Instruktor"
                  value={assignInstructorChoice}
                  onChange={(e) => setAssignInstructorChoice(e.target.value)}
                  className={poljeTrake}
                >
                  <option value="">instruktor: ne menjaj</option>
                  <option value={BEZ_INSTRUKTORA}>↩ bez instruktora (vrati u zahtev)</option>
                  {instructorsList.map((i) => (
                    <option key={i.id} value={i.id}>{i.ime} {i.prezime}</option>
                  ))}
                </select>
                <select
                  aria-label="Učionica"
                  title="Učionica"
                  value={assignClassroomChoice}
                  onChange={(e) => setAssignClassroomChoice(e.target.value)}
                  className={poljeTrake}
                >
                  <option value="">učionica: ne menjaj</option>
                  {classroomsList.map((c) => (
                    <option key={c.id} value={c.id}>{c.naziv}</option>
                  ))}
                </select>
                <select
                  aria-label="Vrsta časa"
                  title="Vrsta časa"
                  value={assignTermTypeChoice}
                  onChange={(e) => setAssignTermTypeChoice(e.target.value)}
                  className={poljeTrake}
                >
                  <option value="">vrsta: ne menjaj</option>
                  {termTypes.map((tt) => (
                    <option key={tt.id} value={tt.id}>{tt.naziv}</option>
                  ))}
                </select>
                <input
                  id="dodeli-napomena"
                  type="text"
                  aria-label="Napomena"
                  value={assignNapomena}
                  maxLength={500}
                  onChange={(e) => setAssignNapomena(e.target.value)}
                  placeholder="Napomena (prazno = ne menja)"
                  className="min-w-[10rem] flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-800 sm:max-w-xs"
                />
                <label
                  htmlFor="dodeli-napomena-zameni"
                  className="flex items-center gap-1.5"
                  title="Postojeća napomena se zamenjuje (prazno polje je briše). Bez ovoga nova se dopisuje ispod postojeće."
                >
                  <input
                    id="dodeli-napomena-zameni"
                    type="checkbox"
                    checked={assignNapomenaZameni}
                    onChange={(e) => setAssignNapomenaZameni(e.target.checked)}
                  />
                  zameni napomenu
                </label>
                {assignInstructorChoice && assignInstructorChoice !== BEZ_INSTRUKTORA && (
                  <label
                    htmlFor="dodeli-izuzetak"
                    className="flex items-center gap-1.5"
                    title="Izabrani instruktor sme da ima još jedan čas u istom bloku (npr. nastavak časa od 55 min i nov čas u isto vreme). Termin dobija oznaku ⇄."
                  >
                    <input id="dodeli-izuzetak" type="checkbox" checked={assignIzuzetak} onChange={(e) => setAssignIzuzetak(e.target.checked)} />
                    dupliranje predavača ⇄
                  </label>
                )}
              </>
            )}
            {blockMode && (
              <>
                <select
                  aria-label="Za koga se blokira"
                  title="Za koga se blokira"
                  value={blockInstructorId}
                  onChange={(e) => setBlockInstructorId(e.target.value)}
                  className={poljeTrake}
                >
                  <option value="">Svi instruktori (ceo termin)</option>
                  {instructorsList.map((i) => (
                    <option key={i.id} value={i.id}>
                      Samo {i.ime} {i.prezime}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  aria-label="Zašto se blokira"
                  value={blockNapomena}
                  onChange={(e) => setBlockNapomena(e.target.value)}
                  placeholder="Zašto se blokira (npr. praznik)"
                  className="min-w-[10rem] flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-800 sm:max-w-md"
                />
                {blockConflicts.length > 0 && (
                  <details className="rounded-lg border border-red-300 bg-red-50 px-2 py-1 text-red-800">
                    <summary className="cursor-pointer text-xs font-semibold">
                      ⚠ Već zakazano u {blockConflicts.length} – treba premestiti
                    </summary>
                    <ul className="mt-1 max-h-40 list-inside list-disc space-y-0.5 overflow-y-auto text-xs">
                      {blockConflicts.map((c) => (
                        <li key={c.key}>{c.label}</li>
                      ))}
                    </ul>
                  </details>
                )}
              </>
            )}
            {paidMode && (
              <>
                {!paketiMigracija && (
                  <span className="rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-amber-900">
                    Prvo pokrenite migraciju 049_placeni_paketi.sql
                  </span>
                )}
                <label
                  className="flex items-center gap-1.5 font-medium"
                  title="Klik na dete: plaćen je samo taj čas. Bez ovoga: taj čas i sledećih 5 časova deteta."
                >
                  <input type="checkbox" checked={paidSamoJedan} onChange={(e) => setPaidSamoJedan(e.target.checked)} />
                  samo ovaj čas (umesto 6)
                </label>
                {view === 'mesec' && <span className="text-amber-800">Za izbor pređite na nedelju ili dan.</span>}
              </>
            )}
            {activeConfirm && (
              <button
                type="button"
                onClick={runActiveConfirm}
                disabled={activeConfirm.disabled}
                className={`ml-auto shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-40 lg:hidden ${activeConfirm.color}`}
              >
                ✓ {activeConfirm.label}
              </button>
            )}
          </div>
        )}
      </StickyBar>
      <BojeKalendaraContext.Provider value={bojeKalendara}>
        <SortTerminaContext.Provider value={redosledTerminaFn}>{body}</SortTerminaContext.Provider>
      </BojeKalendaraContext.Provider>
    </SwapContext.Provider>
  );
}

/** Boje redova za decu u jednom terminu (slotu): 1. dete prva boja, 2. druga… – po redosledu u slotu,
 * ne po učionici, da se na prvi pogled vidi koliko dece je u isto vreme. */
const CHILD_ROW_COLORS = [
  { bg: '#fef3c7', bar: '#f59e0b' }, // žuta
  { bg: '#dbeafe', bar: '#3b82f6' }, // plava
  { bg: '#dcfce7', bar: '#22c55e' }, // zelena
  { bg: '#fce7f3', bar: '#ec4899' }, // roze
  { bg: '#ccfbf1', bar: '#14b8a6' }, // tirkizna (ljubičasta je rezervisana za hover)
  { bg: '#ffedd5', bar: '#f97316' }, // narandžasta
];

/** bezPozadine (boje „po predavaču“): red deteta je providan – vidi se boja termina, a decu i dalje
 * razlikuje obojena traka levo. */
function childRowStyle(index: number, bezPozadine = false): React.CSSProperties {
  const c = CHILD_ROW_COLORS[index % CHILD_ROW_COLORS.length];
  return bezPozadine ? { borderLeft: `4px solid ${c.bar}` } : { backgroundColor: c.bg, borderLeft: `4px solid ${c.bar}` };
}

/** Admin → Podešavanja → Boje na kalendaru. 'predavac': pozadina termina je svetlija boja predavača, čas bez
 * instruktora je siv (a naziv učionice obojen). 'belo': bela kartica, boja predavača samo na imenu. */
const BojeKalendaraContext = createContext<BojeKalendara>(BOJE_KALENDARA_PODRAZUMEVANO);

function isUnpaid(redni: Redni | null | undefined): boolean {
  return !!redni && redni[0] > redni[1];
}

/** Plaćanje deteta na kalendaru (bez crvenih okvira i natpisa): u gornjem desnom uglu reda zeleni ✓ =
 * plaćeno, crveni trougao sa „!“ = nije plaćeno (paket potrošen). Uz plaćen čas i kratko „x/y“ – uvek
 * u paketu od 6 (narandžasto = poslednji plaćeni), i „⚠ 2×“ kad je na času zanemarena dupla oznaka; ceo opis
 * je u oblačiću. Red deteta mora biti `relative` sa malo mesta
 * desno (PADDING_ZA_ZNAK). uUglu=false: znak u redu teksta (otkazan čas – u njegovom uglu su ✎ ✕). */
function RedniBroj({ redni, uUglu = true }: { redni: Redni; uUglu?: boolean }) {
  const [x, y] = redni;
  const dupla = imaDupluOznaku(redni);
  return (
    <>
      {(x <= y || dupla) && (
        <span className="ml-auto inline-flex shrink-0 items-baseline gap-1 whitespace-nowrap text-[11px] tabular-nums">
          {/* Dupla oznaka „plaćeno“ na ovom času – zanemarena; opis u oblačiću. */}
          {dupla && (
            <span className="rounded bg-amber-400 px-1 font-bold text-amber-950" title="Dupla oznaka „plaćeno“ – zanemarena">
              ⚠ 2×
            </span>
          )}
          {/* Plaćanje preneto sa otkazanog/pomerenog časa – ovaj čas je već plaćen; opis u oblačiću. */}
          {x <= y && jePreneto(redni) && (
            <span className="font-bold text-emerald-700" title="Plaćanje preneto sa ranijeg (otkazanog) časa">
              ↪
            </span>
          )}
          {x <= y && <span className={x === y ? 'font-bold text-amber-700' : 'font-medium text-emerald-700'}>{x}/{y}</span>}
        </span>
      )}
      <PlacenoZnak neplacen={x > y} uUglu={uUglu} naslov={x > y ? 'Nije plaćeno' : `Plaćeno – ${x}. od ${y}`} />
    </>
  );
}

/** Mesto desno u redu deteta za znak plaćanja u uglu. */
const PADDING_ZA_ZNAK = { paddingRight: 22 };

/** Prvi neplaćeni čas deteta – odmah posle potrošenog paketa (npr. 7/6): tu ide brzo „💰 +6“. */
function prviNeplacen(redni: Redni | null | undefined): boolean {
  return !!redni && redni[0] === redni[1] + 1;
}

function redniTitle(redni: Redni | null | undefined): string | undefined {
  if (!redni) return undefined;
  const [x, y] = redni;
  const tekst =
    x > y
      ? `Nije plaćeno – paket od ${y} časova je potrošen (ovo je ${x}. čas od poslednje oznake „plaćeno“).`
      : x === y
      ? `${x}. čas od ${y} plaćenih – poslednji plaćeni.`
      : `${x}. čas od ${y} plaćenih – posle njega ostaje još ${y - x} plaćenih.`;
  return [tekst, jePreneto(redni) ? `↪ ${PRENETO_TEKST}` : '', imaDupluOznaku(redni) ? `⚠ ${DUPLA_OZNAKA_TEKST}` : '']
    .filter(Boolean)
    .join('\n\n');
}

function isTestingTerm(term: AdminTerm): boolean {
  const tcRaw = term.term_category;
  return Array.isArray(tcRaw) ? (tcRaw as { is_testing: boolean }[])[0]?.is_testing === true : tcRaw?.is_testing === true;
}

/** Koliko redova (dece) termin zauzima u ćeliji – za nastavak boja kroz sve termine u istom slotu. */
function childRowCount(term: AdminTerm): number {
  if (isAutoSpillover(term)) return 0;
  return isTestingTerm(term) ? (term.potential_clients ?? []).length : (term.predavanja ?? []).length;
}

/** Pomak boje za svaki termin u slotu: drugi termin nastavlja boje tamo gde je prvi stao. */
function childRowOffsets(terms: AdminTerm[]): number[] {
  let acc = 0;
  return terms.map((t) => {
    const start = acc;
    acc += childRowCount(t);
    return start;
  });
}

/** Vizuelni sadržaj termin-kartice (instruktor/vrsta + deca u redovima naizmeničnih boja) – bez
 * klika/href-a, da se može koristiti i u modovima (blokiranje, više časova) i u normalnom prikazu.
 * rowOffset = koliko je dece već prikazano iznad u istom slotu (da boje idu redom kroz ceo slot). */
function TermCardVisual({ term, rowOffset = 0 }: { term: AdminTerm; rowOffset?: number }) {
  const swap = useContext(SwapContext);
  const uBoji = useContext(BojeKalendaraContext) === 'predavac';
  const instructorColor = term.instructor?.color ?? DEFAULT_COLOR;
  if (isAutoSpillover(term)) {
    const instructorName = term.instructor ? `${term.instructor.ime} ${term.instructor.prezime}` : '—';
    return (
      <div
        className={`rounded-lg border-2 border-dashed p-2 text-xs text-stone-500${uBoji ? '' : ' border-stone-300 bg-stone-50'}`}
        style={uBoji ? { backgroundColor: svetlaBoja(instructorColor, POZADINA_UDEO / 2), borderColor: svetlaBoja(instructorColor, OKVIR_UDEO) } : undefined}
      >
        <span className="font-medium">↳ Nastavak dužeg časa</span>
        <span className="block text-[11px] mt-0.5">{instructorName}</span>
      </div>
    );
  }
  const predavanja = term.predavanja ?? [];
  const instructorName = term.instructor ? `${term.instructor.ime} ${term.instructor.prezime}` : '—';
  const classroomName = term.classroom?.naziv ?? null;
  const isTesting = isTestingTerm(term);
  const potentialClients = term.potential_clients ?? [];
  const tt = predavanja[0]?.term_type;
  const vrsta = Array.isArray(tt) ? tt[0]?.naziv : tt?.naziv;
  const rowStyle = (i: number) => childRowStyle(rowOffset + i, uBoji);

  // Napomena termina se ne ispisuje u rasporedu – vidi se u oblačiću (prelaz mišem preko termina).
  const napomena = term.napomena && term.napomena !== AUTO_SPILLOVER_NAPOMENA ? term.napomena : null;

  return (
    <Oblacic
      naslov={napomena ? 'Napomena' : term.dozvoli_preklapanje ? 'Izuzetak: dupliranje predavača' : 'Termin'}
      ton={napomena ? 'napomena' : term.dozvoli_preklapanje ? 'izuzetak' : 'termin'}
      kasnjenje={napomena || term.dozvoli_preklapanje ? undefined : 500}
      sadrzaj={
        <>
          {napomena && <OblacicRed>{napomena}</OblacicRed>}
          {term.dozvoli_preklapanje && (
            <OblacicRed naslov={napomena ? 'Izuzetak ⇄' : undefined}>
              Predavač u ovom bloku ima još jedan čas (dupliranje predavača).
            </OblacicRed>
          )}
          <OblacicRed naslov="Predavač">{instructorName}</OblacicRed>
          <OblacicRed naslov="Učionica">{classroomName ?? 'bez učionice'}</OblacicRed>
          {!isTesting && vrsta && <OblacicRed naslov="Vrsta časa">{vrsta}</OblacicRed>}
        </>
      }
    >
    <div
      className={`rounded-lg border overflow-hidden text-sm${uBoji ? '' : ' border-stone-200 bg-white'}`}
      // Boje „po predavaču“: cela kartica u svetlijoj boji predavača (kao blagi hover), okvir malo jači.
      style={uBoji ? { backgroundColor: svetlaBoja(instructorColor, POZADINA_UDEO), borderColor: svetlaBoja(instructorColor, OKVIR_UDEO) } : undefined}
    >
      <div className="flex items-baseline justify-between gap-1 px-2 py-0.5 text-[11px] leading-tight">
        {/* Svetla boja (npr. žuta) se za tekst malo potamni da se ime čita. */}
        <span className="font-semibold truncate" style={{ color: bojaZaTekst(instructorColor) }}>
          <span className="lg:hidden">
            {term.instructor ? shortInstructorLabel(term.instructor.ime, term.instructor.prezime) : '—'}
          </span>
          <span className="hidden lg:inline">{instructorName}</span>
        </span>
        <span className="flex min-w-0 items-baseline gap-1">
          {term.dozvoli_preklapanje && (
            <OblacicDugme
              oznaka="Izuzetak: dupliranje predavača – prikaži objašnjenje"
              className="shrink-0 rounded bg-violet-100 px-1 text-[10px] font-bold leading-tight text-violet-800"
            >
              ⇄
            </OblacicDugme>
          )}
          {napomena && (
            <OblacicDugme oznaka="Prikaži napomenu" className="shrink-0 text-[12px] leading-none">
              💬
            </OblacicDugme>
          )}
          {!isTesting && vrsta && <span className="truncate text-stone-500">{vrsta}</span>}
          {classroomName && (
            <span className={`shrink-0 rounded px-1 font-medium${uBoji ? ' bg-white/70 text-stone-700' : ' bg-stone-100 text-stone-600'}`}>
              {/* Uzak ekran: samo broj učionice ("2-Sperry" → "uč. 2"). */}
              <span className="lg:hidden">uč. {shortClassroomLabel(classroomName)}</span>
              <span className="hidden lg:inline">{classroomName}</span>
            </span>
          )}
        </span>
      </div>
      {/* Svoj red preko cele širine – u uskoj koloni (tablet) ga instruktor i učionica ne mogu istisnuti. */}
      {isTesting && (
        <div className="bg-red-50 px-2 py-0.5 text-[10px] font-bold uppercase leading-tight tracking-wide text-red-700">Testiranje</div>
      )}
      {isTesting ? (
        potentialClients.length === 0 ? (
          <span className="block px-2 pb-1 text-xs text-stone-400">Nema prijavljenih</span>
        ) : (
          <ul className="pl-0 list-none">
            <TruncatedNameList
              itemClassName=""
              items={sortByFullName(potentialClients, (pc) => `${pc.ime ?? ''} ${pc.prezime ?? ''}`.trim()).map((pc, i) => {
                const ime = `${pc.ime ?? ''}${pc.prezime ? ` ${pc.prezime}` : ''}`;
                const otkaziKey = `t:${pc.id}`;
                const otkazuje = swap.cancelMode && swap.isCancelSelected(otkaziKey);
                // Označi plaćeno: dete sa testiranja (nije klijent) – plaćanje se pamti na njemu (migracija 054).
                const placenoStanje = swap.paidMode ? swap.paidSelectionState(otkaziKey) : null;
                const klik = swap.cancelMode || swap.paidMode;
                return {
                  key: pc.id,
                  content: (
                    <Oblacic
                      naslov="Označi plaćeno"
                      ton="placeno"
                      sadrzaj={
                        swap.paidMode ? (
                          <OblacicRed naslov={`${ime} (testiranje)`}>
                            {pc.placeno ? 'Klik: skida se oznaka „plaćeno“.' : 'Klik: testiranje je plaćeno.'}
                          </OblacicRed>
                        ) : null
                      }
                    >
                    <div
                      style={pc.placeno ? { ...rowStyle(i), ...PADDING_ZA_ZNAK } : rowStyle(i)}
                      role={klik ? 'button' : undefined}
                      onClick={
                        klik
                          ? (e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              const opis = `${formatShortDate(term.date)} ${TIME_SLOTS[term.slot_index] ?? ''} · ${ime} (testiranje)`;
                              if (swap.cancelMode) swap.onToggleCancel(otkaziKey, opis);
                              else swap.onTogglePaid(paidPickTestiranje(term, pc));
                            }
                          : undefined
                      }
                      className={`relative px-2 py-1 text-[12px] leading-snug text-stone-900${klik ? ' cursor-pointer hover:brightness-95' : ''}${
                        otkazuje ? ' ring-2 ring-inset ring-stone-700' : ''
                      }${placenoStanje === 'dodaj' ? ' ring-2 ring-inset ring-emerald-600' : placenoStanje === 'ukloni' ? ' ring-2 ring-inset ring-red-600' : ''}`}
                    >
                      <span className={`font-semibold${otkazuje ? ' line-through' : ''}`}>{ime}</span>
                      {pc.ime_roditelja && <span className="block text-stone-600">rod: {pc.ime_roditelja}</span>}
                      {pc.mobilni_roditelja && <span className="block text-stone-600">{pc.mobilni_roditelja}</span>}
                      {otkazuje && <span className="block text-[11px] font-bold text-stone-700">✕ otkazuje se</span>}
                      {placenoStanje === 'dodaj' ? (
                        <span className="block text-[11px] font-bold text-emerald-700">✓ testiranje plaćeno</span>
                      ) : placenoStanje === 'ukloni' ? (
                        <span className="block text-[11px] font-bold text-red-700">✕ skini plaćeno</span>
                      ) : null}
                      {pc.placeno && <PlacenoZnak neplacen={false} naslov="Testiranje plaćeno" />}
                    </div>
                    </Oblacic>
                  ),
                };
              })}
            />
          </ul>
        )
      ) : predavanja.length > 0 ? (
        <ul className="pl-0 list-none">
          <TruncatedNameList
            itemClassName=""
            items={sortByFullName(predavanja, (p) => (p.client ? `${p.client.ime ?? ''} ${p.client.prezime ?? ''}`.trim() : '')).map((p, i) => ({
              key: p.id,
              content: (() => {
                const ime = p.client ? `${p.client.ime ?? ''} ${p.client.prezime ?? ''}`.trim() || '—' : '—';
                const paidPick = swap.paidMode ? paidPickPredavanje(term, p, swap.getPaketStart) : null;
                const paidState = paidPick ? swap.paidSelectionState(paidPick.key) : null;
                const paketId = paidPick?.paketId;
                const klik = !!paidPick;
                const otkaziKey = `p:${p.id}`;
                const otkazuje = swap.cancelMode && swap.isCancelSelected(otkaziKey);
                // Oblačić deteta (umesto crnog sistemskog teksta): u modu Označi plaćeno – šta klik radi;
                // inače koji je ovo plaćeni čas, ili da nije plaćen.
                const neplacen = isUnpaid(p.redni);
                // Već plaćen čas (a nije početak paketa): nova oznaka „plaćeno“ tu ne može – tek od prvog
                // časa posle 6. plaćenog (server je i tako ne bi upisao, migracija 063).
                const vecPlacen = klik && !paketId && !!p.redni && p.redni[0] <= p.redni[1];
                const tVrsta = Array.isArray(p.term_type) ? p.term_type[0]?.naziv : p.term_type?.naziv;
                const detaljiDeteta = klik ? (
                  <OblacicRed>
                    {vecPlacen
                      ? `Ovaj čas je već plaćen (${p.redni?.[0]}/${p.redni?.[1]}) – ovde se ne može označiti ponovo. Novih 6 tek od prvog časa posle 6. plaćenog.`
                      : swap.paidSamoJedan
                      ? 'Klik: plaćen je samo ovaj čas.'
                      : 'Klik: plaćeno od ovog časa – ovaj i sledećih 5 časova deteta.'}
                  </OblacicRed>
                ) : p.redni ? (
                  <>
                    <OblacicRed naslov={ime}>{redniTitle(p.redni)}</OblacicRed>
                    {tVrsta && <OblacicRed naslov="Vrsta časa">{tVrsta}</OblacicRed>}
                    {prviNeplacen(p.redni) && <OblacicRed naslov="💰 +6">Označava narednih 6 časova deteta kao plaćene, od ovog časa.</OblacicRed>}
                  </>
                ) : null;
                const brzoPlaceno = !swap.paidMode && !swap.cancelMode && prviNeplacen(p.redni) && !!(p.client_id ?? p.client?.id);
                return (
                  <Oblacic
                    naslov={klik ? 'Označi plaćeno' : neplacen ? 'Nije plaćeno' : 'Plaćeni časovi'}
                    ton={klik ? 'placeno' : neplacen ? 'nijePlaceno' : 'placeno'}
                    sadrzaj={detaljiDeteta}
                  >
                  <div
                    style={p.redni ? { ...rowStyle(i), ...PADDING_ZA_ZNAK } : rowStyle(i)}
                    role={klik || swap.cancelMode ? 'button' : undefined}
                    onClick={
                      swap.cancelMode
                        ? (e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            swap.onToggleCancel(otkaziKey, `${formatShortDate(term.date)} ${TIME_SLOTS[term.slot_index] ?? ''} · ${ime}`);
                          }
                        : paidPick
                        ? (e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (vecPlacen) {
                              toast.error(porukaOdbijenoPlaceno(1));
                              return;
                            }
                            swap.onTogglePaid(paidPick);
                          }
                        : undefined
                    }
                    className={`relative flex flex-wrap items-baseline gap-x-1 px-2 py-1 text-[13px] sm:text-sm leading-snug font-semibold text-stone-900 antialiased${
                      klik || swap.cancelMode ? ' cursor-pointer hover:brightness-95' : ''
                    }${paidState === 'dodaj' ? ' ring-2 ring-inset ring-emerald-600' : paidState === 'ukloni' ? ' ring-2 ring-inset ring-red-600' : ''}${
                      otkazuje ? ' ring-2 ring-inset ring-stone-700' : ''
                    }`}
                  >
                    <span className={`min-w-0 break-words${otkazuje ? ' line-through' : ''}`}>{ime}</span>
                    {p.redni && <RedniBroj redni={p.redni} />}
                    {brzoPlaceno && (
                      <BrzoPlacenoDugme
                        clientId={(p.client_id ?? p.client?.id) as string}
                        termTypeId={p.term_type_id ?? null}
                        datum={term.date}
                        slot={term.slot_index}
                        opis={`${formatShortDate(term.date)} ${TIME_SLOTS[term.slot_index] ?? ''} · ${ime}`}
                      />
                    )}
                    {otkazuje && <span className="w-full text-[11px] font-bold text-stone-700">✕ otkazuje se</span>}
                    {paidState === 'dodaj' ? (
                      <span className="w-full text-[11px] font-bold text-emerald-700">
                        {swap.paidSamoJedan ? '✓ plaćen samo ovaj čas' : '✓ plaćeno od ovde (6 časova)'}
                      </span>
                    ) : paidState === 'ukloni' ? (
                      <span className="w-full text-[11px] font-bold text-red-700">✕ ukloni oznaku plaćeno</span>
                    ) : paketId ? (
                      <span className="w-full text-[11px] font-semibold text-emerald-700">
                        {swap.getPaketBroj(paketId) === 1 ? '💰 plaćen ovaj čas' : '💰 od ovde'}
                      </span>
                    ) : null}
                  </div>
                  </Oblacic>
                );
              })(),
            }))}
          />
        </ul>
      ) : (
        <span className="block px-2 pb-1 text-xs text-stone-500">+ radionica</span>
      )}
    </div>
    </Oblacic>
  );
}

/** Termin sa praznim mestima iznad njega (Po predavaču, nedeljni prikaz): prazno mesto je tačno visine
 * termina u tom redu prethodnog dana (nevidljiva kopija), pa je ovaj termin u istoj liniji kao isti predavač juče. */
function SaPraznim({ pre, children }: { pre?: AdminTerm[]; children: React.ReactNode }) {
  if (!pre || pre.length === 0) return <>{children}</>;
  return (
    <>
      {pre.map((visina, i) => (
        <div key={`prazno-${i}`} className="relative" aria-hidden inert>
          <div className="invisible">
            <TermCardVisual term={visina} />
          </div>
          <div className="absolute inset-0 rounded-lg border border-dashed border-stone-300 bg-stone-50/50" />
        </div>
      ))}
      {children}
    </>
  );
}

function AdminCellContent({
  termsInSlot,
  otkazaniInSlot,
  pendingZahteviInSlot,
  emptyDate,
  emptySlot,
  draggedTermId,
  setDraggedTermId,
  onDropCell,
  maxTerminaPoSlotu,
  prazanIspred,
}: {
  termsInSlot: AdminTerm[];
  /** Nedeljni prikaz, Po predavaču: id termina → prazna mesta iznad njega (da bude u liniji sa prethodnim danom). */
  prazanIspred?: Map<string, AdminTerm[]>;
  otkazaniInSlot: OtkazaniTerminCalendar[];
  pendingZahteviInSlot: PendingZahtevCalendar[];
  emptyDate: string;
  emptySlot: number;
  draggedTermId: string | null;
  setDraggedTermId: (id: string | null) => void;
  onDropCell: (date: string, slot: number) => void | Promise<void>;
  maxTerminaPoSlotu: number;
}) {
  const swap = useContext(SwapContext);
  const uBoji = useContext(BojeKalendaraContext) === 'predavac';
  const newTermHref = `/admin/termin/novi?date=${emptyDate}&slot=${emptySlot}`;
  const newTestHref = `${newTermHref}&cat=testing`;
  const slotCount = termsInSlot.length;
  const blocked = swap.getBlocked(emptyDate, emptySlot);
  const canAddParallelTerm = slotCount < maxTerminaPoSlotu && !blocked;
  // Gde sme da se premesti izabrano: termin u svaku drugu ćeliju, čas bez instruktora takođe.
  const moveCilj =
    swap.moveMode &&
    (swap.moveSourceId
      ? !termsInSlot.some((t) => t.id === swap.moveSourceId)
      : !!swap.moveSourceZahtevId && !pendingZahteviInSlot.some((z) => z.id === swap.moveSourceZahtevId));
  // Prevlačenje: čas bez instruktora ne zauzima mesto termina, pa sme u svako neblokirano vreme.
  const vuceZahtev = !!draggedTermId && draggedTermId.startsWith('z:');
  const mozeDaPrimi = !!draggedTermId && (vuceZahtev ? !blocked : canAddParallelTerm);
  const zahtevNastavci = swap.getZahtevNastavci(emptyDate, emptySlot);

  const BlockedBadge = blocked ? (
    <div className="rounded-lg border-2 border-stone-400 bg-[repeating-linear-gradient(45deg,#e7e5e4,#e7e5e4_6px,#f5f5f4_6px,#f5f5f4_12px)] p-2 text-xs text-stone-700">
      <div className="flex items-start justify-between gap-1">
        <span className="font-semibold">⛔ Blokirano</span>
        {!swap.blockMode && (
          <button
            type="button"
            title="Odblokiraj termin"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              swap.onUnblock(blocked.id);
            }}
            className="shrink-0 rounded px-1 text-[11px] font-medium text-stone-500 underline decoration-dotted hover:text-red-700"
          >
            Odblokiraj
          </button>
        )}
      </div>
      {blocked.napomena && <span className="block mt-0.5 break-words">{blocked.napomena}</span>}
      {slotCount > 0 && <span className="block mt-1 font-medium text-red-700">Zakazano ovde – treba premestiti</span>}
    </div>
  ) : null;

  const instrBlocks = swap.getInstructorBlocks(emptyDate, emptySlot);
  const InstructorBlocksBadge = instrBlocks.length > 0 ? (
    <div className="space-y-0.5">
      {instrBlocks.map((b) => (
        <div
          key={b.id}
          title={
            b.nedeljna
              ? 'Stalna nedeljna blokada instruktora – menja se u Blokirani termini → Nedeljne blokade (ili kod instruktora u Moje blokade).'
              : 'Ovaj instruktor ne može dobiti čas u ovo vreme; ostali mogu.'
          }
          className="flex items-start justify-between gap-1 rounded border border-dashed border-stone-400 bg-stone-100 px-1.5 py-0.5 text-[10px] leading-tight text-stone-700"
        >
          <span className="min-w-0 break-words">
            <span className="font-semibold">⛔ {b.instructor_naziv ?? 'Instruktor'}</span>
            {b.nedeljna ? ' ↻' : ''}
            {b.napomena ? ` – ${b.napomena}` : ''}
          </span>
          {!b.nedeljna && (
            <button
              type="button"
              title="Ukloni ovu blokadu instruktora"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                swap.onUnblock(b.id);
              }}
              className="shrink-0 leading-none text-stone-400 hover:text-red-600"
            >
              ✕
            </button>
          )}
        </div>
      ))}
    </div>
  ) : null;

  const rowOffsets = childRowOffsets(termsInSlot);

  // Bez aktivnog moda klik na otkazan čas otvara naknadnu izmenu (naplaćen + razlog/komentar).
  const otkazanMozeIzmena = !(
    swap.swapMode ||
    swap.copyMode ||
    swap.deleteMode ||
    swap.assignMode ||
    swap.paidMode ||
    swap.cancelMode ||
    swap.moveMode ||
    swap.bulkMode ||
    swap.blockMode
  );
  const CancelledEntries = otkazaniInSlot.length > 0 ? (
    <div className="mt-1 space-y-1">
      {otkazaniInSlot.map((ot) => {
        const otkazaniSelected = swap.deleteMode && swap.isOtkazaniMarkedForDelete(ot.id);
        // Označi plaćeno: otkazan čas može biti naplaćen (ili se ta oznaka skida).
        const otkPaidKey = `o:${ot.id}`;
        const otkPaidState = swap.paidMode ? swap.paidSelectionState(otkPaidKey) : null;
        const otkIme = `${ot.client_ime}${ot.client_prezime ? ` ${ot.client_prezime}` : ''}`;
        // Status, razlog i instruktor se ne ispisuju u rasporedu – vide se u oblačiću.
        const otkOblacic = (
          <>
            {swap.paidMode && (
              <OblacicRed naslov="Označi plaćeno">
                {ot.placeno ? 'Klik: skida se oznaka „naplaćeno“.' : 'Klik: otkazan čas je naplaćen (računa se u plaćene časove).'}
              </OblacicRed>
            )}
            <OblacicRed naslov="Razlog / komentar">
              {ot.razlog || <span className="italic text-stone-400">nije upisan</span>}
            </OblacicRed>
            {ot.placeno && (
              <OblacicRed naslov="Plaćeni časovi">
                {ot.redni ? `${ot.redni[0]}. od ${ot.redni[1]} – ` : ''}računa se u plaćene časove deteta
              </OblacicRed>
            )}
            {ot.instructor_ime && (
              <OblacicRed naslov="Instruktor">{`${ot.instructor_ime} ${ot.instructor_prezime ?? ''}`.trim()}</OblacicRed>
            )}
            {otkazanMozeIzmena && (
              <OblacicRed naslov="✎ Klik">naplaćen ili ne, i razlog / komentar – može i naknadno.</OblacicRed>
            )}
          </>
        );
        return (
          <Oblacic
            key={ot.id}
            naslov={ot.placeno ? 'Otkazan čas · naplaćen' : 'Otkazan čas · nije naplaćen'}
            ton={ot.placeno ? 'naplacen' : 'otkazan'}
            sadrzaj={otkOblacic}
          >
          <div
            role={swap.deleteMode || swap.paidMode || otkazanMozeIzmena ? 'button' : undefined}
            tabIndex={otkazanMozeIzmena ? 0 : undefined}
            aria-label={otkazanMozeIzmena ? `${otkIme}, otkazan čas – naplata i razlog / komentar` : undefined}
            onKeyDown={
              otkazanMozeIzmena
                ? (e) => {
                    if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
                    e.preventDefault();
                    swap.onUrediOtkazan(ot);
                  }
                : undefined
            }
            onClick={(e) => {
              if (otkazanMozeIzmena) {
                e.stopPropagation();
                swap.onUrediOtkazan(ot);
              } else if (swap.deleteMode) swap.onToggleOtkazaniDeleteSelect(ot.id);
              else if (swap.paidMode) {
                swap.onTogglePaid({
                  key: otkPaidKey,
                  clientId: '',
                  termTypeId: null,
                  date: ot.term_date,
                  slot: ot.slot_index,
                  label: `${otkIme} (otkazan)`,
                  otkazan: true,
                  ukloni: ot.placeno,
                });
              }
            }}
            // Naplaćen otkazan čas: svoja (indigo) boja, samo dete – bez instruktora i učionice; računa se u
            // plaćene časove pa ima i „x/y“. Nenaplaćen: sivo, kao do sada.
            className={`rounded-lg border p-1.5 text-xs${
              ot.placeno ? ' border-indigo-300 bg-indigo-50 text-indigo-900' : ` text-stone-400${otkPaidState ? '' : ' opacity-70'}`
            }${swap.deleteMode || swap.paidMode || otkazanMozeIzmena ? ' cursor-pointer' : ''}${
              otkazanMozeIzmena ? (ot.placeno ? ' hover:bg-indigo-100' : ' hover:opacity-100 hover:border-stone-300') : ''
            }${
              otkazaniSelected || otkPaidState === 'ukloni'
                ? ' border-red-500 ring-2 ring-offset-1 ring-red-500 bg-red-50'
                : otkPaidState === 'dodaj'
                ? ' border-emerald-600 ring-2 ring-offset-1 ring-emerald-500 bg-emerald-50'
                : ot.placeno
                ? ''
                : ' border-stone-200 bg-stone-50'
            }`}
            style={ot.placeno && !otkazaniSelected && !otkPaidState ? { borderLeft: '4px solid #6366f1' } : undefined}
          >
            <div className="flex items-start justify-between gap-1">
              {ot.placeno ? (
                <span className="flex min-w-0 flex-wrap items-baseline gap-x-1">
                  <span className="min-w-0 break-words text-[13px] font-semibold text-indigo-950">{otkIme}</span>
                  {ot.redni && <RedniBroj redni={ot.redni} uUglu={false} />}
                </span>
              ) : (
                <span className="line-through block">{otkIme}</span>
              )}
              {!swap.deleteMode && !swap.paidMode && (
                <span className="flex shrink-0 items-center gap-1.5">
                  {otkazanMozeIzmena && (
                    <span aria-hidden className={`leading-none ${ot.placeno ? 'text-indigo-500' : 'text-stone-400'}`}>
                      ✎
                    </span>
                  )}
                  <button
                    type="button"
                    title="Trajno obriši"
                    aria-label="Trajno obriši otkazan čas"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      swap.onDeleteOtkazani(ot.id);
                    }}
                    className="leading-none text-stone-400 hover:text-red-600"
                  >
                    ✕
                  </button>
                </span>
              )}
            </div>
            {!ot.placeno && ot.instructor_ime && (
              <span className="block text-[11px]">{ot.instructor_ime} {ot.instructor_prezime ?? ''}</span>
            )}
            {ot.placeno ? (
              <span className="text-[10px] font-semibold uppercase tracking-wide text-indigo-700">otkazan · naplaćen</span>
            ) : (
              <span className="text-[10px] uppercase tracking-wide">
                otkazano{ot.term_type_naziv?.toLowerCase() === 'testiranje' ? ' · testiranje' : ''} · nije naplaćeno
              </span>
            )}
            {ot.razlog && (
              <OblacicDugme oznaka="Prikaži razlog otkazivanja" className="block text-[12px] leading-none">
                💬
              </OblacicDugme>
            )}
            {otkPaidState === 'dodaj' ? (
              <span className="block text-[11px] font-bold text-emerald-700">✓ naplaćeno</span>
            ) : otkPaidState === 'ukloni' ? (
              <span className="block text-[11px] font-bold text-red-700">✕ skini naplaćeno</span>
            ) : null}
          </div>
          </Oblacic>
        );
      })}
    </div>
  ) : null;

  // Klik na termin u aktivnom modu (i na njegov „Nastavak dužeg časa“ – tada se bira sam čas).
  const terminModAktivan =
    swap.swapMode || swap.copyMode || swap.deleteMode || swap.assignMode || swap.paidMode || swap.cancelMode || swap.moveMode;
  const klikNaTermin = (term: AdminTerm, e: React.MouseEvent) => {
    if (!terminModAktivan) return;
    e.preventDefault();
    if (swap.swapMode) swap.onSelectTerm(term);
    else if (swap.copyMode) swap.onSelectCopySource(term);
    else if (swap.deleteMode) swap.onToggleDeleteSelect(term.id);
    else if (swap.assignMode) swap.onToggleAssignSelect(term.id);
    else if (swap.moveMode) swap.onSelectMoveSource(term);
    else if (swap.paidMode) swap.onTogglePaidMany(paidPicksForTerm(term, swap.getPaketStart));
  };
  const terminIzabran = (id: string) =>
    swap.isSelected(id) !== null || swap.copySourceId === id || swap.moveSourceId === id || swap.isMarkedForDelete(id) || swap.isMarkedForAssign(id);

  const zahtevAssignClickable = swap.assignMode;
  const zahtevClickable =
    zahtevAssignClickable || swap.deleteMode || swap.paidMode || swap.cancelMode || swap.swapMode || swap.copyMode || swap.moveMode;
  // Nijedan mod: klik otvara prozorčić časa bez instruktora (Dodeli instruktora, Profil deteta, Obriši).
  const zahtevOtvara = !zahtevClickable && !swap.bulkMode && !swap.blockMode;
  // Prevlači se mišem kao termin (kad nije uključen mod u kome klik nešto bira; u Blokiraj može).
  const zahtevDraggable = !(
    swap.swapMode ||
    swap.copyMode ||
    swap.deleteMode ||
    swap.assignMode ||
    swap.paidMode ||
    swap.cancelMode ||
    swap.moveMode ||
    swap.bulkMode
  );
  // Klik na čas bez instruktora (ili na njegov „Nastavak dužeg časa“) u aktivnom modu.
  const klikNaZahtev = (z: PendingZahtevCalendar, e: React.MouseEvent) => {
    if (swap.swapMode || swap.copyMode || swap.moveMode) {
      e.stopPropagation();
      if (swap.swapMode) swap.onSelectZahtevSwap(z);
      else if (swap.copyMode) swap.onSelectCopySourceZahtev(z);
      else swap.onSelectMoveSourceZahtev(z);
    } else if (swap.deleteMode) swap.onToggleZahtevDeleteSelect(z.id);
    else if (swap.cancelMode) {
      swap.onToggleCancel(
        `z:${z.id}`,
        `${formatShortDate(z.date)} ${TIME_SLOTS[z.slot_index] ?? ''} · ${z.client_ime}${z.client_prezime ? ` ${z.client_prezime}` : ''} (zahtev)`
      );
    } else if (swap.paidMode) {
      if (z.client_id) {
        swap.onTogglePaid({
          key: `z:${z.id}`,
          clientId: z.client_id,
          termTypeId: z.term_type_id ?? null,
          date: z.date,
          slot: z.slot_index,
          label: `${z.client_ime}${z.client_prezime ? ` ${z.client_prezime}` : ''}${z.term_type_naziv ? ` (${z.term_type_naziv})` : ''}`,
          paketId: swap.getPaketStart(z.client_id, z.term_type_id, z.date, z.slot_index),
        });
      }
    } else if (zahtevAssignClickable) swap.onToggleAssignZahtevSelect(z.id);
    else if (zahtevOtvara) {
      e.stopPropagation();
      swap.onOtvoriZahtev(z);
    }
  };
  const zahtevNekakoIzabran = (id: string) =>
    (swap.swapMode && swap.isZahtevSwapSelected(id)) ||
    (swap.copyMode && swap.copySourceZahtevId === id) ||
    (swap.moveMode && swap.moveSourceZahtevId === id) ||
    (swap.deleteMode && swap.isZahtevMarkedForDelete(id)) ||
    (swap.assignMode && swap.isZahtevMarkedForAssign(id)) ||
    (swap.cancelMode && swap.isCancelSelected(`z:${id}`)) ||
    (swap.paidMode && !!swap.paidSelectionState(`z:${id}`));
  // Boje redova dece nastavljaju se posle dece iz termina u istom vremenu.
  const zahtevRedOd = termsInSlot.reduce((n, t) => n + childRowCount(t), 0);
  const PendingZahteviEntries = pendingZahteviInSlot.length > 0 || zahtevNastavci.length > 0 ? (
    <div className="space-y-1.5">
      {pendingZahteviInSlot.map((z, zi) => {
        const zahtevAssignSelected = zahtevAssignClickable && swap.isZahtevMarkedForAssign(z.id);
        const zahtevDeleteSelected = swap.deleteMode && swap.isZahtevMarkedForDelete(z.id);
        const zahtevUnpaid = isUnpaid(z.redni);
        const zahtevPaidKey = `z:${z.id}`;
        const zahtevPaidState = swap.paidMode ? swap.paidSelectionState(zahtevPaidKey) : null;
        const zahtevPaketId = swap.paidMode ? swap.getPaketStart(z.client_id, z.term_type_id, z.date, z.slot_index) : undefined;
        const zahtevOtkazuje = swap.cancelMode && swap.isCancelSelected(`z:${z.id}`);
        const zahtevIzabran =
          (swap.swapMode && swap.isZahtevSwapSelected(z.id)) ||
          (swap.copyMode && swap.copySourceZahtevId === z.id) ||
          (swap.moveMode && swap.moveSourceZahtevId === z.id);
        return (
          <Oblacic
            key={z.id}
            naslov={z.napomena ? 'Napomena' : z.redni ? (zahtevUnpaid ? 'Nije plaćeno' : 'Plaćeni časovi') : 'Čas bez instruktora'}
            ton={z.napomena ? 'napomena' : z.redni ? (zahtevUnpaid ? 'nijePlaceno' : 'placeno') : 'termin'}
            kasnjenje={z.napomena || z.redni ? undefined : 500}
            sadrzaj={
              <>
                {z.napomena && <OblacicRed>{z.napomena}</OblacicRed>}
                {z.redni && <OblacicRed naslov={z.napomena ? 'Plaćeni časovi' : undefined}>{redniTitle(z.redni)}</OblacicRed>}
                <OblacicRed naslov="Čeka predavača">
                  {zahtevOtvara
                    ? 'Klik: detalji i dugmad – Dodeli instruktora, Profil deteta, Obriši. Može i da se prevuče mišem u drugo vreme.'
                    : zahtevDraggable
                    ? 'Prevucite mišem u drugo vreme da ga premestite, ili dodelite instruktora (Dodeli).'
                    : 'Dodelite instruktora modom Dodeli.'}
                </OblacicRed>
              </>
            }
          >
          <div
            role={zahtevClickable || zahtevOtvara ? 'button' : undefined}
            draggable={zahtevDraggable}
            onDragStart={zahtevDraggable ? () => setDraggedTermId(`z:${z.id}`) : undefined}
            onDragEnd={zahtevDraggable ? () => setDraggedTermId(null) : undefined}
            onClick={(e) => klikNaZahtev(z, e)}
            data-zahtev-date={z.date}
            // Izgleda kao običan termin (zaglavlje: instruktor · vrsta · učionica, pa red deteta) – samo
            // umesto instruktora piše „bez instruktora“ i okvir je isprekidan.
            className={`overflow-hidden rounded-lg border-2 border-dashed text-sm${uBoji ? ' bg-stone-100' : ' bg-white'}${
              zahtevClickable || zahtevOtvara ? ' cursor-pointer' : zahtevDraggable ? ' cursor-grab' : ''
            }${
              zahtevIzabran
                ? ' border-amber-600 ring-2 ring-offset-1 ring-amber-500'
                : zahtevOtkazuje
                ? ' border-stone-700 ring-2 ring-offset-1 ring-stone-600'
                : zahtevDeleteSelected || zahtevPaidState === 'ukloni'
                ? ' border-red-600 ring-2 ring-offset-1 ring-red-500'
                : zahtevPaidState === 'dodaj'
                ? ' border-emerald-600 ring-2 ring-offset-1 ring-emerald-500'
                : zahtevAssignSelected
                ? ' border-blue-600 ring-2 ring-offset-1 ring-blue-500'
                : uBoji
                ? ' border-stone-400'
                : ' border-amber-400'
            }`}
          >
            <div
              className={`flex items-baseline justify-between gap-1 px-2 py-0.5 text-[11px] leading-tight${uBoji ? ' bg-stone-200/70' : ' bg-amber-50'}`}
            >
              <span className={`truncate font-semibold${uBoji ? ' text-stone-600' : ' text-amber-700'}`}>bez instruktora</span>
              <span className="flex min-w-0 items-baseline gap-1">
                {z.napomena && (
                  <OblacicDugme oznaka="Prikaži napomenu" className="shrink-0 text-[12px] leading-none">
                    💬
                  </OblacicDugme>
                )}
                {z.term_type_naziv && <span className="truncate text-stone-500">{z.term_type_naziv}</span>}
                {z.classroom_naziv && (
                  <span
                    className={`shrink-0 rounded px-1${uBoji ? ' bg-white font-bold' : ' bg-stone-100 font-medium text-stone-600'}`}
                    // Boje „po predavaču“: naziv učionice u boji učionice (čas još nema predavača).
                    style={uBoji ? { color: z.classroom_boja ? bojaZaTekst(z.classroom_boja) : '#44403c' } : undefined}
                  >
                    <span className="lg:hidden">uč. {shortClassroomLabel(z.classroom_naziv)}</span>
                    <span className="hidden lg:inline">{z.classroom_naziv}</span>
                  </span>
                )}
              </span>
            </div>
            <div
              style={z.redni ? { ...childRowStyle(zahtevRedOd + zi, uBoji), ...PADDING_ZA_ZNAK } : childRowStyle(zahtevRedOd + zi, uBoji)}
              className="relative flex flex-wrap items-baseline gap-x-1 px-2 py-1 text-[13px] font-semibold leading-snug text-stone-900 antialiased sm:text-sm"
            >
              <span className={`min-w-0 break-words${zahtevOtkazuje ? ' line-through' : ''}`}>
                {z.client_ime}{z.client_prezime ? ` ${z.client_prezime}` : ''}
              </span>
              {z.redni && <RedniBroj redni={z.redni} />}
              {!swap.paidMode && !swap.cancelMode && prviNeplacen(z.redni) && z.client_id && (
                <BrzoPlacenoDugme
                  clientId={z.client_id}
                  termTypeId={z.term_type_id ?? null}
                  datum={z.date}
                  slot={z.slot_index}
                  opis={`${formatShortDate(z.date)} ${TIME_SLOTS[z.slot_index] ?? ''} · ${z.client_ime}${z.client_prezime ? ` ${z.client_prezime}` : ''}`}
                />
              )}
              {zahtevOtkazuje && <span className="w-full text-[11px] font-bold text-stone-700">✕ otkazuje se</span>}
              {zahtevPaidState === 'dodaj' ? (
                <span className="w-full text-[11px] font-bold text-emerald-700">
                  {swap.paidSamoJedan ? '✓ plaćen samo ovaj čas' : '✓ plaćeno od ovde (6 časova)'}
                </span>
              ) : zahtevPaidState === 'ukloni' ? (
                <span className="w-full text-[11px] font-bold text-red-700">✕ ukloni oznaku plaćeno</span>
              ) : zahtevPaketId ? (
                <span className="w-full text-[11px] font-semibold text-emerald-700">
                  {swap.getPaketBroj(zahtevPaketId) === 1 ? '💰 plaćen ovaj čas' : '💰 od ovde'}
                </span>
              ) : null}
            </div>
          </div>
          </Oblacic>
        );
      })}
      {zahtevNastavci.map((n) => (
        <Oblacic
          key={n.key}
          naslov="Nastavak dužeg časa"
          ton="termin"
          kasnjenje={400}
          sadrzaj={
            <OblacicRed naslov={n.ime}>
              Čas bez instruktora traje {n.trajanje} min – zauzima i ovo vreme (za to dete i učionicu). Kad dobije instruktora, ovde ostaje
              „Nastavak dužeg časa“.
            </OblacicRed>
          }
        >
        <div
          role={zahtevClickable || zahtevOtvara ? 'button' : undefined}
          onClick={(e) => klikNaZahtev(n.zahtev, e)}
          className={`rounded-lg border-2 border-dashed p-2 text-xs text-stone-500${uBoji ? ' border-stone-300 bg-stone-100' : ' border-amber-300 bg-stone-50'}${
            zahtevClickable || zahtevOtvara ? ' cursor-pointer' : ''
          }${zahtevNekakoIzabran(n.zahtevId) ? ' ring-2 ring-offset-1 ring-amber-500' : ''}`}
        >
          <span className="font-medium">↳ Nastavak dužeg časa</span>
          <span className="mt-0.5 block text-[11px]">
            {n.ime} · <span className={uBoji ? 'text-stone-600' : 'text-amber-700'}>bez instruktora</span>
          </span>
        </div>
        </Oblacic>
      ))}
    </div>
  ) : null;

  if (swap.bulkMode && (blocked || (swap.isBulkUnavailable(emptyDate, emptySlot) && !swap.isBulkSelected(emptyDate, emptySlot)))) {
    return (
      <div className="space-y-1.5 min-h-[52px] cursor-not-allowed">
        {BlockedBadge}
        {InstructorBlocksBadge}
        {termsInSlot.map((term, ti) => (
          <SaPraznim key={term.id} pre={prazanIspred?.get(term.id)}>
            <TermCardVisual term={term} rowOffset={rowOffsets[ti]} />
          </SaPraznim>
        ))}
        {PendingZahteviEntries}
        {!blocked && <div className="rounded-lg border border-red-300 bg-red-50 p-2 text-xs text-red-700">Dete već ima čas u ovo vreme.</div>}
      </div>
    );
  }

  // Izabrani instruktor ne radi u ovo vreme (blokada za datum ili stalna nedeljna) – ne može se izabrati.
  if (swap.bulkMode && swap.bulkInstructorId && instrBlocks.some((b) => b.instructor_id === swap.bulkInstructorId)) {
    return (
      <div className="space-y-1.5 min-h-[52px] cursor-not-allowed" title="Izabrani instruktor ne radi u ovo vreme">
        {InstructorBlocksBadge}
        {termsInSlot.map((term, ti) => (
          <SaPraznim key={term.id} pre={prazanIspred?.get(term.id)}>
            <TermCardVisual term={term} rowOffset={rowOffsets[ti]} />
          </SaPraznim>
        ))}
        {PendingZahteviEntries}
        <div className="rounded-lg border-2 border-dashed border-red-300 bg-red-50/70 p-2 text-center text-[11px] font-medium text-red-700">
          ⛔ izabrani instruktor ne radi
        </div>
      </div>
    );
  }

  if (swap.bulkMode) {
    const bulkSelected = swap.isBulkSelected(emptyDate, emptySlot);
    // Postojeći časovi se vide, a ispod njih UVEK ostaje prazan deo za izbor – da se vidi da u tom
    // vremenu ima mesta i za još jedno dete (paralelan termin ili zahtev bez instruktora).
    return (
      <div
        role="button"
        tabIndex={0}
        aria-pressed={bulkSelected}
        onClick={() => swap.onToggleBulkSlot(emptyDate, emptySlot)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            swap.onToggleBulkSlot(emptyDate, emptySlot);
          }
        }}
        className="group w-full min-h-[52px] cursor-pointer space-y-1.5 text-left text-xs"
      >
        {InstructorBlocksBadge}
        {termsInSlot.map((term, ti) => (
          <SaPraznim key={term.id} pre={prazanIspred?.get(term.id)}>
            <TermCardVisual term={term} rowOffset={rowOffsets[ti]} />
          </SaPraznim>
        ))}
        {PendingZahteviEntries}
        <div
          className={`rounded-lg border-2 p-2 text-center transition-colors ${slotCount === 0 && pendingZahteviInSlot.length === 0 ? 'min-h-[52px]' : ''} ${
            bulkSelected
              ? 'border-emerald-600 bg-emerald-50 font-semibold text-emerald-700 ring-2 ring-offset-1 ring-emerald-500'
              : 'border-dashed border-stone-300 text-stone-400 group-hover:border-emerald-400 group-hover:bg-emerald-50/50 group-hover:text-emerald-700'
          }`}
        >
          {bulkSelected ? '✓ izabrano' : slotCount === 0 ? 'prazno – klikni za izbor' : '+ još jedno dete u ovo vreme'}
          {!bulkSelected && slotCount >= maxTerminaPoSlotu && (
            <span className="block text-[10px] text-stone-400">pun slot – samo bez instruktora</span>
          )}
        </div>
      </div>
    );
  }

  if (swap.blockMode) {
    const blockSelected = swap.isBlockSelected(emptyDate, emptySlot);
    // Termini iz slota se mogu i u ovom modu otvoriti (klik) ili prevući u drugi, neblokirani slot –
    // da se ono što smeta blokiranju odmah premesti bez izlaska iz moda.
    const canDropHere = vuceZahtev ? !blocked : !blocked && slotCount < maxTerminaPoSlotu;
    const isEmpty = slotCount === 0 && pendingZahteviInSlot.length === 0 && zahtevNastavci.length === 0;
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => swap.onToggleBlockSlot(emptyDate, emptySlot)}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            swap.onToggleBlockSlot(emptyDate, emptySlot);
          }
        }}
        onDragOver={(e) => {
          if (draggedTermId && canDropHere) e.preventDefault();
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (draggedTermId && canDropHere) onDropCell(emptyDate, emptySlot);
        }}
        className={`w-full min-h-[52px] rounded-lg border-2 p-2 text-left text-xs transition-colors cursor-pointer space-y-1.5 ${
          blockSelected
            ? 'border-stone-800 bg-stone-100 ring-2 ring-offset-1 ring-stone-700'
            : 'border-dashed border-stone-200 hover:border-stone-500 hover:bg-stone-50'
        }`}
      >
        {BlockedBadge}
        {InstructorBlocksBadge}
        {termsInSlot.map((term, ti) => (
          <SaPraznim key={term.id} pre={prazanIspred?.get(term.id)}>
          {isAutoSpillover(term) ? (
            <TermCardVisual key={term.id} term={term} />
          ) : (
            <Link prefetch={false}
              key={term.id}
              href={`/admin/termin/${term.id}`}
              title="Otvori termin (izmena) – ili ga prevuci u drugi termin"
              className="block rounded-lg hover:opacity-90"
              draggable
              data-kalendar-termin=""
              onClick={(e) => e.stopPropagation()}
              onDragStart={() => setDraggedTermId(term.id)}
              onDragEnd={() => setDraggedTermId(null)}
            >
              <TermCardVisual term={term} rowOffset={rowOffsets[ti]} />
            </Link>
          )}
          </SaPraznim>
        ))}
        {PendingZahteviEntries}
        {isEmpty && !blocked && <span className="block text-stone-400">prazno</span>}
        {blockSelected && <span className="block font-semibold text-stone-800 mt-0.5">⛔ izabrano za blokiranje</span>}
      </div>
    );
  }

  if (termsInSlot.length === 0 && blocked) {
    return (
      <div className="space-y-1 min-h-[52px]">
        {BlockedBadge}
        {InstructorBlocksBadge}
        {PendingZahteviEntries}
        {CancelledEntries}
      </div>
    );
  }

  // Prazno vreme (veliko „+“) samo kad u njemu nema ni časa bez instruktora ni njegovog nastavka – inače
  // se taj čas prikazuje kao pravi termin (niže), sa malim „+ Dodaj“ ispod.
  if (termsInSlot.length === 0 && pendingZahteviInSlot.length === 0 && zahtevNastavci.length === 0) {
    return (
      <div className="space-y-1">
        {InstructorBlocksBadge}
        <Link prefetch={false}
          href={newTermHref}
          className={`block rounded-lg border border-dashed border-stone-200 p-2 text-stone-400 hover:border-amber-400 hover:bg-amber-50/50 min-h-[52px]${
            (swap.copyMode && swap.isCopyTargetSelected(emptyDate, emptySlot)) || (moveCilj && swap.isMoveTarget(emptyDate, emptySlot))
              ? ' ring-2 ring-offset-1 ring-emerald-500 border-emerald-500'
              : swap.copyMode || moveCilj
              ? ' ring-2 ring-offset-1 ring-amber-300'
              : ''
          }`}
          onClick={(e) => {
            if (swap.copyMode) {
              e.preventDefault();
              swap.onToggleCopyTarget(emptyDate, emptySlot);
            } else if (swap.moveMode) {
              e.preventDefault();
              if (moveCilj) swap.onSelectMoveTarget(emptyDate, emptySlot);
            }
          }}
          onDragOver={(e) => {
            if (draggedTermId) e.preventDefault();
          }}
          onDrop={(e) => {
            e.preventDefault();
            if (draggedTermId) onDropCell(emptyDate, emptySlot);
          }}
        >
          {swap.copyMode
            ? swap.isCopyTargetSelected(emptyDate, emptySlot)
              ? '✓ izabrano'
              : 'Kopiraj ovde'
            : moveCilj
            ? swap.isMoveTarget(emptyDate, emptySlot)
              ? '✓ ovde'
              : 'Premesti ovde'
            : '+'}
        </Link>
        <Link prefetch={false}
          href={newTestHref}
          className="block rounded-lg border border-dashed border-stone-200 p-1 text-[11px] text-center text-stone-400 hover:border-amber-400 hover:bg-amber-50/50 hover:text-amber-800"
        >
          + Testiranje
        </Link>
        {PendingZahteviEntries}
        {CancelledEntries}
      </div>
    );
  }
  return (
    <div
      className="space-y-1.5 min-h-[52px]"
      onDragOver={(e) => {
        if (mozeDaPrimi) e.preventDefault();
      }}
      onDrop={(e) => {
        e.preventDefault();
        if (mozeDaPrimi) onDropCell(emptyDate, emptySlot);
      }}
    >
      {BlockedBadge}
      {InstructorBlocksBadge}
      {termsInSlot.map((term, ti) => (
        <SaPraznim key={term.id} pre={prazanIspred?.get(term.id)}>
        {((): React.ReactNode => {
        if (isAutoSpillover(term)) {
          const roditeljId = term.nastavak_of_term_id as string;
          return (
            <Link prefetch={false}
              key={term.id}
              href={`/admin/termin/${roditeljId}`}
              className={`block rounded-lg hover:opacity-90${terminIzabran(roditeljId) ? ' ring-2 ring-offset-1 ring-amber-500' : ''}`}
              onClick={(e) => {
                if (!terminModAktivan) return;
                const roditelj = swap.getTermById(roditeljId);
                if (roditelj) klikNaTermin(roditelj, e);
                else e.preventDefault();
              }}
            >
              <TermCardVisual term={term} />
            </Link>
          );
        }
        const swapSelected = swap.isSelected(term.id);
        const copySelected = swap.copySourceId === term.id;
        const deleteSelected = swap.isMarkedForDelete(term.id);
        const assignSelected = swap.isMarkedForAssign(term.id);
        const moveSelected = swap.moveSourceId === term.id;
        const anyModeActive = terminModAktivan;

        return (
          <Link prefetch={false}
            key={term.id}
            href={`/admin/termin/${term.id}`}
            className={`block rounded-lg transition-opacity hover:opacity-90${
              swapSelected || copySelected || moveSelected ? ' ring-2 ring-offset-1 ring-amber-500' : ''
            }${deleteSelected ? ' ring-2 ring-offset-1 ring-red-600' : ''}${
              assignSelected ? ' ring-2 ring-offset-1 ring-blue-600' : ''
            }`}
            draggable={!anyModeActive}
            data-kalendar-termin=""
            onDragStart={() => !anyModeActive && setDraggedTermId(term.id)}
            onDragEnd={() => setDraggedTermId(null)}
            onClick={(e) => klikNaTermin(term, e)}
          >
            <TermCardVisual term={term} rowOffset={rowOffsets[ti]} />
          </Link>
        );
        })()}
        </SaPraznim>
      ))}
      {PendingZahteviEntries}
      {canAddParallelTerm ? (
        <>
          <Link prefetch={false}
            href={newTermHref}
            className={`block rounded-lg border border-dashed border-stone-200 p-1.5 text-stone-500 hover:border-amber-400 hover:bg-amber-50/50 hover:text-amber-800 text-xs text-center${
              (swap.copyMode && swap.isCopyTargetSelected(emptyDate, emptySlot)) || (moveCilj && swap.isMoveTarget(emptyDate, emptySlot))
                ? ' ring-2 ring-offset-1 ring-emerald-500 border-emerald-500'
                : swap.copyMode || moveCilj
                ? ' ring-2 ring-offset-1 ring-amber-300'
                : ''
            }`}
            onClick={(e) => {
              if (swap.copyMode) {
                e.preventDefault();
                swap.onToggleCopyTarget(emptyDate, emptySlot);
              } else if (swap.moveMode) {
                e.preventDefault();
                if (moveCilj) swap.onSelectMoveTarget(emptyDate, emptySlot);
              }
            }}
          >
            {swap.copyMode
              ? swap.isCopyTargetSelected(emptyDate, emptySlot)
                ? '✓ izabrano'
                : 'Kopiraj ovde'
              : moveCilj
              ? swap.isMoveTarget(emptyDate, emptySlot)
                ? '✓ ovde'
                : 'Premesti ovde'
              : `+ Dodaj ${slotCount > 0 ? 'još ' : ''}termin u ovom slotu`}
          </Link>
          <Link prefetch={false}
            href={newTestHref}
            className="block rounded-lg border border-dashed border-stone-200 p-1 text-[11px] text-center text-stone-400 hover:border-amber-400 hover:bg-amber-50/50 hover:text-amber-800"
          >
            + Testiranje
          </Link>
        </>
      ) : blocked ? null : (
        <>
          {/* Čas bez instruktora ne zauzima mesto termina – sme i u pun slot. */}
          {((swap.copyMode && swap.copySourceZahtevId) || (moveCilj && swap.moveSourceZahtevId)) && (
            <button
              type="button"
              onClick={() => (swap.copyMode ? swap.onToggleCopyTarget(emptyDate, emptySlot) : swap.onSelectMoveTarget(emptyDate, emptySlot))}
              className={`block w-full rounded-lg border border-dashed p-1.5 text-center text-xs ring-2 ring-offset-1 ${
                (swap.copyMode && swap.isCopyTargetSelected(emptyDate, emptySlot)) || (!swap.copyMode && swap.isMoveTarget(emptyDate, emptySlot))
                  ? 'border-emerald-500 ring-emerald-500 text-emerald-800'
                  : 'border-stone-200 ring-amber-300 text-stone-500'
              }`}
            >
              {swap.copyMode
                ? swap.isCopyTargetSelected(emptyDate, emptySlot)
                  ? '✓ izabrano'
                  : 'Kopiraj ovde (bez instruktora)'
                : swap.isMoveTarget(emptyDate, emptySlot)
                ? '✓ ovde'
                : 'Premesti ovde (bez instruktora)'}
            </button>
          )}
          <p className="text-[0.7rem] text-stone-400 px-1">
            Slot pun ({maxTerminaPoSlotu} termina). Povećajte limit u Admin → Podešavanja ili izaberite drugo vreme.
          </p>
        </>
      )}
      {CancelledEntries}
    </div>
  );
}

const PRAZNA_CELIJA: never[] = [];

function grupisiPoCeliji<T>(stavke: T[], kljuc: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of stavke) {
    const k = kljuc(x);
    const lista = m.get(k);
    if (lista) lista.push(x);
    else m.set(k, [x]);
  }
  return m;
}

type WeekCellsProps = {
  terms: AdminTerm[];
  otkazaniTermini: OtkazaniTerminCalendar[];
  pendingZahtevi: PendingZahtevCalendar[];
  draggedTermId: string | null;
  setDraggedTermId: (id: string | null) => void;
  onDropCell: (date: string, slot: number) => void | Promise<void>;
  maxTerminaPoSlotu: number;
};

/**
 * Nedeljni prikaz: prikazana nedelja pa narednih N, JEDNA PORED DRUGE u jednoj tabeli – na tabletu i
 * telefonu se prstom klizi levo-desno kroz dane i nedelje (zaustavlja se na početku dana), na računaru
 * i dugmićima „Nedelju nazad/napred“. Kolona sa vremenom ostaje levo, a zaglavlje (nedelja + dani) na
 * vrhu ekrana. Nedelje koje je izbor „Narednih nedelja“ upravo dodao pojave se čim ih server učita.
 */
function AdminWeekView({
  startOfWeek,
  brojNedelja,
  ucitanoNedelja,
  trenutnaNedelja,
  terms,
  otkazaniTermini,
  pendingZahtevi,
  draggedTermId,
  setDraggedTermId,
  onDropCell,
  maxTerminaPoSlotu,
  zum,
}: WeekCellsProps & {
  startOfWeek: string;
  brojNedelja: number;
  ucitanoNedelja: number;
  trenutnaNedelja: string;
  zum: number;
}) {
  const gridRef = useRef<HTMLDivElement>(null);
  const okvirRef = useRef<HTMLDivElement>(null);
  const tabelaRef = useStickyThead(true, 0);
  const nedelje = Array.from({ length: Math.min(brojNedelja, ucitanoNedelja) }, (_, i) => shiftDays(startOfWeek, 7 * i));
  const dates = nedelje.flatMap((w) => getWeekDates(w));
  // Jednom po promeni podataka: termini/otkazani/zahtevi po "datum|vreme" – umesto da svaka ćelija
  // (do 16 × 63) prolazi kroz sve termine prikazanog perioda.
  const redosledFn = useContext(SortTerminaContext);
  const nedeljeKljuc = nedelje.join(',');
  const poCeliji = useMemo(() => {
    const termini = grupisiPoCeliji(terms, (t) => `${t.date}|${t.slot_index}`);
    // Po ćeliji: id termina → prazna mesta iznad njega (visina = termin tog reda prethodnog dana).
    const praznine = new Map<string, Map<string, AdminTerm[]>>();
    // Isto vreme kroz svaku prikazanu nedelju se ređa zajedno (po predavaču: isti predavač u uzastopnim
    // danima ostaje u istoj liniji, i uz prazno mesto iznad ako treba).
    for (const pocetak of nedeljeKljuc.split(',')) {
      const dani = getWeekDates(pocetak);
      for (let slot = 0; slot < TIME_SLOTS.length; slot++) {
        const kljucevi = dani.map((d) => `${d}|${slot}`);
        if (!kljucevi.some((k) => termini.has(k))) continue;
        const mesta = redosledFn.red(kljucevi.map((k) => termini.get(k) ?? []));
        kljucevi.forEach((k, i) => {
          if (!termini.has(k)) return;
          const pravi: AdminTerm[] = [];
          const ispred = new Map<string, AdminTerm[]>();
          let prazna: AdminTerm[] = [];
          for (const m of mesta[i]) {
            if (m.prazno) prazna.push(m.term);
            else {
              pravi.push(m.term);
              if (prazna.length > 0) ispred.set(m.term.id, prazna);
              prazna = [];
            }
          }
          termini.set(k, pravi);
          if (ispred.size > 0) praznine.set(k, ispred);
        });
      }
    }
    return {
      termini,
      praznine,
      otkazani: grupisiPoCeliji(otkazaniTermini, (ot) => `${ot.term_date}|${ot.slot_index}`),
      zahtevi: grupisiPoCeliji(pendingZahtevi, (z) => `${z.date}|${z.slot_index}`),
    };
  }, [terms, otkazaniTermini, pendingZahtevi, redosledFn, nedeljeKljuc]);

  // Pomera prikaz na početak prethodne/sledeće nedelje (kolona sa vremenom ostaje levo, pa se ona oduzima).
  const kliziNedelju = (smer: 1 | -1) => {
    const okvir = okvirRef.current;
    if (!okvir) return;
    const vreme = okvir.querySelector<HTMLElement>('th[data-vreme]')?.offsetWidth ?? 64;
    const pocetci = [...okvir.querySelectorAll<HTMLElement>('th[data-pocetak-nedelje]')].map((th) => th.offsetLeft - vreme);
    const sada = okvir.scrollLeft;
    const cilj = smer > 0 ? pocetci.find((x) => x > sada + 4) : [...pocetci].reverse().find((x) => x < sada - 4);
    okvir.scrollTo({ left: cilj ?? (smer > 0 ? okvir.scrollWidth : 0), behavior: 'smooth' });
  };
  const btn = 'px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg bg-stone-100 text-sm text-stone-700 hover:bg-stone-200';

  return (
    <ZumKalendara
      pocetni={zum}
      traka={
        nedelje.length > 1 ? (
          <>
            <span className="mr-auto text-xs text-stone-500">Klizite levo-desno kroz nedelje (prstom ili dugmićima).</span>
            <button type="button" onClick={() => kliziNedelju(-1)} className={btn}>
              ◀ Nedelju nazad
            </button>
            <button type="button" onClick={() => kliziNedelju(1)} className={btn}>
              Nedelju napred ▶
            </button>
          </>
        ) : null
      }
    >
      <div ref={gridRef} data-hover-grid="">
        <GridHoverHighlight containerRef={gridRef} />
        <div
          ref={okvirRef}
          data-zum-skrol=""
          className="overflow-x-auto overscroll-x-contain snap-x snap-proximity scroll-pl-16 rounded-xl border-2 border-stone-700 bg-white"
        >
          <table ref={tabelaRef} className="kalendar-mreza w-full text-sm" style={{ minWidth: 64 + dates.length * 100 }}>
            {/* relative + z-20 + neprovidna pozadina: zamrznuto zaglavlje (useStickyThead) prekriva termine ispod sebe */}
            <thead className="relative z-20 bg-white shadow-[0_1px_0_0_#e7e5e4]">
              <tr className="border-b border-stone-100 bg-stone-50">
                <th data-vreme="" className="sticky left-0 z-20 w-16 bg-stone-50 p-2" rowSpan={2} />
                {nedelje.map((weekStart, i) => {
                  const trenutna = weekStart === trenutnaNedelja;
                  return (
                    <th
                      key={weekStart}
                      colSpan={7}
                      className={`px-2 py-1.5 text-center text-xs font-semibold uppercase tracking-wide${
                        i > 0 ? ' kalendar-nova-nedelja' : ''
                      }${trenutna ? ' bg-amber-50 text-amber-800' : ' text-stone-500'}`}
                    >
                      {nazivNedelje(weekStart, trenutnaNedelja)} — {formatWeekLabel(weekStart)}
                    </th>
                  );
                })}
              </tr>
              <tr className="border-b border-stone-200">
                {dates.map((date, idx) => {
                  const d = new Date(date + 'T12:00:00');
                  return (
                    <th
                      key={date}
                      data-date={date}
                      data-pocetak-nedelje={idx % 7 === 0 ? '' : undefined}
                      className={`snap-start min-w-[90px] p-2 text-center font-medium text-stone-600${
                        idx > 0 && idx % 7 === 0 ? ' kalendar-nova-nedelja' : ''
                      }`}
                    >
                      <div>{DAY_NAMES[d.getDay() === 0 ? 6 : d.getDay() - 1]}</div>
                      <div className="text-stone-400">{d.getDate()}.{d.getMonth() + 1}.</div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {TIME_SLOTS.map((time, slotIndex) => (
                <tr key={slotIndex} data-row={slotIndex} className="border-b border-stone-100">
                  <td data-slot-label={slotIndex} className="sticky left-0 z-10 bg-white p-2 text-stone-500 font-medium w-16">{time}</td>
                  {dates.map((date, idx) => (
                    <td
                      key={date}
                      data-date={date}
                      data-slot={slotIndex}
                      className={`p-1 align-top${idx > 0 && idx % 7 === 0 ? ' kalendar-nova-nedelja' : ''}`}
                    >
                      <AdminCellContent
                        termsInSlot={poCeliji.termini.get(`${date}|${slotIndex}`) ?? PRAZNA_CELIJA}
                        prazanIspred={poCeliji.praznine.get(`${date}|${slotIndex}`)}
                        otkazaniInSlot={poCeliji.otkazani.get(`${date}|${slotIndex}`) ?? PRAZNA_CELIJA}
                        pendingZahteviInSlot={poCeliji.zahtevi.get(`${date}|${slotIndex}`) ?? PRAZNA_CELIJA}
                        emptyDate={date}
                        emptySlot={slotIndex}
                        draggedTermId={draggedTermId}
                        setDraggedTermId={setDraggedTermId}
                        onDropCell={onDropCell}
                        maxTerminaPoSlotu={maxTerminaPoSlotu}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </ZumKalendara>
  );
}

/**
 * Prelazak mišem preko ćelije kalendara boji ceo red (vreme) i celu kolonu (dan) + uokviruje samu ćeliju.
 * Sopstveno stanje i <style> umesto stanja u AdminWeekView – pomeranje miša tako ne iscrtava ponovo
 * celu tabelu sa svim terminima, menja se samo ovaj mali <style>.
 */
function GridHoverHighlight({ containerRef }: { containerRef: React.RefObject<HTMLDivElement | null> }) {
  const [hover, setHover] = useState<{ date: string; slot: string } | null>(null);
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    // Samo pravi miš: na tabletu/telefonu tap „glumi“ prelazak mišem – isticanje reda i kolone bi tada
    // menjalo izgled baš pri tapu, pa bi tap ponekad samo istakao termin umesto da ga otvori.
    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const td = (e.target as HTMLElement).closest<HTMLElement>('td[data-date]');
      if (!td) return;
      const date = td.dataset.date ?? '';
      const slot = td.dataset.slot ?? '';
      setHover((h) => (h && h.date === date && h.slot === slot ? h : { date, slot }));
    };
    const onLeave = () => setHover(null);
    el.addEventListener('pointerover', onOver);
    el.addEventListener('mouseleave', onLeave);
    return () => {
      el.removeEventListener('pointerover', onOver);
      el.removeEventListener('mouseleave', onLeave);
    };
  }, [containerRef]);
  if (!hover) return null;
  const g = '[data-hover-grid]';
  const { date, slot } = hover;
  return (
    // Blaga ljubičasta (providna) – nema je među bojama redova dece (žuta, plava, zelena, roze,
    // tirkizna, narandžasta), a ne prekriva ih jako. Zaglavlje dana i vreme: svetla pozadina, tamna slova.
    <style>{`
      ${g} td[data-date="${date}"], ${g} tr[data-row="${slot}"] > td { background-color: rgb(147 51 234 / 0.08); }
      ${g} th[data-date="${date}"], ${g} th[data-date="${date}"] * { background-color: rgb(237 233 254); color: #5b21b6; }
      ${g} td[data-slot-label="${slot}"] { background-color: rgb(237 233 254); color: #5b21b6; font-weight: 700; }
      ${g} td[data-date="${date}"][data-slot="${slot}"] { box-shadow: inset 0 0 0 2px rgb(126 34 206 / 0.35); }
    `}</style>
  );
}

function AdminDayView({
  date,
  terms,
  otkazaniTermini,
  pendingZahtevi,
  linkSuffix,
  base,
  draggedTermId,
  onDropCell,
  maxTerminaPoSlotu,
  zum,
}: {
  date: string;
  terms: AdminTerm[];
  otkazaniTermini: OtkazaniTerminCalendar[];
  pendingZahtevi: PendingZahtevCalendar[];
  linkSuffix: string;
  base: string;
  draggedTermId: string | null;
  onDropCell: (date: string, slot: number) => void | Promise<void>;
  maxTerminaPoSlotu: number;
  zum: number;
}) {
  const label = new Date(date + 'T12:00:00').toLocaleDateString('sr-Latn-RS', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const weekStart = getMonday(date);
  const weekDates = getWeekDates(weekStart);

  return (
    <div className="space-y-4">
      {/* Desktop/tablet (md+): datum i strelice su u zamrznutoj traci alata (PeriodNav). */}
      {/* Telefon (<md): traka dana cele nedelje – tap = prava navigacija (samo taj dan je učitan). */}
      <div className="md:hidden space-y-2">
        <span className="font-medium text-stone-700 capitalize text-sm">{label}</span>
        <AdminDateStrip
          dates={weekDates}
          selectedDate={date}
          makeHref={(d) => `${base}?view=dan&day=${d}${linkSuffix}`}
        />
      </div>
      <ZumKalendara pocetni={zum}>
        <AdminDayAgenda
          date={date}
          terms={terms}
          otkazaniTermini={otkazaniTermini}
          pendingZahtevi={pendingZahtevi}
          draggedTermId={draggedTermId}
          setDraggedTermId={() => {}}
          onDropCell={onDropCell}
          maxTerminaPoSlotu={maxTerminaPoSlotu}
        />
      </ZumKalendara>
    </div>
  );
}

function AdminDayAgenda({
  date,
  terms,
  otkazaniTermini,
  pendingZahtevi,
  draggedTermId,
  setDraggedTermId,
  onDropCell,
  maxTerminaPoSlotu,
}: {
  date: string;
  terms: AdminTerm[];
  otkazaniTermini: OtkazaniTerminCalendar[];
  pendingZahtevi: PendingZahtevCalendar[];
  draggedTermId: string | null;
  setDraggedTermId: (id: string | null) => void;
  onDropCell: (date: string, slot: number) => void | Promise<void>;
  maxTerminaPoSlotu: number;
}) {
  const redosledFn = useContext(SortTerminaContext);
  return (
    <div className="rounded-xl border-2 border-stone-700 bg-white divide-y divide-stone-600">
      {TIME_SLOTS.map((time, slotIndex) => {
        const termsInSlot = termsByKey(terms, date, slotIndex, redosledFn.celija);
        const otkazaniInSlot = otkazaniTermini.filter((ot) => ot.term_date === date && ot.slot_index === slotIndex);
        const pendingZahteviInSlot = pendingZahtevi.filter((z) => z.date === date && z.slot_index === slotIndex);
        return (
          <div key={slotIndex} className="flex items-stretch gap-4 p-3">
            <div className="w-16 shrink-0 text-stone-500 font-medium">{time}</div>
            <div className="flex-1 min-w-0">
              <AdminCellContent
                termsInSlot={termsInSlot}
                otkazaniInSlot={otkazaniInSlot}
                pendingZahteviInSlot={pendingZahteviInSlot}
                emptyDate={date}
                emptySlot={slotIndex}
                draggedTermId={draggedTermId}
                setDraggedTermId={setDraggedTermId}
                onDropCell={onDropCell}
                maxTerminaPoSlotu={maxTerminaPoSlotu}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Horizontalna "traka" dana – tap menja izabrani dan. Dva moda: onSelect (podaci već učitani,
 * samo se menja lokalni state, npr. u AdminWeekView) ili makeHref (prava navigacija, npr. u
 * AdminDayView gde je učitan samo trenutni dan). */
function AdminDateStrip({
  dates,
  selectedDate,
  onSelect,
  makeHref,
}: {
  dates: string[];
  selectedDate: string;
  onSelect?: (date: string) => void;
  makeHref?: (date: string) => string;
}) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 snap-x snap-mandatory">
      {dates.map((d) => {
        const dt = new Date(d + 'T12:00:00');
        const dayName = DAY_NAMES[dt.getDay() === 0 ? 6 : dt.getDay() - 1];
        const label = `${dayName} ${dt.getDate()}.${dt.getMonth() + 1}.`;
        const selected = d === selectedDate;
        const className = `shrink-0 snap-center rounded-lg px-3 min-h-[44px] flex items-center justify-center text-sm font-medium ${
          selected ? 'bg-amber-600 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
        }`;
        if (makeHref) {
          return (
            <Link prefetch={false} key={d} href={makeHref(d)} className={className}>
              {label}
            </Link>
          );
        }
        return (
          <button key={d} type="button" onClick={() => onSelect?.(d)} className={className}>
            {label}
          </button>
        );
      })}
    </div>
  );
}

/** Mesečni prikaz bez filtera po detetu: koliko termina se ispisuje po danu (ostalo je "+N još"). */
const MONTH_DAY_MAX = 4;

function shortPersonName(ime?: string | null, prezime?: string | null): string {
  return `${ime ?? ''}${prezime ? ` ${prezime[0]}.` : ''}`.trim();
}

type MonthEntry = {
  key: string;
  slot: number;
  href: string;
  text: string;
  title: string;
  color: string;
  zahtev: boolean;
  /** Bar jedno dete u terminu ima čas koji nije plaćen (x > y). */
  unpaid: boolean;
};

function AdminMonthView({
  monthStart,
  terms,
  pendingZahtevi,
  showAll,
  linkSuffix,
  base,
}: {
  monthStart: string;
  terms: AdminTerm[];
  pendingZahtevi: PendingZahtevCalendar[];
  /** Filter po detetu: ispisuju se svi termini dana i umesto imena deteta piše instruktor + vrsta časa. */
  showAll: boolean;
  linkSuffix: string;
  base: string;
}) {
  const uBoji = useContext(BojeKalendaraContext) === 'predavac';
  const redosledFn = useContext(SortTerminaContext);
  const first = new Date(monthStart + 'T12:00:00');
  const year = first.getFullYear();
  const month = first.getMonth();
  const lastDay = new Date(year, month + 1, 0).getDate();
  const startDow = new Date(year, month, 1).getDay();
  const startOffset = startDow === 0 ? 6 : startDow - 1;

  const days: (string | null)[] = [];
  for (let i = 0; i < startOffset; i++) days.push(null);
  for (let d = 1; d <= lastDay; d++) {
    days.push(`${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  }

  const entriesByDate = new Map<string, MonthEntry[]>();
  const push = (date: string, e: MonthEntry) => {
    const list = entriesByDate.get(date);
    if (list) list.push(e);
    else entriesByDate.set(date, [e]);
  };
  // Isti redosled kao u nedelji (posle se sortira po vremenu, a sort zadržava ovaj redosled unutar vremena).
  for (const t of redosledFn.celija(terms)) {
    if (isAutoSpillover(t)) continue;
    const time = TIME_SLOTS[t.slot_index] ?? '';
    const testing = isTestingTerm(t);
    const people = testing
      ? (t.potential_clients ?? []).map((pc) => ({ ime: pc.ime, prezime: pc.prezime }))
      : (t.predavanja ?? []).map((p) => ({ ime: p.client?.ime, prezime: p.client?.prezime }));
    const tt = t.predavanja?.[0]?.term_type;
    const vrsta = testing ? 'Testiranje' : ((Array.isArray(tt) ? tt[0]?.naziv : tt?.naziv) ?? null);
    const instr = t.instructor ? `${t.instructor.ime} ${t.instructor.prezime}` : 'bez instruktora';
    const text = showAll
      ? [t.instructor?.ime ?? 'bez instr.', vrsta].filter(Boolean).join(' · ')
      : people.map((x) => shortPersonName(x.ime, x.prezime)).join(', ') || (vrsta ?? 'termin');
    push(t.date, {
      key: t.id,
      slot: t.slot_index,
      href: `/admin/termin/${t.id}`,
      text,
      title: [
        (t.predavanja ?? []).some((p) => isUnpaid(p.redni)) && !testing ? 'NIJE PLAĆENO' : null,
        time,
        people.map((x) => `${x.ime ?? ''} ${x.prezime ?? ''}`.trim()).join(', '),
        instr,
        t.classroom?.naziv,
        vrsta,
      ]
        .filter(Boolean)
        .join(' · '),
      color: t.instructor?.color ?? '#a8a29e',
      zahtev: false,
      unpaid: !testing && (t.predavanja ?? []).some((p) => isUnpaid(p.redni)),
    });
  }
  for (const z of pendingZahtevi) {
    const time = TIME_SLOTS[z.slot_index] ?? '';
    push(z.date, {
      key: `z-${z.id}`,
      slot: z.slot_index,
      href: `${base}?view=nedelja&week=${getMonday(z.date)}&fokus=${z.date}${linkSuffix}`,
      text: showAll ? ['bez instruktora', z.term_type_naziv].filter(Boolean).join(' · ') : shortPersonName(z.client_ime, z.client_prezime),
      title: [time, `${z.client_ime} ${z.client_prezime ?? ''}`.trim(), 'bez instruktora – čeka preuzimanje', z.classroom_naziv, z.term_type_naziv]
        .filter(Boolean)
        .join(' · '),
      color: '#f59e0b',
      zahtev: true,
      unpaid: isUnpaid(z.redni),
    });
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border-2 border-stone-700 bg-white overflow-hidden">
        <div className="grid grid-cols-7 border-b border-stone-600 bg-stone-50">
          {DAY_NAMES.map((d) => (
            <div key={d} className="p-2 text-center text-sm font-medium text-stone-600">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((date, i) => {
            if (!date) {
              return <div key={`e-${i}`} className="min-h-[96px] border-b border-r border-stone-600 bg-stone-50/50" />;
            }
            const entries = (entriesByDate.get(date) ?? []).sort((a, b) => a.slot - b.slot);
            const shown = showAll ? entries : entries.slice(0, MONTH_DAY_MAX);
            const dayHref = `${base}?view=dan&day=${date}${linkSuffix}`;
            return (
              <div key={date} className="min-h-[96px] min-w-0 border-b border-r border-stone-600 p-1 flex flex-col gap-0.5">
                <Link prefetch={false} href={dayHref} className="self-start rounded px-1 text-xs text-stone-500 hover:bg-amber-50 hover:text-amber-800">
                  {new Date(date + 'T12:00:00').getDate()}.
                </Link>
                {shown.map((e) => (
                  <Link prefetch={false}
                    key={e.key}
                    href={e.href}
                    title={e.title}
                    className={`block truncate rounded px-1 py-0.5 text-[11px] leading-tight text-stone-800 hover:brightness-95 ${
                      e.zahtev ? (uBoji ? 'border border-dashed border-stone-400 bg-stone-100' : 'border border-dashed border-amber-400 bg-amber-50') : uBoji ? '' : 'bg-stone-50'
                    }`}
                    style={
                      e.zahtev
                        ? undefined
                        : uBoji
                        ? { borderLeft: `3px solid ${e.color}`, backgroundColor: svetlaBoja(e.color, POZADINA_UDEO) }
                        : { borderLeft: `3px solid ${e.color}` }
                    }
                  >
                    {e.unpaid && <PlacenoZnak neplacen uUglu={false} className="mr-0.5 inline-flex align-[-3px]" />}
                    <span className="font-semibold tabular-nums">{TIME_SLOTS[e.slot]}</span> {e.text}
                  </Link>
                ))}
                {entries.length > shown.length && (
                  <Link prefetch={false} href={dayHref} className="px-1 text-[11px] font-medium text-amber-700 hover:underline">
                    +{entries.length - shown.length} još →
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
