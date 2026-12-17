-- Plaćeni časovi su uvek „x/6“: nova oznaka „plaćeno od ovog časa“ važi tek od prvog časa POSLE
-- potrošenog paketa. Oznaka koja padne na čas koji je već plaćen (dvostruki klik na isti čas, dva klika
-- u modu Označi plaćeno, stare oznake po vrstama koje se od 058 broje zajedno…) se ZANEMARUJE – ne
-- produžava plaćanje – i na tom času deteta se prikazuje upozorenje, da se proveri i ukloni.
--
-- Do sada su se takve oznake sabirale u jedan niz: 6 + 6 = „1/12 … 12/12“.
--
-- Ostala pravila su ista (049–059): pre prve oznake deteta ništa se ne broji; čas posle potrošenog paketa
-- = NIJE PLAĆENO (7/6, 8/6 …) dok ne dođe sledeća oznaka; NASTAVAK se ne broji; časovi bez instruktora i
-- naplaćeni otkazani časovi se broje.
--
--  * placanje_tok – jedan hronološki prolaz po detetu: i časovi i oznake (oznaka: prihvaćena / zanemarena).
--  * placanje_po_casovima – kao do sada (samo časovi), sada iz placanje_tok.
--  * redni_broj_casova / redni_broj_casova_klijenta – [x, y] ili [x, y, 1] kad je na tom času zanemarena
--    dupla oznaka.
--  * zanemarene_oznake_placanja – koje oznake su zanemarene (profil deteta, provera pri dodavanju).
--  * stanje_placanja – „plaćeno“ broji samo prihvaćene oznake.

CREATE OR REPLACE FUNCTION public.placanje_tok(p_klijenti UUID[] DEFAULT NULL)
RETURNS TABLE (
  t_oznaka BOOLEAN,      -- true = oznaka „plaćeno od“, false = čas
  t_id UUID,
  t_client UUID,
  t_tip UUID,
  t_datum DATE,
  t_slot SMALLINT,
  t_odrzan BOOLEAN,
  t_brojan BOOLEAN,
  t_placen BOOLEAN,
  t_grupa INT,
  t_x INT,
  t_kredit INT,          -- čas: veličina paketa na njegovom prvom času (y = zbir po grupi); oznaka: broj časova ako je prihvaćena, inače 0
  t_zanemarena BOOLEAN,  -- oznaka: pala je na već plaćen čas – ne broji se
  t_dupla BOOLEAN        -- čas: na njemu (ili tik pre njega) je zanemarena oznaka
)
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  c RECORD;
  prvi BOOLEAN := true;
  pre_client UUID;
  na_cekanju INT := 0;   -- prihvaćena oznaka koja čeka prvi sledeći čas (veličina paketa); 0 = nema
  velicina INT := 0;     -- veličina tekućeg paketa = y
  pokriveno INT := 0;    -- koji je čas po redu u tekućem paketu = x (preko y = nije plaćeno)
  grupa INT := 0;
  zapoceto BOOLEAN := false;
  dupla BOOLEAN := false;
  novi BOOLEAN;
BEGIN
  FOR c IN
    -- vrsta_reda: 0 = oznaka plaćeno, 1 = čas. Oznaka ide pre časa u istom trenutku.
    SELECT 1 AS vrsta_reda, cs.c_id AS id, cs.c_client AS client_id, cs.c_tip AS term_type_id,
           cs.c_datum AS datum, cs.c_slot AS slot, cs.c_odrzan AS odrzan, 0 AS broj
    FROM public.casovi_za_placanje(p_klijenti) cs
    UNION ALL
    SELECT 0, pp.id, pp.client_id, pp.term_type_id, pp.od_datum, pp.od_slot, false, pp.broj_casova::INT
    FROM placeni_paketi pp
    WHERE p_klijenti IS NULL OR pp.client_id = ANY (p_klijenti)
    ORDER BY 3, 5, 6, 1, 2
  LOOP
    IF prvi OR c.client_id IS DISTINCT FROM pre_client THEN
      prvi := false;
      pre_client := c.client_id;
      na_cekanju := 0;
      velicina := 0;
      pokriveno := 0;
      grupa := 0;
      zapoceto := false;
      dupla := false;
    END IF;

    t_id := c.id;
    t_client := c.client_id;
    t_tip := c.term_type_id;
    t_datum := c.datum;
    t_slot := c.slot;

    IF c.vrsta_reda = 0 THEN
      -- Oznaka: prihvata se samo ako tekući paket nije u toku (potrošen je ili ga nema) i ako na istom
      -- mestu već ne čeka druga oznaka. Inače je dupla – zanemaruje se.
      t_oznaka := true;
      t_odrzan := false;
      t_brojan := false;
      t_placen := false;
      t_grupa := NULL;
      t_x := NULL;
      t_dupla := false;
      IF COALESCE(c.broj, 0) <= 0 OR na_cekanju > 0 OR (zapoceto AND pokriveno < velicina) THEN
        t_zanemarena := true;
        t_kredit := 0;
        dupla := true;
      ELSE
        t_zanemarena := false;
        t_kredit := c.broj;
        na_cekanju := c.broj;
      END IF;
      RETURN NEXT;
      CONTINUE;
    END IF;

    novi := false;
    IF na_cekanju > 0 THEN
      -- Novi paket: brojanje kreće od 1.
      velicina := na_cekanju;
      na_cekanju := 0;
      pokriveno := 0;
      grupa := grupa + 1;
      zapoceto := true;
      novi := true;
    END IF;

    t_oznaka := false;
    t_zanemarena := false;
    t_dupla := dupla;
    dupla := false;
    t_odrzan := c.odrzan;
    IF zapoceto THEN
      pokriveno := pokriveno + 1;
      t_brojan := true;
      t_placen := pokriveno <= velicina;
      t_grupa := grupa;
      t_x := pokriveno;
      t_kredit := CASE WHEN novi THEN velicina ELSE 0 END;
    ELSE
      t_brojan := false;
      t_placen := false;
      t_grupa := NULL;
      t_x := NULL;
      t_kredit := 0;
    END IF;
    RETURN NEXT;
  END LOOP;
END;
$$;

-- Isti potpis kao do sada (stanje i ostalo ga zovu po imenu kolona).
CREATE OR REPLACE FUNCTION public.placanje_po_casovima(p_klijenti UUID[] DEFAULT NULL)
RETURNS TABLE (
  r_id UUID,
  r_client UUID,
  r_tip UUID,
  r_datum DATE,
  r_slot SMALLINT,
  r_odrzan BOOLEAN,
  r_brojan BOOLEAN,
  r_placen BOOLEAN,
  r_grupa INT,
  r_x INT,
  r_kredit INT
)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT t.t_id, t.t_client, t.t_tip, t.t_datum, t.t_slot, t.t_odrzan, t.t_brojan, t.t_placen, t.t_grupa, t.t_x, t.t_kredit
  FROM public.placanje_tok(p_klijenti) t
  WHERE NOT t.t_oznaka;
$$;

-- Zanemarene (duple) oznake – za profil deteta i proveru pri dodavanju.
CREATE OR REPLACE FUNCTION public.zanemarene_oznake_placanja(p_klijenti UUID[] DEFAULT NULL)
RETURNS TABLE (z_id UUID, z_client UUID, z_datum DATE, z_slot SMALLINT)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT t.t_id, t.t_client, t.t_datum, t.t_slot
  FROM public.placanje_tok(p_klijenti) t
  WHERE t.t_oznaka AND t.t_zanemarena;
$$;

-- Kalendar: {id časa: [x, y]} ili [x, y, 1] kad je na tom času zanemarena dupla oznaka.
CREATE OR REPLACE FUNCTION public.redni_broj_casova(p_from DATE, p_to DATE)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  WITH deca AS (
    SELECT p.client_id
    FROM predavanja p
    JOIN terms t ON t.id = p.term_id
    WHERE t.date BETWEEN p_from AND p_to
    UNION
    SELECT z.client_id
    FROM zahtevi_za_cas z
    WHERE z.status = 'pending' AND z.requested_date BETWEEN p_from AND p_to
    UNION
    SELECT o.client_id
    FROM otkazani_termini o
    WHERE o.placeno AND o.client_id IS NOT NULL AND o.term_date BETWEEN p_from AND p_to
  ),
  casovi AS (
    SELECT q.*
    FROM public.placanje_tok((SELECT COALESCE(array_agg(client_id), '{}'::UUID[]) FROM deca)) q
    WHERE NOT q.t_oznaka
  ),
  r AS (
    SELECT c.*, SUM(c.t_kredit) OVER (PARTITION BY c.t_client, c.t_grupa) AS y
    FROM casovi c
  )
  SELECT COALESCE(jsonb_object_agg(
           r.t_id,
           CASE WHEN r.t_dupla THEN jsonb_build_array(r.t_x, r.y, 1) ELSE jsonb_build_array(r.t_x, r.y) END
         ), '{}'::jsonb)
  FROM r
  WHERE r.t_brojan AND r.t_datum BETWEEN p_from AND p_to;
$$;

-- Isto, za sve časove jednog deteta (profil klijenta).
CREATE OR REPLACE FUNCTION public.redni_broj_casova_klijenta(p_client UUID)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  WITH casovi AS (
    SELECT q.*
    FROM public.placanje_tok(ARRAY[p_client]) q
    WHERE NOT q.t_oznaka
  ),
  r AS (
    SELECT c.*, SUM(c.t_kredit) OVER (PARTITION BY c.t_client, c.t_grupa) AS y
    FROM casovi c
  )
  SELECT COALESCE(jsonb_object_agg(
           r.t_id,
           CASE WHEN r.t_dupla THEN jsonb_build_array(r.t_x, r.y, 1) ELSE jsonb_build_array(r.t_x, r.y) END
         ), '{}'::jsonb)
  FROM r
  WHERE r.t_brojan;
$$;

-- Stanje po detetu (kao 058), ali „plaćeno“ = samo prihvaćene oznake (zanemarene duple se ne broje).
CREATE OR REPLACE FUNCTION public.stanje_placanja(p_klijenti UUID[] DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  WITH tok AS (
    SELECT * FROM public.placanje_tok(p_klijenti)
  ),
  casovi AS (
    SELECT t_client AS client_id,
           COUNT(*) FILTER (WHERE t_odrzan)::INT AS odrzano,
           COUNT(*) FILTER (WHERE t_brojan AND t_odrzan AND NOT t_placen)::INT AS duguje,
           COUNT(*) FILTER (WHERE t_odrzan AND t_placen)::INT AS pokriveno
    FROM tok
    WHERE NOT t_oznaka
    GROUP BY t_client
  ),
  paketi AS (
    SELECT t_client AS client_id, SUM(t_kredit)::INT AS placeno
    FROM tok
    WHERE t_oznaka
    GROUP BY t_client
  ),
  kljucevi AS (
    SELECT client_id FROM casovi
    UNION
    SELECT client_id FROM paketi
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_array(
           k.client_id,
           NULL::UUID,
           COALESCE(pk.placeno, 0),
           COALESCE(c.odrzano, 0),
           COALESCE(c.duguje, 0),
           GREATEST(COALESCE(pk.placeno, 0) - COALESCE(c.pokriveno, 0), 0)
         )), '[]'::jsonb)
  FROM kljucevi k
  LEFT JOIN casovi c ON c.client_id = k.client_id
  LEFT JOIN paketi pk ON pk.client_id = k.client_id
  WHERE COALESCE(pk.placeno, 0) > 0 OR COALESCE(c.odrzano, 0) > 0;
$$;

-- Samo server (service role).
REVOKE ALL ON FUNCTION public.placanje_tok(UUID[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.placanje_po_casovima(UUID[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.zanemarene_oznake_placanja(UUID[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.redni_broj_casova(DATE, DATE) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.redni_broj_casova_klijenta(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.stanje_placanja(UUID[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.placanje_tok(UUID[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.placanje_po_casovima(UUID[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.zanemarene_oznake_placanja(UUID[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.redni_broj_casova(DATE, DATE) TO service_role;
GRANT EXECUTE ON FUNCTION public.redni_broj_casova_klijenta(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.stanje_placanja(UUID[]) TO service_role;

-- API odmah vidi izmene.
NOTIFY pgrst, 'reload schema';
