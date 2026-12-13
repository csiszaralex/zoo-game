# Gondozás csomag: terv

Issue-k: #35 (állapotbuborék, körmenü, 5 fokú skála) és #36 (a gondozás pozitív tétje), címke: `gondozás`. Alex
döntései 2026-12-11-ről; a háttér a `docs/game/how-the-game-works.md` 5.3 és 14. fejezete.

## Miért

Ma a gondozás láthatatlan és tét nélküli (14.2/1): a pályán semmi nem mutatja, melyik kifutó vár gondozásra, egy kör
panelenként nyitogatva megy, az üres mérő semmit nem ront, és a kedv 5–8 perces fogyása miatt egy 12 perces belépés
nagy része körbe-körbe simogatás. Alex célja:

- a gondozás a pályán, az állatoknál látsszon és ott is legyen elvégezhető;
- ne kelljen 12 percig körbe-körbe simogatni (a belépés idejét később a szerencsekerék, a szafari és társai töltik ki;
  addig egy belépés soványabb lehet, ez elfogadott);
- a jól tartott kifutó érjen valamit, büntetés nélkül.

## Célok

1. **Buborék (#35):** kifutónként egy buborék a kifutó közepe fölött, ha valamelyik mérő 40% alá esett; a
   legüresebb mérő ikonját mutatja.
2. **Körmenü (#35):** a buborékra kattintva körben nyílik a négy gondozás, mindegyik az 5 fokú skálájával.
3. **5 fokú skála (#35):** a mérők százalék helyett 5 fokot mutatnak, a körmenüben és a kifutópanelen is.
4. **Lassabb kedv (Alex „C” döntése):** a kedv fogyási ideje minden fajnál a mai tízszerese (5–8 perc helyett 50–80
   perc).
5. **Gondozási bónusz (#36):** ha egy gondozás után mind a négy mérő legalább 90%-on áll, a kifutó 6 órára +20%
   vonzerőt kap.
6. **Újrahangolás:** a 4. és 5. pont után a balance tesztek a mai küszöbökkel zöldek.

## Nem cél

- Állatonkénti mérő: a mérő kifutónként közös marad (Alex döntése, 2026-12-11).
- „Mindet” gomb (Alex korábbi döntése: nem kell).
- Büntetés az üres mérőért.
- A szimulátor költségvetése (#37): külön csomag. Az itteni hangolás a mai szimulátorral készül, a #37 után újra kell
  futtatni.
- Szerencsekerék, szafari és más új időtöltés.

## Anti-célok (ha így sikerülne, kudarc)

- A pálya állandóan tele van buborékkal, és a buborék elveszti jelzőértékét.
- A buborék vagy a körmenü érezhetően lassítja a teli parkot (316 állat) a laptopon.
- A főépületben gyűlő összeg visszaesik, amikor egy bónusz lejár.
- A balance küszöbök lazítása: küszöböt csak Alex lazíthat.

## Megközelítések

A játékszabályhoz egy értelmes út volt (lent). A buborék megjelenítésére hármat mérlegeltünk:

| | Mit jelent | Mérlegelés |
| --- | --- | --- |
| **A) drei `Html` (választott)** | A buborék egy drei `Html` elem; a körmenü HTML gombokból áll. | A meglévő `Button`, ikonok, súgók, billentyűzet és képernyőolvasó működik; a lebegő címkék (`FloatingGains`) már így készülnek. Költség: minden látható buborék képkockánként vetít; buborék csak a 40% alatti kifutókon van, legfeljebb kb. 40. |
| B) 3D sprite + DOM csak a nyitott körmenünek | Példányosított háló, kattintás raycasttal. | Leggyorsabb, de kb. kétszer annyi munka; csak akkor, ha az A mérhetően lassú. A buborék tartalma és viselkedése ugyanaz maradna. |

Alex az A-t választotta. Ha az fps-mérés gondot mutat, B-re váltunk.

A buborék helyére két lehetőség volt: az első állat fölött (követi az állatot) vagy a kifutó közepe fölött (áll).
Alex a kifutó közepét választotta (2026-12-11): mindig ugyanott keresendő, és nem mozog a vándorló állattal.

## Döntések

### Játékszabály

- **5 fokú skála:** egy mérő foka `ceil(telítettség × 5)`, 0 és 5 között (0 = teljesen üres). A „40% alatt” a 0–2.
  fokot jelenti. A skála egy tiszta függvény a `src/game` rétegben, a felület csak megjeleníti.
- **Kedv:** a fajtábla (`src/data/species.ts`) minden `cuddle` értéke a mai tízszerese. A gondozási XP képlete
  (`deriveSpecies`, `CARE_XP_DRAIN_REF_MIN`) nem változik; az, hogy egy belépés kedv-XP-je a ritkább, de nagyobb
  kattintások miatt kb. három-négyszeresére nő (becslés a szimulátor képletével; egy simogatás a fogyási idővel együtt
  tízszer annyi XP-t ér, mert a `CARE_XP_DRAIN_REF_MIN` is tízszeres lesz), az újrahangolás dolga.
- **Bónusz:**
  - A kifutó új mezője: `careBonusUntil` (időbélyeg, hiányzik vagy 0, ha nincs bónusz). Teszt fázis van, mentés
    migráció nem kell; a séma kapja meg a mezőt, a régi mentés bónusz nélkül töltődik be.
  - A `care` parancs a mérő feltöltése után megnézi, hogy mind a négy mérő telítettsége legalább 0,9-e. Ha igen,
    `careBonusUntil = most + 6 óra`; egy már futó bónuszt ez meghosszabbít.
  - A feltétel csak gondozással teljesülhet (egy állat érkezése vagy más esemény nem ad bónuszt).
  - `attractivenessOf` a bónusz idejére ×1,2-vel szoroz (a többi tényező után, a kifutó teljes vonzerejére). A
    kifutópanel vonzerősora kiírja.
  - Új `GameEvent`: a bónusz megszerzése (a kifutó azonosítójával és a lejárattal), a felület értesítést ad róla.
    Csak akkor jön, ha előtte nem futott bónusz; egy futó bónusz meghosszabbítása csendes, hogy a játék közbeni
    újragondozás ne halmozzon értesítést. *(Claude döntése.)*
  - Ha a kifutó utolsó állata is elmegy (eladás, áthelyezés), a bónusz törlődik, különben az üres kifutó saját
    vonzereje is ×1,2 maradna. *(Claude döntése.)*
  - Az értékek (`CARE_BONUS_THRESHOLD = 0.9`, `CARE_BONUS_MS = 6 óra`, `CARE_BONUS_FACTOR = 1.2`) a
    `src/data/balance.ts`-be kerülnek, egy helyre.
- **A belépő rögzítése:** a vonzerő változása a főépület gyűjtését érinti (vonzerőpontonként óránként 5 érme). Ma
  csak a szemét változása rögzít (`settleAdmissions`). A bónusz kezdete és vége előtt is rögzíteni kell:
  - a kezdetnél a `care` parancs rögzít a bónusz beállítása előtt;
  - a lejáratnál az `advanceTime` a lejárat időpontjában rögzít (a többi időzített eseménnyel együtt, időrendben),
    így a gyűjtött összeg nem esik vissza, és az eredmény nem függ attól, milyen gyakran fut a lépés.
  - Csapda: az `admissionsSince` a szakasz végén értékeli a vonzerőt, ezért a lejárat pillanatában rögzített
    szakasznak még bónusszal kell számolnia (a bónusz a `careBonusUntil` pillanatában még él).
  - A bónusz a látogatókon át a szemét gyakoriságát is emeli; a következő szemét időpontja (`trashAt`) a bónusz
    kezdetén és végén nem sorsolódik újra. Ez megegyezik azzal, ahogy ma minden más vonzerőváltozás viselkedik.

### Felület

- **Buborék:**
  - Kifutónként legfeljebb egy, mindig a kifutó közepe fölött (Alex döntése). Csak állattal rendelkező kifutón
    jelenik meg.
  - Akkor látszik, ha valamelyik mérő a 0–2. fokon van; a legalacsonyabb fokú mérő ikonját mutatja (egyenlőségnél a
    `CARE_TYPES` sorrendje dönt).
  - Futó bónusznál a buborékon kis csillag; ha nincs buborék, a csillag sem látszik a pályán (a panel kiírja).
  - Csak alap módban látszik és kattintható; építési módban rejtve (az objektumok ott sem kattinthatók).
  - A kéz kurzor a buborék fölött megjelenik (DOM elem, `cursor: pointer`).
  - A buborékok a felület alatt maradnak (`MAP_LABEL_Z_RANGE`, `src/render/view.ts`).
- **Körmenü:**
  - A buborékra kattintva nyílik, a buborék körül; egyszerre egy nyitott.
  - Négy gomb (etetés, itatás, ápolás, simogatás), mindegyiken a mérő 5 fokú skálája. A gondozás ugyanazt a
    `care` parancsot futtatja, mint a panel (`runCommand`), a letiltott gomb oka ugyanaz (`blockedReason`), és az
    etetés/itatás mutatja a szükséges készletet, ahogy a panelen.
  - Nyitva marad gondozás után, hogy a többit is el lehessen végezni. Bezárul: Escape, kattintás máshová a
    pályán, panel nyitása, építési mód bekapcsolása. Az Escape a körmenüt zárja be, és nem lép tovább (nem zár be
    egyszerre panelt is).
  - Ha a buborék közben eltűnne (minden mérő 40% fölé került), a nyitott körmenü marad, amíg be nem zárják.
- **Kifutópanel:** a mérők 5 fokú skálát mutatnak százalék helyett; a 0–2. fok sürgős színt kap (a mai
  `LOW_FULLNESS` 30%-os pirosítás helyett). A vonzerősor kiírja a bónuszt és a lejáratig hátralévő időt.
- **Értesítés:** a bónusz megszerzésekor egy értesítés („A Szavanna 6 órára +20% vonzerőt kap.” jellegű szöveg a
  `hu.ts`-ben).

### Hangolás és mérés

- A kedv és a bónusz bekerülése után a referenciajátékos (`src/sim/referencePlayer.ts`) és a balance tesztek
  (`src/sim/balance.test.ts`) a mai küszöbökkel zöldek. Ha nem, a gondozási XP arányai (`CARE_XP_SHARE`) és az
  XP-tábla igazodnak; a küszöbök nem.
- A referenciajátékos gondozási logikája a bónuszt is megszerzi, amikor a négy mérőt egymás után feltölti (ma is
  mindet gondozza); ha a sorrend vagy a 10%-os küszöb miatt nem jön össze, a játékos stratégiája igazodik, nem a
  szabály.
- A teli park fps-e a buborékokkal (Alex OK-jával mérve, `tools/fpsAb.ts`, a perf dokumentum mérései szerint):
  ha a mai értékhez képest a szórásnál többet romlik, B megközelítés.
- A `docs/game/how-the-game-works.md` 5.3, 4.1 és 14. fejezete frissül.

## A megvalósítóra bízva

- A buborék és a körmenü pontos kinézete (méret, árnyék, animáció a meglévő `bump`/`pop-in` mintájára,
  `motion-reduce` változattal).
- A buborék magassága a kifutó közepe fölött (a kerítés és a nagy állatok ne takarják).
- A bónusz esemény neve és a szövegek pontos megfogalmazása.
- Az újrahangolás módja, amíg a küszöbök nem változnak.
