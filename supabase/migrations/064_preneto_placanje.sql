-- Plaćeni čas sa otkazanog (ili pomerenog) časa prelazi na prvi sledeći čas deteta – i pamti se.
--
-- Otkazivanje ne briše oznaku „plaćeno od ovog časa“ (samo Obriši bez traga je briše). Ako je taj čas
-- otkazan (a nije naplaćen), oznaka važi za prvi sledeći čas deteta – npr. „samo ovaj čas“ sa otkazanog
-- ponedeljka plaća sledeći čas. Do sada (063) je to radilo samo ako sledeći čas nema svoju oznaku: ako
-- ima (npr. „6 od ovde“), ta oznaka je bila zanemarena kao dupla. Sada:
--  * oznake koje čekaju čas (jer je njihov čas otkazan/pomeren) idu u red, jedna za drugom – ništa se ne
--    gubi: preneti „samo ovaj čas“ plaća sledeći čas, a paket od 6 kreće od časa posle njega;
--  * dupla je samo oznaka na ISTOM času kao druga (dvostruki klik) ili na času koji je već plaćen
--    (paket u toku) – kao u 063;
--  * prvi čas paketa čija je oznaka na ranijem času dobija oznaku „preneto“ (kalendar ↪, profil).
--
-- redni_broj_casova / redni_broj_casova_klijenta: [x, y] ili [x, y, z], z = zbir: 1 = zanemarena dupla
-- oznaka na tom času, 2 = plaćanje preneto sa ranijeg (otkazanog/pomerenog) časa.

-- Nova kolona t_prenet → funkcija se pravi ponovo (ostale je zovu po imenu, pa ostaju iste).
DROP FUNCTION IF EXISTS public.placanje_tok(UUID[]);

CREATE FUNCTION public.placanje_tok(p_klijenti UUID[] DEFAULT NULL)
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
  t_zanemarena BOOLEAN,  -- oznaka: dupla (isti čas kao druga, ili već plaćen čas) – ne broji se
  t_dupla BOOLEAN,       -- čas: na njemu (ili tik pre njega) je zanemarena oznaka
  t_prenet BOOLEAN       -- čas: prvi čas paketa čija je oznaka na ranijem (otkazanom/pomerenom) času
)
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  c RECORD;
  prvi BOOLEAN := true;
  pre_client UUID;
  red_velicina INT[] := '{}';  -- prihvaćene oznake koje čekaju čas: veličina paketa, redom
  red_datum DATE[] := '{}';    -- … i trenutak oznake (za „preneto“ i dupli klik)
  red_slot INT[] := '{}';
  n INT;
  velicina INT := 0;           -- veličina tekućeg paketa = y
  pokriveno INT := 0;          -- koji je čas po redu u tekućem paketu = x (preko y = nije plaćeno)
  grupa INT := 0;
  zapoceto BOOLEAN := false;
  dupla BOOLEAN := false;
  novi BOOLEAN;
  prenet BOOLEAN;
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
      red_velicina := '{}';
      red_datum := '{}';
      red_slot := '{}';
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
      t_oznaka := true;
      t_odrzan := false;
      t_brojan := false;
      t_placen := false;
      t_grupa := NULL;
      t_x := NULL;
      t_dupla := false;
      t_prenet := false;
      n := cardinality(red_velicina);
      IF COALESCE(c.broj, 0) <= 0
         -- Čas je već plaćen: tekući paket još traje.
         OR (zapoceto AND pokriveno < velicina)
         -- Dvostruki klik: na istom času već čeka druga oznaka.
         OR (n > 0 AND red_datum[n] = c.datum AND red_slot[n] = c.slot)
      THEN
        t_zanemarena := true;
        t_kredit := 0;
        dupla := true;
      ELSE
        -- U red: kreće kad se potroši paket pre nje (ili od prvog sledećeg časa, ako ga nema).
        t_zanemarena := false;
        t_kredit := c.broj;
        red_velicina := red_velicina || c.broj;
        red_datum := red_datum || c.datum;
        red_slot := red_slot || c.slot::INT;
      END IF;
      RETURN NEXT;
      CONTINUE;
    END IF;

    novi := false;
    prenet := false;
    IF (NOT zapoceto OR pokriveno >= velicina) AND cardinality(red_velicina) > 0 THEN
      -- Sledeći paket iz reda: brojanje kreće od 1.
      velicina := red_velicina[1];
      prenet := (red_datum[1], red_slot[1]) < (c.datum, c.slot::INT);
      red_velicina := red_velicina[2:];
      red_datum := red_datum[2:];
      red_slot := red_slot[2:];
      pokriveno := 0;
      grupa := grupa + 1;
      zapoceto := true;
      novi := true;
    END IF;

    t_oznaka := false;
    t_zanemarena := false;
    t_dupla := dupla;
    dupla := false;
    t_prenet := prenet;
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

-- Kalendar: {id časa: [x, y]} ili [x, y, z] (z: 1 = dupla oznaka, 2 = preneto, 3 = oba).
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
    SELECT q.*, (CASE WHEN q.t_dupla THEN 1 ELSE 0 END) + (CASE WHEN q.t_prenet THEN 2 ELSE 0 END) AS oznake
    FROM public.placanje_tok((SELECT COALESCE(array_agg(client_id), '{}'::UUID[]) FROM deca)) q
    WHERE NOT q.t_oznaka
  ),
  r AS (
    SELECT c.*, SUM(c.t_kredit) OVER (PARTITION BY c.t_client, c.t_grupa) AS y
    FROM casovi c
  )
  SELECT COALESCE(jsonb_object_agg(
           r.t_id,
           CASE WHEN r.oznake > 0 THEN jsonb_build_array(r.t_x, r.y, r.oznake) ELSE jsonb_build_array(r.t_x, r.y) END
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
    SELECT q.*, (CASE WHEN q.t_dupla THEN 1 ELSE 0 END) + (CASE WHEN q.t_prenet THEN 2 ELSE 0 END) AS oznake
    FROM public.placanje_tok(ARRAY[p_client]) q
    WHERE NOT q.t_oznaka
  ),
  r AS (
    SELECT c.*, SUM(c.t_kredit) OVER (PARTITION BY c.t_client, c.t_grupa) AS y
    FROM casovi c
  )
  SELECT COALESCE(jsonb_object_agg(
           r.t_id,
           CASE WHEN r.oznake > 0 THEN jsonb_build_array(r.t_x, r.y, r.oznake) ELSE jsonb_build_array(r.t_x, r.y) END
         ), '{}'::jsonb)
  FROM r
  WHERE r.t_brojan;
$$;

-- Samo server (service role).
REVOKE ALL ON FUNCTION public.placanje_tok(UUID[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.redni_broj_casova(DATE, DATE) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.redni_broj_casova_klijenta(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.placanje_tok(UUID[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.redni_broj_casova(DATE, DATE) TO service_role;
GRANT EXECUTE ON FUNCTION public.redni_broj_casova_klijenta(UUID) TO service_role;

-- API odmah vidi izmene.
NOTIFY pgrst, 'reload schema';
