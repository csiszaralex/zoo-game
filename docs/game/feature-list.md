# Mi kell ahhoz, hogy a játék kész legyen, és mindenki élvezze?

Készült: 2026-12-22, négy független átnézésből (játéktervezés, végigjátszás új játékosként, technikai állapot, tartalom és
műfaj). A mai szabályokat a `docs/game/how-the-game-works.md` írja le, ez a dokumentum csak a teendőket.

**Jelölések**

- **Fontosság:** *kell* = enélkül nem kész, *jó* = sokat ad hozzá, *ráér* = később vagy talán soha.
- **Méret:** S = egy feladat, M = egy terv néhány feladattal, L = több terv.
- **Kalibrálás:** az XP-táblát újra kell mérni (`pnpm simulate --calibrate`), előtte a #72-t érdemes megoldani.
- **Bizonyíték:** a ✔ jelű állítást a négy átnézés után külön is ellenőriztük a kódban, futtatva vagy képen. A többi az
  átnézők mérése vagy olvasata, a megvalósítás előtt érdemes újra megnézni.

## 1. Összkép

**Ami már jó, és meg kell őrizni:** az állatok és az erdő látványa, a gondozás körmenüje, a lerakás élő indoklása, az
ösvényrajzolás, a szintlépés ablaka, a család és a gének, a mért szintgörbe, és hogy a távollét nem büntet.

**Ami hiányzik, öt mondatban:**

1. **Az első óra nem mondja meg, mit csinálj.** Nincs cél és nincs első lépés, a térkép első gondozást kérő buborékja kb.
   40 perc után jelent meg.
2. **A késői játék ugyanaz a kör, sok kattintással.** Érkezéskor kb. 140 gondozó kattintás vár (35 kifutó × 4 mérő), a
   buborékok megnyitásával és a begyűjtéssel együtt kb. 200.
3. **Nincs hosszú távú cél.** A 34. szint után nem jön új faj, a pénz a 30. és a 40. nap között elveszti a szerepét, a prémium
   pedig semmire nem költhető ✔.
4. **A legérdekesebb rendszer, a tenyésztés visszafog.** Aki helyet csinál a kölyköknek, lassabban halad, mint aki nem
   tenyészt ✔ (lásd E1).
5. **A játék néma, és nem elég biztonságos.** Hang nincs ✔, egy olvashatatlan
   mentés helyére pedig új játék íródik ✔.

**Mikor kész?** Akkor, ha:

- egy új játékos magyarázat nélkül eljut az első kölyökig, és közben mindig tudja, mi a következő lépés;
- egy 5 és egy 12 perces belépés is ad egy lezárt, jó érzésű kört;
- a 34. szint után is van választható cél és döntés;
- haladás nem veszhet el hiba, frissítés vagy félrekattintás miatt;
- a játék laptopon folyamatos, tableten és telefonon használható, vagy világosan jelzi, hogy számítógépre készült.

## 2. A lista

### A. Biztonság: semmi ne vesszen el

**A1. Olvashatatlan mentés helyreállítása** (kell, M, #3)
- Ma: a hibás mentésről készül másolat, de új játék indul, és rögtön be is ütemezi a saját mentését ✔ (`loadGame`,
  `initGameStore`). A másolat a felületről nem érhető el.
- Legyen: helyreállító képernyő három gombbal: mentés letöltése, újrapróbálás, új játék. Új játék csak kifejezett kérésre
  indul. A Beállításokban látszanak és visszatölthetők a félretett mentések.

**A2. Hibaképernyő az üres oldal helyett** (kell, M, #5)
- Ma: indulási hibánál 20 másodperc töltés, utána üres oldal. Megjelenítési hibánál azonnal üres oldal. WebGL hiányára nincs
  üzenet.
- Legyen: „Valami elromlott” képernyő újratöltéssel, mentésletöltéssel és másolható hibajelentéssel (verzió, böngésző, videokártya, hiba, személyes
  adat nélkül). WebGL-ellenőrzés indulás előtt. Az azonosító ne `crypto.randomUUID`-dal készüljön.

**A3. Látható mentési hiba** (kell, S, #3)
- Ma: a sikertelen írás csak a konzolba kerül ✔ (`createDebouncedSaver`), és nem próbálja újra.
- Legyen: újrapróbálás, közben állandó sáv: „A mentés most nem sikerül”, exportáló gombbal.

**A4. Napi másolatok és tartós tárolás** (kell, M, #3)
- Legyen: három napi másolat és egy import előtti, a Beállításokból visszatölthetők. Az első valódi haladás után a játék tartós
  tárolást kér a böngészőtől (`navigator.storage.persist`).

**A5. Mentésverziók** (kell az első nyilvános kiadáshoz, M, #3)
- Ma: a séma többször változott, a verziószám 1 maradt, ezért egy visszaállított régebbi kiadás hibásnak látja az új mentést.
- Legyen: minden sémaváltozás új verzió átírással, és verziónként egy befagyasztott tesztmentés. A tesztidőszak alatt még nem kell.

**A6. Visszavonás eladásnál és bontásnál** (KÉSZ, #2)
- Az eladás kb. 8 másodpercig visszavonható, a bontó mód előre kiírja az összeget és a leválasztást, a bolt kifizeti a várakozó bevételt
  (`how-the-game-works.md` 3.4 és 10.1).
- Szándékosan kimaradt: a megerősítő ablak (a visszavonás mellett csak plusz kattintás lenne), és hogy a modell is kattintható legyen bontáskor
  (a sáv már megnevezi, mit adnál el).

**A7. A várakozó pénz ne ugorjon** (jó, M, új, kalibrálást ellenőrizni)
- Ma: a be nem gyűjtött belépőpénz a pillanatnyi vonzerővel számolódik újra. Egy 5 napos parkban az összes állat eladása ugyanabban a
  pillanatban 5538-ról 5304-re vitte ✔. Nagy vételnél felfelé ugrik.
- Legyen: `settleAdmissions` minden vétel, eladás, lerakás és áthelyezés előtt.

**A8. Végigfutó teszt a kész játékon** (kell, M, új)
- Ma: a tesztek a szabályokat fedik, a futó játékot semmi nem próbálja ki. A main ág nem védett ✔.
- Legyen: böngészős teszt a CI-ben (új játék, kifutó, állat, újratöltés után megvan, import, hibás mentés, második lap), és csak
  zöld CI-vel lehessen a main ágba merge-ölni.

### B. Az első óra

**B1. Első lépések** (kell, M, új, a D1-gyel együtt tervezve)
- Legyen: kihagyható, állapotból számolt lista, amely mindig a következő gombra mutat: szavanna, két zebra, ösvény, víz és fű, első
  etetés, első bolt, első begyűjtés, első kölyök. Lépésenként kis jutalom.

**B2. Azonnal legyen mit csinálni** (kell, S, új, a szintgörbét ellenőrizni)
- Ma: a zebra első gondozása kb. 4,5 perc után lehetséges, a buborék a 27. perc körül jön.
- Legyen: egy új játék első állatai éhesen és szomjasan érkeznek, így az első percben megvan az első etetés.

**B3. Kitöltött 12–60. perc** (kell, M, új)
- Ma: folyamatos játéknál a 3. szint a 12., a 6. szint a 61. percben jön (szimuláció).
- Legyen: egyszeri „először” jutalmak (első bolt, első bónusz, első kölyök), és egy korai, biztos születés. A balance tesztek kapjanak egy
  folyamatosan játszott első órát.

**B4. „Mikor?” a „nem” helyett** (kell, S, új)
- Ma: a frissen lerakott bolt pirosan írja, hogy „Még nincs mit begyűjteni”, a gondozógomb pedig azt, hogy most nincs rá szükség.
- Legyen: „6 perc múlva” semleges színnel. Az érme az első kész ciklus után jelenjen meg a bolt fölött: ma csak a 12 órás tároló 20%-ánál
  látszik ✔, vagyis 2 óra 24 perc után. A mérő ne mutasson 5/5-öt, ha már lehet gondozni.

**B5. Érthető kártyák** (jó, S, új)
- Legyen: a kifutó kártyáján látszik, mely állatok szeretik. A vételi listában elöl a megnyitott és ide illő állatok, a zároltak
  összecsukva. A sűrű számszöveg helyett ikonok, az XP a „Részletek” alatt.

**B6. Félrevezető szövegek** (jó, S, új)
- „Hatás: nincs” a földúton: írja azt, hogy a bejárathoz köt. „Még nincs feloldva”: írja ki a szintet. A génteszt „Nincs szabad hely”
  szövege helyett: „Előbb vegyél génteszt helyet”.

### C. Kényelem és visszajelzés

**C1. Gondozás végighúzással** (kell, M, új, a #55 helyett)
- Ma: lásd az összkép 2. pontját.
- Legyen: kiválasztasz egy gondozást (például etetés), és nyomva tartva végighúzod a kifutókon. Amin áthaladsz, azt gondozod. Az út és a sorrend a
  tiéd marad, a kattintások többsége eltűnik. Ugyanígy működjön a begyűjtés és a takarítás.
- Alex döntése: jó, de a rendszeres játékot is jutalmazni kell (ezért volt a betegség ötlete). Büntetés helyett az E5 adja a jutalmat, ezért
  a kettő együtt készül. A „Mindet” gomb elvetve marad (`2026-12-11-care-design.md`).

**C2. „Tele” gomb a Készlet panelen** (kell, S, a #41 folytatása)
- Ma: az étel alapkapacitása 200, így a +200 csomag már 1 egység készletnél is letiltott ✔. A legjobb kedvezmény tároló nélkül szinte
  elérhetetlen.
- Legyen: „Tele: +N” gomb az N-hez járó kedvezménnyel. A gondozás hiányzó készletnél vegye meg a hiányt egy kattintással, a kiírt áron.

**C3. „Míg távol voltál”** (kell, M, új)
- Ma: 9 óra után két üzenet jelenik meg 3 másodpercre, nevek nélkül.
- Legyen: egy kártya kb. egy óra távollét után: várakozó érmék egy gombbal, a kölykök névvel és ugrással, kész párosítások és tesztek, egy
  javasolt első lépés. Csak jó hírek.

**C4. Hang** (kell, M, új)
- Legyen: halk parkzaj, rövid hang kattintásra, érmére, gondozásra, születésre, szintlépésre, építésre, és néhány állathangcsoport.
  Külön hangerő a zajnak és a hatásoknak, némítás, első kattintás előtt csend. Fontos információ sosem csak hangban. CC0 vagy
  licencelt hangok, forrással.

**C5. A körmenü mindig látszódjon** (kell, S, új)
- Ma: 1536×730-as nézetben a legfelső kifutó körmenüje a felső sáv alá csúszik, az Etetés és az Itatás nem érhető el ✔.
- Legyen: a menü a látható területen belül marad, közben a többi buborék eltűnik.

**C6. Kisebb kényelmi javítások** (jó, darabonként S)

| Mi | Miért | Issue |
|---|---|---|
| Boltinfó: mennyit hoz, mikor kész, mikor telik meg | ma a boltra kattintva csak begyűjteni lehet | új |
| Eladott utódok összecsukva („+N eladott”) | a késői állatlapon több képernyőnyi, a párosítást lenyomja | új |
| Sürgősség szerinti, kizoomolva kisebb buborékok | 35 egyforma buborék takarja az állatokat | új |
| Kifutónév a fajjal („Rét, rókák”) vagy átnevezés | több „Rét” között nem tudni, melyikről szól az üzenet | új |
| Egyszer kiírt XP | ma lebegve és üzenetben is megjelenik | új |
| A betöltés a modellek megjelenéséig tart | a késői park üres kifutókkal nyílt (dev szerveren látva) | új |
| Beállítások: hang, minőség, mozgáscsökkentés, új játék, súgó | ma csak export, import és stáblista van | új |

### D. Cél és gyűjtés

**D1. Három cél, nyomás nélkül** (kell, M, #45 átalakítva)
- Legyen: egy cél mostanra („adj bónuszt 3 kifutónak”), egy a hétre („nevelj kölyköt új fajból”), és egy, amit a játékos tűz ki (faj, színváltozat).
  Nem járnak le, ingyen cserélhetők, nincs sorozat, jutalmuk érme és prémium, XP nem.
- Eltérés az issue-tól: a 4 órás frissülés kimarad, mert a gyakori benézést jutalmazza.

**D2. Állatkönyv és album** (kell, M, #46)
- Ma: 21 színváltozat van, de semmi nem jelzi, hogy léteznek. 60 szimulált nap kb. 2400 születéséből három magon 2, 1 és 4 változat jött
  elő, igaz, a szimulált játékos nem vadászik rájuk.
- Legyen: fajonként egy lap képpel, 2–3 ellenőrzött valós ténnyel és rekorddal. A változat az első felbukkanásig sziluett, utána ott az
  első állat neve és a dátum. A kész lap díszt vagy címet ad.

**D3. Tenyésztési tippek** (kell, S–M, új, a D2 része)
- Legyen: tesztelt szülőknél a párosítás kiírja a változat esélyét. A hordozó jelet kap a listában. Az album megmondja, mi hiányzik („van
  egy hordozód, kell egy nem rokon második”). Az új változat külön ünneplést kap, és a panel a saját színű portréját mutatja.

**D4. Fajmentő program** (talán, L, új)
- Alex döntése: lehet, de a szafari (G5) és a sok új faj (G2) fontosabb cél.
- Miért: ez adna végtelen célt, és értelmet a sok kölyöknek. 60 nap alatt 2274 felnőttet ad el a szimulált játékos.
- Legyen: a játékos a nálunk született felnőtteket szabadon engedheti. Fajonként egy vad táj telik meg élettel. Az új vérvonal többet
  ér, ezért a rokonság végre számít. A szakaszok látványt, táblát és címet adnak, a végük után a cél lineárisan nő tovább. XP nem jár érte.
- Döntés, amit teremt: eladom, megtartom vagy szabadon engedem?

**D5. Kedvencek és élettörténet** (jó, S, új)
- Legyen: csillagozható állat, amelyet nem lehet véletlenül eladni, rövid idővonallal (született, első kölyök, változat).

### E. Gazdaság és döntések

**E1. A tenyésztés ne fogjon vissza** (kell, M, új, kalibrálás)
- Ma, a 60. nap szintje az 1. magon ✔ (átnézői szimulátormásolattal, saját újrafuttatással):

| Játékos | Szint | El nem költött érme |
|---|---|---|
| referencia: helyet csinál a kölyköknek és párosít | 61 | 3 ezer |
| ugyanaz, de helycsinálásért nem ad el felnőttet | 74 | 7,9 millió |
| nem tenyészt | 70 | 9,6 millió |

- Két külön hiba: a szimulált játékos rosszul játszik, és a szabály is rossz, mert a kölyök elfoglalja egy XP-t adó felnőtt helyét.
- Legyen: olcsóbb párosítás (ma a faj árának 50%-a) és több értelem a kölyöknek (album, tippek, szafari). A szintlépés sebessége
  változhat. Külön kölyökhely nem lesz: Alex kétszer is elvetette (`2026-12-06-breeding-4-design.md`). Előbb a referenciajátékos szabályát kell javítani, mert **az XP-tábla ma a gyengébb játékmódra van hangolva**: aki jobban játszik,
  a tervezettnél gyorsabban halad.

**E2. Számítson a kifutó típusa** (kell, S–M, #44 és #17, kalibrálást ellenőrizni)
- Ma: a szimulált park 35 kifutójából 25 rét, és csak 4 faj él a javasolt típusban. A jegesmedve is réten van ✔.
- Legyen: vonzerőbónusz a javasolt típusban (levél jelzi), büntetés soha. XP-bónusz ne legyen. A kifutó helyben átalakítható legyen az
  árkülönbségért.

**E3. Mire jó a prémium?** (kell, S–M, #43 átalakítva)
- Ma: a 60. napra 190 gyűlik össze, és semmi nem költi ✔.
- Alex döntése: a prémium taktikai készlet legyen, ahol az a kérdés, mikor és mire használod el. Időátugrás is lehet.
- Javaslat (még nem elfogadott): kevés jön, és minden felhasználás ugyanabból a készletből megy, ezért választani kell:
  - *időátugrás:* egy futó párosítás, bölcsőde vagy génteszt azonnal kész, a hátralévő idő szerinti áron, így nem mindegy, mikor használod;
  - *biztosíték:* egy párosítás biztosan sikerül, a ritka fajoknál és változatoknál ér a legtöbbet;
  - *nyílt nap:* néhány órán át több látogató, és akkor éri meg, ha a park tiszta és gondozott;
  - *szafari:* plusz lépés vagy második esély egy nyomhoz (G5).
- Korlát: érmét, XP-t és fajt közvetlenül ne lehessen venni belőle. Az árakat a prémium bevételéhez (szintenként 3) kell mérni.

**E4. Parkjellem a 35. szinttől** (jó, M, új)
- Legyen: öt szintenként választás három tartós tulajdonságból, például éjszakai park (tovább gyűlik a belépő), családi park (a kölykök
  jobban vonzanak), kutatópark (olcsóbb génteszt). Érméért később cserélhető, XP-t nem érint.

**E5. A rendszeres játék jutalma** (kell, S–M, új, kalibrálás)
- Alex kérése: a rendszeres játék érjen többet, de betegség nélkül.
- Ma: napi egy 12 perces belépéssel a 60. napra a 32. szint jön ki, a leglassabb szint 72 óra.
- Legyen: a nap első gondozási köre többet ér. Aki kihagy egy napot, semmit nem veszít, és nincs megszakadó sorozat. A balance tesztek kapjanak napi
  egyszeri játékost is.

**E6. Változatos díszek** (jó, S, új)
- Ma: a díszek kb. 4 óra alatt megtérülnek, akárhány egyforma van belőlük, a szökőkút pedig mindet veri.
- Legyen: a közeli egyformák egyre kevesebbet érjenek.

**E7. Víztorony és raktár fejlesztése** (jó, S–M, #42)
- Legyen: egy-egy épület, szintenként nagyobb kapacitással. A C2 után kevésbé sürgős.

### F. Élet és alkotás

**F1. Egyéniség** (kell, M, új, #48 és #49 mellett)
- Ma: egy faj két állata között csak a járás sebessége tér el, kb. 10%-kal.
- Legyen: kb. 8 jellem (álmos, kíváncsi, barátkozós, falánk, félénk…), egy mondattal az állatlapon, és látható különbséggel: mennyit pihen,
  milyen közel megy a többihez, hogyan fogadja a simogatást. Bevételre nem hat, hogy senki ne adja el a „rosszat”.

**F2. Több dísz, forgatás** (kell, M, új, a pénzmérleget ellenőrizni)
- Ma: 10 dísz és egy kuka van, az utolsó a 18. szinten nyílik ✔, forgatni semmit nem lehet. A 35–60. szint 26 szintjéből 18 semmit nem
  nyit.
- Legyen: 90 fokos forgatás díszeknél és boltoknál, 20–30 új dísz témák szerint (kert, szavanna, erdő, tél, játszótér), a 12. és a 60. szint között
  elosztva úgy, hogy ne maradjon üres szint. Többségük a már használt Kenney csomagokból.

**F3. Reagáló látogatók** (jó, M, új)
- Legyen: megállnak a kerítésnél, az állat felé fordulnak, néha ikonbuborék jelenik meg fölöttük (szív, kuka, pad, étel). Kattintásra egy mondat egy
  valódi állatról. Később csoportok (család, fotós, iskolás) eltérő kedvencekkel.

**F4. Élőbb állatok** (jó, M, #48, #49, #11)
- Legyen: az állat az ételkupachoz megy, a kupac fogy, van fekvés és alvás, a kölyök követi a szülőt, mozog a farok.

**F5. Napszakok** (jó, M, új)
- Legyen: lassú fényváltás vagy a valódi idő szerinti fény, „mindig nappal” kapcsolóval, világító lámpákkal. Játékhatása nincs. Később eső és hó.

**F6. Fotómód** (jó, S–M, új)
- Legyen: felület elrejtése, közelebbi nézet, kép mentése a gépre. A kép az album lapjára is kitehető.

**F7. Látogatók és autók arányosan** (jó, S, #47)
- Ma: a parkoló a 13. szint körül megtelik, utána a növekedés nem látszik.

**F8. Kifutófejlesztés** (jó, M, #52 átalakítva)
- Legyen: érméért látható elemek (medence, mászóka, menedék), amelyeket az állatok használnak. Külön mancsnyom valuta ne legyen.

### G. Bővítés és tartalom

**G1. Telekbővítés** (kell, L, #54, kalibrálás)
- Ma: a telek a 18. szinten megtelik (szimuláció), utána építeni csak bontással lehet.
- Legyen: érméért vehető sávok kb. a 20. szinttől, saját tájelemmel (patak, domb, öreg fák), lineárisan növő áron. Csak a C1 és a H2
  után, mert minden új kifutó újabb kattintás és rajzolnivaló.

**G2. Sok új faj, szakaszosan** (kell, fő cél, L, #69, #50, #17, kalibrálás)
- Alex döntése: a sok-sok új faj a játék egyik fő célja.
- Ma: 34 faj van, köztük egy madár és egy majom sincs, és a 34. szint fölött nem nyílik új.
- Legyen: először flamingó, majd pingvin, egy majom és egy nagy futómadár. Utána a rét, a sziklás és a sarki kifutó hosszú üres szakaszai. Ne
  szintenként egy, hanem elosztva. Mindegyikhez albumlap és színváltozat.

**G3. Nagyobb főépület** (jó, M, #70)
- Legyen: a park rangjával együtt nő (például a 10., 25. és 40. szinten), így a haladás messziről is látszik.

**G4. Évszakok és évfordulók** (jó, M, #60 átalakítva)
- Legyen: évente visszatérő díszek, a mentés születésnapja. Eseményvaluta, lejáró ajánlat és kizárólagos állat ne legyen.

**G5. Szafari** (kell, fő cél, L, #58)
- Alex döntése: a szafari a játék másik fő célja.
- Az eredeti terv: kártyarács, lépésenként fogyó üzemanyag, terep, csapdák, nyomok, naponta egy út, régiónként más állatok.
- Legyen: rövid, döntésekkel teli út, amely új fajt, ritka génhordozót vagy friss vérvonalat ad, így a tenyésztést és az albumot is szolgálja.
  A részletekhez külön terv kell.

### H. Mindenkinek: gépek, kezek, szemek

**H1. Tablet és telefon** (jó, S az üzenet, M–L a teljes támogatás, #4)
- Alex döntése: a játék elsődlegesen laptopra készül.
- Ma: érintésre a lerakás és a bontás azonnal megtörténik, előnézet nélkül. A leírások csak rámutatásra jönnek elő.
- Legyen: a kiadáshoz barátságos „számítógépen a legjobb” üzenet. A teljes támogatás (első koppintás előnézet, második megerősítés, (i) gomb,
  `h-dvh`, álló nézet) később jöhet.

**H2. Sebesség és minőségi szintek** (kell, M–L, #4 és új)
- Ma: a teli parkban 38 képkocka másodpercenként (`docs/perf/2026-12-animals-and-visuals.md`), a végigjátszáskor a 49. szintű parkban 23–24
  (dev szerver, integrált Intel videokártya, bekapcsolt fejlesztői bővítmény, tehát nem összehasonlítható a másikkal).
- Legyen: friss mérés a kész kiadáson, utána alacsony, közepes és magas minőség automatikus választással (felbontás, árnyék, animáció), és
  egyszerűbb állatmodell távolról.

**H3. Hozzáférhetőség** (jó, S–M, új)
- Legyen: állítható szövegméret, mozgáscsökkentés a 3D térképen is, ikon minden piros és zöld jelzés mellett, olvasható zárolt kártyák, később
  teljes billentyűzetes játék.

**H4. Saját név és arculat** (kell a kiadáshoz, S, új)
- Ma: a lap címe „Zoo”, nincs ikonja, leírása és megosztóképe.
- Legyen: önálló, más játékra nem hasonlító név, ikon, leírás, megosztókép.

**H5. Telepíthető, offline is indul** (jó, M, #61): az A5 után, biztonságos frissítési üzenettel.

**H6. Gyorsabb betöltés** (jó, M, új): tömörített modellek (ma 19,3 MB) és hosszú gyorsítótár.

**H7. Licencek pótlása** (kell a kiadáshoz, S, új): a hiányzó színváltozat-textúrák, ikonok és programkönyvtárak a listában.

**H8. Angol nyelv** (ráér, M, új): a 348 szöveg már egy fájlban van. Akkor érdemes, ha a szövegek leülepedtek.

### I. Ráér

| Mi | Issue | Megjegyzés |
|---|---|---|
| Szabad építés mód (külön mentés, minden nyitva) | új | kisgyerekeknek és építőknek |
| Dísz elrakása eladás helyett | új | ma 20%-ot ér vissza |
| Elnevezhető parkrészek | új | az F2 után |
| Génlabor külön épületben | #51 | a G1 után, ma nincs hely |
| Keresztezés | #53 | a D2 után, előbb a mostani változatok legyenek láthatók |
| Jövőbe állított óra javítása | #3 | ma befagyasztja a bevételt |

## 3. Amit nem csinálunk meg

Alex jóváhagyta, a négy issue lezárva.

- **Szerencsekerék (#57):** döntés nélküli ajándék, és a mindennapos benézést jutalmazza.
- **Bérelt asszisztensek (#55):** ha fizetni kell azért, hogy ne kelljen kattintani, akkor a kattintás a baj. A C1 ezt oldja meg.
- **Betegség (#56):** a ritkán belépőt büntetné, és még egy kötelező kör lenne.
- **Második állatkert (#59):** megkettőzi a gondozást. A növekedés érzését a G1 és a G5 is megadja.
- **Sorozatok, lejáró ajánlatok, ranglisták, prémiumhoz kötött faj vagy telek.**

## 4. Javasolt sorrend

1. **Biztos alap:** A6 (kész), A1–A4, A8, #72. Előbb legyen biztonságos, mert innentől egyre értékesebbek a mentések.
2. **Jó első óra:** B1–B4, C2, C5, D1. Ettől marad itt egy új játékos.
3. **Jó mindennapok:** C1 az E5-tel, C3, C4, a C6 legjobbjai.
4. **Gyűjtés és egyéniség:** D2, D3, F1, F2.
5. **Fő célok:** G2 első szakasza, G5, és velük együtt E1, E2, E3. Az új fajok, az E1 és az E2 egy közös kalibrálást kapnak.
6. **Hely és hosszú táv:** H2, G1, a G2 további szakaszai, E4, talán D4.
7. **Kiadás:** A5, H1, H4, H7.
8. **Utána, kedv szerint:** F3–F8, G3, G4, H3, H5, H6, H8.

**Ha csak öt dolog készül el még:** B1 (első lépések), C1 (végighúzás), D2 és D3 (album tippekkel), G2 (új fajok), G5 (szafari).

## 5. Alex döntései (2026-12-22)

1. **C1:** jó a végighúzás, és a rendszeres játék kapjon jutalmat (E5).
2. **D4:** talán. A fő cél a szafari (G5) és a sok új faj (G2).
3. **E1:** külön kölyökhely nem lesz, a szintlépés sebessége változhat.
4. **E3:** a prémium stratégiai készlet, az időátugrás is belefér. A konkrét felhasználásokról még dönteni kell.
5. **H1:** elsődlegesen laptopra készül.
6. **3. fejezet:** az issue-k lezárva.

## 6. Mit nem tudunk

- Valódi játékos még nem próbálta ki ebben az átnézésben. A fenti „érzések” az átnézők véleményei. **A legtöbbet 3–5 ismerős
  megfigyelt első 20 perce tanítana**, ezt az 1. és a 2. lépés után érdemes megszervezni.
- Nem készült mérés valódi tableten, telefonon, Safariban és Firefoxban, sem a kész kiadás sebességéről.
- A szimulált játékos tökéletesen kattint, nem díszít, és nem vadászik színváltozatra.
