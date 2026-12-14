# A szimulátor költségvetése (#37)

## Cél és ok

A referenciajátékos (`src/sim/referencePlayer.ts`) minden fölös pénzét tenyésztésre költi, ezért a drága késői fajokra
soha nem gyűl össze a pénz. Mérés (`pnpm simulate`, `main` `0e0df6d`, 60 nap): a 34 fajból 22-t állít ki, az utolsó
új faj a bölény (21. szint) a 37,3. napon. A 22–34. szint fajai közül csak a leopárdot építi meg; a barnamedve, a
víziló, a kétpúpú teve, az indiai orrszarvú, a jegesmedve, az orrszarvú, a tigris, az ázsiai elefánt, a zsiráf, a
panda, az elefánt és az oroszlán sosem kerül kifutóba. 60 nap alatt 3606 párosítás, a nap végén 438 érme.

Ezért a 22. szint fölötti XP-tábla (`src/data/xpTable.ts`) e fajok nélkül kalibrált, és a gazdaság csomag (#38–#44)
mérései olyan játékosra épülnének, aki nem úgy játszik, mint egy valódi. Ez a csomag előfeltétele.

**Siker:** minden faj legfeljebb N nappal a nyílása (a szintje elérése) után kifutóba kerül, és ezt teszt őrzi
(Alex döntése: b változat). Az N-et a mérés után állítjuk be, kiindulásnak 3 nap.

**Mérés után (Alex döntése):** a 3 nap a mai árakkal elérhetetlen. A késői fajok első párja 150–270 ezer érme,
miközben nagyjából naponta nyílik egy új faj; a legolcsóbb hiányzó fajra gyűjtő változat sem jobb. Az N a mért
legnagyobb rés felfelé kerekítve (`MAX_UNLOCK_TO_FIELD_DAYS`, `src/sim/balance.test.ts`), a 3 napos élmény a
gazdaság csomag célja, ott szigorítjuk.

## Ok a kódban

A `ReferencePlayer.step` sorrendje: gyűjtés, takarítás, gondozás, **tenyésztés** (`breed`), feltöltés, építés
(`buildHabitat`), csere (`upgradeHabitats`), bolt. A `breed` minden lépésben fizet, ha van rá pénz (párosítási díj,
bölcsőde, géntesztek, a központ bővítése). Az építésnek és a cserének a faj pár árának kétszerese kell, ami a tenyésztés
mellett nem gyűlik össze.

## Célok

1. **Célzott tartalék:** ha van megnyílt, még ki nem állított faj, amely többet ér a leggyengébb kifutónál (ugyanaz a
   `worth` mérték és `UPGRADE_MARGIN`, amivel a csere dönt), a játékos félreteszi az árát. A tenyésztés csak a
   tartalék fölötti pénzt költheti.
2. **Teszt:** `src/sim/balance.test.ts` új esete: minden faj legfeljebb N nappal a nyílása után megjelenik a
   `milestones.firstFielded`-ben.
3. **Újrakalibrálás:** `pnpm simulate --calibrate`, a 14. fejezet (`docs/game/how-the-game-works.md`) frissítése a
   mért számokkal.

## Nem cél

- A játék szabályai és árai: ez csak a szimulált játékos döntése. A gazdasági változások (#38–#44) a saját
  csomagjukban jönnek.
- A gondozás és az étel, víz vásárlása: ezek nem esnek a tartalék alá, hogy az állatok ne szenvedjenek.

## Ellen-célok

- A tenyésztés leáll: a referenciajátékos tovább használja a tenyésztési eszközöket (a meglévő „the reference player
  uses the breeding tools” teszt zöld marad).
- Bármelyik meglévő egyensúlyi küszöb lazítása. Ha egy küszöb elbukik, az a mérés eredménye, és Alex dönt róla.

## Megközelítések

- **A) Célzott tartalék (választott, Alex döntése):** csak akkor fog vissza, ha van mire gyűjteni, és az összeg a játék
  saját áraiból jön.
- **B) Fix arány** (a tenyésztés a pénz legfeljebb egy részét költheti): önkényes szám, akkor is fékez, amikor nincs
  mire gyűjteni, és a legdrágább fajokat így sem biztos, hogy eléri. Elvetve.
- **C) Csak a sorrend cseréje** (építés a tenyésztés előtt): a pénz így sem gyűlik, mert a sikertelen építés után a
  tenyésztés ugyanabban a lépésben elkölti. Elvetve.

## Döntések (az én hívásaim)

- **A tartalék összege:** új helyre az ösvény, a legolcsóbb megnyílt kifutó és az első pár ára (ahogy a
  `buildHabitat` számol); ha a pálya tele van, a csere költsége: az első pár ára mínusz a leggyengébb kifutó
  állatainak eladási ára (ahogy az `upgradeOne` számol). Egy szabály, két meglévő számításból: a közös részük
  egy helyre kerül, nem másolódik.
- **A tartalék célja:** a legtöbbet érő ilyen faj, ugyanaz, amit a csere vagy az építés választana, ha lenne pénz.
- **A tenyésztés ismétlődő fizetős lépései** (párosítás, bölcsőde, géntesztek) a tartalék fölötti pénzt nézik. A
  központ és helyeinek megvétele egyszeri beruházás, mint egy kifutó, ezért nem vár: tartalékkal a központ csak a
  40. nap után épült meg, és a „négy bölcsődehely a 30. napig” küszöb elbukott (mérés a megvalósításkor).

## Ami az építőre marad

- Az N pontos értéke a mérés után.
- Ha a „coins at the moment the last upgrade is done are below 50_000” vagy más küszöb elbukik: a mért számokkal
  Alex elé kerül, nem lazítjuk.

## Ellenőrzés

- Az új teszt a mostani kódon bukik (a 12 faj hiányzik), utána zöld.
- `pnpm simulate` előtte és utána: kiállított fajok, párosítások száma, a nap végi pénz.
- `pnpm simulate --calibrate`, a „the committed xp table is fresh” teszt zöld, a teljes tesztcsomag zöld.
