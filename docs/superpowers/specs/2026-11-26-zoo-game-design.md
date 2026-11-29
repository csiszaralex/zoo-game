# Böngészős állatkertjáték: terv

Dátum: 2026-11-26. Munkacím: **Zoo** (a végleges nevet Alex választja; a „Zoomumba” név nem használható).
Kutatási alap: [docs/research/2026-11-26-original-game-notes.md](../../research/2026-11-26-original-game-notes.md).

## Szándék, a miért

A Bigpoint ZooMumba nevű Flash-játéka 2020 végén megszűnt. Alex ezt szeretné újra játszani, előbb
egyedül, később azokkal, akikkel annak idején együtt játszott. Ami tetszett benne: az állatok
animációja. Ami zavarta: a sok várakozás, és hogy a fizető játékosok mennyivel előrébb jutottak.

## Célok

- A játékmenet a lehető legjobban hasonlítson az eredetire: kifutók, négy gondozási mérő, takarmány
  és víz, biombónusz, szaporítás, labor és bölcsőde alfajokkal, mancsnyomos kifutófejlesztés,
  boltok és látogatók, gyűjtemények, napi célok, díjak, szerencsekerék, szafari, második állatkert,
  asszisztensek, időszakos események.
- Végtelenül játszható, de **egy szint ideje ne nőjön exponenciálisan** (lásd Előrehaladás).
- Az állatok jól animáltak és sokat mozognak, ez a játék legfontosabb látványeleme.
- Böngészőből játszható, tableten is (érintéssel). PWA-ként telepíthető (jó, ha van, de lemondható).

## Nem célok (most)

- Többjátékos funkciók (barátok, látogatás, ajándék). A mentés és az állapot szerkezete viszont
  készüljön fel rá (lásd Architektúra).
- Valódi pénzes fizetés bármilyen formában.
- Csalás elleni védelem (egyszemélyes játékban a saját órád átállítása csak magadat csapja be).

## Anti-célok (ha ez történik, a játék kudarc, akkor is, ha működik)

- Az eredeti név, grafika, karakterek, hangok vagy szövegek átvétele. Csak a mechanika és a számok
  (tények) vehetők át, minden más saját.
- Egy szint egyre több napig tart, és a játékos azt érzi, hogy csak várnia lehet.
- A prémium valuta nélkülözhetetlen az előrehaladáshoz (prémium nélkül is minden alapfunkció elérhető).
- Lootbox vagy szerencsejáték-jellegű, prémiumért vásárolható véletlen jutalom.
- A tableten akad vagy melegszik egy közepes méretű állatkerttel.

## Megközelítések

1. **Vite + React + TypeScript, 3D: React Three Fiber (Three.js), UI: React + Tailwind.** *Ezt választottuk.*
   A játék nagy része menü, bolt, lista és időzítő, ez Alex meglévő tudásával gyorsan elkészül.
   A 3D csak a pálya és az állatok. Kockázat: sok animált állat teljesítménye, ez kezelhető.
2. Babylon.js saját GUI-val: teljesebb motor, de a menüket a saját rendszerében kellene megírni,
   ami a React-tudást kihagyja, és egy menüközpontú játéknál lassít.
3. Godot webes exporttal: valódi motor szerkesztővel, de nagy letöltés, lassú indulás tableten,
   nehezebb PWA, új eszköz.

Next.js szándékosan kimarad: szerveroldali renderelésre nincs szükség.

**Grafikai irány (Claude döntése, Alex rábízta):** 3D low-poly állatok fix, izometrikus jellegű
ortografikus kamerával, toon árnyalással. Elvetett: 2D csontváz-animáció (Rive/Spine), mert minden
fajhoz rajzoló és animátor kell; 2D AI-állóképek kódból mozgatva, mert pont az animáció lenne gyenge.
Később váltható, mert a játéklogika teljesen független a megjelenítéstől (lásd Architektúra).

**Látványirány a későbbi látványfázishoz (Alex jóváhagyta, 2026-11-30):** az eredeti játék összképe a
cél hangulatban, a saját 3D low-poly stílusunkban, az eredeti grafikájának átvétele nélkül. Ha a 3D nem
tetszik, Alex jelzi, és akkor a grafikai irányt újra kell gondolni.
- Erdőkeret: fák és sziklák veszik körül a parkot (példányosítva, mint a kerítés).
- Kifutónként más talaj és berendezés: hó és jég, homok, víz és medence, sziklák, fák.
- Sűrű díszítés az utak mentén és a kifutókban.
- Felismerhető boltok saját sziluettel, nem színes dobozok.
- Bejárati előtér a park alján, ahonnan a látogatók érkeznek.
- Melegebb, telítettebb színek, erősebb toon árnyalás.
- Minden bővítés után FPS-mérés az integrált GPU-n (a 60 FPS-es laptopcél marad).

## Architektúra (döntések)

- **A játéklogika keretrendszer nélküli TypeScript modul** (`src/game/`), React és Three.js importja
  nélkül. Bemenet: aktuális állapot + parancs (pl. `feedHabitat`) + időpont. Kimenet: új állapot és
  események (pl. `levelUp`, `collectionItemDropped`). Determinisztikus: a véletlen egy állapotban tárolt
  seedből jön, így tesztelhető és később szerveren is futtatható.
- **Időkezelés:** minden időzítő abszolút időpontként van tárolva (pl. `readyAt`), nem visszaszámláló.
  Betöltéskor a logika „felzárkózik” a jelenig (mérők fogynak, bevétel felhalmozódik a plafonig).
  Nincs folyamatosan futó szimuláció a háttérben.
- **Megjelenítés** (`src/render/`): React Three Fiber jelenet, csak olvassa az állapotot, a
  kattintásokat parancsokká alakítja.
- **UI** (`src/ui/`): React + Tailwind átfedés a 3D jelenet felett (bolt, raktár, kifutó panel,
  célok, gyűjtemények).
- **Állapot a UI felé:** egy vékony store (pl. Zustand) tartja a játékállapotot és hívja a logikát.
- **Mentés:** verziózott JSON az IndexedDB-ben, automatikusan minden parancs után (összevonva) és
  bezáráskor. Migrációs függvények verzióváltáskor. Export/import fájlba (biztonsági mentés, és ezzel
  átvihető másik eszközre, amíg nincs szerver).
- **Felkészülés a többjátékosra:** a mentés egy önálló dokumentum, játékos-azonosítóval. Később egy
  szinkronszerver (pl. Supabase) tárolhatja, és a barátok csak olvasva látják. Ekkor kell majd
  szerveroldali időellenőrzés; ez most nem cél.
- **Tartalom adatként:** fajok, kifutók, épületek, díszek, gyűjtemények, célok külön adatfájlokban
  (`src/data/`), típusellenőrzéssel. Új faj hozzáadása = adat + modell, kód nélkül.
- **Nyelv:** a felület magyar, minden szöveg egy fordítási fájlból jön, hogy az angol később hozzáadható legyen.
- **PWA:** vite-plugin-pwa, offline is indul (minden eszköz cache-elve).
- **Tárhely** (Alex: egyelőre egy ingyenes Pages szolgáltatás, később átköltöztethető; a konkrét
  választás Claude-é): Cloudflare Pages, mert ágonként előnézeti címet ad, így a tableten HTTPS-en
  tesztelhető minden változat. Minden push automatikusan buildel. Ehhez a projekt git repó lesz,
  GitHubon. A játék statikus fájl, ezért a tárhely később gond nélkül cserélhető.
- **Tesztek:** Vitest a játéklogikára. **Egyensúly-szimulátor** szkript a repóban (Node), amely egy
  modellezett játékost futtat napokon át, és kiírja, hány aktív perc kell szintenként. Az előrehaladási
  számokat ezzel kell mérni, nem becsülni.

## A játék (mi épül)

### Pálya
- Csempés rács, kezdetben kb. 15×15 használható csempe (az eredeti 215), bővítésekkel nő.
- Lerakható: kifutó (2×2), bolt (1×1, néhány 2×1 vagy 2×2), dísz (1×1), ösvény (1×1), kuka, speciális
  épület (labor, bölcsőde, raktár, víztároló). Mozgatás, tükrözés, eladás, raktárba tétel, mint az eredetiben.
- A főépület a bejáratnál fix.
- Látogatók az ösvényeken sétálnak, a számuk a vonzerőtől függ. Szemetet hagynak, a kukák csökkentik.
  Gondolatbuborék jelzi, mi hiányzik.

### Állatok és gondozás
- Minden kifutóban egy faj, 2–6 felnőtt a faj méretétől függően, plusz kölyökhelyek.
- Négy mérő (etetés, itatás, tisztítás, simogatás), fajonkénti fogyási idővel. Az arányok az eredetit
  követik (simogatás percek, tisztítás órák), a magasabb szintű faj ritkábban igényel gondozást.
- XP a mérő ürességével arányos. Elhanyagolásnak nincs büntetése, az állat nem pusztul el.
- Etetés és itatás csak az egész kifutóra, készletből. Öt takarmányfajta, víz mindenkinek.
- Betegség: időben gyógyító gyógyszer vagy azonnali (prémium) tabletta. Gyógyítás mancsnyomot ad.
- Illő biom: +10% XP és +10% vonzerő az adott fajnak.
- **Animáció:** az állatok a kifutón belül járkálnak, állnak, néznek; etetéskor esznek, simogatáskor
  reagálnak; a kölykök kisebbek és élénkebbek. Ez a legfontosabb látványelem.

### Gazdaság
- **Alappénz:** belépő (főépület), boltok, napi célok, eladás, szerencsekerék.
- **Boltok bevétele felhalmozódik** a ciklus után is, egy plafonig (kiindulás: 12 óra termelés).
  Ez szándékos eltérés az eredetitől, a várakozás és a kimaradás büntetése ellen.
- **Mancsnyom:** etetésből és gyógyításból, a kifutók 4 fejlesztési szintjére.
- **Prémium valuta** (saját név): csak játékkal szerezhető. Források: szintlépés (minden szint),
  díjak, gyűjtemények egy része, egyes napi célok. Felhasználás:
  - prémium fajok és kifutók (prémium nélkül is minden alapfunkció elérhető),
  - dupla XP-s és négyszeres mancsnyomos takarmány, azonnali gyógytabletta,
  - időzítő gyorsítása, 100%-os siker kifutós szaporításnál,
  - asszisztens 1 hétre (alternatíva: 1 napra sok alappénzért),
  - bővítés a szintkövetelmény előtt, extra szerencsekerék-pörgetés, extra benzin a szafarin.
  A szűkös keret beosztása stratégiai döntés, ez a szándék.
- **Szerszám:** a második állatkert bővítésére (szerencsekerék, szafari).

### Szaporítás és alfajok
- Kifutóban: hím+nőstény pár, díj és várakozás, sikertelen is lehet; prémiumért biztos.
- Labor: két állat feláldozásával alfajt tenyészt, max. 3 tárgy növeli a ritkább kimenet esélyét.
- Bölcsőde: a labor kölykét felneveli, alfaj marad, ivar véletlen.
- Fajonként 3 alfaj lánc (alap → 1 → 2 → 3), egyre ritkább és vonzóbb.
- **Időkorlát:** a labor és a bölcsőde ideje a legritkább alfajnál se legyen több néhány óránál
  (kiindulás: max. 4 óra). Gyorsító ital van, prémiumért vagy jutalomként.

### Célok és gyűjtés
- Napi célok: 24 óránként 5 új, egyszerre egy aktív, gondozási feladatok.
- Díjak: mérföldkő-sorok bronz–platina fokozattal, a platina mindegyiknél ritka jutalom.
- Gyűjtemények: 5 tárgyas szettek fajhoz, kifutóhoz, eseményhez; gondozáskor esnek, egy ritka.
  Beváltáskor két jutalomból választás. A tárgyak a laborban is felhasználhatók.

### Minijátékok
- Szerencsekerék: napi 1 ingyen pörgetés, max. 5 gyűlik, súlyozott színek. Csak ingyenes vagy prémium
  valutás pörgetés, valódi pénz nincs.
- Szafari: kártyarács (3×3, 4×4, 5×5), benzin a lépésekhez, terep, csapdák, nyomok. Naponta egy út,
  régiónként más állatok.

### Asszisztensek
- Hat fajta (etetés, itatás, tisztítás, simogatás, gyógyítás, bevételgyűjtés) és egy, amely mind a hatot
  egyszerre indítja, ha mind aktív. Egy kattintással elvégzik a feladatot az összes kifutón (a
  készletet ugyanúgy fogyasztják). Bérlés: 1 hét prémiumért vagy 1 nap sok alappénzért.

### Bővítés, második állatkert
- A fő állatkert 10 szintenként ingyen bővül, előbb prémiumért.
- Egy adott szint után megnyílik a második állatkert, saját vonzerővel, közös pénztárcával, szerszámos
  bővítéssel.

### Események
- Valós naptárhoz kötött beépített események (Valentin, húsvét, Halloween, karácsony, a mentés
  születésnapja), saját gyűjthető eseményvalutával, exkluzív állattal, kifutóval, dísszel. Szerver nem kell.
- Kölcsönállat-kihívás és állatcsere (NPC ritka fajt ad kitenyésztett alfajért) is beépített esemény.
- A cirkuszos lootbox kimarad.

## Előrehaladás (a végtelen játék szabálya)

- A szintlépéshez szükséges XP **a jól működő állatkert várható XP-bevételéhez kötött**:
  `xpToNext(L) = expectedXpPerActiveMinute(L) × targetMinutes(L)`. Ahogy nő a bevétel (új fajok,
  nagyobb terület), úgy nő az igény, de egy szint aktív ideje közel állandó marad.
- **Referencia-játékos** (Alex döntése): napi 2–3 alkalom, egyenként 10–20 perc. A szimulátor ezt
  modellezi, és két mércét mér: aktív perc szintenként és naptári idő szintenként.
- Kiinduló célértékek (a szimulátorral kell beállítani és mérni): 1–10. szint 3–15 perc szintenként,
  10. szint után kb. 30 aktív perc szintenként, ami a referencia-játékosnak nagyjából napi egy szint.
  **Kemény plafon: egy szint soha ne tartson két naptári napnál tovább** a referencia-játékosnak.
  Ez a végtelenségig így marad.
- A gondozási mérők fogyási idejét ehhez kell igazítani: az eredeti arányok (simogatás gyors,
  tisztítás lassú) maradnak, de a leghosszabb idők rövidülhetnek, ha a szimulátor szerint a naptári
  plafon sérülne.
- Amikor a terület és a fajok elérik a maximumot, a bevétel ellaposodik, így az igény is: nincs
  exponenciális fal. A szintlépés továbbra is ad prémium valutát és jutalmat.
- Szintplafon nincs. Későbbi szinteken is van cél: alfajok, gyűjtemények, díjak, események,
  az állatkert vonzereje.

## Állatmodellek (kockázat)

- Ingyenes CC0 animált csomagok (Quaternius: Animated Animal Pack, Farm Animal Pack, Animal Pack Vol.2,
  Animated Fish Bundle) főleg háziállatot és erdei állatot adnak (alpaka, láma, zebra, ló, szarvas,
  róka, farkas, sas, halak). Az ikonikus állatkerti fajok (oroszlán, elefánt, zsiráf, pingvin, panda)
  hiányoznak.
- **0. fázis, technikai próba:** 2–3 egzotikus fajon kipróbálni két forrást: AI 3D-generálás
  négylábú automata rigeléssel, és egy fizetős low-poly csomag. Mérce: egységes stílus a CC0
  modellekkel, használható animációk (áll, jár, eszik), teljesítmény. Az eredmény alapján Alex dönt
  (költség, minőség). Saját modellezés nem opció, Alex nem modellez.
- Az első változat a CC0 fajokkal indulhat, hogy a játéklogika ne várjon a modellekre.
- **Alfajok nem külön modellek** (Claude döntése): az alapmodell átszínezése vagy textúraváltozata,
  esetleg kis méretkülönbséggel vagy kiegészítő elemmel (sörény, minta). Így egy faj = egy rigelt modell.
- **Kifutófejlesztés látványa** (Claude döntése): az alapkifutó geometriája marad, szintenként új
  díszelemek kerülnek bele (szikla, fa, víz, kerítés). Nem kell kifutónként öt modell.
- **Tartalmi cél** (Claude javaslata): kb. 30 alapfaj és kb. 12 kifutótípus jelenti a „teljes” első
  kiadást, ez fajonként 3 alfajjal kb. 120 állatváltozat. Az eredeti 92 fajos mérete nem cél, a
  tartalom adatvezérelten később bővíthető.
- Teljesítménycél (tervezői kiindulás, mérni kell): 30 kifutó × 4 állat + 40 látogató.
  **Elsődleges eszköz Alex laptopja** (Chrome), itt 60 fps. Másodlagos, alacsonyabb prioritású:
  Samsung Galaxy Tab S7 FE (Android, Chrome), itt legalább 30 fps és érintéses vezérlés.

## Ütemezés (a terv szerinti sorrend)

0. **Technikai próba** (az alaphurokkal párhuzamosan is mehet): egzotikus modellforrás, teljesítménymérés
   laptopon és a Tab S7 FE-n, Cloudflare Pages előnézet.
1. **Alaphurok:** pálya, lerakás, ösvény, dísz, bolt, 5–8 faj, négy mérő, takarmánykészlet, alappénz,
   XP és szintek, mentés, felzárkózás betöltéskor, egyensúly-szimulátor.
2. **Szaporítás:** kifutós szaporítás, labor, bölcsőde, alfajok, mancsnyom és kifutófejlesztés, biombónusz.
3. **Célok és prémium:** napi célok, díjak, gyűjtemények, prémium valuta és felhasználása, asszisztensek.
4. **Minijátékok és tér:** szerencsekerék, szafari, bővítés, második állatkert.
5. **Események és PWA:** naptári események, telepíthetőség, offline indulás.
6. Később: többjátékos (szinkronszerver, barátok, látogatás).

## A builderre bízva

- Konkrét számok (árak, idők, XP-értékek) az eredeti számokból kiindulva, a szimulátorral hangolva.
- Saját nevek (játék, valuták, asszisztensek, fajok magyar nevei), saját leírások és trivia.
- Teljesítménytechnikák (animáció ritkítása távolról, LOD, példányosítás, látogatók számának korlátozása).
- Kamera- és érintésvezérlés részletei (húzás, csípő nagyítás, forgatás 90°-onként vagy fix).
- Hang és zene forrása (CC0), UI vizuális stílusa.
