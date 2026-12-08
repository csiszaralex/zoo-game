# Játékérzet B: utak, utcabútor, szemét, tárolók és arányos fogyasztás

Dátum: 2026-12-06. Forrás: Alex visszajelzései a #15-ös issue-ban (a „B” rész és a fajonkénti fogyásról szóló
komment), és a 2026-12-06-i tervezési beszélgetés. Az „A” rész a #18-as PR-ban került be. Ez után jön a tenyésztés
4. terve (szimulátor és szintgörbe), amely a számokat behangolja.

## Szándék

Több döntés és több látnivaló a parkban, hogy a játék a stratégiázásra és a szépségre is ösztönözzön: hova kerül
lámpa és hova kuka, melyik kifutót érdemes díszburkolattal körbekövezni, mikor éri meg egy nagy bolt vagy egy
tároló. Ehhez minden számnak látszania kell, mert csak abból lehet kalkulálni (Alex: „minden érték legyen
látható”).

## Célok

1. **Úttípusok**, eltérő hatással (vonzerő-bónusz a szomszédoknak, kevesebb szemét, vagy drágán mindkettő).
2. **Út cseréje útra:** másik típusú út a meglévőre rakható; a régi út ingyen eltűnik.
3. **Utcabútor az útmezőn:** a pad, a lámpás és az új kuka az útra kerül, mezőnként legfeljebb egy.
4. **Szemét és kuka**, XP a takarításért.
5. **Nagyobb boltok és díszek** (2×2, egy 3×3-as).
6. **Élelmiszer-tároló és víztorony**, a „Tenyésztés” fül helyett „Különleges” fül.
7. **Arányos fogyasztás** és **fajonkénti fogyási idők**.
8. **Minden érték látható.**

## Nem cél

- A gazdasági hangolás. A számok itt kiinduló értékek; a 4. terv szimulátora állítja be őket.
- Téglalap alakú (2×1) objektumok és forgatás. Minden négyzet marad (1×1, 2×2, 3×3).
- Új Meshy modell. Az új tárgyak a meglévő ingyenes GLB készletekből jönnek (`src/render/props.ts`, `pnpm
  import-props`), ahol van illő darab; ahol nincs, egyszerű kódból épített geometriából. A szemétkupac és a kuka
  példányosítva rajzolódik (tervezői döntés).
- Mentésmigráció. A régi mentés a zod sémák alapértékeivel töltődik be, ahogy a 3. tervben.

## Anti-célok

- Ne érje meg mindent leaszfaltozni: az út maga nem ad vonzerőt, csak a szomszédjait szépíti.
- Ne legyen a takarítás fárasztó napi robot: a kuka kevesebb kattintással többet ad.
- Ne legyen rejtett szám, amit a játékos csak kísérletezéssel tudhat meg.

## Döntések (Alex jóváhagyta)

### Úttípusok

| Út | Ár / mező | Hatás | Szint |
|---|---|---|---|
| Földút | 5 | nincs (a mostani utak ezek lesznek) | 1 |
| Kavicsos út | 15 | fele annyi szemét keletkezik rajta | 5 |
| Kőburkolat | 25 | +3% vonzerő minden oldalszomszédos díszre és kifutóra | 8 |
| Díszburkolat | 80 | +3% vonzerő és fele annyi szemét | 14 |

- **A bónusz halmozódik** (Alex kérése): egy dísz vagy kifutó minden oldalával szomszédos kő- vagy díszburkolatos
  mezőért külön +3%-ot kap. Egy 2×2-es kifutó oldalai mentén 8 mező van, ez legfeljebb +24%; egy 1×1-es dísznél 4,
  legfeljebb +12%. Felső korlát nincs, a kerület adja. A cél, hogy egy kifutót körbe érje meg kövezni, ne csak
  egyetlen mezőt tenni mellé.
- A bónusz a kifutó teljes vonzerejére hat (a kifutó saját vonzereje és az állataié), a díszre a sajátjára.
  Boltra és Tenyészközpontra nem hat, mert azok nem adnak vonzerőt.
- **Út útra:** egy másik típusú utat a meglévő útra rakva a régi út eltűnik, visszatérítés nélkül (Alex: „ingyen
  adjunk el bármennyibe is került”), és az új teljes áron kerül oda. Az azonos típusú meglévő út ingyen marad,
  ahogy most. A két kattintásos vonal előnézete a cserélt mezőket is beárazza.
- Az útcsere az útmezőn álló utcabútort nem érinti.
- **Utcabútor és bónusz (tervezői döntés):** a pad és a lámpás dísz, ezért ugyanúgy kap +3%-ot minden oldalszomszédos
  kő- vagy díszburkolatos mezőért; a saját mezője nem számít. Egy útmező akkor is ad bónuszt a szomszédainak, ha
  bútor áll rajta. A kuka nem ad vonzerőt, így bónuszt sem kap.

### Utcabútor az útmezőn

- A pad, a lámpás és a kuka az útmezőre kerül, nem mellé (Alex). Egy útmezőn legfeljebb egy állhat, így döntés,
  hogy oda lámpa vagy kuka kerül.
- Az út járható marad; a tárgy a mező szélén áll, a látogatók elsétálnak mellette.
- A szikla, a bokor, a virágágyás, a fa, a szökőkút és az új nagy díszek a földön maradnak.
- **Bontás:** ha az útmezőn bútor áll, a kattintás előbb a bútort adja el, a következő az utat (a piros kiemelés
  ma is az út előtt a rajta álló tárgyat választja).
- **Régi mentés:** a pad már ma is csak útmezőre rakható (`pathOnly`), ezért a régi padok a helyükön maradnak. A
  lámpások az út mellett állnak: betöltéskor eltűnnek, és a teljes vételáruk visszajár (nem a szokásos eladási ár),
  mert nem tudható, melyik útmezőre kerültek volna. Ez nem megy zod alapértékkel, betöltéskori átalakítás kell
  (`src/save/migrate.ts`). (Tervezői döntés; a beszélgetésben tévesen azt írtam, hogy a pad is az út mellett áll.)

### Szemét és kuka

Alex szavai szerint: a látogatók szemetelnek, a boltok közelében jobban; a kuka közelében nem szemetelnek a földre,
amíg a kuka meg nem telik; a kuka nem ad vonzerőt, de csökkenti a földi szemetet, a földi szemét pedig csökkenti a
vonzerőt; a kuka ürítése és a földi szemét felszedése is XP-t ad, a kukáé többet.

Számokkal (Alex jóváhagyta a javaslatot):

- **Hol:** csak útmezőn, a bejárathoz kötött utakon (ahol látogató jár).
- **Ütem:** a látogatók óránkénti számával arányos. Kiinduló érték: 10 látogatónként óránként 1 darab (a builder
  konstansként veszi fel, a 4. terv hangolja).
- **Hova esik:** véletlen útmezőre, súlyozva. Egy bolttól legfeljebb 2 mezőre (Csebisev-távolság) lévő útmező
  súlya 2, a többié 1; kavicsos és díszburkolatos úton a súly a fele.
- **Kuka:** 1×1-es utcabútor, ára és szintje a builderre bízva (olcsó, korai, például 3. szint). Ha a kiválasztott
  mezőtől legfeljebb 3 mezőre (Csebisev) van nem teli kuka, a darab a legközelebbibe kerül, nem a földre.
  Befogadóképesség: 20 darab. Vonzerőt nem ad.
- **Földi szemét:** egy mezőn legfeljebb 3 darab; a kupac ettől láthatóan nagyobb. Ha a kiválasztott mező már
  teli, a darab nem keletkezik (nincs újrasorsolás).
- **Büntetés:** minden földi darab 1%-kal csökkenti a teljes vonzerőt, legfeljebb 30%-kal. A vonzerő a látogatók
  számát és így a belépőbevételt adja.
- **Takarítás:**
  - egy kattintás egy kupacot szed fel, darabonként 1 XP;
  - egy kattintás kiüríti a kukát, darabonként 2 XP;
  - üríteni bármikor lehet, nem csak teli kukát.
- **Offline is gyűlik**, ahogy a boltok bevétele. A szokásos időléptetés (`advanceTime`) állítja elő a rögzített
  véletlenszámokkal (`GameState.rng`), így a játékon kívül töltött idő is pontosan és ismételhetően számít.
- **Jelzés:** a teli kuka fölé jelzés kerül, ahogy most a begyűjthető pénz fölé érme.

### Nagyobb boltok és díszek

- Új 2×2-es boltok, nagyobb bevétellel és hosszabb ciklussal: étterem és ajándékbolt.
- Új 2×2-es díszek: szobor és facsoport; egy 3×3-as tavacska.
- Árak, szintek és számok a builderre bízva, a meglévő táblák arányaiban; a 4. terv hangolja.

### Különleges épületek

- A „Tenyésztés” fül helyett „Különleges” fül: a Tenyészközpont, az élelmiszer-tároló és a víztorony.
- **Élelmiszer-tároló:** 2×2, minden ételfajtából +150 hely.
- **Víztorony:** 2×2, +300 víz.
- Több is építhető mindkettőből, a hatásuk összeadódik. Eladáskor a kapacitás visszacsökken; ha a készlet így a
  kapacitás fölé kerülne, a builder dönti el, hogy az eladás tiltott vagy a többlet elvész (lásd lent).

### Építőmenü fülei

- **Út fül:** a négy úttípus és az utcabútor (pad, lámpás, kuka).
- **Díszek fül:** a földi díszek.
- **Különleges fül:** lásd fent.

### Arányos fogyasztás

- Egy etetés vagy itatás ára a hiánnyal arányos: `ceil(egységek × darabszám × ürességi arány)`, legalább 1.
  Példa (Alex): 2 zebra 0%-on 2, 50%-on 1 egységet eszik. Ebből következik, hogy egy állat egy adagja több egység
  is lehet (`feedUnits`, `waterUnits` már ma is fajonkénti).
- Az XP ma is az ürességgel arányos, ez nem változik.

### Fajonkénti fogyási idők

- A `src/data/species.ts` `drainMs` értékei a valóságot kövessék ott, ahol érdekes: a teve vize lassan fogy (például
  8 óra), a víziló és a krokodil vize gyorsan, az óriáspanda gyakran eszik, a nagy ragadozók ritkábban, de nagyobb
  adagot (`feedUnits`).
- A gazdasági hatást (a fogyási idő adja egy kifutó percenkénti XP-jét) a 4. terv hangolja; itt csak a valóság
  szerinti arányok kerülnek be.

### Minden érték látható

Alex kérése, hogy a sok változóval stratégiázni lehessen. Legalább:

- **Építőmenü buboréka és kártyája:** a vonzerő (díszek, kifutók), az úttípus hatása, a kuka befogadóképessége és
  hatótávja, a tárolók kapacitása, a boltok termelése (ez már megvan).
- **Állatvásárlás:** egy állat mennyi vonzerőt hoz (kölyök és változat esetén is), milyen gyakran éhezik és
  szomjazik, és hány egységet eszik.
- **Kifutó panel:** a kifutó teljes vonzereje, bontva: a kifutó, az állatok, az útbónusz. A gondozógomb mutassa,
  hány egységbe kerülne most a feltöltés.
- **Fejléc (HUD) vagy egy összesítő:** a park teljes vonzereje, a látogatók óránként, és a szemét miatti levonás
  százalékban.
- **Készlet:** a kapacitás, a tárolók hozzájárulásával.
- **Kuka:** a telítettség (például 12/20).

## Megközelítések

1. **Egy tervdokumentum, egy PR (Alex választása).** Minden egy ágon, egy átnézéssel. Alex így kérte; az ára egy
   nagyobb PR.
2. Egy tervdokumentum, három PR (gazdaság, utak, szemét és új tárgyak). A tervező ezt javasolta a kisebb
   átnézésekért; Alex az egyben kezelést választotta.
3. Három külön tervezés. Elvetve: a döntések egymásra épülnek (a szemét az utcabútorra, a bónusz az úttípusokra).

A szemét állapotának tárolása a tervező döntése (a látványt nem érinti): útmezőnként a földi darabszám, kukánként a
telítettség, és a következő szemétdarab ideje az állapotban, amelyet az `advanceTime` lépései töltenek.

## Szimulátor (Alex döntése)

A `src/sim` gépi játékosa (`referencePlayer.ts`) a legszükségesebbet megtanulja: minden látogatásakor felszedi a
földi szemetet és kiüríti a kukákat, és lerak néhány kukát. Az XP-tábla újraszámolódik (`pnpm simulate
--calibrate`), és a `src/sim/balance.test.ts` tesztjei zöldek maradnak. Ha egy küszöb így is elbukik, a builder
megmutatja Alexnek a számokat, és együtt döntenek; a küszöböket egyedül nem lazítja. A finomhangolás (úttípusok,
nagy boltok, tárolók használata a gépi játékosnál) a 4. terv dolga.

## Korlátok

- A játéklogika tiszta függvény marad (`applyCommand`, `advanceTime`), a véletlen csak a mentett `rng`-ből jön.
- A régi mentés betölthető marad a zod sémák alapértékeivel (a 3. terv óta így).
- A laptop az elsődleges; a szemétkupacok és a kukák ne vigyék az fps-t a 48-as kapu alá (példányosított
  rajzolás, ahogy a látogatóknál).
- Minden felirat a `src/i18n/hu.ts`-be, gondolatjel nélkül.
- A nyílbillentyűs kameramozgatás a görgethető paneleken kimarad (lásd a memóriát), az új paneleknek ehhez jelölni
  kell magukat.

## A builderre bízva

- A pontos árak, szintek és termelések az új tárgyaknál (a meglévő táblák arányaiban).
- A kuka ára és szintje.
- Hogy egy tároló eladható-e, ha a készlet a kapacitás fölé kerülne (javaslat: tiltott, egy érthető üzenettel).
- Az új modellek kinézete, a szemétkupac és a teli kuka jelzése.
- Hogy a vonzerő-összesítő a fejlécben vagy egy főépület-panelen él.
