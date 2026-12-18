# Később nyíló, erősebb boltok (#39)

## Cél és ok

Alex kérése (2026-12-10): a később nyíló bolttípus mezőnként több bevételt adjon, és kb. 3 szintenként nyíljon új
bolttípus, hogy a bevétel lépést tartson az egyre drágább fajokkal. Nem a meglévő boltok bevétele nő a játékos
szintjével: minden bolttípusnak fix bevétele van, csak az újabb típus jobb.

Ma 6 bolt van (`src/data/shops.ts`, `docs/game/how-the-game-works.md` 4. fejezet), a 16. szintig. Mezőnként óránként:
etetőállomás 100, játékbódé 87, sültkrumplis 96, italos 88, étterem 37,5, ajándékbolt 42 érme. A két késői 2×2-es
bolt mezőnként a legrosszabb, ez fordítva van.

Egy állat ára a 34. szintig szintenként átlagosan kb. 25%-kal nő (83 érme az 1., 126 ezer a 34. szinten,
`ALL_SPECIES`). A 34. szint fölött ma nincs faj (#69), a referenciajátékos 60 nap alatt a 61. szintig jut.

## Célok

- **Új típusok a 60. szintig (Alex döntése):** a 16. szint után kb. 3 szintenként új bolttípus, az utolsó a 58. szint
  körül, kb. 14 új típus.
- **Mezőnként nő a bevétel (Alex döntése: 1×1-es alapon):** minden típus 1×1-esre számolt, szorzó nélküli mezőnkénti
  óránkénti bevétele nagyobb minden korábban nyílóénál. A 2×2-es bónusz a nehéz elhelyezés kárpótlása, ezért egy
  később nyíló 1×1-es mezőnként hozhat kevesebbet, mint egy korábbi 2×2-es. Ha a szorzó is beleszámítana, a
  bevételnek szintenként legalább 14,5%-kal kellene nőnie (1,5 köbgyöke, mert 3 szintenként váltakozik a méret), és a
  34. szinten 14 bolthely naponta kb. 2,5 milliót hozna.
- **2×2-es szorzó (Alex döntése):** a 2×2-es bolt mezőnként 1,5-szer annyit hoz, mint egy ugyanazon a szinten nyíló
  1×1-es, mert jóval nehezebb jó helyre tenni. Egy 2×2-es így egy azonos szintű 1×1-es hatszorosát termeli.
- **A siker mércéje (Alex döntése, a mérés után elvetve, lásd „Mérés után”):** a referenciajátékos minden fajt legfeljebb 2 nappal a nyílása után kifutóba tesz
  (ma a határ 5 nap, a mért legnagyobb rés 4,0 nap; `MAX_UNLOCK_TO_FIELD_DAYS`, `src/sim/balance.test.ts`).

## Nem cél

- A meglévő bolt bevétele a játékos szintjével nem nő (az issue kizárja).
- A boltok továbbra is a látogatóktól, a vonzerőtől és a szeméttől függetlenül termelnek, 12 órányit halmoznak fel.
- Új fajok a 34. szint fölé: külön issue (#69).

## Ellen-célok

- A pénz értelmét veszti: a késői boltok ne hozzanak annyit, hogy minden azonnal megvehető legyen. Ezért a görbe a
  legkésőbb nyíló faj szintje után lelassul.
- Meglévő egyensúlyi küszöb lazítása. Ha egy elbukik, a mért számokkal Alex elé kerül.

## Megközelítések

- **A) Képlet a szintből (Alex döntése):** egy függvény adja a mezőnkénti óránkénti bevételt a nyílás szintjéből, a
  2×2-esre a szorzóval. A táblában csak a szint, a méret, a ciklus marad; a bevétel (és az ár, lásd lent) számolt
  érték. A növekedés és a szorzó egy helyen él, nem lehet véletlenül megszegni. A mai hat bolt bevétele is ebből jön.
- **B) Kézzel hangolt tábla, teszttel őrizve:** kb. 20 kézi szám, a görbe alakja sehol nincs leírva. Elvetve.
- **C) A meglévő boltok bevétele nő a játékos szintjével:** az issue kizárja. Elvetve.

## A szabály

- **Mezőnkénti óránkénti bevétel** a nyílás szintjéből (L): a legkésőbb nyíló faj szintjéig (`ALL_SPECIES` legnagyobb
  `unlockLevel`, ma 34, a kódban ebből számolva, nem beírva) szintenként `r1`-gyel, utána `r2`-vel nő, `r2` < `r1`.
  Kiindulópont: a 2. szinten 100 érme óránként mezőnként (a mai etetőállomás). `r1` és `r2` a mérés eredménye.
- **Bevétel ciklusonként:** mezőnkénti óránkénti bevétel × mezők száma × (2×2-esnél 1,5) × ciklus órában, egészre
  kerekítve.
- **Méret:** a 16. szint utáni új típusok felváltva 1×1-esek és 2×2-esek.
- Egy új faj a 34. szint fölött (#69) kitolja a töréspontot, és ezzel a mostani boltok bevétele is változhat. Ez a
  tesztszakaszban elfogadott.

## Döntések (az én hívásaim)

- **Ár:** a bolt ára a megtérülési időből jön: óránkénti bevétel × egy közös megtérülési óraszám. Ma a megtérülés 2 és
  30 óra között szór; egy állandó egyformán méri a típusokat. Az értéke a mérésből.
- **Ciklus:** típusonként kézzel, a mai mintára (30 perctől kb. 4 óráig, a későbbi hosszabb). A 12 órás felhalmozás és
  a napi 3 munkamenet mellett a bevételt nem befolyásolja, csak azt, milyen gyakran forog az érme a bolt fölött.
- **Szimulátor:** a referenciajátékos a 14 egymezős bolthelyén a legjobb megnyílt 1×1-es típust építi, és a
  leggyengébb boltját lecseréli a legjobb megnyílt 1×1-esre (eladás, majd építés), ha a csere nettó ára (az új bolt
  ára mínusz a régi eladási ára, `RESALE_RATE`) a többletbevételből 24 órán belül megtérül. A „megtérülési időn belül”
  szabály soha nem teljesülne: az eladás csak az ár 20%-át adja vissza, így a csere megtérülése mindig hosszabb a
  bolt sajátjánál. 2×2-es boltot nem épít: a pályája minden 2×2-es helyét kifutó vagy a központ foglalja. Így a
  2×2-esek egyensúlyát a mérés nem méri, csak a képlet garantálja.
- **A csere a tartalék fölötti pénzből megy:** amíg a játékos fajra gyűjt (#37, `savingFor`), boltot nem cserél, mert
  az pont azt a rést nyújtaná, amit a 2 napos teszt mér. Az üres bolthely beépítése a mai módon marad (a 14 hely
  korán megtelik).
- **A szintköz tesztje a 16. szinttől indul:** a mai étterem (12.) és ajándékbolt (16.) között 4 szint van. A mai
  boltok nyílási szintje nem változik, mert az a korai játék tesztjeit is mozgatná.
- **A görbe hangolása (a mérés után a boltok arányára cserélve, lásd „Mérés után”):** `r1` a legkisebb növekedés, amellyel a 2 napos teszt teljesül. `r2` szintenként 5%, hogy az
  új típus érezhetően jobb legyen, de a késői bevétel ne szálljon el; a mért boltarány és a 60. nap végi pénz Alex
  elé kerül.
- **Mentés:** nincs mentésátírás (tesztszakasz). A már lerakott bolt a még be nem gyűjtött ciklusait is az új
  bevétellel és az új ciklussal fizeti ki: a `pendingShop` a `lastCollectedAt` óta eltelt időt a bolt mostani
  `periodMs` és `earn` értékével számolja (`src/game/economy.ts`).

## Az új boltok kinézete (Alex döntése: Kenney darabokból)

Kb. 14 új bolttípushoz kell modell (`SHOP_PROPS`, `src/render/objectProps.ts`; a `props.test.ts` minden boltnál
megköveteli), ikon (`src/ui/icons.ts`) és magyar név (`src/i18n/hu.ts`). Az új modellek ebben az ágban készülnek,
a mai boltok stílusában: Kenney Fantasy Town darabokból összerakva és átszínezve (`COMPOSITES`,
`tools/models/import-props.ts`; a csomag helyben: `model-trial/assets/fantasy-town-kit/`, 167 modell). A
válogatás a `docs/art/environment-assets.md` bolttáblájába kerül. Nincs külső költség; nem lesz mind a 14 típus
nagyon különböző, de egy 1×1-es és egy 2×2-es egymás mellett se legyen összetéveszthető.

## Mérés után (Alex döntése)

- **A 2 napos mérce elvetve.** A mérés (3 mag, 60 nap, `simulateDetailed` a begyűjtések naplózásával) szerint a 10.
  szint fölött nyíló fajok a #39 előtti boltokkal is legfeljebb 1 napon belül kifutóba kerülnek, a pénz a #37 óta nem
  fogja vissza őket. A 2 napot csak a szamár (2. szint) lépi túl, 3,5 és 4,5 nap között, a görbétől függetlenül: a
  referenciajátékos a jobb fajokat veszi előbb, ezt a bevétel nem gyorsítja. A `MAX_UNLOCK_TO_FIELD_DAYS` marad 5.
- **A boltok aránya** a mai kb. 10% (a 60. napon; a teljes futásra 13%), nem ötöd, ahogy fent becsültem. A görbe ezt
  az arányt állítja: 1,06 / 1,05 mellett 61% a 60. napon, és a játékos a 67–69. szintig szalad.
- **Új mérce (Alex döntése): kb. negyed.** `SHOP_GROWTH_EARLY` = 1,03, `SHOP_GROWTH_LATE` = 1,02. Mérés: a 60. napon
  27–29%, a teljes futásra 25–26%. Teszt őrzi: a boltok aránya a begyűjtött pénzből a teljes futásra 20 és 35% között.

## Az átnézés után (Alex döntése: boltszám-korlát)

A záró átnézés (fable) három dolgot talált, a mérés a játék saját `pendingShop` számításával készült.

- **A ciklus mégis számít.** A 12 órás plafonnál a bolt csak egész ciklusokat fizet, és a plafon után a maradék
  elvész. Az éjszakai 11,8 órás szünet a maradékkal együtt átlépi a 12 órát, ezért az ajándékbolt naponta 6,2%-kal
  kevesebbet hozott az étteremnél, a pékség 3,0%-kal a kávézónál. A fenti „a bevételt nem befolyásolja” állítás téves.
  Javítás: minden bolt ciklusa a `SHOP_ACCRUAL_CAP_MS` (720 perc) osztója, a mai hat boltéval együtt; teszt őrzi.
- **A szimulált csere minden második szintet kihagyott:** az 1,03-as görbén két szomszédos típus között a csere 24 óra
  alatt nem térül meg. A csere határa 48 óra.
- **A boltok száma korlátlan volt.** Egy késői 1×1-es bolt mezőnként kb. 4–5-ször annyit hoz, mint egy kifutó a
  belépőkön át (egy kifutó kb. 8 ezer naponta a 35–40. napon, egy kávés kioszk 9,4 ezer egy mezőn), így a „kb.
  negyed” csak a referenciajátékos 14 helyére igaz. **Alex döntése:** a boltok által elfoglalt mezők száma a szinttel
  nő: `min(SHOP_TILES_MAX, SHOP_TILES_BASE + floor(szint / SHOP_TILES_LEVELS))`, kiindulásnak 14, 2 és 3 (a 2.
  szinten 2 mező, a 12.-en 6, a 36.-tól 14). A 2×2-es bolt 4 mezőt számít. A felső határ a referenciajátékos 14
  helye, így a mért arány minden játékosra érvényes (2×2-esekkel a szorzó miatt legfeljebb kb. másfélszeres).
  A lerakás a korlát fölött `shopLimit` okkal bukik, az építési menü bolt fülén látszik a „foglalt / lehetséges mező”.
  A már lerakott boltok maradnak (mentésátírás nincs). A pontos számokat a mérés véglegesíti, a boltarány tesztje
  (20–35%) nem lazul.

## Ami az építőre marad

- `r1`, `r2` és a megtérülési óraszám a mérésből (a végleges mérce a „Mérés után” részben).
- Minden mérésnél a boltok aránya a teljes bevételből (ma a mérés szerint kb. 10–13%, nem ötöd, ahogy itt először becsültem: 14 hely × 100 érme × 24 óra kb. 34 ezer, a késői
  napi kb. 150 ezerből).
- Újrakalibrálás (`pnpm simulate --calibrate`): több pénz több párosítást, így több XP-t hoz.
- A 4. fejezet bolttáblája és a 14.2 2. pontja („A pénz és az XP lazán kapcsolódik”) a mért számokkal.

## Ellenőrzés

- Egységteszt: a mezőnkénti óránkénti bevétel a nyílás szintjével szigorúan nő; a 2×2-es mezőnként pontosan 1,5-szer
  annyit hoz, mint egy ugyanazon a szinten nyíló 1×1-es (a kerekítésen belül); a legkésőbb nyíló faj utáni növekedés
  kisebb.
- Egységteszt: a 16. szinttől kb. 3 szintenként van új típus a 60. szintig (két szomszédos típus között legfeljebb 3
  szint).
- A boltok aránya a begyűjtött pénzből a teljes futásra 20 és 35% között („Mérés után”); a `MAX_UNLOCK_TO_FIELD_DAYS` marad 5.
- `pnpm simulate` előtte és utána: legnagyobb rés, a boltok bevételi aránya, a 60. nap végi pénz.
