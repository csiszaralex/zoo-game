# Tenyésztés 4: kifutóérték, létszám testméret szerint, tenyésztő szimulátor, hosszabb késői szintek

Dátum: 2026-12-06. A tenyésztési spec (`2026-12-05-breeding-design.md`) „Előrehaladás és egyensúly” részének
megvalósítása, kiegészítve a #15-ös issue két 4. tervre szánt kommentjével (fajonkénti fogyás, létszám testméret
szerint). Előzmény: az 1–3. tenyésztési terv és a játékérzet A és B része (#18, #19).

## Miért

Ma egy kifutó XP-je és vonzereje egyenesen arányos a létszámmal, a létszám (`maxAdults`) pedig inkább az árral
csökken, mint a testmérettel: zebrából 6 fér el, farkasból 2. Ha a létszám a testmérethez igazodik, a mostani
fajonkénti számokkal a kis fajok felértékelődnének, a nagyok leértékelődnének. Ezért előbb az értékelés elvét kell
rendbe tenni; csak utána érdemes az összes állatot és színváltozatot átgondolni (fajlista, #17-es eloszlás,
modellek), mert a fajok értéke ezen múlik.

A tenyésztési spec szerint a szimulált játékosnak is tenyésztenie kell, és a szintgörbét ezzel együtt kell hangolni.
Ma a gépi játékos nem hívja az `advanceTime`-ot (csak a szemetet lépteti, `advanceTrash`), így születés nála nincs.

## Döntések (Alex)

- **A kifutó értéke a szinttől függ, nem a fajtól (A elv).** Egy teli kifutó XP-je és vonzereje a faj nyitó
  szintjével nő; a faj ezt a létszáma között osztja szét. Egy elefánt sokat ér, egy szurikáta keveset, de egy teli
  elefántos és egy teli szurikátás kifutó a nyitó szintjének megfelelően ér. Így minden új faj megéri, akármekkora.
- **Képletből számolt értékek (1. út).** A fajtábla csak a fajra jellemzőt tárolja; a létszám, a gondozásonkénti
  XP, a vonzerő, az ár és a díjak néhány, a szinttel növő görbéből számolódnak. A szimulátor a görbék paramétereit
  hangolja. Kivételre egy opcionális fajonkénti szorzó elég.
- **Az ár verziónként rögzített.** Egy faj ára a saját adataiból (nyitó szint, méret) jön, nem a játékos
  szintjéből: szintlépéstől nem változik. Két kiadás között az újrahangolás megváltoztathatja; a már megvett állat
  eladási ára ilyenkor az új adatból számolódik (tesztfázisban rendben).
- **A kifutófejlesztés külön projekt** (a tenyésztési spec „Nem cél” része szerint: mancsnyom, kifutófejlesztés,
  biombónusz). A létszám egy helyen számolódjon, hogy a fejlesztés később egy szorzóval növelhesse.
- **Létszám 3–10** (Alex, a #15 sávjait tágítva, mert például szurikátából sok is lehet): a kicsikből 8, a
  csoportban élő kicsikből 10; a közepesekből 5, csoportban 6; a nagyokból 3, csoportban 4. A legkisebb létszám 3,
  így egy párnak mindig marad helye egy kölyöknek: a mostani szabály marad (a kölyök beleszámít a létszámba,
  `freeSlots`), külön kölyökhelyek nélkül, és a ritka nagy fajok (tigris, orrszarvú) is tenyészthetők.
- **A lassú fogyás stratégia** (Alex): a gondozásonkénti XP a fogyási idővel arányos, így aki ritkán lép be, annak a
  lassan fogyó faj (például a teve) többet hoz. Ez szándékos, ezzel lehet stratégiázni.
- **A szint számítson, a lassú fogyás előnye tompuljon** (Alex, 2026-12-06, a megvalósítás első mérése után): egy
  teli kifutó XP-je szintenként +4%-kal nő, a gondozásonkénti XP pedig a fogyási idő négyzetgyökével arányos (nem
  egyenesen). Mérés: a görbére illesztett, szinte lapos XP-vel és egyenes arányossággal a gépi játékos a 17. szinttől
  a tevét, a 25.-től a kétpúpú tevét vette, 60 nap alatt csak 10 fajt (előtte 25-öt), és a késői fajok soha nem érték
  meg neki. Így a ritkán belépőnek a lassú faj továbbra is jó, de néhány szint múlva egy újabb faj megelőzi.
- **Csökkenő hozam az ismétlésre** (Alex): ugyanannak a fajnak minden további kifutója kevesebb vonzerőt ad (például
  a második 80%-ot, a harmadik 64%-ot; a pontos arány a szimulátorral áll be). A vonzerő hozza a látogatót, a
  látogató a pénzt: a sok azonos faj jól hoz XP-t, de kevés pénzt, ezért a változatosság éri meg. A kifutópanel
  mutatja (például „3. tevés kifutó: vonzerő ×0,64”).
- **Sorrend:** ez a terv; utána az állatok és színváltozatok átgondolása a modellekkel együtt (#17, a 7 modellre
  váró faj, az új fajok); utána a mancsnyom, a kifutófejlesztés és a biombónusz.

## A tenyésztési specből (változatlanul)

- **A szimulált játékos is tenyészt:** spontán születés, párosítás, bölcsőde, génteszt. A szintgörbe ezzel együtt
  hangolódik (`pnpm simulate --calibrate`, a teljes tartalmon).
- **Hosszabb késői szintek:** a 10. szinttől most fix 30 aktív perc (`targetMinutes`, `src/data/balance.ts`). Ez a
  15. szint körül induljon lassan felfelé, és a 30. szint körül álljon meg 45 percnél. A korai szintek nem változnak.
- **Megmarad:** egy szint naptárban legfeljebb 2 napig tart (teszt őrzi).
- **Minden szinten nyíljon valami** (meglévő szabály és teszt).

## A #15-ből

- **Létszám testméret szerint**, csoportos pluszszal (a sávokat Alex 3–10-re tágította, lásd fent).
- **Az árat és a szaporodást a szimulátor igazítsa hozzá** (ezt az A elv és a görbék adják).
- A fajonkénti fogyási idők a B részben már a valóságot követik (teve, víziló, nagymacskák); ez a terv nem
  változtat rajtuk, csak az értékelésüket rendezi (lásd lent).

## Claude javaslatai (Alex ellenőrzi)

- **XP percenként:** egy teli kifutó XP-je egy percre vetítve (folyamatos gondozásnál) a nyitó szinttől függ; a
  gondozásonkénti XP ebből a fogyási idővel és a létszámmal visszaosztva adódik. Ritka belépésnél a lassan fogyó
  faj többet hoz (Alex döntése, lásd fent).
- **Az étel- és vízadag a testmérettel nő** (elefánt sokat, szurikáta keveset), így egy kifutó teljes fogyasztása
  nagyjából a szinttel együtt nő, nem a létszámmal.
- **Ár, eladási ár, párosítás, bölcsőde és génteszt díja** ugyanazt az elvet követi: a teli kifutó ára a szinttel
  nő, egy állaté a létszámmal osztott rész. A díjak a mostani arányokkal (`pairFeeRate`, `nurseryFeeRate`,
  `geneTestFeeRate`, `RESALE_RATE`) maradnak az ár részei.
- **Vonzerő:** a teli kifutóé a szinttel nő, egy állaté a létszámmal osztott rész; a kölyök ×1,5 és a színváltozat
  ×2 marad (`BREEDING`).
- **Méretkategóriák:** kicsi, közepes, nagy (létszám: lásd Alex döntését fent). A besorolás javaslata a 34 mai
  fajra:

  | Kategória | Csoportban él | Fajok |
  | --- | --- | --- |
  | Kicsi | igen (10) | szurikáta, vízidisznó |
  | Kicsi | nem (8) | mosómedve, vörös panda, róka |
  | Közepes | igen (6) | zebra, farkas, hiéna, rénszarvas, alpaka, kecske |
  | Közepes | nem (5) | szamár, szarvas, vaddisznó, teknős, krokodil, okapi, gepárd, hópárduc, leopárd |
  | Nagy | igen (4) | oroszlán, bölény, elefánt, ázsiai elefánt, zsiráf |
  | Nagy | nem (3) | teve, kétpúpú teve, barnamedve, jegesmedve, víziló, tigris, orrszarvú, indiai orrszarvú, óriáspanda |

- **A szimulátor `advanceTime`-ot hív**, az `advanceTrash` megszűnik (egyetlen hívás a játékban és a
  szimulátorban). A gépi játékos tenyésztési stratégiája (mikor párosít, használja-e a bölcsődét, a géntesztet,
  eladja-e a felesleget) a builderre bízva, de a spec szerint mind a négy eszközt használja.
- **Egyfajos stratégia a szimulátorban:** mivel az XP nem csökken az ismétléssel, a szimulátor külön is kipróbál
  egy olyan gépi játékost, amely a legjobb XP-jű fajt halmozza. Ha ezzel jóval gyorsabban lehet szintet lépni, mint
  a vegyes parkkal, a builder megáll, és Alexszel dönt (például enyhe XP-csökkentés is az ismétlésre).
- **Teljesítmény:** a legnagyobb létszámokkal (akár 300 állat) a stresszmentést újra kell mérni; a 48 fps-es
  kapunak tartania kell. Ha nem tart, a legnagyobb létszám lejjebb megy, és Alex dönt.
- **A farkas késése:** a B rész után a gépi játékos a farkast az 5,8. nap helyett a 14,5. napon vette meg (a
  küszöb 21. nap). Ennek az okát ez a terv vizsgálja meg, mert a fajválasztás ugyanazon az értékelésen múlik, amit
  most átírunk.

## Nem cél

- Új fajok, modellek, színváltozat-textúrák, a fajok kifutótípusonkénti eloszlása (#17): a következő lépés.
- Kifutófejlesztés, mancsnyom, biombónusz, betegség: külön projekt.
- Rokon fajok párosítása (hibrid teve).
- A kifutó mérete (ma minden kifutó 2×2) nem változik.

## Anti-cél

- Egy faj ne legyen egyértelműen jobb vagy rosszabb a többinél pusztán a mérete miatt.
- Ne érje meg egyetlen fajjal megtölteni a parkot.
- A szintlépés ne változtassa meg egy faj árát.
- A balance-küszöbök (`src/sim/balance.test.ts`) nem lazulnak egyedül; ha egy elbukik, a builder megmutatja Alexnek
  a számokat, és együtt döntenek (meglévő szabály).

## Korlátok

- A játéklogika tiszta függvény marad (`applyCommand`, `advanceTime`), a véletlen csak a mentett `rng`-ből jön.
- A régi mentés betölthető marad. Tesztfázis van, mentésmigráció nem kell; egy kifutóban maradhat több állat,
  mint az új létszám (nem veszünk el állatot), csak újat nem lehet venni vagy születni, amíg a létszám alá nem
  csökken.
- Egy érték egy helyen: a görbék paraméterei a `src/data/balance.ts`-ben, a fajra jellemző adatok a fajtáblában.
- Minden felirat a `src/i18n/hu.ts`-be, gondolatjel nélkül. A „minden érték látható” elv marad: a fajkártya és a
  kifutópanel a számolt értékeket mutatja.

## Megközelítések

1. **Képletből számolt értékek (választott).** A fajtábla: nyitó szint, kifutótípus, méretkategória, csoportos-e,
   fogyási idők, étel, ritkaság, opcionális szorzó. Minden más görbéből. Előnye: egy érték egy helyen; egy új faj
   egy sor; a következő lépésnek, az összes állat átgondolásának kedvez. Hátránya: kivételes fajt csak szorzóval
   lehet állítani.
2. **Kézzel hangolt fajtábla.** Minden fajnak saját XP-, vonzerő- és árértéke, a szimulátor csak ellenőriz.
   Elvetve: 34, később 60 faj kézzel, minden létszámváltozás után újraszámolva, könnyen szétcsúszik.

## A builderre bízva

- A görbék alakja és paraméterei (XP percenként, vonzerő, ár a nyitó szint szerint), a szimulátorral hangolva.
- Hogy a gondozásonkénti XP hogyan oszlik a négy mérő között.
- A gépi játékos tenyésztési stratégiája, a spec keretein belül.
- A késői szintgörbe pontos alakja (15-től lassan felfelé, 30 körül 45 percnél megáll).
- Az adag és a méretkategória pontos kapcsolata.
- A farkas késésének vizsgálata és a következménye.
