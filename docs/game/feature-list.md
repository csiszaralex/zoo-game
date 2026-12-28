# Mi kell ahhoz, hogy a játék kész legyen, és mindenki élvezze?

Készült: 2026-12-22, négy független átnézésből (játéktervezés, végigjátszás új játékosként, technikai állapot, tartalom és
műfaj). A mai szabályokat a `docs/game/how-the-game-works.md` írja le, ez a dokumentum csak a teendőket.

**Jelölések**

- **Fontosság:** *kell* = enélkül nem kész, *jó* = sokat ad hozzá, *ráér* = később vagy talán soha.
- **Méret:** S = egy feladat, M = egy terv néhány feladattal, L = több terv.
- **Kalibrálás:** az XP-táblát újra kell mérni (`pnpm simulate --calibrate`).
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
5. **A játék néma.** Hang nincs ✔ (C4).

**Mikor kész?** Akkor, ha:

- egy új játékos magyarázat nélkül eljut az első kölyökig, és közben mindig tudja, mi a következő lépés;
- egy 5 és egy 12 perces belépés is ad egy lezárt, jó érzésű kört;
- a 34. szint után is van választható cél és döntés;
- haladás nem veszhet el hiba, frissítés vagy félrekattintás miatt;
- a játék laptopon folyamatos, tableten és telefonon használható, vagy világosan jelzi, hogy számítógépre készült.

## 2. A lista

### A. Biztonság: semmi ne vesszen el

**A1. Olvashatatlan mentés helyreállítása** (KÉSZ, #3)
- Helyreállító képernyő három gombbal, új játék csak kifejezett kérésre, a félretett mentések a Beállításokban
  (`how-the-game-works.md` 12.).

**A2. Hibaképernyő az üres oldal helyett** (KÉSZ, #5)
- Indulási és megjelenítési hibánál, valamint WebGL 2 nélkül hibaképernyő jön újratöltéssel, mentésletöltéssel és másolható
  hibajelentéssel (`how-the-game-works.md` 12.).

**A3. Látható mentési hiba** (KÉSZ, #3)
- A sikertelen mentést a játék újrapróbálja, közben sáv figyelmeztet letöltő gombbal (`how-the-game-works.md` 12.).

**A4. Napi másolatok és tartós tárolás** (KÉSZ, #3)
- Három napi másolat és egy import előtti, a Beállításokból visszatölthetők. A 2. szinttől a játék tartós tárolást kér
  (`how-the-game-works.md` 12.).

**A5. Mentésverziók** (KÉSZ, #3)
- Minden változás új verzió átírással, másolattal az átírás előtt, és verziónként egy befagyasztott tesztmentéssel. Az újabb verziójú mentésnél a
  játék az oldal frissítését kéri (`how-the-game-works.md` 12.).
- Ettől kezdve minden változtatásnak meg kell őriznie a meglévő parkokat (Alex, 2026-12-28).

**A6. Visszavonás eladásnál és bontásnál** (KÉSZ, #2)
- Az eladás kb. 8 másodpercig visszavonható, a bontó mód előre kiírja az összeget és a leválasztást, a bolt kifizeti a várakozó bevételt
  (`how-the-game-works.md` 3.4 és 10.1).
- Szándékosan kimaradt: a megerősítő ablak (a visszavonás mellett csak plusz kattintás lenne), és hogy a modell is kattintható legyen bontáskor
  (a sáv már megnevezi, mit adnál el).

**A7. A várakozó pénz ne ugorjon** (KÉSZ, jó, M, új)
- Ma: a be nem gyűjtött belépőpénz a pillanatnyi vonzerővel számolódik újra. Egy 5 napos parkban az összes állat eladása ugyanabban a
  pillanatban 5538-ról 5304-re vitte ✔. Nagy vételnél felfelé ugrik.
- Lett: minden változás előtt rögzül az addig gyűlt összeg (`settleAdmissions`), a születésnél és a felnövésnél is. Az XP-tábla újra
  lett mérve: a referenciajátékos a 60. napon a 63., 63. és 64. szinten tart a korábbi 64. helyett (1–3. mag).

**A8. Végigfutó teszt a kész játékon** (KÉSZ)
- A CI böngészőben is kipróbálja a kész játékot (`e2e/game.e2e.ts`, `pnpm test:e2e`): kifutó, állatpár és újratöltés, második
  lap, export és import, olvashatatlan mentés, hiányzó WebGL.
- A main ágba csak PR-rel és zöld `check` és `browser` után lehet merge-ölni (GitHub-szabály: „main: green CI”).

### B. Az első óra

**B1. Első lépések** (KÉSZ)
- Kihagyható, állapotból számolt lista nyolc lépéssel az első kölyökig, kiemelt gombokkal és nyíllal a pályán. Lépésenként 50 érme,
  a végén 5 prémium (`how-the-game-works.md` 7.4).

**B2. Azonnal legyen mit csinálni** (KÉSZ)
- A park legelső állata éhesen és szomjasan érkezik (`how-the-game-works.md` 5.2).

**B3. Kitöltött 12–60. perc** (KÉSZ)
- Biztos első kölyök, az első lépések jutalma, és hat egyszeri kezdő cél (`how-the-game-works.md` 7.5). A balance tesztek egy folyamatosan
  játszott első órát is mérnek.

**B4. „Mikor?” a „nem” helyett** (KÉSZ)
- A túl korai begyűjtés és gondozás azt írja, hány perc múlva lehet. A bolt érméje az első kész ciklus után megjelenik, és a mérő nem mutat
  5/5-öt, ha már lehet gondozni (`how-the-game-works.md` 4.3 és 10.2).

**B5. Érthető kártyák** (KÉSZ, jó, S, új)
- Legyen: a kifutó kártyáján látszik, mely állatok szeretik. A vételi listában elöl a megnyitott és ide illő állatok, a zároltak
  összecsukva. A sűrű számszöveg helyett ikonok, az XP a „Részletek” alatt.

**B6. Félrevezető szövegek** (KÉSZ, jó, S, új)
- „Hatás: nincs” a földúton: írja azt, hogy a bejárathoz köt. „Még nincs feloldva”: írja ki a szintet. A génteszt „Nincs szabad hely”
  szövege helyett: „Előbb vegyél génteszt helyet”.

### C. Kényelem és visszajelzés

**C1. Gondozás végighúzással** (KÉSZ, a #55 helyett)
- Öt eszköz a térkép alján: négy gondozás, valamint a begyűjtés és takarítás. A bal húzás mindenre lefuttatja, amin áthalad
  (`how-the-game-works.md` 10.3).
- Alex döntése: jó, de a rendszeres játékot is jutalmazni kell (ezért volt a betegség ötlete). Büntetés helyett az E5 adja a jutalmat, a
  kettő együtt készült el. A „Mindet” gomb elvetve marad (`2026-12-11-care-design.md`).

**C2. „Tele” gomb a Készlet panelen** (KÉSZ)
- „Tele: +N” gomb az N-hez járó kedvezménnyel, és a gondozógomb egy kattintással megveszi a hiányzó készletet (`how-the-game-works.md` 5.4).

**C3. „Míg távol voltál”** (KÉSZ)
- Egy óra távollét után kártya: a váró érmék egy gombbal, a kölykök névvel és ugrással, a bölcsőde és a géntesztek eredménye, és egy
  javaslat, mivel érdemes kezdeni (`how-the-game-works.md` 9.).

**C4. Hang** (KÉSZ)
- Parkzaj, rövid hangok, állathangok a simogatáshoz és a születéshez, külön hangerő, némítás (`how-the-game-works.md` 10.4).

**C5. A körmenü mindig látszódjon** (KÉSZ)
- A menü a képernyő szabad részén marad, és amíg nyitva van, a többi buborék eltűnik. A felső sáv a buborékot sem takarja
  (`how-the-game-works.md` 10.3).

**C6. Kisebb kényelmi javítások** (KÉSZ)

| Mi | Miért | Issue |
|---|---|---|
| Boltinfó: mennyit hoz, mikor kész, mikor telik meg (KÉSZ) | ma a boltra kattintva csak begyűjteni lehet | új |
| Eladott utódok összecsukva („+N eladott”) (KÉSZ, a testvéreknél is) | a késői állatlapon több képernyőnyi, a párosítást lenyomja | új |
| Sürgősség szerinti, kizoomolva kisebb buborékok (KÉSZ) | 35 egyforma buborék takarja az állatokat | új |
| Kifutónév a fajjal („Rét, rókák”) (KÉSZ, átnevezés nélkül) | több „Rét” között nem tudni, melyikről szól az üzenet | új |
| Egyszer kiírt XP (KÉSZ) | ma lebegve és üzenetben is megjelenik | új |
| A betöltés a modellek megjelenéséig tart (NEM KELL) | a kész játék már megvárja: 42 kifutóval, lassított letöltésnél is minden modell a töltőképernyő alatt jött meg (2026-12-25) | – |
| Beállítások: hang, minőség, mozgáscsökkentés, új játék, súgó (KÉSZ) | ma csak export, import és stáblista van | új |

### D. Cél és gyűjtés

**D1. Három cél, nyomás nélkül** (KÉSZ, #45 átalakítva)
- Egy cél mostanra, egy a hétre, egy saját (`how-the-game-works.md` 7.5).

**D2. Állatkönyv és album** (KÉSZ, #46)
- Fajonként egy lap képpel, valós tényekkel, rekorddal és a színváltozatokkal (`how-the-game-works.md` 7.6).
- A kész lap jutalma az állat aranyszobra, vonzerő nélkül.

**D3. Tenyésztési tippek** (KÉSZ, a D2 része)
- Az esély a párosításnál, hordozójel az állatlistában, a következő lépés a könyvben, ünneplés az új színváltozatnál.

**D4. Fajmentő program** (talán, L, új)
- Alex döntése: lehet, de a szafari (G5) és a sok új faj (G2) fontosabb cél.
- Miért: ez adna végtelen célt, és értelmet a sok kölyöknek. 60 nap alatt 2274 felnőttet ad el a szimulált játékos.
- Legyen: a játékos a nálunk született felnőtteket szabadon engedheti. Fajonként egy vad táj telik meg élettel. Az új vérvonal többet
  ér, ezért a rokonság végre számít. A szakaszok látványt, táblát és címet adnak, a végük után a cél lineárisan nő tovább. XP nem jár érte.
- Döntés, amit teremt: eladom, megtartom vagy szabadon engedem?

**D5. Kedvencek és élettörténet** (KÉSZ, jó, S, új)
- Legyen: csillagozható állat, amelyet nem lehet véletlenül eladni, rövid idővonallal (született, első kölyök, változat).

### E. Gazdaság és döntések

**E1. A tenyésztés ne fogjon vissza** (KÉSZ, kell, M, új, kalibrálás)
- Az eredeti gond: aki tenyésztett, a 60. napra 64. szintig jutott, aki nem, a 75.-ig, mert a kölyök elfoglalja egy XP-t adó felnőtt helyét.
- Kész: a párosítás ára a faj árának 20%-a (50% volt), a születés 5 etetésnyi XP-t ad (3 volt), a színváltozat a rendes áron adható el.
  Ma a tenyésztő a 64., a nem tenyésztő a 63. szintig jut. Külön kölyökhely nincs: Alex kétszer is elvetette (`2026-12-06-breeding-4-design.md`).

**E2. Számítson a kifutó típusa** (KÉSZ, kell, S–M, #44, kalibrálva)
- Kész: a saját típusában élő faj kifutója 25%-kal vonzóbb (levél jelzi), máshol nincs büntetés, és XP-t nem érint. A kifutó helyben
  átalakítható az árkülönbségért. A boltok bevétele ezzel együtt nőtt, hogy továbbra is a bevétel negyedét adják.

**E3. Mire jó a prémium?** (KÉSZ, kell, S–M, #43 átalakítva)
- Alex döntése: a prémium taktikai készlet legyen, ahol az a kérdés, mikor és mire használod el.
- Kész: a gyűjtés eszköze lett. Szafarira (üzemanyag, választott állat), egy gén irányítására és siettetésre költhető (`how-the-game-works.md` 7.3).
- Kimaradt: a nyílt nap, mert érmét adna prémiumért; a biztos párosítás, mert a színes kölyök esélyén nem változtat; az asszisztens, mert elvenné a gondozást.

**E4. Parkjellem a 35. szinttől** (KÉSZ, jó, M)
- Kész: a 35., a 45. és az 55. szinten választás három tartós tulajdonságból, érméért cserélhető, XP-t közvetlenül nem ad (`how-the-game-works.md` 7.8).
- Ötszintenkénti hat helyett három választás van: hathoz 18 tulajdonság kellene, amelyek már alig különböznének.

**E5. A rendszeres játék jutalma** (KÉSZ)
- Alex kérése: a rendszeres játék érjen többet, de betegség nélkül.
- A nap első gondozása kifutónként és gondozásfajtánként dupla XP-t ad (`how-the-game-works.md` 5.3), sorozat és büntetés nélkül. Napi egy 12 perces
  belépéssel a 60. napra a 32. helyett a 36. szint jön ki, és ezt balance teszt őrzi.

**E6. Változatos díszek** (KÉSZ, jó, S)
- Az eredeti gond: a díszek kb. 4 óra alatt megtérültek, akárhány egyforma volt belőlük, és a szökőkút mindet verte.
- Kész: a 3 mezőn belüli egyformák egyre kevesebb vonzerőt adnak, de legalább a felét (`how-the-game-works.md` 4.1).

**E7. Víztorony és raktár fejlesztése** (ráér, S–M, #42)
- Terv: egy-egy épület, szintenként nagyobb kapacitással.
- Alex döntése (2026-12-28): későbbre marad. A mérés szerint 35 teli kifutó (334 állat) egy teljes köre 334 vizet és ételfajtánként legfeljebb 90
  egységet kér, ez tároló nélkül is elfér (400 és 200). A G2 új fajai után érdemes újra megmérni.

### F. Élet és alkotás

**F1. Egyéniség** (KÉSZ, #48)
- Nyolc jellem, és a csordában vagy magányosan élő fajok eltérő viselkedése (`how-the-game-works.md` 11.). Az apró testmozgások (#49) még hátravannak.

**F2. Több dísz, forgatás** (KÉSZ)
- A boltok és a díszek 90 fokonként forgathatók (R), és 24 új dísz van hat témában (kert, erdő, szavanna és sivatag, kemping, tél,
  látványosságok). 60-ig minden szint nyit valamit.

**F3. Reagáló látogatók** (jó, M, új) KÉSZ, a csoportok nélkül
- Kész: megállnak a kerítésnél, az állat felé fordulnak, néha ikonbuborék jelenik meg fölöttük (szív, kuka, pad, étel). Kattintásra egy mondat egy
  valódi állatról.
- Később: csoportok (család, fotós, iskolás) eltérő kedvencekkel.

**F4. Élőbb állatok** (jó, M, #48, #49, #11)
- Kész: mozog a farok, a fül és a fej, a kölyök követi a szülőt, az állat az etetőtálcához megy enni, és az étel fogy a tálcán.
- Legyen: fekvés és alvás: új animáció kellene hozzá fajonként, külön döntés.

**F5. Napszakok** (KÉSZ, jó, M)
- Kész: a parknak saját, 24 perces napja van naplementével, estével és világító lámpákkal, „Mindig nappal” kapcsolóval. Játékhatása nincs.
- Később, külön körben: esti hangok, eső és hó.

**F6. Fotómód** (KÉSZ, jó, S–M)
- Kész: felület nélküli nézet, kétszeres közelítés, választható fény, kép mentése a gépre.
- Később, ha használják: a kép az állatkönyv lapjára. Előbb el kell dönteni, hol tárolódjon a kép, mert a mentésfájlt nagyra hízlalná.

**F7. Látogatók és autók arányosan** (KÉSZ, jó, S, #47)
- Kész: az alakok és az autók száma logaritmikusan nő, legfeljebb 60 alak és 16 autó, így a növekedés a játék végéig látszik.

**F8. Kifutófejlesztés** (KÉSZ, jó, M, #52 átalakítva)
- Kész: a 8. szinttől kifutónként egy elem érméért (medence, mászóka vagy menedék), +10% vonzerővel, a faj kedvencével +20%-kal.
- Az állatok használják is (`src/render/equipmentUse.ts`): a medencében gázolnak és isznak belőle, a mászókára felugranak vagy feltámaszkodnak, a menedék alatt pihennek. Amelyik nem fér el, mellé áll.

### G. Bővítés és tartalom

**G1. Telekbővítés** (KÉSZ, kell, L, #54)
- Kész: három 15×3-as terület érméért (Patakpart a 20., Öreg erdő a 30., Dombtető a 40. szinttől), táblával a térképen, két-két plusz
  boltmezővel (`how-the-game-works.md` 3.1).
- Mindegyiknek saját tája van (patak, öreg fák, sziklák): építeni rá nem lehet, de a mellette álló kifutó +10% vonzerőt kap.

**G2. Sok új faj, szakaszosan** (kell, fő cél, L, #69, #50, #17, kalibrálás)
- Alex döntése: a sok-sok új faj a játék egyik fő célja.
- **Az első kör kész:** 40 faj van. A 34. szint fölött háromszintenként nyílik egy: alpesi kőszáli kecske (36), arab bejza (39),
  rózsás flamingó (42), jávorszarvas (45), maláj tapír (48) és törpe víziló (51). Színváltozatuk még nincs.
- **A cél (Alex, 2026-12-27):** a 60. szintig minden szinten nyíljon legalább egy faj. A hiányzó 20 elfogadott terve:
  - rét: Przewalski-ló (35), emu (43), szajga (49), hangyász (56);
  - szavanna: strucc (40), gnú (47), varacskos disznó (57);
  - erdő: hiúz (41), európai bölény (52);
  - sziklás: puma (44), nagyszarvú juh (53);
  - sivatag: kenguru (46), sivatagi róka (54);
  - sarki: pingvin (37), sarki róka (55), pézsmatulok (59);
  - dzsungel: csimpánz (38), gorilla (50), orangután (58), gyűrűsfarkú maki (60).
- Ötös körökben készül. Az első a 35–41. szint, legfeljebb 170 Meshy kreditből (a pingvinnek már van próbamodellje). **Jegelve, amíg
  Alex nem szól, hogy újratöltődött a kredit.**
- A 34. szint fölött lassabban nőjön az ár (`habitatCostAt`): a mai görbével a 35–60. szint teli kifutói kb. 64 millió érmébe
  kerülnének, a szimulált játékos a 25. és a 60. nap közt kb. 22 milliót keres. A pontos értéket mérés után Alex hagyja jóvá.
- Mindegyikhez albumlap, később színváltozat.

**G3. Nagyobb főépület** (jó, M, #70)
- Kész: a 10., 25. és 40. szinten megnő, a két legnagyobb a bejárati út fölött is átível. Csak látvány, a szintlépő ablak is jelzi.

**G4. Évszakok és évfordulók** (KÉSZ, jó, M, #60 átalakítva)
- Kész: a park körüli táj a naptár évszakát követi, és a park minden évben szülinapi tortát kap.
- Kész: Valentin-napkor, húsvétkor, Halloweenkor és karácsonykor két-két dísz vehető meg, minden évben újra, és a bejárat is felöltözik.
  Eseményvaluta, lejáró ajánlat és kizárólagos állat nincs.

**G5. Szafari** (KÉSZ, kell, fő cél, L, #58)
- Alex döntése: a szafari a játék másik fő célja.
- Az eredeti terv: kártyarács, lépésenként fogyó üzemanyag, terep, csapdák, nyomok, naponta egy út, régiónként más állatok.
- Kész: a 7. szinttől naponta egy rövid út három régió egyikébe, nyomokkal, fogyó üzemanyaggal és defekttel. A zsákmány egy biztos génhordozó, nem rokon állat.
  Új fajt még nem ad: az a G2 folytatásával jöhet.

### H. Mindenkinek: gépek, kezek, szemek

**H1. Tablet és telefon** (az üzenet KÉSZ, a teljes támogatás jó, M–L, #4)
- Alex döntése: a játék elsődlegesen laptopra készül.
- Ma: érintésre a lerakás és a bontás azonnal megtörténik, előnézet nélkül. A leírások csak rámutatásra jönnek elő.
- Kész: érintős eszközön egyszer megjelenik egy „Számítógépen a legjobb” kártya, a játék linkjét ki lehet másolni róla (`how-the-game-works.md` 10.1).
- Később: a teljes támogatás (első koppintás előnézet, második megerősítés, (i) gomb,
  `h-dvh`, álló nézet).

**H2. Sebesség és minőségi szintek** (KÉSZ, kell, M–L, #4 és új)
- A teli park (316 állat) 38 helyett 52 képkocka/mp a laptopon: távolról egyszerűbb állatformák, és minden második képkockában frissülő árnyék
  (`docs/perf/2026-12-animals-and-visuals.md`).
- A Beállításokban automatikus, magas, közepes és alacsony képminőség (`src/render/quality.ts`); a közepes 60 képkocka/mp ugyanott.

**H3. Hozzáférhetőség** (KÉSZ, a billentyűzetes játék kivételével)
- Állítható szövegméret, mozgáscsökkentés a 3D térképen is, jel minden piros és zöld jelzés mellett, olvasható zárolt kártyák
  (`how-the-game-works.md` 10.5).
- Később: teljes billentyűzetes játék.

**H4. Saját név és arculat** (KÉSZ)
- A játék neve WildNest. A logó a betöltőképen és a súgóban látszik, a böngészőfülnek saját ikonja van, a megosztott linkhez leírás és kép jár
  (`how-the-game-works.md` 11.). A `wildnest.app` cím később jön: a mentés a címhez kötődik, ezért még a játékosok érkezése előtt érdemes költözni.

**H5. Telepíthető, offline is indul** (KÉSZ, #61): biztonságos frissítési üzenettel (`how-the-game-works.md` 12.2).

**H6. Gyorsabb betöltés** (KÉSZ)
- A modellek, kellékek és textúrák 29 helyett 12 MB-ot foglalnak, és a böngésző egy évig megtartja őket. A betöltőképen állatok sétálnak, a csík
  egyenletesen halad (`how-the-game-works.md` 11.).

**H7. Licencek pótlása** (KÉSZ)
- A színváltozatok, a képek és az ikonok a `public/models/LICENSES.md` listájában vannak, a programkönyvtárak licenceit a fordítás írja ki
  (`licenses.txt`), és a Beállításokból megnyitható.

**H9. Fiók és szinkron** (kész, L, új)
- Alex kérése (2026-12-28): ugyanaz a park telefonon és laptopon is folytatható legyen, és lehessen tudni, hány különböző játékos van.
- Az elfogadott terv: egyetlen belépés Google-lel, amelyből csak a Google belső azonosítóját tároljuk; fiók nélkül is lehet játszani. Fiókonként egy
  park, a szerver a legutóbbi állást őrzi. Ha két gépen is játszottak közben, a játékos választ, a másikról másolat marad.
- Elkészült: látogatásszámláló (Cloudflare Web Analytics), szerver belépéssel és fióktörléssel (`docs/deploy.md`, Fiókok), szinkron a felületével
  (`how-the-game-works.md`, 12.1), adatvédelmi oldal és felhasználási feltételek.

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

1. **Biztos alap (kész):** A1–A4, A6, A8, #72. Előbb legyen biztonságos, mert innentől egyre értékesebbek a mentések.
2. **Jó első óra:** B1–B4, C2, C5, D1. Ettől marad itt egy új játékos.
3. **Jó mindennapok:** C1 az E5-tel, C3, C4, a C6 legjobbjai.
4. **Gyűjtés és egyéniség:** D2, D3, F1, F2.
5. **Fő célok:** G2 első szakasza, G5, és velük együtt E1, E2, E3. Az új fajok, az E1 és az E2 egy közös kalibrálást kapnak.
6. **Hely és hosszú táv:** H2, G1, a G2 további szakaszai, E4, talán D4.
7. **Kiadás:** A5, H1, H4, H7, majd H9.
8. **Utána, kedv szerint:** F3–F8, G4, H3, H5, H6, H8.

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
