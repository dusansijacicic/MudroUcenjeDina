import Link from 'next/link';
import { Crveno, Koraci, Lista, Napomena, Podnaslov, Sekcija, Ui, Upozorenje } from '@/components/Uputstvo';
import {
  M,
  SemaBlokiranje,
  SemaBlokirani,
  SemaDnevnik,
  SemaFilter,
  SemaInstruktori,
  SemaKadaNeRadi,
  SemaKalendar,
  SemaKartica,
  SemaKlijenti,
  SemaMeni,
  SemaModovi,
  SemaPodesavanja,
  SemaProfil,
  SemaSifarnici,
  SemaTermin,
  SemaTestiranja,
  SemaUplataForma,
  SemaUplateLista,
  SemaZakazivanje,
} from './sheme';

/**
 * Uputstvo klik po klik za svaku admin stranicu, sa šemama ekrana (./sheme.tsx) čiji numerisani
 * markeri odgovaraju koracima. Vidljivo samo adminima – provera je u src/app/admin/layout.tsx.
 * Dugme „Uputstvo“ u meniju vodi direktno na sekciju za trenutnu stranicu (id-jevi sekcija ispod
 * moraju da odgovaraju mapi UPUTSTVO_ZA_STRANICU u AdminNav.tsx).
 */

const SADRZAJ: { id: string; naslov: string }[] = [
  { id: 'pocetak', naslov: 'Tipičan dan – brzi početak' },
  { id: 'kalendar', naslov: 'Kalendar' },
  { id: 'kalendar-citanje', naslov: 'Kalendar – kako čitati termin' },
  { id: 'kalendar-filter', naslov: 'Kalendar – filter po detetu' },
  { id: 'kalendar-modovi', naslov: 'Kalendar – Swap, Copy, Premesti, Otkaži, Delete, Označi plaćeno…' },
  { id: 'kalendar-blokiranje', naslov: 'Kalendar – blokiranje' },
  { id: 'zakazivanje-termina', naslov: 'Zakaži termin' },
  { id: 'termin', naslov: 'Stranica termina' },
  { id: 'klijenti', naslov: 'Klijenti (lista)' },
  { id: 'profil-klijenta', naslov: 'Profil deteta' },
  { id: 'uplate', naslov: 'Uplate' },
  { id: 'blokirani', naslov: 'Blokirani termini' },
  { id: 'testiranja', naslov: 'Testiranja' },
  { id: 'instruktori', naslov: 'Instruktori' },
  { id: 'kada-ne-radi', naslov: 'Instruktor – kada ne radi' },
  { id: 'sifarnici', naslov: 'Vrste časova, kategorije, programi, učionice' },
  { id: 'uvoz', naslov: 'Uvoz rasporeda (sa papira)' },
  { id: 'dnevnik', naslov: 'Dnevnik aktivnosti' },
  { id: 'podesavanja', naslov: 'Podešavanja i bekap' },
  { id: 'uloge', naslov: 'Ko šta sme (uloge)' },
];

/** Koje sekcije pripadaju kojoj stranici (?deo=… iz dugmeta „Uputstvo“ u meniju). */
const DELOVI: Record<string, { naslov: string; sekcije: string[] }> = {
  kalendar: { naslov: 'Kalendar', sekcije: ['kalendar', 'kalendar-citanje', 'kalendar-filter', 'kalendar-modovi', 'kalendar-blokiranje'] },
  'zakazivanje-termina': { naslov: 'Zakaži termin', sekcije: ['zakazivanje-termina'] },
  termin: { naslov: 'Stranica termina', sekcije: ['termin'] },
  klijenti: { naslov: 'Klijenti', sekcije: ['klijenti'] },
  'profil-klijenta': { naslov: 'Profil deteta', sekcije: ['profil-klijenta'] },
  uplate: { naslov: 'Uplate', sekcije: ['uplate'] },
  blokirani: { naslov: 'Blokirani termini', sekcije: ['blokirani', 'kalendar-blokiranje'] },
  testiranja: { naslov: 'Testiranja', sekcije: ['testiranja'] },
  instruktori: { naslov: 'Instruktori', sekcije: ['instruktori', 'kada-ne-radi'] },
  sifarnici: { naslov: 'Vrste časova, kategorije, programi, učionice', sekcije: ['sifarnici'] },
  uvoz: { naslov: 'Uvoz rasporeda', sekcije: ['uvoz'] },
  dnevnik: { naslov: 'Dnevnik aktivnosti', sekcije: ['dnevnik'] },
  podesavanja: { naslov: 'Podešavanja', sekcije: ['podesavanja'] },
};

export default async function AdminUputstvoPage({ searchParams }: { searchParams: Promise<{ deo?: string }> }) {
  const { deo } = await searchParams;
  const izabrano = deo ? DELOVI[deo] : undefined;
  // Samo deo za jednu stranicu (iz menija) ili celo uputstvo.
  const prikazi = izabrano ? new Set(izabrano.sekcije) : null;
  const sadrzaj = prikazi ? SADRZAJ.filter((s) => prikazi.has(s.id)) : SADRZAJ;
  return (
    <div className="max-w-6xl pb-16 lg:grid lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-10">
      <aside className="mb-8 lg:mb-0">
        <nav aria-label="Sadržaj uputstva" className="lg:sticky lg:top-4 rounded-xl border border-stone-200 bg-white p-4 text-sm">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-500">Sadržaj</p>
          <ul className="space-y-1">
            {sadrzaj.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="block rounded-md px-2 py-1 text-stone-700 hover:bg-amber-50 hover:text-amber-800">
                  {s.naslov}
                </a>
              </li>
            ))}
          </ul>
          {prikazi && (
            <Link href="/admin/uputstvo" className="mt-3 block border-t border-stone-100 pt-2 text-xs font-medium text-amber-700 hover:underline">
              Prikaži celo uputstvo →
            </Link>
          )}
        </nav>
      </aside>

      <div className="min-w-0 max-w-3xl space-y-10">
        <header>
          <h1 className="text-2xl font-semibold text-stone-800 mb-2">{izabrano ? `Uputstvo – ${izabrano.naslov}` : 'Uputstvo'}</h1>
          <p className="text-stone-600 text-sm leading-relaxed">
            Kako se radi na svakoj stranici, klik po klik. Uz svaku stranicu je šema ekrana: brojevi u narandžastim kružićima{' '}
            <M n={1} /> <M n={2} /> odgovaraju koracima ispod slike. Dugme <Ui>❓ Uputstvo</Ui> u gornjem meniju uvek otvara deo
            uputstva za stranicu na kojoj se trenutno nalazite.
          </p>
        </header>

        <Sekcija prikazi={prikazi} id="pocetak" naslov="Tipičan dan – brzi početak">
          <SemaMeni />
          <Koraci>
            <li><Ui>Kalendar</Ui> – pregled ove i narednih nedelja za sve instruktore. Ovde provodite najviše vremena.</li>
            <li>Novo dete ili novi čas: <Ui>+ Zakaži termin</Ui> (ili <Ui>+</Ui> u praznoj ćeliji kalendara – datum i vreme se sami popune).</li>
            <li>
              Roditelj je platio: na kalendaru <Ui>Označi plaćeno</Ui> → kliknite dete u terminu od kog je plaćeno → <Ui>✓ Potvrdi plaćeno</Ui>.
              Taj čas i sledećih 5 časova tog deteta su plaćeni, bez obzira na vrstu časa (ili, uz čekiran „samo ovaj čas“, samo taj jedan).
              Novac se po želji upisuje u{' '}
              <Ui>+ Unesi uplatu</Ui> (samo evidencija).
            </li>
            <li>
              Ko nije platio: posle potrošenih 6 časova kalendar u gornjem desnom uglu deteta pokazuje <Crveno>crveni trougao sa „!“</Crveno>{' '}
              (plaćen čas ima zeleni ✓); na stranici{' '}
              <Ui>Klijenti</Ui> crveno „nije plaćeno N“.
            </li>
            <li>Bekap se pravi sam svake noći (čuva se 90 dana) – vidi <Ui>Podešavanja</Ui> → <Ui>Automatski dnevni bekap</Ui>.</li>
          </Koraci>
        </Sekcija>

        <Sekcija prikazi={prikazi} id="kalendar" naslov="Kalendar">
          <SemaKalendar />
          <Koraci>
            <li>
              Izaberite prikaz: <Ui>Dan</Ui> (jedan dan), <Ui>Nedelja</Ui> (ova nedelja pa naredne, jedna pored druge) ili <Ui>Mesec</Ui> (ceo mesec,
              po danu do 4 termina i „+N još“ – klik na broj dana otvara taj dan).
            </li>
            <li>
              <Ui>Narednih nedelja</Ui> (izbor broja pored datuma, podrazumevano 2): koliko nedelja posle prve se prikazuje – menja se
              odmah i pamti se za taj uređaj (tablet i računar mogu imati različito). Kroz nedelje se klizi
              levo-desno – na tabletu i telefonu prstom (zaustavlja se na početku dana), na računaru dugmićima <Ui>◀ Nedelju nazad</Ui> /{' '}
              <Ui>Nedelju napred ▶</Ui>. Prevlačenje termina prstom je isključeno (koristite Swap).
            </li>
            <li>
              <Ui>🔍 − 100% +</Ui> (iznad kalendara, desno): umanjuje ili uvećava ceo kalendar – manji prikaz = više dana i vremena na
              ekranu odjednom (npr. 60% na telefonu). Na telefonu i tabletu radi i <strong>štipanje sa dva prsta</strong> preko kalendara.
              Klik na procenat vraća na 100%. Pamti se za taj uređaj; važi i za kalendar instruktora.
            </li>
            <li>
              <Ui>← Prethodna</Ui> / <Ui>Sledeća →</Ui> pomera period. Ova traka ostaje zalepljena na vrhu dok skrolujete, zajedno sa
              dugmićima Swap, Copy… – i na tabletu, gde je jedan red koji se pomera prstom levo-desno.
            </li>
            <li>Pređite mišem preko bilo koje ćelije – ljubičasto se oboje taj dan (kolona) i to vreme (red), da se lako prati.</li>
          </Koraci>
          <Podnaslov>Brze radnje na samom kalendaru</Podnaslov>
          <Lista>
            <li>Klik na termin otvara <a href="#termin" className="text-amber-700 underline">stranicu termina</a>.</li>
            <li>Premeštanje: uhvatite termin mišem, prevucite ga u drugu ćeliju, pustite i potvrdite.</li>
            <li><Ui>+</Ui> u praznoj ćeliji = novi termin za taj dan i vreme; <Ui>+ Testiranje</Ui> = termin testiranja.</li>
            <li>
              <strong>Izuzetak: dupliranje predavača</strong> – u formi novog termina, na stranici termina i u modu <Ui>Dodeli</Ui> (pored
              izbora instruktora) čekirajte ga kada isti predavač
              u istom bloku treba da ima još jedan čas, npr. čas od 55 min u 14:00 (nastavak u 14:45) i nov čas u 14:45. Bez izuzetka
              aplikacija ne dozvoljava dva časa istog predavača u bloku. Učionicu izuzetak sme da deli samo sa časom istog predavača.
              Takav termin na kalendaru ima ljubičastu oznaku <strong>⇄</strong>. Potrebna je migracija 062.
            </li>
            <li><Ui>+ Dodaj još termin u ovom slotu</Ui> ispod postojećih = još jedan paralelan termin u istom vremenu (drugi instruktor/učionica).</li>
            <li>
              Kvačica <Ui>Prikaži časove bez instruktora (N)</Ui> pored naslova „Kalendar (svi instruktori)“ uključuje žutu traku sa
              datumima tih časova (broj N se vidi i kad je isključena; pamti se za taj uređaj). Klik na datum vodi pravo do tog časa.{' '}
              <Ui>✕</Ui> u ćošku datuma (uz potvrdu) uklanja samo podsetnik za taj dan – časovi ostaju na kalendaru; nov čas bez
              instruktora tog dana ga vraća.
            </li>
            <li><Ui>🖨 Print / PDF</Ui> = raspored spreman za štampu ili čuvanje kao PDF.</li>
            <li>Kalendar se sam osvežava kad bilo ko nešto promeni (drugi admin, predavač, nova uplata) – ne treba F5.</li>
            <li>
              Desno u traci: <strong>● Uživo</strong> (zeleno) = ovaj računar odmah dobija izmene sa drugih računara.{' '}
              <strong>● Bez žive veze</strong> (narandžasto) = mreža ili veza ne propušta izmene uživo; tada se kalendar sam osvežava na
              30 s, a <Ui>⟳</Ui> ga osvežava odmah. Pored piše kad su podaci poslednji put osveženi. Ako dva računara pokazuju različito,
              pogledajte ovu oznaku na oba i kliknite <Ui>⟳</Ui>. Kalendar se osveži i čim se vratite u prozor posle rada u drugom programu.
            </li>
          </Lista>
        </Sekcija>

        <Sekcija prikazi={prikazi} id="kalendar-citanje" naslov="Kalendar – kako čitati termin">
          <SemaKartica />
          <Lista>
            <li><M n="A" /> Gore levo: instruktor. Boja slova je boja instruktora iz legende iznad kalendara.</li>
            <li><M n="B" /> <M n="C" /> Gore desno: vrsta časa i učionica (siva oznaka).</li>
            <li>
              <M n="D" /> Svako dete je u svom redu. Boje redova (žuta, plava, zelena…) idu redom u istom vremenu – da se na prvi pogled vidi
              koliko je dece u isto vreme.
            </li>
            <li>
              <M n="E" /> U gornjem desnom uglu deteta <strong className="text-emerald-700">zeleni ✓</strong> = plaćeno, a pored imena{' '}
              <strong>x/6</strong> (samo ako je za dete označeno plaćanje): ovo je x-ti čas u svom paketu od 6 (sve vrste zajedno; uvek
              do 6 – sledeći paket opet kreće od 1/6). <span className="font-bold text-amber-700">6/6</span> narandžasto = poslednji plaćeni
              čas – vreme za naplatu. <strong className="text-amber-800">⚠ 2×</strong> = na tom času je dva puta označeno plaćeno;
              druga oznaka se ne broji (vidi Označi plaćeno). <strong className="text-emerald-700">↪</strong> = plaćanje preneto sa
              otkazanog (ili pomerenog) časa – ovaj čas je već plaćen.
              Pređite mišem preko deteta za ceo opis. Dete bez oznake nema znak.
            </li>
            <li>
              <M n="F" /> <Crveno>Crveni trougao sa „!“</Crveno> u uglu deteta = paket je potrošen, a ovaj čas nije plaćen (red i okvir
              termina ostaju normalnih boja). Na
              prvom takvom času deteta je zeleno dugme <strong>💰 +6</strong>: klik (uz potvrdu) označava narednih 6 časova kao plaćene od tog
              časa – bez uključivanja moda Označi plaćeno.
            </li>
            <li>
              <M n="G" /> Kartica sa isprekidanim narandžastim okvirom i „bez instruktora“ u zaglavlju = čas zakazan bez instruktora (izgleda
              i radi kao svaki drugi čas, samo mu fale polja); čeka da ga neki predavač preuzme. <strong>Klik na nju</strong> (kad nijedan
              mod nije uključen) otvara prozorčić sa detaljima i dugmadima <Ui>Dodeli</Ui> (instruktor), <Ui>Profil deteta</Ui> i{' '}
              <Ui>Obriši čas</Ui>. Ako je
              vrsta duža od 45 min (npr. 55 min), u sledećem vremenu stoji <strong>↳ Nastavak dužeg časa</strong> – to vreme je
              zauzeto i pre nego što čas dobije instruktora: to dete tada ne može dobiti drugi čas, njegova učionica se ne može dati drugom,
              a instruktor koji ga preuzme mora biti slobodan i u tom sledećem vremenu.
            </li>
            <li>
              <M n="H" /> Siva, precrtana = otkazan čas koji <strong>nije naplaćen</strong> (istorija). Indigo (plavo-ljubičasta) sa trakom
              levo = otkazan čas koji <strong>je naplaćen</strong>: samo dete, bez instruktora i učionice, „otkazan · naplaćen“ i redni broj
              „x/6“ – računa se u plaćene časove. Razlog otkazivanja se vidi u oblačiću (💬). <strong>Klik na otkazan čas</strong> (✎)
              otvara prozor gde se i naknadno čekira da li je naplaćen i upisuje razlog / komentar. Prugasto „⛔ Blokirano“ = u tom
              vremenu niko ne može da zakaže.
            </li>
            <li>
              U jednom vremenu (npr. 9:00) može biti više paralelnih termina – svaki ima svog instruktora i svoju učionicu. Koliko najviše,
              podešava se u <Ui>Podešavanja</Ui>.
            </li>
            <li>
              Na tabletu i telefonu je u kartici skraćeno: inicijali instruktora (npr. „DM“) levo, a desno <strong>uč. 2</strong> = učionica
              (broj sa početka naziva, npr. „2-Sperry“).
            </li>
            <li>
              <strong>Oblačići</strong> (napomena, razlog otkazivanja, plaćeni časovi, podaci termina): na računaru iskaču kad se mišem
              pređe preko termina ili deteta. Na telefonu i tabletu nema prelaska mišem – tapnite ikonicu <strong>💬</strong> (napomena,
              razlog) ili <strong>⇄</strong> (izuzetak) i oblačić se otvori; tap bilo gde drugde ga zatvara. Tap na sam termin i dalje
              otvara termin. Plaćeni časovi se na svim uređajima vide i u kartici („3/6 · još 3“).
            </li>
          </Lista>
        </Sekcija>

        <Sekcija prikazi={prikazi} id="kalendar-filter" naslov="Kalendar – filter po detetu">
          <SemaFilter />
          <Koraci>
            <li>U polje <Ui>Dete:</Ui> počnite da kucate ime ili prezime. Kvačice nisu bitne: „djordje“ i „dorde“ nalaze „Đorđe“.</li>
            <li>Kliknite dete u listi (ili strelicama ↑↓ pa Enter). Kalendar sada pokazuje samo termine tog deteta.</li>
            <li>Ljubičasta traka pokazuje koliko časova ima u prikazanom periodu; <Ui>Ceo mesec za ovo dete →</Ui> otvara mesečni pregled.</li>
            <li>Filter ostaje i kad idete na sledeću/prethodnu nedelju ili menjate Dan/Nedelja/Mesec. Uklanja se klikom na <Ui>✕</Ui>.</li>
            <li>Isto rade i <Ui>Instruktor:</Ui> i <Ui>Učionica:</Ui> – mogu se kombinovati sa detetom.</li>
            <li>
              <Ui>Vrsta:</Ui> samo časovi te vrste (i narandžasti bez instruktora i otkazani te vrste). Na kraju liste su{' '}
              <Ui>Testiranje</Ui> (samo termini testiranja) i <Ui>Bez vrste</Ui>. Sa izabranim detetom pokazuje časove tog deteta te
              vrste.
            </li>
          </Koraci>
        </Sekcija>

        <Sekcija prikazi={prikazi} id="kalendar-modovi" naslov="Kalendar – Swap, Copy, Premesti, Otkaži, Delete, Zakaži više časova, Dodeli, Označi plaćeno">
          <SemaModovi />
          <Napomena>
            Svi modovi rade isto: <strong>uključite dugme</strong> (postane obojeno) → <strong>kliknite termine</strong> na kalendaru →{' '}
            <strong>potvrdite</strong> zelenim dugmetom gore desno, pored <Ui>Print / PDF</Ui> (na tabletu/telefonu i na kraju reda sa
            poljima). Polja uključenog moda su u jednom redu odmah ispod dugmića i ostaju vidljiva dok skrolujete; izabrano se vidi
            obeleženo na kalendaru, a broj na dugmetu za potvrdu. Ponovni klik na dugme moda ga isključuje. Dok je mod uključen,
            kalendar se ne osvežava sam (da se ništa ne pomeri dok birate).
          </Napomena>

          <Podnaslov>Swap – zamena dva termina (slika iznad)</Podnaslov>
          <Koraci>
            <li>Kliknite <Ui>Swap</Ui>.</li>
            <li>Čekirajte šta se menja: <Ui>Termin</Ui> (vreme), <Ui>Instruktor</Ui>, <Ui>Učionica</Ui> i/ili <Ui>Klijent</Ui>.</li>
            <li>Kliknite prvi, pa drugi termin (pojave se u redu kao „1 ⇄ 2“; ✕ poništava izbor).</li>
            <li>Kliknite <Ui>✓ Potvrdi zamenu</Ui>.</li>
          </Koraci>
          <Napomena>
            Swap, Copy i Premesti rade za <strong>sve na kalendaru</strong>: termine, grupe, testiranja i narandžaste časove bez
            instruktora. Klik na „↳ Nastavak dužeg časa“ bira njegov čas. <Ui>Klijent</Ui> menja svu decu termina (i decu sa
            testiranja). <Ui>Instruktor</Ui> sa narandžastim časom: dete iz njega dobija tog instruktora, a deca iz termina postaju
            narandžasti časovi. Deca sa testiranja ne mogu da čekaju bez instruktora, pa se testiranje sa narandžastim časom menja
            samo po vremenu i učionici. Na računaru se i narandžasti čas prevlači mišem u drugo vreme (može i u pun slot).
          </Napomena>

          <Podnaslov>Copy – kopiranje termina</Podnaslov>
          <Koraci>
            <li>Kliknite <Ui>Copy</Ui>, pa termin koji kopirate (pojavi se u redu ispod dugmića; ✕ poništava izbor).</li>
            <li>Čekirajte šta se kopira (instruktor, učionica, dete); po želji izaberite drugu vrstu časa.</li>
            <li>Kliknite jednu ili više praznih ćelija gde ide kopija.</li>
            <li>Kliknite <Ui>✓ Potvrdi kopiranje (N)</Ui>. Održano i plaćeno se ne prenose.</li>
            <li>Kopija narandžastog časa bez instruktora je opet čas bez instruktora za isto dete (bira se samo učionica i vrsta).</li>
            <li>
              Kopija testiranja je novo testiranje kod istog instruktora; čekirano <Ui>Deca sa testiranja</Ui> upisuje i ista deca (kao
              zakazana).
            </li>
          </Koraci>

          <Podnaslov>Premesti – premeštanje termina (tablet, umesto prevlačenja)</Podnaslov>
          <Koraci>
            <li>Kliknite <Ui>Premesti</Ui>.</li>
            <li>Kliknite termin koji premeštate (dobije narandžasti okvir).</li>
            <li>Kliknite novo mesto – polje „Premesti ovde“ (prazno vreme ili „+ Dodaj još termin“ u zauzetom).</li>
            <li>
              Kliknite <Ui>✓ Potvrdi premeštanje</Ui>. Premešta se ceo termin sa svom decom (ili narandžasti čas bez instruktora), isto
              kao prevlačenje mišem na računaru. Duži čas nosi i svoj „Nastavak dužeg časa“. Mod ostaje uključen, pa odmah može sledeći
              termin.
            </li>
          </Koraci>

          <Podnaslov>Otkaži – otkazivanje časa (ostaje trag)</Podnaslov>
          <Koraci>
            <li>Kliknite <Ui>Otkaži</Ui>.</li>
            <li>
              Kliknite <strong>dete</strong> u terminu koje otkazuje (može i dete na testiranju, ili narandžasti čas bez instruktora) – ime
              postane precrtano.
            </li>
            <li>
              Po želji upišite <Ui>Razlog</Ui> (npr. bolest) i čekirajte <Ui>naplaćeno</Ui> ako se otkazani čas ipak naplaćuje – važi za sve
              izabrane. Naplaćen otkazan čas troši čas iz plaćenog paketa deteta i na kalendaru je indigo boje. Ovo se može i naknadno:
              klik na već otkazan čas na kalendaru (ili <Ui>✎ Naplata i komentar</Ui> na profilu deteta).
            </li>
            <li>Kliknite <Ui>✓ Potvrdi otkazivanje (N)</Ui>.</li>
            <li>
              Čas ostaje na kalendaru kao sivo „otkazano“, a na profilu deteta u <Ui>Pregled termina</Ui> kao sivo, precrtano „Otkazano“.
              Dete sa testiranja ostaje sivo „otkazano · testiranje“ na kalendaru i sa statusom <Ui>Otkazan</Ui> u Istoriji testiranja.
              Ako je to bilo jedino dete u terminu, instruktor i učionica se oslobađaju.
            </li>
          </Koraci>

          <Podnaslov>Delete – trajno brisanje</Podnaslov>
          <Koraci>
            <li>Kliknite <Ui>Delete</Ui>.</li>
            <li>Kliknite termine koje brišete (mogu i sivi otkazani i narandžasti zahtevi) – postanu crveno obeleženi.</li>
            <li>Kliknite <Ui>✓ Potvrdi brisanje (N)</Ui>.</li>
          </Koraci>
          <Upozorenje>
            Delete briše BEZ TRAGA. Ako dete samo ne dolazi, koristite <Ui>Otkaži</Ui> – tada ostaje sivi zapis „otkazano“. Brisanjem
            termina testiranja nestaju i deca koja su na njemu bila samo zakazana; deca sa upisanim ishodom (pojavio se, nije se
            pojavio, prebačen u klijenta) ostaju u Istoriji testiranja.
          </Upozorenje>

          <Podnaslov>Zakaži više časova – jedno dete (ili grupa) u više termina odjednom</Podnaslov>
          <Koraci>
            <li>
              Kliknite <Ui>Zakaži više časova</Ui>. Sva polja se pojave u jednom redu u traci na vrhu i ostaju vidljiva dok skrolujete
              kalendar.
            </li>
            <li>
              Izaberite dete: kliknite polje <Ui>Dete…</Ui> i kucajte ime, pa izaberite iz liste. Za grupu čekirajte <Ui>Grupa</Ui>, u
              polju <Ui>Deca (grupa)…</Ui> označite decu i izaberite grupnu kategoriju.
            </li>
            <li>
              Po želji: instruktor, učionica, vrsta časa. Bez instruktora („bez instruktora (zahtev)“) časovi čekaju da ih predavač preuzme;
              grupa mora imati instruktora.
            </li>
            <li>
              Po želji <Ui>Napomena za sve</Ui>, npr. „nadoknada“ – ista ide na sve časove koji se sada zakazuju. U
              rasporedu se ne ispisuje: termin dobije 💬, a tekst se vidi u oblačiću kad se mišem pređe preko termina.
            </li>
            <li>
              Kliknite sve ćelije (dan + vreme) kada dete dolazi. Ispod postojećih časova uvek je prazan deo „+ još jedno dete u ovo vreme“.
              Ako je izabran instruktor, vremena kada on ne radi su crvena („⛔ izabrani instruktor ne radi“) i ne mogu se izabrati.
            </li>
            <li>Kliknite <Ui>✓ Potvrdi zakazivanje (N)</Ui>.</li>
          </Koraci>

          <Podnaslov>Dodeli instruktora/učionicu/vrstu/napomenu</Podnaslov>
          <Koraci>
            <li>Kliknite <Ui>Dodeli instruktora/učionicu/vrstu/napomenu</Ui>.</li>
            <li>
              Izaberite instruktora i/ili učionicu i/ili vrstu časa i/ili upišite napomenu (bilo koja kombinacija, može i samo napomena;
              „ne menjaj“ i prazno polje = ostaje kako je). Napomena se dopisuje ispod postojeće; čekirano <Ui>zameni napomenu</Ui>{' '}
              je zamenjuje (prazno + čekirano = briše napomenu).
            </li>
            <li>Kliknite termine i narandžaste časove bez instruktora kojima to dodeljujete.</li>
            <li>Kliknite <Ui>✓ Potvrdi dodelu (N)</Ui>.</li>
          </Koraci>
          <Napomena>
            <Ui>↩ bez instruktora (vrati u zahtev)</Ui>: izabrani časovi se vraćaju bez instruktora – svako dete postaje narandžasti čas
            (isti datum, vreme, vrsta i učionica) koji čeka da ga neko preuzme ili da mu se kasnije dodeli instruktor. Isto može za jedno
            dete: otvorite čas → <Ui>Izmeni</Ui> → Instruktor → <Ui>↩ bez instruktora</Ui> → <Ui>Sačuvaj</Ui>. Održan čas se ne vraća.
            Instruktor koji u to vreme već ima čas sa drugim detetom ne može se izabrati (piše „zauzet“); u grupu sa slobodnim mestom
            dete se dodaje.
          </Napomena>

          <Podnaslov>Označi plaćeno – od kog časa je plaćeno</Podnaslov>
          <Koraci>
            <li>Kliknite <Ui>Označi plaćeno</Ui> (nedeljni ili dnevni prikaz).</li>
            <li>
              Podrazumevano je paket od 6 časova. Ako je plaćen samo jedan čas, čekirajte <Ui>samo ovaj čas (umesto 6)</Ui> –
              važi za sve što označite do potvrde.
            </li>
            <li>
              Kliknite <strong>dete</strong> u terminu od kog je plaćeno – red dobije zeleni okvir i „✓ plaćeno od ovde (6 časova)“. Može više
              dece odjednom. Označiti se može <strong>sve što je na kalendaru</strong>, bez obzira da li su sva polja popunjena: i čas bez
              instruktora, bez učionice ili bez vrste. Klik na sam termin (zaglavlje) ili na njegov „↳ Nastavak dužeg časa“ bira svu decu u
              tom terminu.
            </li>
            <li>
              <strong>Otkazan</strong> čas (sivi): klik znači da je naplaćen (posle potvrde piše „💰 naplaćeno“; ponovni klik skida oznaku).
            </li>
            <li>
              Dete na <strong>testiranju</strong>: klik znači da je to testiranje plaćeno (posle potvrde piše „💰 plaćeno“; ponovni klik
              skida oznaku). Isto i dugmetom <Ui>Označi plaćeno</Ui> na stranici Testiranja i u terminu.
            </li>
            <li>Kliknite <Ui>✓ Potvrdi plaćeno (N)</Ui>.</li>
            <li>
              Od tog časa, taj i sledećih 5 časova tog deteta su plaćeni, <strong>bez obzira na vrstu</strong> (matematika, reedukacija,
              čitanje… broje se zajedno, redom po datumu): na kalendaru imaju zeleni ✓ i „1/6“, „2/6“ … „6/6“ (za jedan čas: „1/1“).
              Sledeći časovi imaju <Crveno>crveni trougao sa „!“</Crveno> dok se opet ne označi.
            </li>
            <li>
              Uklanjanje: u istom modu dete sa „💰 od ovde“ (ili „💰 plaćen ovaj čas“) → klik (crveni okvir) → <Ui>✓ Potvrdi plaćeno</Ui>. Ili na profilu deteta →
              <Ui>Plaćeno od (oznake)</Ui> → <Ui>Ukloni</Ui>.
            </li>
          </Koraci>
          <Napomena>
            Ovo je jedini pokazatelj da je plaćeno – uplate ne utiču. Časovi pre prve oznake se ne računaju. Novih 6 može tek od prvog
            časa <strong>posle 6. plaćenog</strong>: oznaka na času koji je već plaćen (npr. dvostruki klik) se ne upisuje – javi se poruka.
            Ranije upisane takve oznake se ne broje (ne produžavaju plaćanje), a kod deteta stoji <strong>⚠ 2×</strong> na kalendaru i
            upozorenje na profilu – uklonite ih tamo (Plaćeno od (oznake), označene sa ⚠). <strong>Otkazan plaćen čas</strong> (npr.
            „samo ovaj čas“), ako nije naplaćen, prenosi plaćanje na <strong>prvi sledeći čas</strong> deteta: tamo stoji{' '}
            <strong className="text-emerald-700">↪</strong> i čas je plaćen, a paket koji je počinjao od tog časa kreće čas kasnije –
            ništa se ne gubi. Naplaćen otkazan čas troši svoje plaćanje. Obriši bez traga briše i oznaku. Brisanje ili otkazivanje
            časa pomera brojanje, jer se broje samo časovi koji postoje. Časovi bez instruktora, bez učionice ili bez vrste se broje isto kao ostali. Potrebna je migracija
            057 (do nje se brojalo posebno za svaku vrstu), a za „uvek x/6“ i duple oznake migracija 063 (do nje su se oznake koje se
            preklapaju sabirale u „x/12“), a za prenos sa otkazanog časa migracija 064.
          </Napomena>
        </Sekcija>

        <Sekcija prikazi={prikazi} id="kalendar-blokiranje" naslov="Kalendar – blokiranje vremena">
          <SemaBlokiranje />
          <Koraci>
            <li>Kliknite <Ui>Blokiraj termin(e)</Ui>. U ovom modu vide se svi časovi, i oni bez instruktora i učionice.</li>
            <li>
              Prvo polje u redu: <Ui>Svi instruktori (ceo termin)</Ui> – niko ne može da zakaže; ili <Ui>Samo [instruktor]</Ui> – samo on
              ne može dobiti čas, ostali rade normalno. Razlog upišite u polje <Ui>Zašto se blokira</Ui> (npr. praznik, sastanak).
            </li>
            <li>Kliknite ćelije (dan + vreme) koje zatvarate. Postojeći časovi u njima i dalje se mogu otvoriti ili prevući na drugo vreme.</li>
            <li>
              Kliknite <Ui>✓ Blokiraj (N)</Ui>. Ako u izabranom vremenu već ima časova, pojaviće se upozorenje; ti časovi ostaju i vide se na
              stranici <Ui>Blokirani termini</Ui> kao „Treba premestiti“.
            </li>
            <li>Odblokiranje: <Ui>Odblokiraj</Ui> na samoj ćeliji ili na stranici Blokirani termini.</li>
          </Koraci>
          <Napomena>
            Blokada „za sve“ zatvara ceo to vreme tog dana: sve učionice, sve instruktore, i za admina, predavače i učenike (prugasto
            „⛔ Blokirano“). Blokada jednog instruktora se na kalendaru vidi kao mala siva oznaka „⛔ Ime – razlog“ (sa ↻ ako je stalna
            nedeljna) – taj instruktor se u to vreme ne može izabrati, ostali mogu.
          </Napomena>
        </Sekcija>

        <Sekcija prikazi={prikazi} id="zakazivanje-termina" naslov="Zakaži termin">
          <SemaZakazivanje />
          <Koraci>
            <li>Kliknite <Ui>+ Zakaži termin</Ui> u meniju, ili <Ui>+</Ui> u ćeliji kalendara (datum i vreme se sami popune).</li>
            <li>Desno, u <Ui>Pretraga klijenata</Ui>, kucajte ime i kliknite dete. Za grupnu kategoriju čekirajte više dece.</li>
            <li>Levo: proverite <Ui>Datum</Ui> i <Ui>Vreme (slot)</Ui>, izaberite <Ui>Kategorija termina</Ui> i vrstu časa.</li>
            <li>
              Instruktor i učionica su po difoltu <Ui>Bez instruktora</Ui> / <Ui>Bez učionice</Ui> – tada čas čeka da ga neki predavač
              preuzme. Za grupu i testiranje instruktor je obavezan. „(zauzeto)“ = taj instruktor/učionica već ima čas u tom vremenu;
              „(blokiran – ne radi tada)“ = instruktor je za to vreme blokiran (ne može se izabrati).
            </li>
            <li>Po želji: napomena i „i narednih N dana“ (isti čas i narednih N uzastopnih dana; 0 = samo taj dan).</li>
            <li>Kliknite <Ui>Zakaži termin</Ui>. Vraćate se na kalendar, koji se sam pomeri do novog termina i kratko ga zasvetli ljubičasto.</li>
          </Koraci>
          <Lista>
            <li>Kategorija „Testiranje“: deca se upisuju odmah (ime obavezno) ili kasnije na stranici termina.</li>
            <li>Kategorija „Nastavak“: za duži čas koji se nastavlja na prethodni – bira se roditeljski termin; ne računa se u plaćene časove.</li>
            <li>U blokiranom vremenu zakazivanje nije moguće – pojavi se crvena poruka „Termin je blokiran“.</li>
            <li>Detaljniji link „Uputstvo za zakazivanje →“ na samoj stranici vodi ovde.</li>
          </Lista>
        </Sekcija>

        <Sekcija prikazi={prikazi} id="termin" naslov="Stranica termina">
          <SemaTermin />
          <Koraci>
            <li><Ui>Kategorija i napomena termina</Ui>: promenite kategoriju ili napomenu i sačuvajte.</li>
            <li>
              Kod svakog deteta: ime je link na profil, plus <Ui>Profil, uplate i održani časovi →</Ui>. Ako je označeno plaćanje, ispod
              piše koji je to čas od plaćenih („3. čas od 6 plaćenih · preostalo još 3“, narandžasto „poslednji plaćeni“ ili crveno „Nije
              plaćeno“).
            </li>
            <li><Ui>+ Dodaj radionicu</Ui> = još jedno dete u ovom terminu (do limita iz Podešavanja).</li>
            <li><Ui>Izmeni</Ui> kod deteta = održano, plaćeno, vrsta časa, komentar; tamo je i <Ui>Obriši</Ui> (dete izlazi iz termina).</li>
            <li><Ui>Otkaži termin</Ui> = termin nestaje sa kalendara, a ostaje sivi zapis u istoriji deteta.</li>
          </Koraci>
        </Sekcija>

        <Sekcija prikazi={prikazi} id="klijenti" naslov="Klijenti (lista)">
          <SemaKlijenti />
          <Koraci>
            <li>Pretraga: kucajte ime, prezime, školu ili telefon – lista se filtrira odmah, bez čekanja.</li>
            <li>
              Kolona „Održano do danas“: „održano“ broji sve časove deteta čije je vreme prošlo (sve vrste zajedno). Kad je na kalendaru označeno
              plaćanje, pored piše i „plaćeno / preostalo“, a crveno „nije plaćeno N“ = održani časovi posle potrošenog paketa.
            </li>
            <li>Klik na ime ili <Ui>Profil, uplate i održani časovi →</Ui> otvara profil deteta.</li>
            <li><Ui>+ Novi klijent</Ui> → popunite podatke (kontakt telefon je obavezan) → <Ui>Dodaj klijenta</Ui>.</li>
          </Koraci>
        </Sekcija>

        <Sekcija prikazi={prikazi} id="profil-klijenta" naslov="Profil deteta">
          <SemaProfil />
          <Koraci>
            <li><Ui>Pregled po vrstama časova</Ui>: održano / plaćeno / preostalo / nije plaćeno za svaku vrstu časa.</li>
            <li>
              <Ui>Plaćeno od (oznake)</Ui>: od kog časa je označeno plaćeno (6 časova ili samo taj čas). Klik na datum otvara kalendar na tom času;{' '}
              <Ui>Ukloni</Ui> briše oznaku.
            </li>
            <li>
              <Ui>Uplate</Ui> (samo evidencija novca): sve uplate deteta, najnovije prve, sa zbirom. <Ui>+ Dodaj uplatu</Ui> otvara formu odmah tu (dete je već
              izabrano) → popunite → <Ui>Unesi uplatu</Ui>. Kod svake uplate su <Ui>Izmeni</Ui> i <Ui>Obriši</Ui>.
            </li>
            <li>
              <Ui>Pregled termina</Ui>: na vrhu pregled plaćanja – plaćeno u oznakama, održano plaćeno / nije plaćeno, zakazano plaćeno /
              nije plaćeno (sve vrste zajedno). Ispod levo zakazani (isprekidano = još bez instruktora), desno održani – sa vrstom časa,
              instruktorom i cenom časa. Crveno = nije plaćeno, „x/6 plaćenih“, 💰 = odatle je označeno plaćeno,
              indigo = otkazan a naplaćen. Klik na termin ga otvara. Na otkazanom času <Ui>✎ Naplata i komentar</Ui> menja da li je
              naplaćen i razlog / komentar.
            </li>
            <li>
              <Ui>💰 Označi narednih 6 kao plaćeno</Ui> stoji pored prvog neplaćenog časa (i u pregledu plaćanja): jednim klikom, uz
              potvrdu, taj čas i sledećih 5 su plaćeni. <Ui>samo ovaj čas</Ui> = plaćen samo taj jedan. Na svakom drugom neplaćenom
              času – i na održanim i na časovima pre prve oznake – je manje <Ui>💰 6 od ovde</Ui> / <Ui>samo ovaj</Ui>, pa plaćanje
              može da krene od bilo kog časa (npr. od prvog časa deteta).
            </li>
            <li>
              <Ui>Otkazani termini</Ui>: svaki otkazan čas sa oznakom „Otkazan · naplaćen“ (računa se u plaćene, uz redni broj x/6) ili
              „Otkazan · nije naplaćen“, i razlogom. <Ui>Označi kao naplaćen</Ui> / <Ui>Označi kao nenaplaćen</Ui> menja to,{' '}
              <Ui>Upiši razlog</Ui> / <Ui>Izmeni</Ui> upisuje razlog, <Ui>Obriši</Ui> briše iz istorije. Potrebna je migracija 059.
            </li>
            <li><Ui>Izmena podataka klijenta</Ui>: ime, kontakt, škola, popust %, programi… → sačuvajte dugmetom na dnu forme.</li>
          </Koraci>
        </Sekcija>

        <Sekcija prikazi={prikazi} id="uplate" naslov="Uplate">
          <Podnaslov>Unos nove uplate</Podnaslov>
          <SemaUplataForma />
          <Koraci>
            <li>Kliknite <Ui>+ Unesi uplatu</Ui> u meniju (ili na stranici Evidencija uplata).</li>
            <li><Ui>Ko je primio (instruktor)</Ui> – obavezno izaberite ko je primio novac.</li>
            <li><Ui>Datum uplate</Ui> – danas po difoltu; ako je novac primljen ranije, izaberite taj dan (budući dan nije moguć).</li>
            <li><Ui>Klijent</Ui> – kucajte ime i kliknite dete.</li>
            <li><Ui>Vrsta časa</Ui> i <Ui>Broj časova</Ui> – iznos se sam izračuna: cena po času × broj časova − popust deteta.</li>
            <li>Po potrebi: drugi popust za ovu uplatu, ručno ispravljen iznos, napomena.</li>
            <li>
              Kliknite <Ui>Unesi uplatu</Ui>. Ovo je evidencija novca – da li je čas plaćen označava se na kalendaru (<Ui>Označi plaćeno</Ui>).
            </li>
          </Koraci>
          <Podnaslov>Izmena i brisanje</Podnaslov>
          <SemaUplateLista />
          <Koraci>
            <li><Ui>Izmeni</Ui> → promenite šta treba (i datum) → <Ui>Sačuvaj izmene</Ui>.</li>
            <li><Ui>Obriši</Ui> → potvrdite. Plaćeni časovi deteta se ne menjaju (oni su iz oznaka na kalendaru).</li>
          </Koraci>
          <Napomena>
            Svaka izmena i brisanje upisuje se u Dnevnik aktivnosti sa starim vrednostima – obrisana uplata može ručno da se vrati. Isto
            se može i sa profila deteta (sekcija Uplate).
          </Napomena>
        </Sekcija>

        <Sekcija prikazi={prikazi} id="blokirani" naslov="Blokirani termini">
          <SemaBlokirani />
          <Koraci>
            <li>Lista svih blokada (najnovije prve): datum, vreme i razlog.</li>
            <li>„Treba premestiti“ = u tom vremenu je ostao zakazan čas – kliknite ga i premestite (ili ga prevucite na kalendaru).</li>
            <li><Ui>Odblokiraj</Ui> vraća to vreme u zakazivanje.</li>
          </Koraci>
          <Napomena>Nova blokada se pravi na kalendaru – vidi <a href="#kalendar-blokiranje" className="underline">Kalendar – blokiranje</a>.</Napomena>
        </Sekcija>

        <Sekcija prikazi={prikazi} id="testiranja" naslov="Testiranja">
          <SemaTestiranja />
          <Koraci>
            <li>
              Napravite termin testiranja: na kalendaru <Ui>+ Testiranje</Ui> u ćeliji, ili <Ui>+ Zakaži termin</Ui> → kategorija
              Testiranje (sa instruktorom). Otvorite ga klikom.
            </li>
            <li><Ui>+ Dodaj</Ui> → upišite dete (ime obavezno; roditelj, telefon, razred opciono) → <Ui>Sačuvaj</Ui>.</li>
            <li>Posle testiranja promenite status: <Ui>Pojavio se</Ui> / <Ui>Nije se pojavio</Ui> i upišite komentar.</li>
            <li>
              <Ui>Otkaži</Ui> kod deteta (ili mod <Ui>Otkaži</Ui> na kalendaru, klik na dete) – testiranje se otkazuje: na kalendaru ostaje
              sivo „otkazano · testiranje“, a dete ostaje u Istoriji testiranja sa statusom <Ui>Otkazan</Ui> i datumom. Ako je bilo jedino
              dete, termin se briše i instruktor se oslobađa. <Ui>Otkaži termin</Ui> na terminu testiranja otkazuje svu zakazanu decu.
            </li>
            <li><Ui>Obriši</Ui> kod deteta – briše ga BEZ TRAGA (i iz Istorije testiranja). Ceo termin testiranja briše se modom Delete.</li>
            <li><Ui>Prebaci u klijenta</Ui> – od potencijalnog deteta pravi pravog klijenta.</li>
            <li><Ui>Označi plaćeno</Ui> – testiranje je plaćeno (piše „💰 Plaćeno“; klik ponovo skida oznaku).</li>
            <li>Stranica <Ui>Testiranja</Ui> u meniju: istorija svih testiranja, sa pretragom po detetu ili roditelju.</li>
          </Koraci>
        </Sekcija>

        <Sekcija prikazi={prikazi} id="instruktori" naslov="Instruktori">
          <SemaInstruktori />
          <Koraci>
            <li><Ui>+ Novi instruktor</Ui> → email i lozinka za prijavu, ime, prezime → <Ui>Kreiraj instruktora</Ui>.</li>
            <li>
              <Ui>Profil i statistika</Ui>: za izabrani period (<Ui>Ovaj mesec</Ui>, <Ui>Prošli mesec</Ui>, <Ui>Poslednjih 30 dana</Ui>,{' '}
              <Ui>Ova godina</Ui>, <Ui>Sve</Ui> ili sopstveni datumi <Ui>Od</Ui>–<Ui>Do</Ui> → <Ui>Prikaži</Ui>): održani i zakazani časovi,
              otkazani (naplaćeni / nisu), testiranja, broj različite dece, vrednost održanih časova (cena vrste sa popustom deteta) i
              primljene uplate; tabele po vrstama časova i po mesecima; spisak uplata i istorija časova (klik otvara termin). Dole je izmena
              imena, telefona i boje → <Ui>Sačuvaj</Ui>.
            </li>
            <li>
              <Ui>Suspenduj</Ui>: instruktor se više ne nudi u listama za izbor, a već zakazani termini ostaju. <Ui>Aktiviraj</Ui> ga vraća.
            </li>
            <li>
              <Ui>Pregled →</Ui>: stranica instruktora – <Ui>Kalendar ovog instruktora</Ui>, <Ui>Uredi podatke</Ui>, <strong>Kada ne radi</strong>{' '}
              (vidi ispod), sledećih 7 dana i (sklopljen) spisak klijenata.
            </li>
          </Koraci>
        </Sekcija>

        <Sekcija prikazi={prikazi} id="kada-ne-radi" naslov="Instruktor – kada ne radi">
          <SemaKadaNeRadi />
          <Koraci>
            <li>
              <Ui>Svake nedelje (stalno)</Ui>: kliknite polja (dan × vreme) kada instruktor NE radi – postanu tamna sa ✕. Važi svake nedelje,
              sve dok se ne promeni.
            </li>
            <li>Klik na naziv dana (npr. <Ui>Sub</Ui>) označi ili skine ceo dan odjednom.</li>
            <li>Po želji razlog, pa <Ui>Sačuvaj nedeljni raspored</Ui>. <Ui>Poništi izmene</Ui> vraća poslednje sačuvano.</li>
            <li>
              <Ui>Pojedinačni dani</Ui> (odmor, lekar…): izaberite datum, kliknite vremena (ili <Ui>Ceo dan</Ui>), razlog →{' '}
              <Ui>Blokiraj (N)</Ui>.
            </li>
            <li>Ispod je spisak predstojećih blokada po danima; <Ui>✕</Ui> na vremenu je uklanja.</li>
          </Koraci>
          <Napomena>
            Isto ovo svaki predavač vidi kod sebe u meniju <Ui>Kada ne radim</Ui> i može da menja samo svoja vremena. U tim vremenima mu niko
            ne može zakazati čas: forma (piše „blokiran“), Zakaži više časova (crveno), Dodeli instruktora, Swap, prevlačenje i zahtev
            učenika – baza to odbije sa porukom.
          </Napomena>
        </Sekcija>

        <Sekcija prikazi={prikazi} id="sifarnici" naslov="Vrste časova, kategorije, programi, učionice">
          <SemaSifarnici />
          <Lista>
            <li><M n="A" /> Gore popunite polja i kliknite <Ui>Dodaj</Ui> (za učionice <Ui>Dodaj učionicu</Ui>).</li>
            <li><M n="B" /> U listi: <Ui>Izmeni</Ui> (promena) ili brisanje.</li>
            <li>
              <Ui>Vrste časova</Ui>: naziv, program, cena po času (RSD) i trajanje u minutima. Preko 45 min čas zauzima i sledeći slot
              (npr. 55 ili 90 min → „Nastavak dužeg časa“). Kad promenite trajanje, već zakazani budući časovi te vrste se sami usklade; ako
              nekom nastavak ne može da stane (instruktor ili učionica u sledećem bloku već imaju čas), aplikacija to ispiše. Dugme{' '}
              <Ui>Obnovi nastavke dužih časova</Ui> proveri i sredi sve buduće časove odjednom. Cena se koristi za automatski iznos uplate i
              za cenu časa u profilu deteta.
            </li>
            <li><Ui>Kategorije termina</Ui>: npr. individualni/grupni – čekirajte „Samo jedno dete u terminu“ za individualne.</li>
            <li><Ui>Programi</Ui>: grupe vrsta časova; „Redosled“ određuje mesto u listi (manji broj = ranije).</li>
            <li><Ui>Učionice</Ui>: naziv učionice; prikazuje se na terminu u kalendaru.</li>
          </Lista>
        </Sekcija>

        <Sekcija prikazi={prikazi} id="uvoz" naslov="Uvoz rasporeda (sa papira)">
          <Koraci>
            <li>
              Meni <Ui>Uvoz rasporeda</Ui> → nalepite spisak termina (npr. prepis rasporeda sa papira) ili <Ui>Učitaj CSV fajl…</Ui>.
              Primer formata je odmah ispod polja.
            </li>
            <li>
              <strong>Ko je ko:</strong> za svako ime sa papira izaberite tačno dete. Aplikacija predlaže po imenu i po tome kada dete
              obično dolazi: kod svakog deteta piše „obično: pon 12:45…“ i koliko se termina sa papira poklapa sa tim. Zeleno = sigurno,
              žuto = predlog koji treba potvrditi (<Ui>✓ Tačno, to je to dete</Ui>), crveno = morate izabrati. Ako dete ne postoji:
              <Ui>+ Novi klijent</Ui>, pa <Ui>↻ Osveži spisak dece</Ui>. Ime koje ne treba uvoziti: <Ui>✕ preskoči</Ui>.
            </li>
            <li>Vrste časa (Reed, Mat, Pisanje, 1,5h…) povežite sa vrstama u aplikaciji, a pozicije 1 i 2 sa instruktorom i učionicom.</li>
            <li>
              U pregledu proverite termine (štiklirani se uvoze) i kliknite <Ui>Uvezi N termina</Ui>. Bez instruktora ulaze kao narandžasti
              zahtevi – instruktora dodelite na kalendaru modom <Ui>Dodeli</Ui>.
            </li>
            <li>Sledeći put aplikacija sama ponudi isto dete za isto ime sa papira.</li>
          </Koraci>
          <Upozorenje>
            Termin koji dete već ima (čas ili zahtev u isto vreme) se preskače, pa ponovljen uvoz ne pravi duplikate. Termini sa „?“ i oni
            ispod reda „ZA PROVERU“ se podrazumevano ne uvoze – štiklirajte ih tek kad ih proverite.
          </Upozorenje>
        </Sekcija>

        <Sekcija prikazi={prikazi} id="dnevnik" naslov="Dnevnik aktivnosti">
          <SemaDnevnik />
          <Koraci>
            <li>Lista ko je šta uradio i kada: zakazivanje, otkazivanje, uplate, izmene uplata, blokade…</li>
            <li>Suženje: <Ui>Pretraga</Ui> (opis, ime, email), <Ui>Ko</Ui> (Admin / Predavač / Sistem), datumi Od–Do → <Ui>Filtriraj</Ui>.</li>
          </Koraci>
        </Sekcija>

        <Sekcija prikazi={prikazi} id="podesavanja" naslov="Podešavanja i bekap">
          <SemaPodesavanja />
          <Koraci>
            <li>
              Koliko dece najviše u jednom terminu, i koliko paralelnih termina najviše u istom vremenu (različiti instruktori u različitim
              učionicama).
            </li>
            <li>Kliknite <Ui>Sačuvaj podešavanja</Ui>.</li>
            <li>
              <Ui>Boje na kalendaru</Ui>: <Ui>Po predavaču</Ui> – pozadina termina je svetlija boja predavača, a čas bez instruktora je siv
              sa nazivom učionice u boji učionice (boja se bira u Admin → Učionice). <Ui>Belo (kao ranije)</Ui> – bela kartica, boja
              predavača samo na imenu, deca u redovima naizmeničnih boja. Klik na izgled ga odmah čuva; važi za sve uređaje.
            </li>
            <li>
              <Ui>Redosled termina u istom vremenu</Ui>: <Ui>Po predavaču</Ui> – svaki predavač je uvek na istom mestu u svakom vremenu,
              po listi ispod (strelicama <Ui>↑</Ui> / <Ui>↓</Ui> se pomera; prvi u listi je prvi u vremenu). Novi predavač ide na kraj
              dok ga ne pomerite. Predavač koji u istom vremenu ima čas više dana zaredom ide gore, da mu termini u nedelji budu u
              istoj liniji (kao da se nadovezuju) – ako treba, iznad njega stoji prazno isprekidano mesto da ostane u istom redu kao
              prethodnog dana; lista važi za ostale. <Ui>Po učionici</Ui> – učionice abecedno, kao ranije. Svaki klik
              odmah čuva.
            </li>
            <li>
              <Ui>Veličina slova</Ui>: <Ui>Manja</Ui>, <Ui>Normalna</Ui>, <Ui>Veća</Ui> ili <Ui>Najveća</Ui> – menja se odmah, na svim stranicama
              (i kalendar). Važi za uređaj na kom je izabrana (npr. veća slova na tabletu, normalna na računaru). Instruktori isto biraju u
              svojim Podešavanjima.
            </li>
            <li>
              <Ui>⬇ Preuzmi bekap baze (JSON)</Ui> – odmah preuzima kompletnu kopiju podataka na vaš računar. Fajl čuvajte na sigurnom
              mestu jer sadrži lične podatke dece i roditelja.
            </li>
            <li>
              <Ui>Automatski dnevni bekap</Ui>: svake noći oko 3 h cela baza se sama sačuva u privatnu arhivu aplikacije i čuva se 90 dana
              (stariji se sami brišu). Zeleno „✓ Noćni bekap radi“ znači da je bekap od danas ili juče tu. Narandžasto upozorenje znači da
              noćni bekap ne radi – tada u Vercel-u treba postaviti <code>CRON_SECRET</code>. <Ui>Sačuvaj bekap sada u arhivu</Ui> pravi
              današnji odmah, a pod <Ui>Sačuvani bekapi</Ui> je spisak po danima sa <Ui>Preuzmi</Ui>.
            </li>
          </Koraci>
        </Sekcija>

        <Sekcija prikazi={prikazi} id="uloge" naslov="Ko šta sme (uloge)">
          <RoleBlock
            title="Admin"
            badgeClass="bg-amber-600 text-white"
            intro="Pun pristup – sve stranice iz ovog uputstva. Ulaz na /admin."
            items={[
              'Svi termini svih instruktora, svi modovi na kalendaru (Swap, Copy, Premesti, Otkaži, Delete, Zakaži više časova, Dodeli, Blokiraj, Označi plaćeno).',
              'Plaćeno: samo admin označava na kalendaru (Označi plaćeno – 6 časova od izabranog ili samo taj čas). Uplate: unos, izmena i brisanje (evidencija novca).',
              'Klijenti, instruktori, vrste/kategorije/programi/učionice, blokade, dnevnik, podešavanja i bekap.',
              'Pregled „kao instruktor“ (Instruktori → Pregled →).',
              'Nova SQL migracija iz koda se pokreće ručno u Supabase SQL Editoru (koraci u KAKO_POKRENUTI_SQL.md).',
            ]}
          />
          <RoleBlock
            title="Predavač (instruktor)"
            badgeClass="bg-stone-700 text-white"
            intro="Ulaz na /dashboard (ne vidi admin meni). Kalendar pokazuje samo NJEGOVE termine, a decu vidi SVU."
            items={[
              'Kalendar: svoj raspored; termin se prevlači mišem u drugo vreme.',
              'Zakazivanje i radionice u svojim terminima: održano, plaćeno, komentar, kategorija, napomena, učionica.',
              'Otkazivanje svog termina (ostaje sivi zapis).',
              'Klijenti: vidi i menja podatke sve dece (osim popusta), dodaje novo dete.',
              'Zahtevi: preuzima časove zakazane bez instruktora, potvrđuje/menja/odbija zahteve učenika.',
              'Uplate: unosi uplate koje je on primio (izmena/brisanje – samo admin).',
              'Podešavanja: nedeljna dostupnost – šta učenik vidi pri „Zatraži termin“.',
            ]}
          />
          <RoleBlock
            title="Učenik / roditelj"
            badgeClass="bg-emerald-700 text-white"
            intro="Nalog povezan sa detetom (registracija na /registracija-ucenik). Ulaz na /ucenik."
            items={[
              'Vidi svoje zakazane časove i stanje plaćenih časova.',
              'Šalje zahtev za novi čas u vremenima kada je predavač dostupan.',
              'Ne vidi tuđu decu, admin deo ni uplate drugih.',
            ]}
          />
        </Sekcija>

        <p>
          <a href="#pocetak" className="text-sm font-medium text-amber-700 hover:underline">
            ↑ Na vrh uputstva
          </a>
          <span className="mx-2 text-stone-300">·</span>
          <Link href="/admin/kalendar" className="text-sm font-medium text-amber-700 hover:underline">
            Kalendar →
          </Link>
        </p>
      </div>
    </div>
  );
}

function RoleBlock({
  title,
  badgeClass,
  intro,
  items,
}: {
  title: string;
  badgeClass: string;
  intro: string;
  items: string[];
}) {
  return (
    <div className="rounded-lg border border-stone-200 overflow-hidden">
      <div className={`px-4 py-2 ${badgeClass}`}>
        <h3 className="font-semibold">{title}</h3>
      </div>
      <div className="px-4 py-3 space-y-2">
        <p className="text-sm text-stone-600">{intro}</p>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-stone-800 marker:text-amber-600">
          {items.map((line, idx) => (
            <li key={idx}>{line}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
