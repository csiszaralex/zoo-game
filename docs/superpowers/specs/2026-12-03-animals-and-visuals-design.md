# Állatok és látvány: terv

A fő terv: `docs/superpowers/specs/2026-11-26-zoo-game-design.md`. Ez a projekt az 1. fázis (alaphurok,
kész) és a 2. fázis (szaporítás) közé kerül.

## Szándék, a miért

Alex szavaival: „csináljuk meg a full játékot, animációkkal, jól kinézően”. A Meshy-vel elkészült a
négylábú fajok nagy része, de a játékban még csak 6 faj van, és az állatokon kívül minden helyőrző:
- a boltok és a főépület dobozok;
- a látogatók színes kapszulák;
- a kifutók egyszínű lapok;
- a pálya körül üres bézs háttér van.

A „teljes játék” a fő terv szerint még négy fázis (szaporítás, célok és prémium, minijátékok és
bővítés, események). Ezek külön projektek, ebben a sorrendben jönnek. Ez a projekt az első: a sok
állat legyen benne a játékban, és a játék nézzen ki jól.

Alex mindegyik területet kérte: az állatokat és a mozgásukat, a talajt, a kerítést és a díszeket, a
fényt és a hangulatot, valamint a kezelőfelületet.

## Célok

1. **Mind a 34 négylábú faj játszható**, amelynek kész modellje van. Most 27 ilyen van a
   `model-trial/<id>/<id>.glb` alatt (az oroszlánt egyszer számolva). A 6 webes faj (óriásteknős,
   szurikáta, bölény, rénszarvas, hiéna, leopárd) és az orrszarvú később érkezik.
   - **Mind a 34 faj adatsora most bekerül** (Claude döntése), és a szintgörbe ezzel a 34 fajjal
     van kalibrálva. Így egy később érkező modell nem tolja el a nyitó szinteket, és nem kell újra
     kalibrálni.
   - A még modell nélküli fajok listája egy helyen van, a `src/render/models.ts`-ben
     (például `PENDING_MODELS`). Ezek a fajok nem jelennek meg az építés menüben, és nem kerülnek a
     stresszmentésbe sem.
   - Amikor egy modell megérkezik, a kódban egy modellsor kerül be, a fajnév pedig lekerül a
     listáról. Ezen kívül csak a GLB fájl és a portré kell.
2. **Nyolc kifutótípus:** rét, erdő, sziklás (ezek megvannak), és új: szavanna, dzsungel, mocsár,
   sivatag, sarki. Mindegyik felismerhető: saját talaj és saját kifutódíszek (fa, szikla, víz, homok,
   hó, fű).
3. **Az állatok élnek:**
   - járnak, állnak és esznek, ahogy most is;
   - itatáskor isznak (az evés klipje);
   - simogatáskor reagálnak: kis ugrás és szívecske;
   - tisztításkor csillogás jelenik meg.
4. **A környezet kész játéknak hat:**
   - valódi épületek a boltok és a főépület helyén;
   - valódi díszek;
   - emberforma látogatók, akik járás közben mozognak;
   - textúrázott vagy mintás talaj és ösvény;
   - a pálya körül táj (fák, dombok), nem üres háttér;
   - átgondolt fény és ég.
5. **Egységes kezelőfelület:**
   - közös vizuális stílus a HUD-ban, a paneleken és a gombokon;
   - ikonok a pénzhez, az XP-hez és a takarmányokhoz;
   - fajkártyák portréval, a javasolt élőhellyel, az eledellel, az árral és a nyitó szinttel.
6. **A szintgörbe újra kalibrálva** a 34 fajjal. A fő terv szabálya továbbra is áll: egy szint soha
   ne tartson két naptári napnál tovább a referencia-játékosnak.

## Nem célok (most)

- Szaporítás, alfajok, labor, bölcsőde, mancsnyom, kifutófejlesztés, biombónusz (2. fázis).
- Kétlábú fajok (pingvin, majmok, kenguru, strucc, flamingó): a rigjük még kísérlet.
- Hang és zene.
- Új játékmechanika vagy új mentési mező, ha nem muszáj. Ha mégis kell, migrációval.
- Kölykök megjelenése (2. fázis).

## Anti-célok (ha ez történik, a projekt kudarc, akkor is, ha működik)

- **Lassabb játék.** Mérce a ma mért alap a stresszmentéssel (30 kifutó, 120 állat, Intel UHD,
  Chrome 1920×911, DPR 1, 3 × 10 s rAF-mérés): 50,5 fps átlag, 33,4 ms p95. Ez nem romolhat 5%-nál
  többet (átlag ≥ 48 fps). Egy átlagos, kb. 20. szintű mentés 60 fps-sel fusson a laptopon. A Tab
  S7 FE-n legalább 30 fps kell.
- **Lassú indulás.** Az indulás nem tölthet le minden modellt. Csak a mentésben szereplő fajok és a
  látható tárgyak töltődjenek be, a többi igény szerint.
- **Stíluskavalkád.** Ha egy csomag tárgya kilóg a low-poly, fazettás, élénk stílusból, inkább
  maradjon ki.
- **Licenc nélküli tárgy.** Csak CC0 vagy saját (Meshy Pro) tartalom kerülhet be, forrással a
  `public/models/LICENSES.md`-ben.

## Megközelítések

A kérdés az volt, honnan jönnek a nem állat tárgyak.

- **A) Ingyenes CC0 csomagok** (Kenney, Quaternius, poly.pizza). Ingyenes, egységes low-poly,
  van animált ember. Hátránya, hogy válogatni kell, és nem minden illik pontosan a Meshy állatokhoz.
- **B) Meshy-vel generált tárgyak.** Egységesebb az állatokkal, de tárgyanként kb. 15 kredit, és
  kb. 116 maradt: ez 7 tárgyra elég a szükséges 40-nél több helyett.
- **C) Minden kódból.** Nincs letöltés, de nem lesz „jól kinéző”, ez a mostani állapot.

**Alex döntése: A**, „max majd javítjuk, mint az állatokat”. Ami csomagból rossz, azt később
egyenként lehet cserélni (Meshy vagy másik csomag).

## Döntések

### Tartalomforrás

- Jelölt csomagok, mind CC0:
  - Quaternius Stylized Nature MegaKit (116 modell, glTF);
  - Kenney Nature Kit (330 elem);
  - Kenney Mini Characters (animált, 40 elem);
  - egy Kenney városi vagy fantasy épületcsomag a boltokhoz és a főépülethez.
- **Minden letöltés előtt** Alex OK-ja kell. A kérésben szerepel a fájlnév, a forrás és a méret. A
  letöltés a gitignore-olt `model-trial/` mappába megy; a játékba csak a kiválogatott, átméretezett
  fájlok kerülnek a `public/` alá.
- Minden bekerült fájl sora a `public/models/LICENSES.md`-ben van (szerző, csomag, forrás, licenc,
  dátum).
- **Oroszlán:** Alex döntése szerint az ő kézzel készített modellje kerül a játékba
  (`model-trial/lion-manual/lion.glb`). A modellt a Meshy ingyenes csomagjával készítette, ezért a
  licence CC BY 4.0, és fel kell tüntetni, hogy a Meshy-vel készült.
  - **Hol jelenik meg:** a Beállítások panel alján egy „Készítők” sor, ez a szöveg:
    „Oroszlán modell: Meshy, CC BY 4.0”. Mellé kerül a `LICENSES.md` sora is.
  - **A modell mérve:** 2989 háromszög, 32 csont, 8 MB. Ebből 3 PNG textúra: alapszín, metalness és
    roughness, normal.
  - **Textúra:** a többi Meshy modellhez hasonlóan csak az alapszín marad, 1024 px-re méretezve. A
    builder dönt, ha a normal map láthatóan hiányzik.
  - **Klipek:** a walk és az idle neve ugyanaz, mint a többinél. Az evés klipje viszont
    `dog_chigouliang`, ezért a `MODELS` sora saját klipneveket kap.

### Fajok

- Egy faj adatai egy helyen vannak (`src/data/species.ts`): nyitó szint, ár, vonzerő, maximális
  felnőttszám, eledel, mérőidők, XP.
- A javasolt élőhely és az eledel kiinduló értéke a `docs/art/animal-models.md` táblázatából jön.
- A számokat a builder a mostani hat faj mintájára terjeszti ki, a szimulátorral hangolja, és a
  `pnpm simulate --calibrate`-tel újraszámolja a szintgörbét.
- **Az élőhely most csak javaslat:** bármely faj bármely kifutóba mehet, ahogy ma. Az illő élőhely
  bónusza a 2. fázis. A fajkártya megmutatja a javasolt kifutót.
- Új fajonként kb. egy szintenként nyíljon egy, a 8 kifutótípus a fajok nyitásával együtt, úgy,
  hogy minden fajnak legyen illő kifutója, mire megnyílik. A pontos szintek a builderre vannak bízva.
- **Portré:** a Meshy forrásképből (`model-trial/<id>/image-*.png`, a kiválasztott változat)
  256 px-es WebP a `public/portraits/<id>.webp` alatt.
- A magyar név az `src/i18n/hu.ts`-be kerül.
- Egy teszt biztosítja, hogy minden fajnak van neve és portréja, és hogy minden faj vagy szerepel a
  `MODELS`-ben, vagy a `PENDING_MODELS` listán van, de a kettőn egyszerre nem.

### Modellek és betöltés

- `MODELS` kulcsonként: URL, eredeti hossz, talpszint, megjelenített hossz, járássebesség, klipnevek
  (Meshy kutya-klipek). A nyers méreteket a `gltf-transform inspect` adja.
- A textúrák 1024 px-re vannak méretezve, ahogy a spike-ban.
- **A modulszintű előtöltés megszűnik.** Modell csak akkor töltődik, amikor egy állat megjelenik, vagy
  amikor a játékos megnyitja a fajkártyát. Ezt a builder választja.
- **`mergeSkinnedParts`:** a Meshy modellek egy darabból állnak, ezért nincs mit összefűzni. Ha
  egyetlen bekerülő modell sem többrészes (a látogatókat is beleértve), a függvény és a tesztje
  törlődik. A spike-ban kihagyott teszt nem maradhat így.

### Animáció

- **Klipek:** idle (`dog_dog_squat`), walk, eat, ahogy most.
- **Itatás:** az eat klip fut.
- **Simogatás:** kódból. Az állat egy kis ugrást tesz (a csoport y-pozíciója, kb. 0,4 s), és felette
  szívecske tűnik fel és száll el.
- **Tisztítás:** csillogó részecskék az állaton.
- **Etetés:** az evés idejére tál vagy takarmánykupac jelenik meg a kifutóban. A builder dönt, hogy
  marad-e.
- A meglévő ritkítás (távoli és képernyőn kívüli állat ritkábban frissül) megmarad.
- **Látogatók:** emberforma figurák. Elsőként példányosított, statikus modell, a mostani billegő
  járással (egy rajzolási hívás). Csak akkor lesznek csontvázasak és animáltak, ha a mérés szerint
  belefér a keretbe.

### Kifutók

- **Talaj:** minden kifutótípusnak saját talajszíne vagy mintája van (fű, avar, kő, sárga fű, sötét
  dzsungel, sár víztükörrel, homok, hó).
- **Díszek:** típusonként néhány elem a kifutó szélén és sarkaiban. A helyük a kifutó azonosítójából
  determinisztikusan jön, így újratöltéskor nem ugrálnak. A díszek a kerítés és az állatok
  mozgásterülete közötti sávban vannak, hogy az állatok ne sétáljanak át rajtuk.
- **Víz:** a mocsárban és a sarkiban kis tó (lapos, enyhén mozgó felület), szintén a szélső sávban.
- **Kerítés:** a mostani példányosított kerítés marad, de csomagbeli vagy jobb geometriát kap.
- Minden azonos tárgy példányosítva rajzolódik (InstancedPieces mintára).

### Környezet

- Valódi modell lesz a négy bolt, a főépület a bejárattal és a díszek (szikla, bokor, fa, pad).
  Lehet több díszféleség is, ha a csomagban van; az új díszek ára és vonzereje a
  `src/data/decorations.ts`-be kerül.
- **Talaj:** a rács fűmintás, az ösvény kőburkolat-hatású, szegéllyel.
- **A pályán kívül:** a rácson túl gyűrűben fák, bokrok, dombok (példányosítva, kattinthatatlanul), a
  távolban halványuló köd.
- **Ég és fény:** a háttér ég színátmenetet kap, a fények (félgömb és irány) a csomagok színeihez
  vannak hangolva. Napszak nincs.

### Kezelőfelület

- Egy vizuális rendszer: színek, lekerekítés, árnyék, betűméretek egy helyen. A Tailwind témában vagy
  CSS-változókban, a builder dönt.
- Ikonkészlet: CC0 (például Kenney Game Icons) vagy saját inline SVG. Nincs emoji.
- **A HUD** pénze, prémiuma, szintje és XP-sávja ikonnal jelenik meg, a készlet takarmányikonokkal.
- **Építés menü:** kártyák képpel. Az állatoknál portré, a tárgyaknál előre renderelt kép vagy ikon.
- **Kifutópanel:** az állatok portréval, a négy mérő ikonnal és színnel.
- Tablet: minden gomb legalább 44 px, ahogy most.

## Mérés és elfogadás

- **Teszt, típusellenőrzés és oxlint:** mind tiszta; nincs kihagyott teszt.
- **Fps** (a stresszmentésre vonatkozó rész Claude döntése):
  - **A kapu a változatlan tartalmú stresszmentés.**
    - A `buildStressSave` (`src/sim/stressSave.ts`) ma a 10. szintig nyíló, legalább 4 felnőttet
      engedő fajokból épít. Ez a kalibrálás után megváltozna, ezért a fajlistáját rögzíteni kell:
      zebra, szamár, alpaka, szarvas, a mostani kifutótípusokkal.
    - Az 50,5 fps-es alapértéket a spike Meshy modelljeivel mértem (a munkakönyvtárban,
      2026-12-03).
    - A kapu ugyanez a mentés, de már az új környezettel és díszekkel: átlag ≥ 48 fps.
  - **Tájékoztató mérés vegyes mentéssel:** 30 kifutó, 120 állat, kb. 20 különböző faj, mind a
    8 kifutótípus díszekkel és vízzel. Ez a valós legrosszabb eset. Az eredmény Alex elé kerül, és ha
    40 fps alatt marad, Alex dönt, kell-e optimalizálni;
  - egy 20. szint körüli mentés a laptopon (60 fps);
  - ha elérhető, a Tab S7 FE (30 fps).
- **Indulás:** a hálózati letöltés mérete egy új játéknál és a stresszmentésnél, előtte és utána.
- **Szintgörbe:** a szimulátor kimenete (aktív perc és naptári idő szintenként) a 34 fajjal.
- **Képernyőképek** minden kifutótípusról és az egész pályáról, Alexnek átnézésre.

## Eltérések a megvalósításban

A fenti szöveg a tervet rögzíti. A megvalósítás ezekben tér el tőle, mindegyik Alex döntése:

- **Ég és dombok:** az ég színátmenete és a dombok kimaradtak, helyettük sűrű erdő tölti ki a nézetet (Alex kérésére, 2026-12-04). A hátteret a `Scene.tsx` `BACKDROP` egyetlen színe adja, az erdő leírása a `docs/art/environment-assets.md`-ben van.
- **HUD szintje:** a szint kerek jelvényben látszik, körülötte az XP-gyűrű, a részletek (szint, XP) kattintásra jelennek meg egy dobozban (Alex jóváhagyta a HUD újratervezését). Ez felváltja az ikonos szint és XP-sáv leírását.
- **Zárolt fajkártyák:** a zárolt faj kártyája a nyitó szintet mutatja, árat nem (Alex döntése: "egy kis misztikum"). A kártya az árat vagy a nyitó szintet mutatja, a kettőt együtt soha.
- **Teljesítmény:** a rögzített stresszmentés a plafon alatt mérve 29%-kal lassabb, mint az ág kiindulása, az 5%-os határ helyett (ebből kb. 7% az erdőé, a többi az állatmodelleké, díszeké és látogatóké). A laptopon minden mentés a 60 fps-es plafonon fut, ezért Alex ezt elfogadta (2026-12-05); a tartalékot a tabletes kör állítja vissza. A számok és a módszer: `docs/perf/2026-12-animals-and-visuals.md`.

## A builderre bízva

- A konkrét csomagelemek kiválasztása a fenti stílusmérce szerint; a letöltés előtt Alex OK-ja kell.
- A fajok és új díszek számai, a szimulátorral hangolva.
- A díszek elrendezésének algoritmusa, a víz és az ég shadere.
- A modellbetöltés pontos időzítése.
- Az ikonkészlet és a téma technikai helye.
