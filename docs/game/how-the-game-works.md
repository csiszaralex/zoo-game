# A játék működése

Ez a dokumentum a játékot úgy írja le, ahogy a kód **ma** (2026-12-09, `0d2d125`) működik, a játékos és a fejlesztő
szemével egyszerre. A tervek története a `docs/superpowers/specs/` mappában van; ahol a kód és egy spec eltér, itt a
kód számít. Minden számnak egy otthona van a kódban, ezért a hivatkozás a forrás szimbólumát nevezi meg
(`fájl:szimbólum`); ha egy szám változik, ott kell átírni, és ezt a dokumentumot utána igazítani.

A végén (**Átgondolás**) a mostani működés értékelése áll: mi működik jól, és hol vannak szerkezeti hiányok.

## 1. Mi ez a játék

Böngészőben futó, izometrikus 3D állatkert-építő, a ZooMumba ihletésére, magyar nyelven. A játékos egy 15×15 mezős
telken kifutókat, ösvényeket, boltokat és díszeket épít, állatokat vásárol és gondoz, tenyészt, és ebből XP-t és
érmét gyűjt. A mentés a böngészőben van, belépve egy kis szerver is őrzi (12.1); a játék a zoo-game.csalex.dev címen fut. Az elsődleges cél,
hogy Alex laptopján (Chrome) szép és élvezetes legyen; a tablet későbbi kérdés.

Technika: Vite, React 19, React Three Fiber, Zustand, zod 4, Vitest. A játékszabályok tiszta függvények
(`src/game`), az adatok táblák (`src/data`), a megjelenítés (`src/render`) és a felület (`src/ui`) ezekre épül.

## 2. A játék magja (a hurok)

1. **Épít:** ösvényt húz a bejárattól, mellé kifutót, boltot, díszt tesz.
2. **Benépesít:** a kifutóba állatot vesz (hímet és nőstényt külön).
3. **Gondoz:** etet, itat, ápol, simogat; ez adja az XP nagy részét.
4. **Begyűjt:** a főépület a látogatók belépőjét, a boltok a saját bevételüket gyűjtik, kattintásra fizetnek.
5. **Fejlődik:** az XP szintet lép, a szint új fajokat, kifutókat, boltokat, díszeket nyit.
6. **Tenyészt (13. szinttől teljesen):** párosít, kölyköt nevel, színváltozatokat keres génteszttel.

A pénz az építésre és az állatokra megy, az XP a szintlépésre. A kettő csak a szintlépés érmejutalmán és az árakon
keresztül hat egymásra.

## 3. A telek és az építés

### 3.1 A telek

- 15×15 mező (`src/data/balance.ts:GRID_SIZE`), a bejárat a (7, 14) mezőn, az alsó sorban (`ENTRANCE`); arra
  építeni nem lehet.
- Az új játék üres telekkel indul: 1000 érme, 10 prémium, 1. szint, üres készlet
  (`src/game/newGame.ts:createNewGame`, `START_COINS`, `START_PREMIUM`).
- A főépület, a bejárati kapu, a bekötőút, a parkoló és az autók a telken kívül, csak díszletként vannak
  (`src/render/mainBuilding.ts`, `src/render/EntranceRoad.tsx`); a főépület nem játékbeli objektum, nem
  adható el és nem mozdítható.
- **A főépület a parkkal nő** (`MAIN_BUILDING_LEVELS`): az 1. szinten kis faház, a 10.-től emeletes ház, a 25.-től nagy épület, amelynek
  az emelete átível a bejárati út fölött, a 40.-től az utat átfogó kapuház tornyokkal és szökőkúttal. Csak látvány, a bevételre nem hat.
  A szintlépő ablak képpel jelzi, ha megnőtt. Az erdő és a parkoló csak ekkor ad neki helyet (`YARDS`): a parkoló a 25. szinten kerül lejjebb.
- **Megvehető területek** (`src/data/areas.ts`): a telek három oldalán egy-egy 15×3 mezős sáv, érméért. Egymástól
  függetlenek, a sorrend szabad, és nem adhatók el.

  | Terület | Hol | Mezők | Szint | Ár |
  | --- | --- | --- | --- | --- |
  | Patakpart | bal oldal | x −3..−1 | 20 | 200 000 |
  | Öreg erdő | jobb oldal | x 15..17 | 30 | 500 000 |
  | Dombtető | a park mögött | y −3..−1 | 40 | 900 000 |

  Építési módban mindegyik erdősávjában tábla áll a nevével és az árával vagy a szintjével (`src/render/AreaSigns.tsx`); kattintásra
  ablak kérdez rá (`src/ui/AreaDialog.tsx`), és a terület helye sárgán látszik. Vétel után eltűnnek a fák, a sáv a telek
  része lesz (`src/game/grid.ts:onLand`), és a nézet is eltolható fölé. Minden terület két boltmezővel emeli a boltok korlátját is (3.3).
- **Tájelemek** (`AreaDef.landscape`): minden területen két 2×2-es hely a külső szélen, a Patakparton a patak öblei, az Öreg erdőben nagy fák,
  a Dombtetőn sziklák (`src/render/landscapeLayout.ts`). Építeni rájuk nem lehet (`landscape` hiba, `src/game/grid.ts:onLandscape`), de az a kifutó,
  amelyik oldalról mellettük áll, +10% vonzerőt ad (`LANDSCAPE_BONUS`). A bónusz egyszer jár, akkor is, ha két tájelem mellett áll; a kifutó lapja kiírja.

### 3.2 Bekötés

Egy objektum akkor számít bekötöttnek, ha a bejárattól ösvényen elérhető (`src/game/grid.ts:connectedObjectIds`):

- egy ösvénymező bekötött, ha a bejárattól oldalszomszédos ösvényeken elérhető;
- egy ösvényre tett dísz (kuka, pad, lámpa) akkor, ha bekötött ösvényen áll;
- minden más (kifutó, bolt, dísz, tároló, centrum) akkor, ha a területének valamelyik mezője oldalról bekötött
  ösvénnyel **vagy magával a bejárati mezővel** szomszédos.

Csak a bekötött kifutók és díszek adnak vonzerőt, és csak a bekötött bolt termel. A be nem kötött kifutó vagy bolt
fölött piros forgó rombusz jelzi a hiányt (`src/render/NotConnectedMarker.tsx`).

### 3.3 Építhető dolgok

Minden eladás az ár 20%-át adja vissza (`src/data/balance.ts:RESALE_RATE`, `resaleOf`). Az áthelyezés ingyenes.

**Kifutók** (`src/data/habitats.ts`), mind 2×2:

| Kifutó | Szint | Ár | Saját vonzerő |
| --- | --- | --- | --- |
| rét (`meadow`) | 1 | 100 | 10 |
| szavanna (`savanna`) | 1 | 100 | 10 |
| sziklás (`rocky`) | 3 | 800 | 12 |
| erdő (`forest`) | 4 | 2 000 | 14 |
| mocsár (`swamp`) | 10 | 5 000 | 16 |
| sivatag (`desert`) | 11 | 7 000 | 18 |
| dzsungel (`jungle`) | 16 | 15 000 | 20 |
| sarki (`arctic`) | 18 | 20 000 | 22 |

Egy kifutóban egy faj él. Bármely faj bármely kifutóba kerülhet, de a saját típusában (`SpeciesDef.habitat`) otthon van: ott a kifutó
teljes vonzereje +25% (`HOME_BONUS`), levél jelzi. Máshol nincs levonás, és XP-t a bónusz nem ad. Az alapértékek közel vannak egymáshoz, ezért nyitáskor
minden fajnak a saját típusa a legjobb (a teszt őrzi, `src/game/home.test.ts`).

**Átalakítás** (`convertHabitat`): a kifutó típusa a panelján a helyén átváltható, a lakók, a mérők és a berendezés maradnak. Ára a két típus árkülönbsége;
olcsóbb típusra ingyenes, és pénz nem jár vissza. A panel előbb rákérdez, ha a visszaalakítás pénzbe kerülne, vagy ha az állatok a saját típusukból kerülnének ki
(`conversionLoss`). A saját típusra váltó „Átalakítom” gomb nem kérdez.

**Boltok** (`src/data/shops.ts`). A bolt fix összeget termel ciklusonként, a látogatóktól, a vonzerőtől és a
szeméttől függetlenül. Begyűjtéskor csak az egész ciklusok fizetnek (`src/game/economy.ts:pendingShop`); a félkész
ciklus megmarad a következő begyűjtésig. Legfeljebb 12 óra halmozódik fel (`SHOP_ACCRUAL_CAP_MS`): ha a begyűjtésig
ennél több idő telt el, a bolt pontosan 12 órányi bevételt fizet, és a 12 óra fölötti idő elvész. Ez azért pontos,
mert minden bolt ciklusa a 720 perc osztója (a teszt őrzi), így a plafonig egész számú ciklus fér.
A bolt bevétele a nyílási szintjéből jön (`src/data/shops.ts:shopEarnPerTileHour`, a konstansok a
`src/data/balance.ts`-ben):

- **Mezőnkénti óránkénti bevétel** egy 1×1-es boltnál: `100 × 1,038^(min(szint, 51) − 2) × 1,02^(max(0, szint − 51))`.
  Az 51 a legkésőbb nyíló faj szintje (`ALL_SPECIES`-ből számolva), utána a növekedés kisebb. Az érték a nyílási szinttel
  szigorúan nő, ezért a későbbi bolt 1×1-es alapon (mezőnként, a 2×2-es szorzó nélkül) mindig többet hoz, a 12 órás
  plafonig felhalmozott bevételben is (a teszt őrzi).
- **2×2-es bolt** mezőnként 1,5-szer annyit hoz (`SHOP_BIG_BONUS`), és 4 mezőt foglal.
- **Bevétel ciklusonként:** a mezőnkénti óránkénti bevétel × mezők száma × (2×2-esnél 1,5) × a ciklus órában, egészre
  kerekítve. A ciklus boltonként kézzel megadott: a 720 perc osztója, és egy később nyíló bolt ciklusa legalább olyan
  hosszú, mint a korábbi, azonos méretű boltoké.
- **Ár:** a bolt óránkénti bevételének 5-szöröse (`SHOP_PAYBACK_HOURS`), vagyis 5 óra alatt megtérül.
- **Boltok száma:** a boltok által elfoglalt mezők száma legfeljebb `min(14, 2 + floor(szint / 3))`
  (`src/game/economy.ts:shopTileLimit`, a konstansok `SHOP_TILES_MAX`, `SHOP_TILES_BASE`, `SHOP_TILES_LEVELS`): a 2.
  szinten 2 mező, a 12.-en 6, a 36.-tól 14. Minden megvett terület (3.1) kettővel emeli (`AREA_SHOP_TILES`), így a legtöbb 20. A 2×2-es bolt 4 mezőt számít. A korlát fölötti lerakás „Ezen a szinten
  nem fér el több bolt.” üzenettel bukik (`shopLimit`); az építési menü Boltok fülén látszik a foglalt és a lehetséges
  mezők száma. A korlát csak az új boltot tiltja: egy régebbi mentés korlát fölötti boltjai megmaradnak, és
  áthelyezhetők.

A „12 óra alatt” oszlop a plafonig felhalmozott bevétel: 720 perc / ciklus × bevétel.

| Bolt | Szint | Ár | Bevétel | Ciklus | Méret | Érme/óra | 12 óra alatt |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Etetőállomás (`feedingStation`) | 2 | 500 | 50 | 30 perc | 1×1 | 100 | 1 200 |
| Játékbolt (`toyBooth`) | 4 | 540 | 81 | 45 perc | 1×1 | 108 | 1 296 |
| Sültkrumplis (`friesBooth`) | 7 | 600 | 96 | 48 perc | 1×1 | 120 | 1 440 |
| Italstand (`drinkStand`) | 9 | 650 | 130 | 60 perc | 1×1 | 130 | 1 560 |
| Étterem (`restaurant`) | 12 | 4 355 | 1 742 | 120 perc | 2×2 | 871 | 10 452 |
| Ajándékbolt (`giftShop`) | 16 | 5 056 | 2 427 | 144 perc | 2×2 | 1 011 | 12 135 |
| Pattogatott kukoricás (`popcornStand`) | 19 | 941 | 251 | 80 perc | 1×1 | 188 | 2 259 |
| Kávézó (`cafe`) | 22 | 6 325 | 3 795 | 180 perc | 2×2 | 1 265 | 15 180 |
| Fagylaltos kocsi (`iceCreamCart`) | 25 | 1 180 | 354 | 90 perc | 1×1 | 236 | 2 832 |
| Pékség (`bakery`) | 28 | 7 912 | 4 747 | 180 perc | 2×2 | 1 582 | 18 988 |
| Lufiárus (`balloonStand`) | 31 | 1 475 | 590 | 120 perc | 1×1 | 295 | 3 540 |
| Pizzéria (`pizzeria`) | 34 | 9 895 | 5 937 | 180 perc | 2×2 | 1 979 | 23 748 |
| Vattacukros (`cottonCandy`) | 37 | 1 845 | 738 | 120 perc | 1×1 | 369 | 4 428 |
| Játékáruház (`toyStore`) | 40 | 12 378 | 9 902 | 240 perc | 2×2 | 2 476 | 29 706 |
| Fotóstand (`photoBooth`) | 43 | 2 306 | 1 107 | 144 perc | 1×1 | 461 | 5 535 |
| Könyvesbolt (`bookshop`) | 46 | 15 481 | 12 385 | 240 perc | 2×2 | 3 096 | 37 155 |
| Hot dogos (`hotDogStand`) | 49 | 2 885 | 1 385 | 144 perc | 1×1 | 577 | 6 925 |
| Szafaribolt (`safariShop`) | 52 | 19 028 | 15 222 | 240 perc | 2×2 | 3 806 | 45 666 |
| Kávés kioszk (`coffeeKiosk`) | 55 | 3 365 | 2 019 | 180 perc | 1×1 | 673 | 8 076 |
| Fagylaltozó (`iceCreamParlour`) | 58 | 21 429 | 17 143 | 240 perc | 2×2 | 4 286 | 51 429 |

**Díszek** (`src/data/decorations.ts`). A „csak ösvényre” díszek ösvénymezőre kerülnek:

| Dísz | Szint | Ár | Vonzerő | Méret | Csak ösvényre |
| --- | --- | --- | --- | --- | --- |
| szikla | 1 | 20 | 1 | 1 | nem |
| bokor | 1 | 40 | 2 | 1 | nem |
| virágágy | 2 | 60 | 3 | 1 | nem |
| fa | 2 | 80 | 4 | 1 | nem |
| kuka (`bin`) | 3 | 30 | 0 | 1 | igen |
| pad | 3 | 150 | 7 | 1 | igen |
| lámpa | 4 | 100 | 5 | 1 | igen |
| szökőkút | 6 | 400 | 20 | 1 | nem |
| facsoport | 8 | 500 | 25 | 2 | nem |
| szobor | 11 | 900 | 45 | 2 | nem |
| tó | 18 | 2 500 | 120 | 3 | nem |
| sövény (`hedge`) | 12 | 80 | 4 | 1 | nem |
| lila virágágyás (`purpleFlowers`) | 15 | 120 | 6 | 1 | nem |
| gombakör (`mushroomRing`) | 20 | 100 | 5 | 1 | nem |
| öreg fatönk (`stump`) | 22 | 80 | 4 | 1 | nem |
| cserepes növény (`pottedPlant`) | 26 | 140 | 7 | 1 | nem |
| farönkrakás (`logPile`) | 30 | 120 | 6 | 1 | nem |
| sövénykapu (`hedgeGate`) | 35 | 200 | 10 | 1 | nem |
| sátor (`tent`) | 36 | 1 000 | 50 | 2 | nem |
| tábortűz (`campfire`) | 38 | 240 | 12 | 1 | nem |
| sárga virágágyás (`yellowFlowers`) | 39 | 160 | 8 | 1 | nem |
| pálma (`palm`) | 41 | 240 | 12 | 1 | nem |
| kaktuszkert (`cactusGarden`) | 42 | 1 100 | 55 | 2 | nem |
| tökágyás (`pumpkinPatch`) | 44 | 1 100 | 55 | 2 | nem |
| homokkő szikla (`sandstone`) | 45 | 1 200 | 60 | 2 | nem |
| fenyő (`pine`) | 47 | 240 | 12 | 1 | nem |
| őszi fa (`autumnTree`) | 48 | 280 | 14 | 1 | nem |
| szélmalom (`windmill`) | 50 | 3 200 | 160 | 3 | nem |
| kenuk (`canoes`) | 51 | 1 200 | 60 | 2 | nem |
| obeliszk (`obelisk`) | 53 | 1 400 | 70 | 2 | nem |
| havas fenyő (`snowyPine`) | 54 | 300 | 15 | 1 | nem |
| pálmaliget (`palmGrove`) | 56 | 1 500 | 75 | 2 | nem |
| havas fenyves (`snowyGrove`) | 57 | 1 500 | 75 | 2 | nem |
| romos oszlopsor (`ruins`) | 59 | 3 400 | 170 | 3 | nem |
| vízimalom (`watermill`) | 60 | 3 600 | 180 | 3 | nem |

**Ünnepi díszek** (`src/data/holidays.ts`, a gép naptára szerint). Az 1. szinttől, de csak az ünnepük idején vehetők meg, 20 érme pontonként, mint
a többi dísz. Minden évben visszatérnek, a megvett dísz örökre megmarad, bármikor áthelyezhető, és az eladása visszavonható. A Díszek fül a soron
lévő ünnepet az elejére teszi, a többinél kiírja, mikor jön legközelebb. Valentin-nap: február 7-től 14-ig. Húsvét: a húsvétvasárnap előtti két hét, húsvéthétfőig.
Halloween: október 20-tól november 2-ig. Karácsony: december 1-től január 6-ig. Ilyenkor a bejárat és a főépület is felöltözik (`src/render/dressLayout.ts`).

| Dísz | Ünnep | Ár | Vonzerő | Méret |
| --- | --- | --- | --- | --- |
| szívkapu (`heartGate`) | Valentin-nap | 240 | 12 | 1 |
| rózsaágyás (`roseBed`) | Valentin-nap | 160 | 8 | 1 |
| tojásfészek (`eggNest`) | húsvét | 160 | 8 | 1 |
| tojásfa (`eggTree`) | húsvét | 240 | 12 | 1 |
| töklámpás (`jackOLantern`) | Halloween | 160 | 8 | 1 |
| kísértetfa (`ghostTree`) | Halloween | 240 | 12 | 1 |
| karácsonyfa (`christmasTree`) | karácsony | 1 200 | 60 | 2 |
| hóember (`snowman`) | karácsony | 160 | 8 | 1 |

A 12. szinttől nyíló díszek vonzerőpontonként legalább 20 érmébe kerülnek, és mezőnként egyik sem ad többet a szökőkút 20 pontjánál: új
kinézetet adnak, nem jobb üzletet (`data.test.ts` őrzi). Ösvénnyel együtt számolva a nagyok jobban kihasználják a helyet: díszburkolat két
oldalán végig rakva a szökőkút 13,7, a vízimalom 18,7 vonzerőt ad mezőnként, a kifutók közepe 20,4, a legjobb 28,5.

**Ösvények** (`src/data/paths.ts`), 1×1. Másik típusú ösvény lerakása a meglévőre a teljes új árba kerül, a régiért
nincs visszatérítés (`src/game/commands.ts:replacePath`):

| Ösvény | Szint | Ár | Hatás |
| --- | --- | --- | --- |
| földút (`dirt`) | 1 | 5 | csak beköt |
| kavicsos (`gravel`) | 5 | 15 | fele annyi szemét |
| kőburkolat (`stone`) | 8 | 25 | +3% vonzerő minden oldalszomszédos kifutónak és dísznek |
| díszburkolat (`fancy`) | 14 | 80 | +3% vonzerő és fele annyi szemét |

**Tárolók** (`src/data/storage.ts`), 2×2, darabszám-korlát nélkül: víztorony (6. szint, 800, +300 víz),
élelmiszer-tároló (8. szint, 1 200, minden ételből +150).

**Tenyészközpont** (`src/data/centre.ts:BREEDING_CENTRE`): 13. szint, 6 000, 2×2, állatkertenként egy (lásd 8.4).

### 3.4 Lerakás, áthelyezés, eladás

- A lerakás ellenőrzései sorban: létezik-e, elérte-e a szintet, második centrum, a boltok mezőkorlátja (`shopLimit`,
  3.3), ösvénycsere, a telek szabályai (`outOfBounds`, `entranceBlocked`, `landscape`, `occupied`, `needsPath`), végül az érme
  (`src/game/commands.ts:place`).
- Az áthelyezés ingyenes, ösvényre és a főépületre nem vonatkozik, és a boltok mezőkorlátja sem tiltja.
- Eladás: a kifutót csak üresen, a centrumot csak futó feladat nélkül, a tárolót csak akkor, ha a készlet utána is
  elfér; ösvény alól előbb a rajta álló díszt kell eladni. Az ár mellé a bekötött bolt a benne
  gyűlt, még be nem gyűjtött bevételt is kifizeti (`src/game/commands.ts:sell`). Egy ösvény eladása szétvághatja a
  bekötést, erre a bontó mód alsó sávja figyelmeztet (`src/game/grid.ts:detachedBy`, 10.1).
- Visszavonás: minden eladás (állaté is) kb. 8 másodpercig visszavonható az értesítés gombjával
  (`src/ui/Toasts.tsx:UNDO_TOAST_MS`), egymás után többet egyenként, a legutóbbival kezdve. Az eladott dolog
  pontosan úgy tér vissza, ahogy volt (szemét, kuka tartalma, begyűjtetlen bevétel), és az érte kapott érme
  visszamegy (`src/game/commands.ts:undoSale`). Nem megy, ha a helye közben foglalt lett, az érme elfogyott, a kifutó
  megtelt vagy más fajé lett, vagy ha közben másik centrum vagy a korlátot elérő bolt épült. Megerősítő ablak ezért nincs.

## 4. Látogatók és bevétel

### 4.1 Vonzerő

Egy kifutó vagy dísz vonzereje (`src/game/economy.ts:attractivenessOf`):

`(saját vonzerő + az állatok vonzereje) × (1 + útbónusz) × ismétlés (0,8^(rang − 1)) × gondozási bónusz (1,2 a bónusz idején) × berendezés (1,1 vagy 1,2) × tájelem (1,1 mellette, 3.1) × otthon (1,25 a faj saját típusában, 3.3)`

- **Az állat vonzereje** a faj értéke, kölyökként ×1,5, látható színváltozatként ×2
  (`src/game/genetics.ts:animalAttractiveness`).
- **Útbónusz:** az oldalszomszédos kő- és díszburkolat mezők +3%-ai összeadva.
- **Rang:** az azonos fajú bekötött kifutók sorrendje (a régebbi az első); minden további azonos fajú kifutó az
  előző 80%-át vonzza (`REPEAT_ATTRACTIVENESS`). A kifutópanel ki is írja: „3. kifutó ebből a fajból: ×0,64”.
- **Ismétlődő dísz:** ha 3 mezőn belül (`REPEAT_DECOR_RADIUS`, átlósan is, a szélétől mérve) már áll ugyanolyan bekötött dísz, az újabb az előző
  80%-át vonzza, de legalább a saját értéke felét (`REPEAT_DECOR_MIN`): szökőkútból 20, 16, 12,8, 10,2, majd végig 10. Távolabb újra teljes
  értékű. Lerakás közben az alsó sáv kiírja, hányadik lenne és mennyit adna. Áthelyezéskor a dísz a korát megtartja, ezért ilyenkor nem ír számot.
- **Gondozási bónusz:** amíg fut, a kifutó teljes vonzereje ×1,2 (`CARE_BONUS_FACTOR`,
  `src/game/careBonus.ts:careBonusActive`); a szabályát az 5.3 írja le.
- **Berendezés** (`src/data/equipment.ts`): a 8. szinttől minden lakott kifutóba egy elem vehető a panelján (`equip` parancs): medence,
  mászóka vagy menedék. A kifutó teljes vonzerejét ×1,1-re, a faj kedvencével (`SpeciesDef.favourite`) ×1,2-re emeli; üres kifutóban nem hat.
  - Ára mindhárom elemnek ugyanaz: annyi, amennyi belépőt a kedvenc elem egy teli kifutóban 18 óra alatt hoz (`equipmentCost`), vagyis az
    állatok vonzerejéhez igazodik, nem az árukhoz. A főépület csak néhány órányit gyűjt, ezért ez napi három begyűjtéssel az elején kb. 3, a végén kb. 1 nap.
    Zebrás réten 850, a 34. szintű oroszlánnál szavannán 1 900 érme.
  - A kifutó megjegyzi, mennyibe került. Cserénél és a kifutó eladásakor ennek a 20%-a jár vissza.
  - Kedvencek. Medence: vaddisznó, vízidisznó, hiéna, krokodil, barnamedve, víziló, mindkét orrszarvú, jegesmedve, tigris, mindkét elefánt.
    Mászóka: mosómedve, kecske, farkas, vörös panda, gepárd, hópárduc, leopárd, óriáspanda. Menedék: a többi 14 faj.
  - A helye (`src/render/habitatProps.ts:equipmentPlace`): a mászóka és a menedék a kamerától távoli sarokban áll, hogy ne takarjon, a lapos
    medence az oldalsó sarokban, a tálcától távol. Az útjában lévő díszek kimaradnak. Az állatok
    használják (`src/render/equipmentUse.ts`): sétáik egy ötödén, a faj kedvencénél 45%-án (`USE_SHARE`, `FAVOURITE_USE_SHARE`) odamennek,
    és egy helyen egyszerre csak egy állat van. A medencében a legfeljebb 0,65 hosszúak gázolnak is, a többi a szélén iszik. A mászóka két
    bakjára ugyanezek a kicsik ugranak fel, a mászós fajok nagyobbjai (1-es hosszig) az alacsony bakra támaszkodnak. A menedék alá az fér, ami
    legfeljebb 1 hosszú és 0,95 magas, ott lógó fejjel pihen, a legkisebbekből három egymás mellett. A többi az elem mellé áll. Ez csak látvány.

A park vonzereje a bekötött kifutók és díszek összege (`attractiveness`).

### 4.2 Látogatók és a főépület

- Látogató óránként = vonzerő × (1 − szemétbüntetés); a büntetés földön heverő szemetenként 1%, legfeljebb 30%
  (`visitorsPerHour`, `trashPenalty`).
- A főépület a belépőt gyűjti: látogatónként 5 érme (`TICKET_PRICE`), vagyis **vonzerőpontonként óránként 5 érme**.
- A felhalmozás a szinttől függ: `min(12 óra, 1 óra + 0,11 óra × szint)` (`mainBuildingCapMs`). Az 1. szinten
  1,1 óra, a 10.-en 2,1, a 34.-en 4,7 óra; a 12 órát a 100. szint érné el.
- **A várakozó pénz nem ugrik.** Mielőtt a látogatók száma megváltozik, az addig gyűlt összeg rögzül (`settleAdmissions`), és csak a
  későbbi idő számít az új vonzerővel. Így mindegy, hogy a játékos a változás előtt vagy után gyűjt be. Ez áll minden vételre,
  eladásra, visszavonásra, lerakásra, áthelyezésre, átalakításra, berendezésre, parkjellemre és takarításra (`CHANGES_VISITORS` a
  `src/game/commands.ts`-ben), a gondozási bónusz kezdetére, és arra, ami magától történik: a lehulló szemétre, a bónusz lejáratára, a
  kölyök születésére és felnövésére (`src/game/time.ts`), akkor is, ha a játék közben zárva volt.
- Amíg egy egész érme sem vár, a felhalmozás ideje nem fogy (`mainBuilding.since`). Enélkül egy új játék, amelyik az első kifutó előtt
  tovább állt üresen a plafonnál, soha többé nem gyűjtene.

### 4.3 Begyűjtés

Kattintás a főépületre vagy egy boltra. Az érme forog a fölött, ahol van mit begyűjteni: a boltnál kicsi az első
kész ciklustól, a főépületnél 20%-tól, mindkettőnél nagy 60%-tól, és lüktet, ha tele (`src/render/CoinMarkers.tsx`,
`src/render/collectLevel.ts`). A túl korai kattintásra a bolt a paneljét nyitja meg (10.2), a főépületnél semleges üzenet
mondja meg, hány perc múlva lesz mit begyűjteni (`src/game/waiting.ts:waitMs`).

## 5. Állatok és gondozás

### 5.1 Fajok

40 faj, mindegyiknek van modellje és vásárolható (`src/data/species.ts`, `src/data/models.ts:PENDING_MODELS` üres).
Az értékeket egy szintgörbe adja: egy **teli kifutó** a faj nyitó szintjéhez illő árat, vonzerőt és XP-t ér, a
létszám ezt osztja szét (`deriveSpecies`):

- létszámkorlát (`HEADCOUNT`): kicsi 8, csoportos 10; közepes 5, csoportos 6; nagy 3, csoportos 4. A kölyök és egy
  futó párosítás leendő kölyke is beleszámít (`src/game/time.ts:freeSlots`);
- ár = `499,1 × L^1,329 × 1,07^(L−1) / létszám` (`habitatCostAt`);
- vonzerő = `37,4 × L^0,132 × 1,0148^(L−1) / létszám` (`habitatAttractivenessAt`);
- gondozási XP a fogyási idő gyökével nő (`CARE_XP_SHARE`, `CARE_XP_DRAIN_REF_MIN`);
- eladási ár az ár 20%-a, a színváltozaté is.

| Faj | Saját kifutó | Szint | Méret | Csoport | Ritkaság | Étel | Létszám | Ár | Vonzerő |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| zebra | szavanna | 1 | közepes | igen | 1 | fű | 6 | 83 | 6,2 |
| szamár | rét | 2 | közepes | nem | 1 | fű | 5 | 268 | 8,3 |
| alpaka | sziklás | 3 | közepes | igen | 1 | fű | 6 | 410 | 7,4 |
| mosómedve | erdő | 4 | kicsi | nem | 1 | gyümölcs | 8 | 482 | 5,9 |
| szarvas | erdő | 5 | közepes | nem | 1 | fű | 5 | 1 111 | 9,8 |
| kecske | sziklás | 6 | közepes | igen | 1 | fű | 6 | 1 262 | 8,5 |
| róka | erdő | 7 | kicsi | nem | 1 | hús | 8 | 1 243 | 6,6 |
| vaddisznó | erdő | 8 | közepes | nem | 1 | gabona | 5 | 2 542 | 10,9 |
| farkas | erdő | 9 | közepes | igen | 2 | hús | 6 | 2 650 | 9,4 |
| vízidisznó | mocsár | 10 | kicsi | igen | 1 | fű | 10 | 1 957 | 5,8 |
| szurikáta | sivatag | 11 | kicsi | igen | 1 | hús | 10 | 2 377 | 5,9 |
| vörös panda | erdő | 12 | kicsi | nem | 3 | gyümölcs | 8 | 3 569 | 7,6 |
| óriásteknős | rét | 13 | közepes | nem | 3 | fű | 5 | 6 796 | 12,5 |
| hiéna | szavanna | 14 | közepes | igen | 2 | hús | 6 | 6 687 | 10,7 |
| krokodil | mocsár | 15 | közepes | nem | 2 | hús | 5 | 9 411 | 13,1 |
| okapi | dzsungel | 16 | közepes | nem | 3 | gyümölcs | 5 | 10 971 | 13,4 |
| teve | sivatag | 17 | nagy | nem | 2 | fű | 3 | 21 207 | 22,9 |
| rénszarvas | sarki | 18 | közepes | igen | 1 | fű | 6 | 12 241 | 11,7 |
| gepárd | szavanna | 19 | közepes | nem | 4 | hús | 5 | 16 888 | 14,4 |
| hópárduc | sziklás | 20 | közepes | nem | 3 | hús | 5 | 19 345 | 14,7 |
| bölény | rét | 21 | nagy | igen | 1 | fű | 4 | 27 608 | 18,7 |
| barnamedve | erdő | 22 | nagy | nem | 2 | hal | 3 | 41 899 | 25,5 |
| víziló | mocsár | 23 | nagy | nem | 2 | fű | 3 | 47 560 | 26,1 |
| leopárd | dzsungel | 24 | közepes | nem | 3 | hús | 5 | 32 311 | 16,0 |
| kétpúpú teve | sivatag | 25 | nagy | nem | 2 | fű | 3 | 60 833 | 27,1 |
| indiai orrszarvú | mocsár | 26 | nagy | nem | 4 | fű | 3 | 68 574 | 27,7 |
| jegesmedve | sarki | 27 | nagy | nem | 4 | hal | 3 | 77 148 | 28,2 |
| orrszarvú | szavanna | 28 | nagy | nem | 4 | fű | 3 | 86 637 | 28,8 |
| tigris | dzsungel | 29 | nagy | nem | 2 | hús | 3 | 97 127 | 29,3 |
| ázsiai elefánt | dzsungel | 30 | nagy | igen | 4 | fű | 4 | 81 536 | 22,4 |
| zsiráf | szavanna | 31 | nagy | igen | 2 | fű | 4 | 91 130 | 22,9 |
| óriáspanda | erdő | 32 | nagy | nem | 4 | fű | 3 | 135 615 | 31,1 |
| afrikai elefánt | szavanna | 33 | nagy | igen | 4 | fű | 4 | 113 374 | 23,7 |
| oroszlán | szavanna | 34 | nagy | igen | 2 | hús | 4 | 126 220 | 24,2 |
| alpesi kőszáli kecske | sziklás | 36 | közepes | igen | 1 | fű | 6 | 103 943 | 16,7 |
| arab bejza | sivatag | 39 | közepes | igen | 2 | fű | 6 | 141 627 | 17,7 |
| rózsás flamingó | mocsár | 42 | kicsi | igen | 3 | hal | 10 | 114 874 | 11,2 |
| jávorszarvas | sarki | 45 | nagy | nem | 3 | fű | 3 | 514 129 | 39,3 |
| maláj tapír | dzsungel | 48 | közepes | nem | 3 | gyümölcs | 5 | 411 742 | 24,9 |
| törpe víziló | mocsár | 51 | közepes | nem | 2 | fű | 5 | 546 723 | 26,2 |

Egy élőhely két egymást követő faja közt legfeljebb 18 szint telik el (a teszt őrzi, `src/data/data.test.ts`).

### 5.2 Vásárlás és az állat adatai

- Állatot a kifutó paneljén lehet venni, hímet vagy nőstényt választva (`src/game/commands.ts:buyAnimal`); a vett
  állat azonnal felnőtt, nevet kap a javasolt kifutója névlistájából (`src/data/names.ts`, `src/game/zoo.ts:pickName`),
  és minden élő génjére 10% eséllyel hordozó (lásd 8.2).
- A park legelső állata éhesen és szomjasan érkezik, 40%-os étellel és vízzel (`FIRST_ANIMAL_FULLNESS`), hogy az első
  percben legyen mit gondozni.
- Az állat átnevezhető (legfeljebb 20 karakter), másik azonos fajú kifutóba ingyen áthelyezhető, eladható. Az eladott
  állat a törzskönyvbe kerül (`GameState.studbook`), így a családfa megmarad; a visszavont eladás kiveszi onnan, és a
  még futó gondozási bónuszt is visszaadja, ha az utolsó állat eladása törölte.
- **Kedvenc:** az állat lapján csillag tehető rá (`starAnimal`). A csillagos állat nem adható el, amíg a csillag rajta van; más hatása nincs.

### 5.3 Gondozás

- Kifutónként négy mérő: étel, víz, ápoltság, kedv (`src/data/types.ts:CARE_TYPES`); mindegyik a faj saját idejével
  fogy lineárisan teliből üresbe (`src/game/meters.ts:fullness`). Például a zebránál 90/45/120/50 perc, az
  oroszlánnál 420/150/480/80 perc. A kedv minden fajnál 50 és 80 perc között fogy el.
- Gondozni akkor lehet, ha a mérő legalább 10%-ban üres (`CARE_MIN_EMPTINESS`); a gondozás teljesen feltölti.
- Az etetés és az itatás készletet fogyaszt: `max(1, ⌈adag × létszám × üresség⌉)` egység a faj ételéből vagy vízből
  (`careStockNeed`); az ápolás és a simogatás ingyenes.
- XP = `faj XP-je × létszám × üresség`, kerekítve (`src/game/commands.ts:care`).
- **Gondozási bónusz** (`src/game/careBonus.ts`, értékei a `src/data/balance.ts`-ben): ha egy gondozás után a kifutó
  mind a négy mérője legalább 90%-on áll (`CARE_BONUS_THRESHOLD`), a kifutó vonzereje 6 óráig (`CARE_BONUS_MS`)
  ×1,2 (`CARE_BONUS_FACTOR`, lásd 4.1). A feltételt csak gondozás teljesítheti, állat érkezése nem. A bónusz a
  `careBonusUntil` pillanatáig él. Egy futó bónusz alatti újabb ilyen gondozás meghosszabbítja (a lejárat a gondozás
  ideje + 6 óra), értesítés csak az új bónuszról jön (`careBonus` esemény). Ha a kifutó utolsó állata is elmegy
  (eladás, áthelyezés), a bónusz törlődik.
- **A nap első gondozása dupla XP** (`FIRST_CARE_OF_DAY_FACTOR`, `src/game/meters.ts:firstCareOfDay`): kifutónként és
  gondozásfajtánként az a gondozás, amelynek a mérőjét utoljára egy korábbi napon töltötték fel. A nap UTC szerint vált
  (magyar idő szerint hajnali 1 vagy 2 órakor). A gondozógombon „ma először: 2× XP” áll. Kihagyott nap után sem jár több vagy
  kevesebb. Az állat érkezése is állítja a mérőket, ezért amelyik kifutó ma kapta az első állatát, ott másnap jár először.
- **Az üres mérő nem büntet:** a bónuszon kívül a vonzerő, a látogatók és a bevétel nem olvassa a mérőket. A mérő
  0-nál megáll, ezért a hanyagság elvesztett XP és elmaradt bónusz: egy kattintás több XP-t ad, de óránként
  ugyanannyi jár, és a teljesen üres mérő utáni idő nem számít.

### 5.4 Készlet

| Tétel | Ár/egység | Alapkapacitás |
| --- | --- | --- |
| víz | 1 | 400 |
| fű | 3 | 200 |
| hús | 6 | 200 |
| gabona | 4 | 200 |
| hal | 5 | 200 |
| gyümölcs | 5 | 200 |

(`src/data/stock.ts`.) A felület három csomagot kínál, a nagyobb egységenként olcsóbb (`STOCK_PACKS`, #41):

| Csomag | Kedvezmény | víz | fű | hús |
| --- | --- | --- | --- | --- |
| +10 | nincs | 10 | 30 | 60 |
| +50 | 10% | 45 | 135 | 270 |
| +200 | 25% | 150 | 450 | 900 |

A kedvezmény az egész vásárlásra jár, egész érmére kerekítve (`src/game/economy.ts:stockCost`). Ami nem fér el, az
elutasít (`stockFull`): a +200 étel ezért tároló nélkül csak üres készletnél vehető meg. A „Tele” gomb pontosan a
plafonig vásárol, a mennyiséghez járó kedvezménnyel (199 egységre tehát 10%).

A panel tetején a „Mindent tele” egyszerre tölt fel mindent, ugyanannyiért, mint tételenként (`fillStock` parancs, `fillCost`). Ha az érme nem elég
az egészre, semmit nem vesz, és kiírja, mennyi hiányzik. Három látható tételtől jelenik meg: az első szinteken egy új játékos szinte minden érméjét
elköltené vele.

Ha etetéshez vagy itatáshoz kevés a készlet, a gondozógomb egy kattintással megveszi a hiányzó egységeket is, a gombon
kiírt áron (`stockCost`), és azonnal fel is használja őket (`care` parancs, `buyMissing`).

## 6. Szemét és kukák

- A látogatók szemetelnek: tiszta parkban 90 látogatónként egy darab (`TRASH_VISITORS_PER_PIECE`), és ez a szám minden megvett területtel 1/7-ével nő (`AREA_VISITORS`), egy véletlen
  bekötött ösvénymezőre, a boltok 2 mezős körzetében kétszeres eséllyel. A kavicsos és a díszburkolat a húzások felét
  elnyeli.
- Minden földön fekvő darab 1,6-szorosára nyújtja a következőig eltelő időt (`TRASH_SLOWDOWN`), így a szemét
  logaritmikusan gyűlik (#38). A kukában lévő darab nem lassít. A takarítás és a szemetes mező eladása után a
  következő darab ideje a kisebb kupacból számolódik újra. Mérés (`src/sim/balance.test.ts`, „trash curve”, a
  referenciajátékos kitakarított parkja az utolsó munkamenet végén, darabok a földön): a 60. napi parkban 12 óra után
  átlagosan 6,2 (200 éjszaka átlaga; a 2. és a 3. magon 6,8 és 6,2, a három terület előtt 8,6–8,7, mert a nagyobb park több kukája többet elkap), 36 óra után 9,0. A területek előtti mérés szerint egy 12 perces munkamenet alatt 0, mert a 10 kuka elkapja őket (munkamenetenként 7, 12 óra alatt
  115 darabot); ugyanez a park kukák nélkül egy munkamenet alatt 3, 12 óra után 11; a 3. napi parkban 12 óra után 4.
- A darab a 3 mezőn belüli legközelebbi, nem teli kukába kerül (20 darab fér bele), különben a mezőre (legfeljebb 3
  darab mezőnként); ami teli mezőre esne, elvész (`src/game/trash.ts`).
- Takarítás kattintással: földről darabonként 1 XP, kukából 2 XP. A szemét a látogatókat csökkenti (4.2).
- A szemét nem jön, ha nincs látogató, vagy minden bekötött mező és kuka tele van.

## 7. Fejlődés

### 7.1 XP és szintek

- XP-forrás három van: gondozás, születés (a faj etetési XP-jének ötszöröse), takarítás. A gondozásé és a takarításé a
  helye fölött lebeg fel (`src/render/FloatingGains.tsx`), külön üzenet nincs róla.
- A szintlépéshez kellő XP = a referenciajátékos mért XP/aktív perce × a célidő
  (`src/game/progression.ts:xpToNext`, `src/data/xpTable.ts`, `src/data/balance.ts:targetMinutes`).
- Célidő: 1–9. szint `2 + szint` perc (3–11); 10–15. szint 30 perc; utána szintenként +1, a 30. szinttől 45 perc.
- A táblát a szimulátor méri (`pnpm simulate --calibrate`, lásd 11.), a balance tesztek őrzik.
- Szintlépéskor `50 + 25 × szint` érme (a most elhagyott szinttel számolva) és 3 prémium jár, és felugrik a szintlépés ablak a nyitásokkal.

### 7.2 Mit nyit a szint

Minden szint 2-től 60-ig nyit valamit (`src/data/unlocks.ts:unlocksAt`, a teszt őrzi); a 34. szint fölött háromszintenként egy
boltot, a többin egy díszt. Röviden:

| Szint | Nyílik |
| --- | --- |
| 1 | zebra; rét, szavanna; szikla, bokor; földút |
| 2–9 | szafari (7); szamár, alpaka, mosómedve, szarvas, kecske, róka, vaddisznó, farkas; sziklás, erdő; boltok sorban; díszek; kavics (5), kő (8); víztorony (6), élelmiszer-tároló (8) |
| 10–12 | vízidisznó, szurikáta, vörös panda; mocsár, sivatag; szobor; étterem |
| 13 | óriásteknős; Tenyészközpont; génteszthely |
| 14–20 | hiéna, krokodil, okapi, teve, rénszarvas, gepárd, hópárduc; díszburkolat (14); dzsungel és ajándékbolt (16); sarki és tó (18); pattogatott kukoricás (19); 2. bölcsődehely (14) |
| 21–34 | egy-egy nagy faj szintenként, a bölénytől az oroszlánig; bölcsődehelyek a 21., 24., 28. szinten; új bolt a 22., 25., 28., 31. és 34. szinten |
| 35 és 58 között | új faj a 36., 39., 42., 45., 48. és 51. szinten; új bolt a 37., 40., 43., 46., 49., 52., 55. és 58. szinten, a többi szinten egy-egy dísz |
| 20, 30, 40 | egy-egy megvehető terület (3.1) |
| 35, 45, 55 | egy-egy parkjellem-választás (7.8) |
| 59 és 60 | romos oszlopsor, vízimalom |
| 61+ | semmi |

### 7.3 Prémium

10-zel indul, szintenként +3, az első lépések végén +5, a heti célért 3, a saját célért 5. A 60. napra saját célok nélkül kb. 230 jön össze. Érmét, XP-t vagy új fajt nem
lehet venni belőle, és valódi pénzért sem kapható. **Mire költhető** (`src/data/premium.ts`, `SAFARI_REFILL`):

| Mire | Ár | Mit ad |
| --- | --- | --- |
| Üzemanyag a szafarin | 3 | +3 üzemanyag, utanként egyszer (7.7) |
| Választott állat a szafarin | 5 | a következő út a választott gén hordozójához vezet (7.7) |
| Gén irányítása | 3–6 (2 + a faj ritkasága) | egy hordozó szülő az adott párosításnál biztosan továbbadja a gént (8.2) |
| Azonnal kész | megkezdett óránként 2 | a futó párosítás, bölcsőde vagy génteszt rögtön véget ér, a 13. szinttől |

- **Miért csak a 13. szinttől siettethető:** korábban egy születés több szintet is ér, és a szintek prémiuma kifizetné a következőt.
- **A szintlépést nem gyorsítja:** ha a referenciajátékos minden prémiumát a legtöbb XP-t adó párosítás siettetésére költi, és közben saját célokat is teljesít, a 60. napra
  ugyanúgy a 64. szintre jut (egyszeri mérés, 1–3. mag). A 60 nap alatt kb. 3 000 helyett 3 200 kölyök születik.

### 7.4 Első lépések

- Egy új játék nyolc lépést kap (`src/data/firstSteps.ts:FIRST_STEPS`): kifutó, ösvény a bejáratig, pár, fű és víz, etetés
  és itatás, begyűjtés a főépületből, bolt, kölyök. A kártya mindig az első hiányzót mutatja.
- A teljesülés a játék állapotából számolódik, ezért a sorrend szabad (`src/game/firstSteps.ts:payFirstSteps`). Egy lépés
  egyszer fizet 50 érmét, az utolsó 5 prémiumot is; XP nem jár.
- Az ösvény bekötésekor az ösvénylerakás magától kikapcsol, mert a következő lépés a kifutóra kattintást kéri. Amíg a kölyökre várni kell, a kártya egy
  célt is mutat (`src/ui/firstSteps.ts:meanwhile`). A park első kölykét külön ablak ünnepli, a szintlépés előtt (`src/ui/celebration.ts`).
- Az „Elrejtem” gomb rákérdezés után végleg elrejti a listát, a még ki nem fizetett jutalommal együtt. A korábbi mentések lista nélkül
  töltődnek be.

### 7.5 Célok

- **Kezdő célok** (`src/data/goals.ts:OPENING_GOALS`), csak új játékban: második faj, első gondozási bónusz, első takarítás,
  első bolti begyűjtés, első dísz (a kuka nem számít), kölyök egy második fajból. Bármilyen sorrendben teljesülhetnek, a kártya az első olyat
  mutatja, amelyik most elvégezhető (`src/game/goals.ts:openingGoal`; a takarítás például csak akkor, ha van szemét), és mindegyik
  egyszer fizet 100 érmét (`GOAL_COINS`).
- **Cél mostanra**, ha nincs most elvégezhető kezdő cél: bónusz, bolti begyűjtés, simogatás, takarítás vagy kölyök, a parkhoz illő mennyiséggel. Ha
  negyedórányi belépő 100 érménél több, annyit fizet (`src/game/goals.ts:goalCoins`). Naponta legfeljebb három jön
  (`NOW_GOALS_PER_DAY`).
- **Cél a hétre**, az első lépések után: 3 prémium, hetente egyszer. Hétfőn jön új.
- **Saját cél:** egy faj vagy színváltozat, amely még sosem élt a parkban. 5 prémium, amikor megérkezik vagy megszületik.
- Egyik sem jár le, mind ingyen cserélhető (a haladás elvész), és XP egyikért sem jár. A nap és a hét UTC szerint vált.
- A célok a begyűjtött pénz kb. 3,3%-át adják hozzá, és 60 nap alatt 27 prémiumot, saját cél nélkül (mérés:
  `simulateDetailed(REFERENCE_PLAYER).goalRewards`, 1–3. mag).
- A korábbi mentések kezdő célok nélkül töltődnek be.

### 7.6 Állatkönyv

- Mind a 40 faj egy rácsban (`src/ui/AlbumPanel.tsx`), a könyv gombbal, az F billentyűvel vagy egy állat lapjáról nyílik. Amelyik
  faj még nem élt a parkban, az sziluett.
- Fajonként: valós tények a forrásukkal együtt tárolva (`src/i18n/facts.ts`), az első állat neve és napja, hány élt és hány született itt.
- Színváltozatonként: az első ilyen állat saját színű képe, neve és napja. Ami még nem volt, az sziluett a következő lépéssel
  (`src/game/album.ts:variantStep`): faj nyílása, vásárlás, génteszt, nem rokon hordozó, párosítás. Teszteletlen állat génjéről nem árul el semmit.
- Minden adat az élő és az eladott állatokból jön (`albumOf`), külön mentett adat nincs, ezért a régi parkoké is teljes.
- A park első ilyen színű állatánál ünneplő ablak nyílik (`src/ui/CelebrationDialog.tsx`), és a kész lapnál is.
- **Kész lap:** született itt kölyke, és minden színváltozata élt már a parkban (`src/game/album.ts:pageDone`). Jutalma az állat
  aranyszobra: a lapról ingyen letehető, 1×1-es, fajonként egy, bontáskor nem ad érmét, de újra letehető. Vonzerőt nem ad. Kattintásra a faj lapja nyílik.

### 7.7 Szafari

- A 7. szinttől a felső sáv terepjárójával vagy az S billentyűvel nyílik (`src/ui/SafariPanel.tsx`; a szabályok: `src/game/safari.ts`, a számok:
  `src/data/safari.ts`). Naponta egy út jön (UTC szerint), legfeljebb három gyűlik össze. A folyamatban lévő út a mentésben megvár.
- **Három régió:** Szavanna, Erdő és hegyvidék, Dzsungel és mocsár. Indulás előtt mindegyiknél látszik, melyik állat nyomait látták ott
  (`safariQuarry`): egy már megnyílt génes fajé, minden út után újra sorsolva (ahol kevés a megnyílt faj, ismétlődhet). Ahol a játékos még nem ismer fajt, oda nem indulhat (a dzsungelbe a krokodilig).
- **Az út:** 5×5 lefordított mező, a kocsi alul középről indul 10 üzemanyaggal, mindig a szomszéd mezőre (kattintás vagy nyilak). Az út 1, a nehéz
  terep 2 üzemanyag, és ez előre látszik. A mezők alatt: 6 nyom (nyíl az állat irányába), 3 érme (annyi, mint egy cél mostanra), 3 takarmány
  (20 darab egy használt fajtából, a készlet határáig), 3 defekt (2 üzemanyag), az állat, a többi üres. Az állat legalább 4 lépésre van a rajttól, ezt a panel az induláskor meg is mondja.
- Amit a játékos talál, azt rögtön megkapja, és akkor is megmarad, ha elfogy az üzemanyag. Utanként egyszer 3 prémiumért +3 üzemanyag vehető.
- **Mást keresek:** 5 prémiumért a játékos dönti el, melyik gén hordozójához vezessen az út (`safariChoices`). Csak olyan faj választható, amely már élt a parkban,
  így új fajt nem lehet vele venni. Az út a napi utakból megy, plusz utat nem lehet venni. Ha az állat elszökik, a prémium nem jár vissza.
- **A megtalált állat** ingyen beköltözik egy kifutóba, ahol van helye, a játékos választotta nemmel: felnőtt, senkinek nem rokona, és biztosan
  hordozza a gént (tesztelve). A fekete farkas génje domináns, ő rögtön fekete. Ha nincs hely, megvárja, amíg lesz, vagy elengedhető
  érméért: két cél érméje, de legalább az állat eladási ára (`safariCoins`).
- **Mérés** (`pnpm simulate-safari`, 4000 út, 20. szint): találomra bolyongva az utak 14%-a, a nyomokat követve 73%-a, a vett üzemanyaggal
  együtt 86%-a ér el az állathoz.
- **A pénz benne kevés:** a talált érme átlagosan a napi bevétel 0,7–1,9%-a, és ha a játékos minden megtalált állatot elenged, akkor is
  legfeljebb kb. 6% (a referenciajátékos 3., 7., 14. és 30. napján mérve, két cél érméjével számolva). Az igazi jutalom a génhordozó: 10 helyett 100% eséllyel. A referenciajátékos nem szafarizik.

### 7.8 Parkjellem

A 35., a 45. és az 55. szinten a játékos egyet választ három tartós tulajdonság közül (`src/data/traits.ts`, `pickTrait` parancs). Az első
választás ingyenes és nem jár le, a csere 12 órányi belépő ára (`TRAIT_SWAP_HOURS`). Közvetlenül egyik sem ad XP-t. A Célok panelről nyílik, és amíg van
nyitott választás, a célkártya fölött gomb is jelzi.

| Szint | Tulajdonság | Mit ad | Alapból |
| --- | --- | --- | --- |
| 35 | Éjszakai park | a főépület 3 órával tovább gyűjt | lásd 4.2 |
| 35 | Családi park | a kölykök vonzereje ×2 | ×1,5 |
| 35 | Gondos park | a gondozási bónusz ×1,3 | ×1,2 |
| 45 | Kutatópark | a génteszt az ár 10%-a, 30 perc | 20%, 1 óra |
| 45 | Színes park | a színváltozatok vonzereje ×2,5 | ×2 |
| 45 | Felfedező park | a szafari 12 üzemanyaggal indul | 10 |
| 55 | Vásári park | a boltok legfeljebb 18 órányit gyűjtenek, egész ciklusokban (16–18 óra) | 12 óra |
| 55 | Díszpark | a díszek vonzereje +25% | |
| 55 | Tájpark | a tájelem melletti kifutó +30% | +10% |

- Az érvényes számokat egy helyen a `src/game/traits.ts:parkRules` adja, a súgó és a panelek is ezt olvassák.
- Választáskor az addigi belépő a régi szabállyal rögzül (`settleAdmissions`). Ha a boltok ideje változik, a várakozó bevételük is befolyik.
- **Mérés** (referenciajátékos, napi három belépés, a 60 nap utolsó 10 napjának bevétele a tulajdonság nélkülihez képest, 1–3. mag): Éjszakai +8–11%,
  Családi +7–10%, Gondos +5–7%. A szint legfeljebb eggyel változik, a boltok aránya 23–25%.
- Egy kész park (1. mag, 60. nap) 24 órás távollét után: Éjszakai +22%, Vásári +20%. Aki 12 óránál sűrűbben jön, annak a Vásári park nem ad semmit. Ilyen
  ritka belépésnél a boltok aránya eleve 40%, a Vásári parkkal 50%; a 20–35%-os cél a napi háromszor belépő referenciajátékosra szól.
- A Gondos park eredetileg 10 órára nyújtotta volna a bónuszt, de az csak 1–3%-ot ért, mert a főépület 5–7,5 óra alatt megtelik.

## 8. Tenyésztés

### 8.1 Párosítás és születés

- **Fizetős párosítás** egy felnőtt hím és nőstény között (`src/game/commands.ts:startPairing`): díja a faj árának
  ötöde, ideje ritkaságtól függően 1/2/3/4 óra, esélye 0,9/0,8/0,65/0,5, szorozva a rokonsági tényezővel
  (`max(0, 1 − 2 × rokonsági együttható)`: szülő és kölyök vagy testvérek fele, féltestvérek háromnegyede). A
  párosítás idejére egy hely foglalt a kölyöknek. Sikertelenség után mindkét állat 2 órát pihen.
- **Az első kölyök biztos:** amíg a parkban nem született kölyök, a párosítás mindig sikerül, és 10 percig tart
  (`FIRST_PAIRING_MS`), ha közben másik nem fut.
- **Magától születés:** ha egy kifutóban van szabad felnőtt hím és nőstény és szabad hely, átlagosan 24/48/96 óránként
  (ritkaság szerint, exponenciális várakozással) születik kölyök, díj nélkül; a 4-es ritkaságú fajok magától nem
  szaporodnak (`src/game/time.ts:spontaneousBirth`, `BREEDING.spontaneousMeanMs`).
- Születésenként egy kölyök, 50% eséllyel hím; a kölyök 12/24/36/48 óra alatt nő fel (`growMs`), addig kisebb
  (0,55-ös méret) és ×1,5 vonzerőt ér, de nem párosítható.
- A rokonság a teljes családfán számol, a törzskönyvben lévő eladott ősökkel együtt (`src/game/family.ts:kinship`).

### 8.2 Színváltozatok (gének)

- 21 gén 17 fajban (`src/data/genes.ts:ALL_GENES`); mind élő, mindhez van textúra (`src/render/variants.ts`). Csak a
  fekete farkas domináns, a többi recesszív.
- A vett állat génenként 10% eséllyel egy példányt hordoz, két példányt soha; recesszív változat csak két hordozó
  utódjaként jelenhet meg. Öröklés: Mendel szerint, génenként szülőnként egy példány (`inheritGenes`).
- **Gén irányítása:** prémiumért (7.3) az egyik szülő egy párosításnál biztosan továbbadja a kiválasztott génjét. Két hordozónál így 25 helyett 50% a színes kölyök
  esélye, egy hordozó és egy génmentes állat minden kölyke hordozó lesz. Csak tesztelt, egy példányt hordozó állatnál választható (`steerableGenes`), így nem árul el
  semmit egy teszteletlenről. Ha nem születik kölyök, a prémium visszajár. Párosításonként egy gén irányítható.
- A látható változat (domináns egy példánnyal, recesszív kettővel) más textúrát kap, ×2 vonzerőt
  ér (`src/data/balance.ts:BREEDING`). Az eladási ára a faj rendes ára, mert olcsó párosítás mellett különben pénzt lehetne vele gyártani
  (`src/game/genetics.test.ts`: egy kölyök átlagosan mindig többe kerül, mint amennyiért elmegy).

### 8.3 Génteszt

A génteszt 1 óra alatt megmutatja egy állat minden génjének állapotát (látszik, hordozó, nincs); díja az ár 20%-a,
a centrum génteszthelye kell hozzá (`startGeneTest`); amíg nincs ilyen hely, a gomb azt írja, hogy előbb azt kell megvenni. A gének a mentésben mindig ott vannak, a teszt csak a
kijelzést nyitja; a látható változat teszt nélkül is látszik.

### 8.4 Tenyészközpont

| Hely | Szint | Ár |
| --- | --- | --- |
| bölcsőde | 13 | 0 (az épülettel jár) |
| génteszt | 13 | 30 000 |
| bölcsőde | 14 | 2 000 |
| bölcsőde | 21 | 15 000 |
| bölcsőde | 24 | 25 000 |
| bölcsőde | 28 | 40 000 |

- A helyek fajtánként, a saját sorrendjükben vehetők, a két fajta nem vár egymásra
  (`src/data/centre.ts:nextCentreSlot`). A génteszthely szintje a legkorábbi génes faj szintje, de legalább a
  centrumé (`GENE_TEST_LEVEL`).
- **Bölcsőde:** a kölyök 1/2/3/4 óra alatt felnő a 12–48 helyett, a díj az ár 10%-a (`startNursery`). A kölyök közben a
  kifutó létszámában marad, de nem látszik és nem adható el.
- A centrum eladása 1 200 érmét ad, a megvett helyek elvesznek.

## 9. Idő és távollét

- Minden időbélyeg alapú: a mérők, a boltok és a belépő számolás nélkül „utolérik” a zárt órákat. A véletlen
  események (születés, párosítás vége, centrum feladat vége, szemét) a mentett véletlenszám-állapotból, időrendben
  dolgozódnak fel (`src/game/time.ts:advanceTime`); az eredmény nem függ attól, milyen gyakran fut. A gondozási
  bónusz lejárata (5.3) ugyanebben a sorban, időrendben következik.
- A játék nyitva 5 másodpercenként és minden parancs előtt és után lép (`src/App.tsx:TICK_MS`). Rejtett lapon nem lép,
  visszatéréskor egyszerre pótolja az időt.
- **„Míg távol voltál” kártya** (`src/ui/AwayCard.tsx`): ha a játékost legalább egy órája nem látta a játék (`playedAt` a mentésben,
  `src/game/away.ts`; bezárt játék, rejtett lap és alvó gép egyaránt), egy ablak mutatja a váró érméket „Begyűjtöm” gombbal, az új
  kölyköket, a bölcsődében felnőtt és a tesztelt állatokat (kattintásra a lapjuk nyílik), és azt a gondozást, amelyre a legtöbb kifutó vár
  (kattintásra a végighúzó eszköze lesz kiválasztva). Ezekről ilyenkor nem jön értesítés, a sikertelen párosításról igen. Az első lépések
  közben (7.4) nincs kártya.
- Távollétre plafonok: belépő a szint szerinti 1,1–4,7 óra, boltok 12 óra, szemét a telítettségig (a lassulás miatt
  ez hónapokig tart, 6. fejezet); a születéseknek és párosításoknak nincs plafonja.

## 10. A felület

### 10.1 Képernyő

- **Felső sáv** (`src/ui/Hud.tsx`): balra a használt készletek (kattintásra a Készlet panel arra a tételre; piros „!” jelzi, ha a készlet egy félig ürült
  mérőkkel számolt etetési vagy itatási körre sem elég az azt fogyasztó állatoknak, `lowStock`), középen
  a szint körgyűrűvel (kattintásra „{szint}. szint, {xp} / {kell} XP”), jobbra a vonzerő szív ikonnal (kattintásra
  „Vonzerő …, … látogató/óra, szemét −…%”), az érme és a prémium.
- **Bal oldali gombsor:** Építés, Bontás, Áthelyezés, Készlet, Beállítások.
- **Jobb oldali panel**, egyszerre egy: Építés, Kifutó, Állat, Bolt, Tenyészközpont, Készlet, Célok, Állatkönyv, Szafari, Beállítások, Súgó.
- **Első lépések kártya** a bal oldalon egy új játékban (7.4): a következő lépés, a módja és a jutalma. A hozzá tartozó
  gombot sárga keret emeli ki (`src/ui/firstSteps.ts:pointsOf`), a pályán nyíl mutat a helyre (`src/render/FirstStepMarker.tsx`).
- **Cél-kártya** ugyanott, az első lépések után: a mostani cél, a haladás és a jutalom (7.5). Kattintásra a Célok panel nyílik.
  Amíg a körmenü nyitva van, a kártya nem látszik.
- **Fotómód** (`src/ui/PhotoBar.tsx`, `src/render/photo.ts`): a felső sáv fényképezőgépe vagy a P billentyű. Eltűnik a felület és a pályáról minden
  jel (érme, piros jelek, buborékok), a kattintás nem csinál semmit, a nézet csak húzható és kétszer olyan közel mehet (`PHOTO_ZOOM`). A fény választható:
  mostani, nappal, naplemente vagy este. A szóköz vagy a gomb PNG képet ment a letöltések közé, a rajzolás felbontásában. Az Esc vagy a P kilép, és
  visszaáll a korábbi nézet. A játék közben megy tovább, a felugró ablakok megvárják a végét.
- **Végighúzás-eszközök** alul középen (`src/ui/SweepBar.tsx`), amint van állat a parkban: etetés, itatás, ápolás, simogatás,
  begyűjtés és takarítás (10.3). Építési módban és nyitott körmenünél nem látszanak.
- **Alsó módsáv** lerakás, áthelyezés, bontás közben, súgóval, boltnál és dísznél „Forgatás”, mindig „Kész” gombbal. Bontáskor a pirossal kiemelt dolog
  nevét, az eladásért járó érmét vagy a tiltás okát írja ki, és azt, hány kifutó, bolt és dísz maradna út nélkül
  (`src/ui/BuildMenu.tsx:demolishBarText`).
- **Értesítések** felül középen, 3 másodpercig (az eladásé 8 másodpercig, „Visszavonás” gombbal, 3.4); **szintlépés ablak** a jutalommal és a „Megnyílt” rácsával;
  visszatéréskor a **„Míg távol voltál” kártya** (9.).
- **„Számítógépen a legjobb” kártya** (`src/ui/TouchNotice.tsx`): telefonon és tableten, vagyis ahol az ujj a fő mutatóeszköz, böngészőnként egyszer.
  A játék címe kimásolható róla.

### 10.2 Panelek

- **Építés:** hat fül (Kifutók, Állatok, Boltok, Különleges, Díszek, Ösvény), képes kártyák méret-, ár- és
  szintjelzéssel; a Díszek fül témánként csoportosít (`DECOR_THEMES`), a díszek képe a játékbeli modell (`pnpm import-portraits decor`); az Állatok fül csak katalógus (állatot a kifutóban lehet venni), a Boltok fül tetején a boltok
  által foglalt és a szinten lehetséges mezők száma áll (3.3), és az a bolt, amelyik már nem fér bele, az okával együtt letiltva látszik (`shopFits`). A kifutók kártyáján kis képek mutatják, mely fajok vannak ott otthon (a még zároltak
  szürkén). Részletek egérrel fölé állva
  vagy billentyűfókusszal (`src/ui/valueInfo.ts:buildInfo`). A pénzhiány a menüben nem látszik, csak lerakáskor.
- **Kifutó:** a neve mellett a lakói („Rét, rókák”, az üzenetekben és az áthelyezésnél is, `src/ui/habitatName.ts`), vonzerő bontásban (futó gondozási bónusznál a hátralévő idővel), négy mérő 5 fokú skálán (a fok a
  telítettség felfelé kerekítve, `src/game/meters.ts:meterStep`; a 0–2. fok, azaz 40% és alatta, piros; az 5. fok csak addig
  látszik, amíg még nem lehet gondozni) és négy gondozógomb (az etetés és itatás adagjával, vagy azzal, hogy hány perc
  múlva lehet gondozni), állatlista csillag-, kölyök-, hordozó-, bölcsőde- és párosításjelzéssel, a 8. szinttől berendezés (szív jelöli a faj kedvencét), állatvásárlás
  (hím/nőstény; elöl az itt otthon lévő, megnyílt fajok, a később megnyílók egy gomb mögött, `speciesOffer`), kifutó eladása. A gondozógomb ugyanaz, mint a pálya körmenüjében (`src/ui/CareButton.tsx`).
- **Fajkártya** (a kifutóban és az Állatok fülön): kép, élőhely, ár vagy szint, három adat ikonnal (vonzerő, étel, víz: mennyi idő alatt ürül ki a
  mérő, és mennyi tölti fel), a többi a „Részletek” alatt (`src/ui/valueInfo.ts:animalFigures`, `animalDetails`).
- **Állat:** csillag, név (szerkeszthető), nem, kor, majd elöl a teendők, utánuk az olvasnivaló, legalul az eladás: párosítás (partnerenként díj,
  esély, idő, rokonsági címke, két tesztelt állatnál a kölyök színváltozatainak esélye), bölcsőde, gének (génes fajoknál), áthelyezés (a célt a pályán kiemeli), élettörténet (érkezés vagy születés, az első kölyök, a színváltozat, `lifeStory`), jellem, család (az eladottak szürkén, a testvérek és a kölykök közül „+N eladott” gomb mögött), eladás
  (figyelmeztet, ha nem marad pár).
- **Bolt:** az óránkénti bevétel, egy adag értéke és ideje, mikor jön a következő adag és mikor telik meg, begyűjtés (ha van
  mit), eladás. Bekötetlen boltnál az, hogy ösvény kell hozzá (`src/ui/ShopPanel.tsx`, `src/ui/shopInfo.ts`).
- **Tenyészközpont:** a helyek és a bennük lévő állat hátralévő ideje (a név a lapját nyitja), szabad helynél a beküldhető állatok (egy kattintás beküldi), fajtánként
  egy „Új hely” gomb, a „Tenyésztés” lista, eladás. A bölcsődéhez csak az a kölyök kerül fel, amelyik ott hamarabb nő fel, a génteszthez elöl az, amelyik egy tesztelt
  szülőtől színváltozatot örökölhetett. A „Tenyésztés” kifutónként a legjobb szabad párt mutatja, elöl a színváltozat esélyével; a párosítás az állat lapján indul,
  ahonnan a „Vissza” ide hoz (`src/ui/centreInfo.ts`).
- **Készlet:** tételenként mennyiség / kapacitás, sáv, +10, +50, +200 és „Tele”, a gombon a kedvezménnyel és az árral; fölül „Mindent tele”.
- **Célok:** a mostani, a heti és a saját cél, a csere, és a választható fajok és színváltozatok.
- **Beállítások:** súgó, majd négy csoport; ami be- vagy kikapcsolható, az csúszkás kapcsoló (`src/ui/Switch.tsx`). **Hang:** a parkzaj és a hatások hangereje, némítás (10.4). **Megjelenés:** szövegméret és kevesebb mozgás (10.5), napszakok,
  évszakok, képminőség (11.). **Fiók és mentés** (`src/ui/SavesSection.tsx`): fiók (12.1), mentés exportálása és importálása (megerősítéssel), korábbi mentések összecsukva
  és új játék (12.). **A játékról:** telepítés (12.2), készítők.
- **Súgó** (H, vagy a Beállítások első gombja; `src/ui/HelpPanel.tsx`): hat rövid téma: gondozás, pénz és látogatók, tenyésztés és gének, szafari, prémium, billentyűk.
  A számokat a játék saját állandóiból veszi (`src/ui/help.ts:helpLines`), a billentyűk listáját teszt veti össze a valódi gyorsbillentyűkkel.

Minden letiltott gomb lapos és halvány hátterű, de a szövege teljes erősségű. Alatta ott az ok, ugyanabból a próbafuttatásból, amit a parancs is használ
(`src/ui/command.ts:blockedReason`). A zárolt dolognál az ok a szint („14. szinten nyílik meg”).

**Ablakok:** a teljes oldalt takaró ablakokból egyszerre egy látszik, a többi sorban vár (`src/ui/dialogs.ts:ORDER`). A Tab az ablakban marad, bezárás után a
fókusz visszatér oda, ahol volt. Amíg ablak van nyitva, az üzenetek várnak, és az idejük csak utána indul (`src/ui/Toasts.tsx`).

### 10.3 Irányítás

- **Kattintás** a pályán: a főépület begyűjt, a bolt is, ha van mit, különben panelt nyit, kifutó vagy centrum panelt nyit, szemetes ösvény takarít,
  nem üres kuka ürít; minden más bezárja a panelt.
- **Gondozás a pályán** (`src/render/CareBubbles.tsx`): ha egy állattal rendelkező kifutó valamelyik mérője a 0–2.
  fokon van, a kifutó közepe fölött buborék jelenik meg a legalacsonyabb fokú mérő ikonjával (egyenlőségnél a
  `CARE_TYPES` sorrendje dönt, `src/ui/careBubble.ts:careBubbleOf`); futó gondozási bónusznál kis csillag van rajta.
  Ikonja a 6 legsürgősebbnek van (`MAX_ICON_BUBBLES`), a többi csak fehér pont, ugyanúgy kattintható; közelről nézve mindegyiknek
  van ikonja, kizoomolva pedig kisebbek (`bubbleZoom`). Buborék csak alap módban látszik, építés közben nem. A buborékra kattintva körmenü nyílik a kifutó négy
  gondozásával (ikon, a mérő 5 fokú skálája, az etetés és itatás adagja vagy a várakozás ideje); a kattintás a pályát nem éri el, így panelt
  sem nyit és nem zár be. Amíg a körmenü nyitva van, a többi buborék eltűnik, a menü pedig a képernyő szabad részén
  marad akkor is, ha a kifutó a felső sáv alatt vagy a szélen van (`src/render/ringMenu.ts:ringCentre`). A felső sáv alá
  eső buborék is lejjebb csúszik (`bubbleCentre`). A körmenü gondozás után nyitva marad, akkor is, ha közben a buborék eltűnik. Bezárja az
  Escape, a kattintás a pályára (talajra, objektumra vagy a semmibe), bármely panel megnyitása, az építési mód és a
  kifutó megszűnése. A buborék és a körmenü a panelek és a szintlépés ablak alatt marad (`MAP_LABEL_Z_RANGE`).
- **Kattintás egy látogatóra** (csak alap módban): megáll, és 5 másodpercig egy mondat látszik fölötte valamiről, ami tényleg ott van: a nézett
  állatról név szerint (jellem, kölyök, színváltozat, gondozási bónusz), boltról, díszről, vagy arról, ami a közelben hiányzik
  (`src/render/visitorInterest.ts:visitorLines`). Ha a kattintás alatt olyasmi van, ami magától is tesz valamit (bolt, kifutó, szemét), azé a kattintás.
- **Végighúzás** (`src/ui/sweep.ts`): egy eszközt kiválasztva (gombbal vagy az 1–5 billentyűvel) a bal húzás mindenre
  lefuttatja, amin áthalad, a kattintás pedig arra, ami az egér alatt van. A nézetet ilyenkor a jobb húzás vagy két ujj
  mozgatja. Gondozásnál minden kifutó fölött buborék áll, ahol az a gondozás elvégezhető. Amit nem kell, azt szó nélkül
  átugorja. Ha kevés a készlet, tételenként és húzásonként egyszer szól, és nem vásárol. Az eszközt az Escape, a jobb kattintás vagy
  ugyanaz a gomb teszi el.
- **Lerakás:** a szellemkép zöld, vagy piros egy fehér X-szel; az okot az alsó módsáv írja ki. Kifutó, bolt,
  centrum, tároló egyszer rakódik le; dísz és ösvény után a mód marad. Ösvény: kattintás a kezdő- és a végpontra
  (árral), vagy húzás; érintésen koppintásonként egy mező. Boltnál, dísznél, centrumnál és tárolónál a szellemkép a modellt is mutatja.
- **Forgatás** (R vagy a módsáv gombja): bolt és dísz 90 fokonként fordul. Lerakáskor a következő darab is úgy áll, áthelyezéskor a
  kijelölt tárgy a helyén azonnal elfordul. Csak a kinézetet érinti (`turn` a mentésben); a lámpa és a kuka a mező sarkában marad.
- **Kamera:** rögzített izometrikus nézet (45°, 35°), forgatás nincs; mozgatás bal húzással vagy nyilakkal,
  nagyítás görgővel vagy csippentéssel; a jobb kattintás kilép a módból; Escape sorban bezár (szintdoboz,
  körmenü, mód, panel), egyszerre csak egyet.
- Nincs kötött bemutató (az első lépéseket a 7.4 írja le). A betűs gyorsbillentyűk listája: `src/ui/shortcuts.ts`.

### 10.4 Hang

- **Parkzaj:** halk állatkerti alapzaj: madarak, látogatók, gyerekek, néha egy távoli majom és oroszlán, 64 másodpercenként ismétlődik.
- **Hatások:** gomb, érme, etetés, itatás, ápolás, takarítás, lerakás, cél, szintlépés, hiba (`src/sound/sounds.ts:cueOf`). A simogatás az
  adott faj hangja, a születés ugyanaz magasabban (`src/sound/voices.ts`); akinek nincs saját felvétele, rokon vagy hasonló állatét kapja.
- Ami egyszerre történik, abból csak a legfontosabb szól, és ugyanaz a hang rövid időn belül nem indul újra (`sameSoundGapMs`).
- Külön hangerő a kettőnek és némítás (M) a Beállításokban; a böngészőben tárolódik, nem a mentésben (`src/sound/settings.ts`).
- Az első kattintásig vagy billentyűig csend van, mert a böngésző nem enged hangot. Rejtett lapon és némítva a hang áll (`src/sound/player.ts`).
- A hangok forrása és licence: `public/sounds/LICENSES.md`; előállításuk: `pnpm import-sounds`.

### 10.5 Hozzáférhetőség

- **Szövegméret:** normál, nagy (115%), nagyobb (130%). Az egész felület vele nő, mert minden mérete `rem`-ben van (`src/store/viewSettings.ts:TEXT_SIZES`).
- **Kevesebb mozgás:** magától az operációs rendszer beállítását követi, a kapcsoló felülírja. Bekapcsolva a felület animációi elmaradnak
  (a `motion-reduce` változat, `src/index.css`), a pályán a látogatók és az állatok egy helyben állnak, a víz, az érmék és a jelek nem mozognak
  (`motionTime`), és a kamera nem csúszik tovább. Az állatok helyben esznek, ha etetik vagy itatják őket. A játékra nem hat.
- **Nem csak a szín jelez:** az értesítésen pipa vagy felkiáltójel, az alacsony mérőn és a fogyó üzemanyagon felkiáltójel áll, a piros szellemképen, a piros
  ösvénymezőn és a bontásra kijelölt dolgon fehér X (`src/ui/Sign.tsx`, `src/render/CrossMark.tsx`).
- Mindkét beállítást a böngésző jegyzi meg, nem a mentés. Teljes billentyűzetes játék még nincs: a pályán építeni csak egérrel vagy érintéssel lehet.

## 11. A 3D jelenet

- Füves telek, a kifutók saját színű talajjal, kerítéssel és típusukhoz illő kellékekkel (`src/render/habitatProps.ts`);
  mocsár és sarki kifutónál vízcsík.
- Az állatok rigelt modellek három animációval (állás, járás, evés), a kerítésen belül véletlen pontokra sétálnak;
  fajonként másképp mozognak (vérmérséklet-profilok: `src/render/temper.ts`, saját klipcsomagok: `CLIP_SETS`), a csordában élő
  fajok gyakran egymás mellé, a magányosak egymástól távol állnak meg (`src/render/behaviour.ts:companyOf`);
  a kölyök kisebb, a bölcsődében lévő nem látszik; a színváltozat saját textúrát kap. Gondozásra reagálnak: evés, ugrás szívecskékkel, csillogás.
- **Apró mozgások** a klipeken felül (`src/render/fidget.ts`, a csontokat a `src/render/limbs.ts` forgatja): a farok időnként meglendül,
  simogatás után 3 másodpercig csóvál, a fül megrebben (15 fajnál van fülcsont), álló helyzetben a fej körbenéz. Az izgága állat farka gyakrabban, az
  álmosé ritkábban mozog, a kíváncsi többet nézelődik, az álmos lehajtott fejjel áll. Az alpakának nincs farokcsontja.
- A tájkép, az erdő, a nézet határa és az árnyék kiterjedése a megvett területeket követi (`sceneryLayout`, `forestLayout`, `panBounds`,
  `DayLight.tsx`); az erdő többi része vételkor nem változik.
- **Etetőtálca** (`src/render/foodPile.ts`, `src/render/FoodPiles.tsx`): minden lakott kifutóban a faj étele van egy fatálcán, a kamera felőli
  oldalon, a vízcsíktól távol. Fű és gabona halomban, hús, hal és gyümölcs darabonként. Az étel az etetési mérő ötfokú skáláját követi
  (`meterStep`), üres mérőnél csak a tálca marad. Etetés után minden állat a tálcához megy, és körülötte eszik. Amíg van étel, magától is visszajár:
  a falánk két megállás után átlagosan egyszer, a többi ritkán (`BEHAVIOURS`, `snack`). Itatáskor ott isznak, ahol éppen állnak.
  Csak látvány: a mérőre, a készletre és a mentésre nem hat, és a kattintás átmegy rajta a kifutóra.
- A kölyök többnyire az anyja mellé megy, ha az nincs a kifutóban, akkor az apja mellé, és rövidebbeket pihen, hogy ne maradjon le.
- Minden állatnak van egy jelleme a nyolcból (`src/game/personality.ts`): álmos, izgága, kíváncsi, barátkozós, magányos, falánk, félénk,
  bújós. Az azonosítójából és a születése idejéből jön, nem mentett adat, nem öröklődik. A mozgásán látszik (`src/render/behaviour.ts:BEHAVIOURS`),
  a bevételre nem hat. Az állatlap és az érkezéséről szóló üzenet írja ki.
- Látogatók: az alakok száma logaritmikusan követi a látogató/óra értéket (`src/render/wander.ts:visitorFigureCount`), legfeljebb 60 alak 8000
  látogató/óránál, így a park növekedése végig látszik. A bekötött ösvényeken sétálnak. Lakott kifutó mellett gyakran
  megállnak 3–8 másodpercre, és a legközelebbi állatot követik a tekintetükkel; ritkábban boltnál és 2×2-es vagy nagyobb dísznél is.
  Néha 3 másodpercre ikon jelenik meg fölöttük, egyszerre legfeljebb 4 (`src/render/visitorChat.ts`): szív a nézett állatnak
  (kölyöknél, színváltozatnál és gondozási bónusznál gyakrabban), kuka, ha szemét van mellettük, étel, ha 6 mezőn belül nincs ételes vagy
  italos bolt, pad, ha 4 mezőn belül nincs pad. Hiányt jelző ikon legfeljebb 8 másodpercenként jön, és csak olyanról, amit a játékos már
  építhet. Mindez csak látvány: a bevételre, az XP-re és a mentésre nem hat.
- Szemét kupacokban az ösvényen, a teli kuka fölött piros jel.
- **Képminőség** (`src/render/quality.ts`): a Beállításokban automatikus, magas, közepes vagy alacsony, a böngésző jegyzi meg. A közepes
  kisebb felbontású, és az állatoknak nincs árnyéka; az alacsony még kisebb felbontású, és a többi árnyék ritkábban frissül (`QUALITIES`). Az automatikus
  magas szinten indul, és egy szinttel lejjebb lép, ha a kép 12 másodpercig 28 képkocka/mp alatt van; feljebb csak új betöltéskor kerül. A fotó mód mindig magas.
- **Egyszerűbb állatformák** (`src/render/simplified.ts`): távolról és az árnyékukhoz az állatok kb. 3000 helyett 1200 háromszögből állnak.
  A játék betöltéskor számolja ki őket, a textúrát is figyelve, hogy a csíkok és a foltok épek maradjanak.
- **Napszakok** (`src/render/dayTime.ts`): a parkban 24 perc egy nap: 15 perc nappal, 3 perc naplemente, 4 perc este, 2 perc hajnal, folyamatos
  átmenettel. Az órát követi, nem mentett adat. A fény és a köd színe és ereje változik, az árnyék iránya nem. Az este világosabb a valódinál, hogy
  minden látszódjon. Sötétben fénylik a lámpás, a tábortűz, a boltok lámpái (italos, pizzéria, könyvesbolt), a főépület (az ajtaja, a nagyobbaknál a lámpásai és az átjárója is) és a bejárat
  (`src/render/lampSpots.ts`). Ezek festett fények, nem fényforrások. A Beállítások „Mindig nappal” kapcsolója kikapcsolja, a böngésző jegyzi meg.
  Csak látvány: a játékra nem hat.
- **Évszakok** (`src/render/season.ts`): a park körüli erdő és rét a gép naptárát követi: márciustól virágos tavasz, júniustól nyár, szeptembertől
  sárga és vörös lombok, decembertől hó. A telek füve és a kifutók nem változnak. A Beállítások „Mindig nyár” kapcsolója kikapcsolja, a böngésző
  jegyzi meg. Csak látvány: a játékra nem hat.
- **A park születésnapja** (`src/game/birthday.ts`): a nyitás napján minden évben egy kártya jön a park számaival és egy ingyen tortával, rajta az év
  számával. Nem lehet lekésni: ha a játékos csak hetekkel később nézi meg a parkot, akkor kapja meg. Évente egy torta állhat a parkban; amelyik nincs lerakva,
  az az állatkönyv első oldaláról bármikor letehető. A torta nem hoz sem érmét, sem vonzerőt.
- Erdő a telek körül, bekötőút és parkoló az alakokkal arányosan telő 16 hellyel, köd.
- **Betöltés** (`index.html`, `src/ui/LoadingScreen.tsx`, `src/ui/loading.ts`): amíg a játék elindul, a park állatai sétálnak egy elúszó táj
  előtt; a kép már a játék programja előtt megjelenik. A csík az időt követi: annyi idő alatt ér végig, amennyi alatt a játék ebben a böngészőben
  legutóbb betöltött, lassabb kapcsolatnál a megérkezett fájlok aránya lassítja. „Kevesebb mozgás” mellett a kép áll, a csík halad.
- **Név és logó:** a játék neve WildNest (`game.name`, `src/i18n/hu.ts`). A logó, az ikon és a megosztókép a `public/brand` mappában van
  (`pnpm import-brand`), a megosztott link címe a `vite.config.ts` `SITE` állandója.
- **Fájlok:** az állatmodellek és a kellékek tömörítve vannak (`tools/models/glbFile.ts`). A böngésző minden fájlt egy évig megtart
  (`public/_headers`), mert a játék a tartalmuk ujjlenyomatával kéri őket (`src/assetUrl.ts`): ami változik, az új címet kap.
- Teljesítmény: példányosítás (ösvény, kerítés, kellékek, erdő, szemét, látogatók), egy árnyékot vető fény,
  legfeljebb 2-es pixelsűrűség, a képen kívüli vagy kicsiben látszó állatok animációja ritkábban frissül. A laptopon
  a 30. szintű park (185 állat) 48 fps-t ad, a teli (316 állat) 38-at (`docs/perf/2026-12-animals-and-visuals.md`).

## 12. Mentés

- Egyetlen JSON a böngésző IndexedDB-jében (`zoo-save`), 1 másodperces késleltetéssel és a lap elrejtésekor mentve
  (`src/store/gameStore.ts`, `src/save/storage.ts`).
- Ha az írás nem sikerül, 5 másodpercenként újrapróbálja (`createDebouncedSaver`), és amíg nem megy, a felső sáv alatt
  figyelmeztetés áll letöltő gombbal (`src/ui/SaveFailedBar.tsx`).
- Egyszerre egy lapon fut (Web Lock); a második lap figyelmeztet.
- Betöltéskor a zod séma ellenőriz (`src/save/schema.ts`, ismeretlen mező hiba). Olvashatatlan mentésnél nem indul
  játék és semmi nem íródik felül: a helyreállító képernyő (`src/ui/RecoveryScreen.tsx`) újrapróbálást, letöltést és új
  játékot kínál. Új játéknál a régi mentés előbb félrekerül (`save-corrupt-<idő>`, `startOver`), és a Beállításokból
  letölthető, illetve ha a játék már el tudja olvasni, visszatölthető.
- **Verziók:** a mentés verziója `SAVE_VERSION` (most 2), és minden változással nő, ami egy mentésben lehet, új faj vagy dísz esetén is. A régebbi
  mentést a játék lépésenként írja át (`src/save/migrate.ts`), és az első írás előtt az eredetit elteszi. Az újabb verziójú mentést nem veszi
  hibásnak: a „Frissítsd az oldalt” képernyő jön (`NewerSaveScreen`), új játék nélkül. Verziónként egy befagyasztott mentést és a mentés
  alakját teszt őrzi, a teendők a `src/save/versions/README.md`-ben vannak.
- Érvénytelen számot (NaN, végtelen) a játék nem ír ki az utolsó jó mentés fölé (`saveGame`), a sikertelen írás figyelmeztetése jelenik meg.
- Ha a játék nem tud elindulni (20 másodperc után is), vagy a megjelenítés hibába fut, a hibaképernyő
  (`src/ui/ErrorScreen.tsx`) újratöltést, mentésletöltést és másolható hibajelentést ad: verzió, idő, böngésző,
  videokártya és a hiba, a mentés tartalma nélkül. WebGL 2 nélkül a játék el sem indul, ugyanez a képernyő mondja meg, mit lehet tenni.
- **Másolatok** (`src/save/copies.ts`): minden nap első mentése előtt az addigi mentésről napi másolat készül, a három
  legfrissebb marad meg. Verzióváltáskor az átírás előtti mentés is megmarad, a két legutóbbi. Import és visszatöltés előtt a futó játékról is készül egy, ebből csak a legutóbbi marad. Új játék
  előtt szintén, ebből a három legutóbbi marad (`copyBefore`). Ha a másolat nem sikerül, a csere elmarad (`src/replacePark.ts`).
  Bármi hozta az új parkot (import, új játék, szinkron), a régire mutató dolgok lekerülnek a képernyőről: a térképes mód a felvett elemmel, a kifutó panelje, az eladás visszavonása, a sorban álló ünneplések (`onParkReplaced`). A Beállítások „Korábbi mentések” része mindet mutatja a félretettekkel együtt. A betöltés kérdése abban a sorban jelenik meg, ahol kérték (`src/ui/Question.tsx`).
- A 2. szinttől a játék oldalmegnyitásonként egyszer megkéri a böngészőt, hogy helyhiány miatt se törölje a mentést
  (`src/save/keepStorage.ts`).
- Export és import a Beállításokban. Ugyanott új játék is kezdhető, kétszeri megerősítéssel; a régi állatkert a „Korábbi mentések” közül visszatölthető.

### 12.1 Fiók és szinkron

- Belépni Google-fiókkal lehet, a Beállításokban vagy az egyszer megjelenő ajánlaton (`src/ui/AccountOffer.tsx`), amely az első lépések után, a következő
  megnyitáskor jön. Fiók nélkül minden ugyanúgy megy. A szerver a Google belső azonosítóján kívül semmit nem tárol a játékosról (`server`, `docs/deploy.md`).
- Fiókonként egy park van a szerveren. Minden feltöltés eggyel növeli a sorszámát (`rev`), és csak akkor sikerül, ha a gép a legutóbbira épít (`server/parks.ts`).
- A böngésző megjegyzi, melyik sorszámra épül a parkja, és tett-e azóta valamit a játékos (`src/sync/record.ts`). Az idő múlása nem számít, mert az mindenhol
  ugyanúgy telik. Ebből dönt (`stepOf`): ha itt játszottak, feltölt; ha máshol, átveszi; ha mindkét helyen, a játékost kérdezi (`src/ui/ParkChoice.tsx`),
  és a nem választott parkról másolat marad („Korábbi mentések”). A kérdés a később játszott parkot nevezi frissebbnek, kivéve ha itt csak a másik park utolsó
  játéka után kezdtek újra játszani (`playedSince`), például egy alvásból ébredt laptopon: ilyenkor azt írja ki, mióta játszottak itt.
- Feltöltés játék közben percenként (`UPLOAD_MS`) és a lap elrejtésekor, letöltés megnyitáskor, a lapra visszatérve, a kapcsolat visszajöttekor és álló lapnál ötpercenként (`ASK_MS`).
  Megnyitáskor legfeljebb 5 másodpercet vár a szerverre, aztán az itteni parkkal indul (`START_WAIT_MS`).
- Ha a feltöltés válasza elveszik (például mert a lap bezárult), a gép a feltöltés egyedi jeléről (`mark`) ismeri fel később a sajátját, akkor is, ha
  azóta másik gép is feltöltött: a szerver belépésenként őrzi az utolsót (`upload_mark`). A hosszú parkot játék közben előre csomagolja (`prepare`), hogy záráskor azonnal menjen.
- Ha a választás kapcsolat híján nem sikerül, el lehet halasztani. Addig a játék itt megy tovább, feltöltés nélkül, és a Beállításokból lehet dönteni.
- A belépés 180 napig él használat nélkül. Ha magától szűnik meg, a játék egyszer szól.
- Ha a szerveren lévő parkot a játék újabb változata mentette, a játék nem nyúl hozzá, hanem az oldal frissítését kéri.
- Kijelentkezéskor a park a böngészőben marad. A fiók törlése a szerverről mindent töröl, az itteni parkot nem.

### 12.2 Telepítés és kapcsolat nélküli indulás

- A kész játék első elindulása után a böngésző a háttérben elteszi az összes fájlját (`src/offline/worker.js`, a listát a fordítás írja elé:
  `src/offline/build.ts`). Ez kb. 17 MB, az első elindulás 2 MB. Innentől internet
  nélkül is elindul és játszható. Mobilneten és adattakarékos böngészőben nem kezd bele, ha a böngésző
  elárulja; a már eltett játékot viszont a böngésző ott is frissíti, a változott fájlokkal.
- Kapcsolattal mindig a szerver oldala nyílik, így egy új kiadás rögtön megjön. Az eltett oldal akkor indul, ha a szerver hibázik, vagy 4 másodpercig nem
  felel. Egy változat csak akkor lép életbe, ha minden fájlja megérkezett; az előző megmarad a még nyitott lapoknak. A
  változatok közös fájljai egyszer vannak meg.
- Ha játék közben jön új kiadás, a felső sáv alatt üzenet áll (`src/ui/UpdateBar.tsx`), nyitott panel vagy építés közben még nem. A játék magától sosem tölt újra: a „Frissítés” előbb ment, és ha
  a mentés nem sikerül, marad a régi lap. A nyitott lap óránként nézi meg, van-e új.
- Chrome-ban és Edge-ben a Beállításokban „Telepítés alkalmazásként” gomb van, amikor a böngésző felajánlja (`src/offline/index.ts`).
- A fiókhoz és a szinkronhoz kapcsolat kell; a közben játszott rész a következő kapcsolatnál megy fel (12.1).

## 13. Szimulátor és egyensúly

- A referenciajátékos (`src/sim/referencePlayer.ts`) 60 napot játszik, naponta 3 × 12 percet: begyűjt, takarít,
  gondoz, tenyészt (a teli kifutóból felnőttet ad el), új kifutót épít a legjobb XP/perc fajjal (az ismétlést 0,8-del
  büntetve), boltot épít, a teli telken a leggyengébb kifutót cseréli. Amíg van megnyílt, még ki nem állított faj,
  amelyre érdemes gyűjteni, csak azt építi, és a tenyésztés, a feltöltés csak a félretett ár fölötti pénzt költi (#37).
- **Területek:** ha betelt a hely és nincs olyan megnyílt faj, amely még sosem élt nála, a következő megnyílt területre gyűjt (`nextArea`), addig nem cserél. Területenként öt kifutót
  és két boltot tesz le, bár hét kifutó is elférne: egy igazi játékosnál hely kell a díszeknek is.
- **Boltok:** a referenciajátékos a bejárat sorának 14 egymezős helyére a legjobb megnyílt 1×1-es boltot építi, de
  csak a boltok mezőkorlátjáig (3.3, `shopTileLimit`). A megvett területeken további két-két boltja van, így a 60. napon 20. 2×2-es boltot nem épít.
  A leggyengébb 1×1-es boltját lecseréli a legjobb megnyílt 1×1-esre (begyűjtés, eladás, majd építés ugyanarra a
  mezőre), ha a csere nettó ára (az új ára mínusz a régi eladási ára) a többletbevételből 48 órán belül megtérül
  (`SHOP_SWAP_PAYBACK_HOURS`), és a pénz elég rá. Amíg fajra gyűjt (`savingFor`), nem cserél. Az ár 5 órányi, az
  eladási ár 1 órányi bevétel, így a szabály akkor enged cserét, ha az új bolt óránként legalább 47/43-szor (kb.
  1,09-szor) annyit hoz; a 19. szinttől 6 szintenként nyíló 1×1-es típusok közül a következő legalább 1,02^6 (kb.
  1,13)-szor annyit hoz, ezért mindegyikre megéri cserélni. A teszt őrzi, hogy a 60. nap végén egyik 1×1-es boltja
  se legyen egy típusnál többel a legjobb megnyílt mögött.
- Mai eredménye (`pnpm simulate`, 1-es mag): 10. szint az 1,8., 13. a 3,8., 20. a 8,8., 30. a 19,3., 40. a 31,3., 51. a 44,5. napon;
  a 60. nap végén 63. szint (a 2. magon 63., a 3.-on 64.), 50 kifutó és 20 bolt, minden kifutó az otthon lakó faj típusában. Mind a 40 faj kifutóba kerül, az utolsó
  (törpe víziló) a 45,3. napon. 3 020 születés, 3 650 párosítás, 687 bölcsődehasználat, 136 génteszt, 2 885 eladott felnőtt, 5 152 elindított gondozási bónusz.
- **Aki nem tenyészt** (ugyanez a játékos párosítás nélkül, teli kifutókkal, egyszeri mérés az 1–3. magon): a 60. napra a 63. szint. A 20%-os
  párosítási ár és az 5 etetésnyi születési XP előtt a 75. szintig jutott, a tenyésztő pedig a 64.-ig.
- **A területek vétele** (`pnpm simulate`, 1-es mag): a Patakpart a 11,3., az Öreg erdő a 20,3., a Dombtető a 31,8. napon, az akkori napi
  bevétel 1,1, 1,2 és 1,3-szereséért.
- **Napi egy 12 perces belépéssel** (a 20 órás, `src/sim/levelBounds.test.ts`) a 60. napra a 35. szint jön ki (az 1–3. magon), a
  leglassabb szint 72 óra, és két területet vesz meg.
- **A boltok aránya a begyűjtött pénzből** (`SimResult.collected`, a teljes 60 napra, 1-es mag): a boltok 9 634 420, a
  főépület 28 829 209 érmét hozott, vagyis a boltok aránya 25,0% (a 2. magon 24,7%, a 3.-on 24,9%; `pnpm simulate --seed 2`
  és `--seed 3`). A boltgörbe növekedését (`SHOP_GROWTH_EARLY`) erre hangoltuk: kb. negyed. A mérés
  `simulateDetailed(REFERENCE_PLAYER)` a `collected` mezőjéből jön, és a teszt 20 és 35% közt őrzi.
- Az XP-tábla (`src/data/xpTable.ts`) a munkamenetekből mért: egy munkamenet XP-je percenként minden szintnek számít,
  amelyen a munkamenet időt töltött, az ott töltött percek súlyával (`measuredXpTable`, `src/sim/calibrate.ts`). Így
  egy szinthatár kis eltolódása csak kicsit mozdít a mérésen; korábban az egész munkamenet a kezdő szintjéé volt, és
  a munkamenetnél rövidebb 8. és 9. szint mérése ugrott (#38).
- A tábla mérése kihagyja az új játék egyszeri kezdőlöketét (éhes első állat, biztos első kölyök, az első lépések és a célok érméi;
  `SimOptions.headStart`). Azzal együtt az 1. szint kb. 164 XP lenne 65 helyett, és az első etetés nem nyitná meg az első boltot.
- A kalibrálás addig mér és igazít, amíg a tábla 5%-on belül egyezik a vele mért értékekkel (`findStableTable`,
  `src/sim/fixedPoint.ts`). Maga a mérés is ugrál: a tábla fél százalékos változása sok szinten több százalékot mozdít.
  Ezért minden kör az addigi mérések későbbi felének átlagával mér tovább (#72). Ha 40 kör alatt sem áll be, a
  legközelebbi táblát írja ki, és hibával lép ki. A tesztben a friss tábla határa 10% (`XP_TABLE_TOLERANCE`), így egy
  ennél kisebb elcsúszást csak a szintidők tesztjei vennének észre.
- A balance tesztek (`src/sim/balance.test.ts`, a szintidőké `levelBounds.test.ts`) őrzik: egy szint legfeljebb 2 naptári nap; az 1–9. legfeljebb 15
  aktív perc 12 mag átlagában; az utolsó fejlesztéskor a maradék pénz egy napi bevétel ötödénél kevesebb; a 10. szinttől a célidő ± egy munkamenet (12 perc) a három kalibrációs mag (a 20. szintig 12 mag) átlagában, mert egy szint néha teljes
  egészében a nap első, legtöbbet hozó belépésére esik; napi egy belépéssel a 60. napra legalább a 34. szint, szintenként legfeljebb 3 nap; a telek a 8. szintnél nem előbb telik meg; a
  farkas a 21. napig megjelenik; tenyésztés, bölcsőde és génteszt történik; a 30. napra legalább 4 bölcsődehely; az
  XP-tábla 10%-on belül friss; minden faj legfeljebb 5,5 nappal a nyílása után kifutóba kerül; a boltok a begyűjtött pénz 20 és 35%-át hozzák.

## 14. Átgondolás

### 14.1 Ami jól működik

- **Átlátható, tesztelt szabályrendszer:** minden szabály tiszta függvény, a felület ugyanazt a próbafuttatást
  használja, amit a parancs, így a letiltott gombok oka mindig igaz. Az időkezelés determinisztikus.
- **Kiegyensúlyozott tempó:** a szintgörbe mért, a 10. szinttől egy szint egy-másfél munkamenet, és ezt teszt őrzi.
- **Gazdag tartalom:** 40 faj modellel, 21 színváltozat, 8 kifutótípus, tenyésztés családfával.
- **Szép, nyugodt látvány:** a stílus egységes, az állatok élnek, a park „lakott”.

### 14.2 Szerkezeti hiányok (fontossági sorrendben)

1. **A gondozásnak kevés a tétje.** Az üres mérő semmit nem ront, csak a gondozási bónusz marad el (5.3). A
   várakozás nem jutalmaz: a mérő 0-nál megáll (`src/game/meters.ts:fullness`), így egy kattintás több XP-t ad, de
   óránként ugyanannyi jár, a teljesen üres mérő utáni órák XP-je pedig elvész. A 3 × 12 perces játékos 4,8, 6,8 és
   11,8 órás szünetei alatt a legtöbb mérő kiürül, ezért egy büntetés minden belépéskor sújtaná, állandó adó lenne,
   nem tét. A gondozásra váró kifutót a pályán buborék jelzi, és a körmenüből panel nyitása nélkül lehet gondozni
   (10.3), több kifutót pedig egy húzással; „Mindet” gomb nincs. A nap első gondozása dupla XP-t ad (5.3). A gondozás adja az XP kb. 89%-át
   (mérés: átnéző, instrumentált szimulátor, 30. nap, a #37 előtti referenciajátékossal).
2. **A pénz és az XP lazán kapcsolódik.** A boltok a látogatóktól függetlenül termelnek, és a referenciajátékos begyűjtött pénzének kb. negyedét adják (13. fejezet), a többi a főépületé; a szintlépés érmejutalma
   (75–875 a 34. szintig, `levelUpCoins` a most elhagyott szinttel számol) jelentéktelen az árakhoz képest. Az
   egyetlen erős kapocs a fizetős párosítás: a szimulátor a 30. napon kb. 249 ezer bevételből 202 ezret párosításra
   költ, ez adja az XP 12%-át (a #37 előtti mérés, azóta a játékos gyűjt a késői fajokra). A legnagyobb bevétel a főépület, de a felhalmozási plafonja (1,1–4,7 óra) mindhárom
   napi szünetnél rövidebb. A szemétbüntetés a 2. naptól minden reggel a 30%-os plafonon állt; a #38 óta 12 óra után
   kb. 6–7% (6. fejezet).
   **Következmény a kalibrációra (javítva, #37):** a referenciajátékos korábban a párosítások miatt a 22–34. szint
   fajai közül csak a leopárdot építette meg. Most félreteszi a legtöbbet érő, még ki nem állított faj árát, amíg
   gyűjt, csak azt építi és csak arra cserél, a párosítás, a bölcsőde, a géntesztek és a meglévő kifutók feltöltése
   pedig csak a fölötte lévő pénzt költi (`savingFor`, `src/sim/referencePlayer.ts`). Mind a 40 faj kifutóba kerül, az
   XP-tábla velük kalibrált. A nyílás és a kiállítás között legfeljebb 4,5 nap telik el (a három kalibrációs magon 4,0,
   4,5 és 4,5 nap, mind a szamár, a 2. szinten nyíló faj; a boltszám-korlát előtt 4,2 nap volt, a korlát a 2–5.
   szinten 2 boltmezőt enged, ez lassítja a korai gyűjtést; a 10. szint fölött nyíló fajok másfél napon belül kerülnek
   kifutóba, a pénz nem fogja vissza őket; mérés: `simulateDetailed`, az 1., 2. és 3. mag, 60 nap, a kiállítás ideje mínusz a
   nyílási szint elérése), a teszt határa 5,5 nap (Alex döntése, #39). Két helyen marad várakozás: az első 3 napban 10 faj nyílik, és a gyenge szamár, alpaka és
   mosómedve a jobbak után kerül sorra; a végén a panda, az elefánt és az oroszlán 3 nap alatt nyílik, darabja kb. 250
   ezer érme, miközben a begyűjtött bevétel (boltok és főépület) naponta 269–279 ezer érme (a nap első gondozásának dupla XP-je előtti mérés:
   `simulateDetailed` az 1., 2. és 3. magon, a `collected` összege a 32. szint elérésének napja előtti és a 35. szint
   elérésének napja utáni éjfélig futtatva, a különbség a napok számával osztva: 278 671, 269 194 és 272 998). A párosítások száma 60 nap alatt 3606-ról 2384-re esett. A
   halmozó stratégia (`--single`) nem gyűjt, ott a 40 fajból 14 kerül kifutóba (`pnpm simulate --single`, 1-es mag).
3. **A prémiumnak nem volt célja (javítva).** Ma a szafarira, gének irányítására és siettetésre költhető (7.3).
4. **A kifutó típusa nem számított (javítva).** A saját típusában élő faj kifutója 25%-kal vonzóbb, és a típus helyben átalakítható (3.3).
5. **Nincs bevezetés.** Az új játékos üres telket és 1000 érmét kap magyarázat nélkül; a bekötés szabályát csak egy
   piros rombusz jelzi, a piros szellemkép nem mondja meg, miért nem lehet lerakni (a pénzhiányra is piros, ok
   nélkül). A be nem kötött bolt kattintásra „Még nincs mit begyűjteni.” üzenetet ad, ami félrevezet. Az üres
   kifutó állatlistája az 1. szinten 33 szürke kártyát mutat.
6. **Kockázatos műveletek:** az importnak van megerősítése, és az előző játékról másolat készül. Az eladás és a
   bontás már visszavonható, és a bontó mód előre kiírja az összeget és a leválasztást (3.4, 10.1).
7. **Kevés visszajelzés.** A lerakás sikerét semmi nem jelzi; a pályán a kurzor sosem változik; a CSS-ben nincs
   animáció; hang nincs. A fehér szöveg a zöld és a piros gombon kb. 4,1:1 és 4,0:1 kontrasztú (a WCAG AA 4,5:1).
8. **A tenyésztés jutalma homályos.** A ritkaság és a magától születés üteme sehol nem látszik; a bölcsőde olyankor is
   fizettet, amikor nem gyorsít; a színváltozat eladva veszteséges és ritka (a #37 előtti szimulátor 60 nap 3 204
   születéséből 2 látható változatot kapott); a hordozók célzott keresését semmi nem segíti.
9. **Az új fajok az 51. szintnél véget érnek,** a 60. fölött a szintlépés nem nyit semmit; a telek a 18. szint körül megtelik, utána a 20., 30. és 40. szinten vehető terület (3.1) ad helyet.
10. **Stabilitás** (a 2–9. szakasz kódja alapján, a tesztek 549/549 zöldek):
    - egy visszaállított (régebbi) build az új mezők miatt minden újabb mentést olvashatatlannak vesz, mert a
      verziószám nem nő;
    - a mentés előtt nincs ellenőrzés: egy NaN `null`-ként íródik ki, és a következő betöltés bukik;
    - az elvesztett grafikus környezetet a játék nem kezeli;
    - kisebbek: a színváltozat textúrájának hibája kezeletlen ígéret, a törzskönyv korlát nélkül nő, az óra
      előre-majd-vissza állítása a bevételt befagyasztja;
    - nem gond (mérve): a több hét távollét utáni felzárkózás 150–170 ms, korlátos; a deploy után nincs elavult
      darab (egyetlen hash-elt csomag, `must-revalidate`); a második lapot a Web Lock kezeli.
11. **Elavult szöveg:** a beállítások stábszövege még a régi CC BY 4.0 licencet írja az oroszlánra; néhány súgó
    „Koppints”-ot ír „Kattints” helyett; a felület „Elefánt” néven mutatja az afrikai elefántot.

### 14.3 Javasolt sorrend

Az átnézés (2026-12-09: játékélmény, stabilitás, UI/UX, a döntő pontok a kódban ellenőrizve) alapján:

1. **Gondozás a pályán:** jelölő a gondozásra váró kifutók fölött (a `CoinMarkers` mintájára, pirosan, ha egy mérő
   30% alatt van vagy kevés a készlet), és „Mindet” gomb a kifutópanelen. Csak felület, kalibráció nem kell (a
   szimulátor már tökéletesen gondoz). Minden belépést érint. A jelölő buborékként, körmenüvel elkészült (10.3), a
   „Mindet” gomb nem.
2. **Biztonságos mentés** valódi játékosok előtt: általános hibahatár és induláskori hibaképernyő mentésletöltéssel,
   a hibás mentés nem íródik felül, verziószám minden sémaváltozásnál, ellenőrzés írás előtt, napi másolatok és
   másolat import előtt, látható mentési hiba, `navigator.storage.persist`, WebGL-ellenőrzés.
3. **Első óra:** a piros szellemkép kiírja az okát, „nincs bekötve” figyelmeztetés lerakáskor, a félrevezető
   boltüzenet javítása, első lépések lista az állapotból (mentésváltozás nélkül), „Koppints” helyett „Kattints”.
4. **Biztonságos bontás és visszajelzés:** a bontó mód kiírja az összeget és a leválasztott objektumokat, a bolt
   eladás előtt begyűjt, sikerüzenet és lebegő „+érme / +XP” a helyszínen, mutató kurzor, gyorsbillentyűk.
5. **A szimulátor költségvetése:** a referenciajátékos tartalékot hagy az új fajokra, és csak utána jöhet bármilyen
   egyensúlyi változás (pénzügyi kapcsolat, prémium, kifutótípus, szemét). Elkészült (14.2, 2. pont).
6. **Rövid célok:** küldetések (3 nyitott feladat 4 óránként, érme és prémium jutalommal, XP nélkül), gyűjtőalbum a
   fajokra és színváltozatokra, prémium költése (főépület plafonja, azonnali befejezés).

### 14.4 Döntést igénylő kérdések

- Kösse-e a pénzt a park minősége (boltbevétel a látogatóktól)?
- Mi legyen a 60. szint után?
