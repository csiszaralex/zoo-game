# Állatok és látvány: megvalósítási terv

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mind a 34 négylábú faj adata, a 27 kész modell, 8 kifutótípus, gondozásra reagáló állatok,
valódi épületek, díszek, látogatók és táj, egységes kezelőfelület, a mért teljesítmény megtartásával.

**Architecture:** Az adat (`src/data/`) kapja a 34 fajt és az 5 új kifutót; a játéklogika nem
változik. A modellek egy importáló szkripten át kerülnek a `public/` alá (textúra 1024 px, portré
WebP), a `src/render/models.ts` az egyetlen modell-lista, mellette a modell nélküli fajok listája. A
környezeti tárgyak CC0 csomagokból jönnek, példányosítva rajzolódnak; a kifutódíszek helye tiszta,
tesztelt függvényből jön.

**Tech Stack:** a meglévő (Vite 8.4, React 19.3, TS 7, three 0.187, R3F 9.8, drei 10.7, Zustand 5.1,
Tailwind 4.3, Vitest 5.1). Új fejlesztői függőség: `@gltf-transform/core`, `@gltf-transform/functions`,
`sharp` (a `pnpm add -D` idején a legfrissebb stabil, a registryben ellenőrizve).

**Spec:** [docs/superpowers/specs/2026-12-03-animals-and-visuals-design.md](../specs/2026-12-03-animals-and-visuals-design.md),
a fő terv: [2026-11-26-zoo-game-design.md](../specs/2026-11-26-zoo-game-design.md).

**Ág:** `feat/animals-and-visuals`, a mostani `spike/meshy-models` munkakönyvtárából indítva (a
spike változásai a 2. feladatban véglegesednek).

**Helyi pnpm:** ezen a gépen a `pnpm` így fut:
`node /c/Users/csisz/AppData/Roaming/fnm/node-versions/v24.23.0/installation/node_modules/corepack/dist/pnpm.js`,
a `P:/02_Frontend/Zoomumba` mappából (a nagy `P:` számít a vitestnek). A lenti `pnpm` parancsok ezt jelentik.

## Global Constraints

- Csak CC0 vagy saját (Meshy Pro) tartalom; minden bekerült fájl sora a `public/models/LICENSES.md`-ben
  (szerző, csomag, forrás, licenc, dátum). Kivétel: az oroszlán CC BY 4.0, „Készítők” sorral.
- Letöltés csak Alex OK-ja után (fájlnév, forrás, méret), a gitignore-olt `model-trial/` alá.
- Teljesítménykapu: a rögzített fajlistájú stresszmentés átlaga ≥ 48 fps (alap: 50,5 fps, 33,4 ms
  p95; Intel UHD, Chrome 1920×911, DPR 1, 3 × 10 s rAF).
- Induláskor nincs modulszintű modell-előtöltés; csak a látható fajok és tárgyak töltődnek.
- Minden felületi szöveg a `src/i18n/hu.ts`-ből jön.
- `src/game/` nem importálhat Reactot, three-t, böngésző API-t; ez a terv nem is módosítja, kivéve ha
  egy feladat kifejezetten megnevezi.
- Függőség csak `pnpm add -D`, `npx` helyett `pnpm exec` vagy `pnpm dlx`.
- Minden feladat végén `pnpm typecheck`, `pnpm lint`, `pnpm test` hibátlan, kihagyott teszt nélkül.
- Git: feladatonként explicit útvonalas `git add`, összefoglaló Alexnek, **várni az OK-ra**, csak utána
  `git commit`. Conventional Commits, pontosan egy scope, angolul, issue-szám nélkül. Semmilyen
  AI-hivatkozás (`Co-Authored-By`, „Generated with”). Subagent nem commitol. Push és PR csak kérésre.
- Minden kommentben és dokumentumban leírt tényt a kódon kell ellenőrizni.
- Tablet: minden gomb legalább 44 px.

## Review Focus

1. **Modell nélküli faj egy mentésben** (importált mentés, vagy a stresszmentés régi fájlja): a játék
   nem omlik össze, az állat nem rajzolódik ki, a panel portré nélkül is működik. Teszt: 2. feladat.
2. **Nem betölthető modell** (404, hálózati hiba): a többi kifutó és a jelenet fut tovább. Teszt:
   2. feladat (hibahatár komponens).
3. **Gyors ismételt gondozás** (sok kattintás, később asszisztens az összes kifutón): a reakciók
   nem halmozódnak korlátlanul, kifutónként legfeljebb egy fut. Teszt: 3. feladat.
4. **Teli kifutó díszekkel:** egy dísz sem kerül az állatok mozgásterületébe, egyik kifutótípusnál sem.
   Teszt: 4. feladat.
5. **Szintlépéskor nyíló faj, amelynek javasolt kifutója még zárt:** nem fordulhat elő. Teszt: 1. feladat.

---

## Fájlszerkezet

```
src/data/types.ts            SpeciesDef.habitat (javasolt kifutó id)
src/data/species.ts          34 faj
src/data/habitats.ts         8 kifutó
src/data/xpTable.ts          újragenerálva
src/i18n/hu.ts               új nevek, ikon- és credits-szövegek
src/sim/stressSave.ts        rögzített fajlista + vegyes stresszmentés
tools/stressSave.ts          --mixed kapcsoló
tools/models/import.ts       modell és portré importálása (új)
src/render/models.ts         MODELS, PENDING_MODELS, hasModel
src/render/AnimalModel.tsx   igény szerinti betöltés, reakciók
src/render/reactions.ts      reakcióállapot tiszta függvényei (új)
src/render/habitatProps.ts   kifutódíszek elrendezése (új)
src/render/HabitatView.tsx   talaj, díszek, víz
src/render/props.ts          környezeti modellek listája (új, a MODELS mintájára)
src/render/Scenery.tsx       táj a pályán kívül (új)
src/render/PlacedObjects.tsx boltok, díszek, főépület modellből
src/render/Visitors.tsx      emberforma figurák
src/render/Scene.tsx         ég, köd, fények
src/ui/theme + ikonok        egységes stílus
src/render/mergeSkinned*.ts  törlés
public/models, public/portraits, public/props, public/icons
```

---

### 0. feladat: Tartalom beszerzése (a vezérlő végzi, nem subagent)

- [ ] **0.1** A csomagok pontos letöltési fájljainak és méretének felderítése: Quaternius Stylized
  Nature MegaKit, Kenney Nature Kit, Kenney Mini Characters, egy Kenney épületcsomag (boltok,
  főépület), egy CC0 ikonkészlet.
- [ ] **0.2** Alexnek egy üzenetben: csomagonként fájlnév, forrás, méret. **Várni az OK-ra.**
- [ ] **0.3** Letöltés csomagonként külön, üres mappába: `model-trial/assets/<csomag>/`. Kicsomagolás
  után semmit nem futtatunk belőle.
- [ ] **0.4** Válogatás: a `docs/art/environment-assets.md` táblázata (szerep, forrásfájl, csomag,
  licenc) a 4. és 7. feladat közötti feladatok tárgyaihoz: kifutótípusonként 3 és 5 közötti számú dísz, víz, 4 bolt, főépület, a díszek,
  2 és 4 közötti számú látogatófigura, táj (fák, bokrok, dombok), ikonok. A kilógó stílusú elemek kimaradnak.
- [ ] **0.5** Alexnek képernyőkép a válogatásról a `model-trial/viewer.html`-ben. A dokumentum a
  5. feladattal megy commitra.

### 1. feladat: 34 faj és 8 kifutó adata, kalibrálás

**Files:**
- Modify: `src/data/types.ts`, `src/data/species.ts`, `src/data/habitats.ts`, `src/data/xpTable.ts`
  (generált), `src/i18n/hu.ts`, `src/sim/stressSave.ts`
- Modify: `src/render/models.ts` (csak `PENDING_MODELS` és `hasModel`)
- Test: `src/data/data.test.ts`, `src/render/models.test.ts`, `src/sim/balance.test.ts` (változatlan)

**Interfaces:**
- Produces: `SpeciesDef.habitat: string` (a javasolt kifutó id-je);
  `PENDING_MODELS: ReadonlySet<string>` és `hasModel(speciesId: string): boolean` a
  `src/render/models.ts`-ben; `STRESS_SPECIES = ['zebra','donkey','alpaca','deer']` a
  `src/sim/stressSave.ts`-ben.

- [ ] **1.1 Tesztek:**

```ts
// data.test.ts
it('has the 34 quadruped species of docs/art/animal-models.md section A', () => {
  expect(ALL_SPECIES).toHaveLength(34);
});
it('has the 8 habitat types', () => {
  expect(ALL_HABITATS.map((h) => h.id).sort()).toEqual(
    ['arctic', 'desert', 'forest', 'jungle', 'meadow', 'rocky', 'savanna', 'swamp']);
});
it('every species suggests an existing habitat that unlocks no later than the species', () => {
  for (const s of ALL_SPECIES) expect(getHabitat(s.habitat).unlockLevel, s.id).toBeLessThanOrEqual(s.unlockLevel);
});
// models.test.ts: a mostani 'every species model key exists in MODELS' helyett
it('every species is either in MODELS or in PENDING_MODELS, never both', () => {
  for (const s of ALL_SPECIES) expect(Number(s.model in MODELS) + Number(PENDING_MODELS.has(s.model)), s.id).toBe(1);
});
```

- [ ] **1.2** Futtatás: `pnpm test` → a fenti tesztek FAIL.
- [ ] **1.3** Adat. Az id-k, a javasolt kifutó és az eledel a `docs/art/animal-models.md` A
  táblázatából; kifutó id-k: rét `meadow`, erdő `forest`, sziklás `rocky`, szavanna `savanna`,
  dzsungel `jungle`, mocsár `swamp`, sivatag `desert`, sarki `arctic`. A zebra számai maradnak
  (a meglévő teszt rögzíti). A többi szám a mostani hat faj mintájára, kb. szintenként egy új faj; az
  új kifutók ára, vonzereje és talajszíne a meglévő három mintájára. Magyar nevek a táblázatból.
  `PENDING_MODELS`: mind a fajok, amelyeknek ebben a feladatban még nincs `MODELS` sora.
- [ ] **1.4** `buildStressSave` a `STRESS_SPECIES` listát és a `meadow`, `forest`, `rocky` kifutókat
  használja a szint szerinti szűrés helyett, hogy a tartalma a kalibrálástól független maradjon.
  Ellenőrzés: `pnpm stress-save` ugyanazt a 30 kifutót és 120 állatot adja (32/32/28/28).
- [ ] **1.5** `pnpm simulate --calibrate`, majd `pnpm test`: a `balance.test.ts` minden esete PASS
  (2 naptári nap plafon, az 1. és 9. szint között legfeljebb 15 perc, 10. szinttől 20 és 45 perc között). Ha valamelyik bukik, a fajszámokat
  kell hangolni, a tesztet nem.
- [ ] **1.6** A felület ideiglenesen: az állatvásárlás listája (`HabitatPanel` `buyable`) csak
  `hasModel` fajokat mutat. Ez a 7. feladatig így marad.
- [ ] **1.7** typecheck, lint, test; `git add` a fenti fájlokra; javasolt üzenet:
  `feat(data): add 34 species and 8 habitat types`. **Várni Alex OK-jára.**

### 2. feladat: Modellimport, 27 modell, portrék, igény szerinti betöltés

**Files:**
- Create: `tools/models/import.ts`, `public/portraits/<id>.webp`, `public/models/<id>.glb`
- Modify: `package.json` (`"import-model": "tsx tools/models/import.ts"`), `src/render/models.ts`,
  `src/render/AnimalModel.tsx`, `src/render/HabitatView.tsx`, `public/models/LICENSES.md`
- Delete: `src/render/mergeSkinned.ts`, `src/render/mergeSkinned.test.ts` (ha a 0.4 válogatásban
  sincs többrészes modell)
- Test: `src/render/models.test.ts`, `src/render/HabitatView.test.ts` (új)

**Interfaces:**
- Consumes: `PENDING_MODELS`, `hasModel` (1. feladat).
- Produces: `pnpm import-model <id>`; `renderableAnimals(animals: readonly Animal[]): Animal[]`
  a `HabitatView.tsx` mellett; `ModelErrorBoundary` komponens.

- [ ] **2.1** `pnpm add -D @gltf-transform/core @gltf-transform/functions sharp`.
- [ ] **2.2** `tools/models/import.ts <id>`: a `model-trial/<id>/<id>.glb` (az oroszlánnál
  `model-trial/lion-manual/lion.glb`) → `public/models/<id>.glb`, csak az alapszín-textúra marad,
  1024 px-re méretezve; a `model-trial/<id>/state.json` képéből 256 px-es
  `public/portraits/<id>.webp`; kiírja a `MODELS` sorhoz kellő nyers hosszt (z kiterjedés) és talpszintet
  (min y). Az oroszlán portréja a `tools/meshy/style-ref.png`.
- [ ] **2.3 Tesztek:**

```ts
it('every species has a portrait under public/portraits', () => { /* ALL_SPECIES, existsSync */ });
it('every model has a single base-color texture of at most 1024 px', () => { /* GLB JSON: images.length === 1 */ });
it('renderableAnimals drops animals whose species has no model', () => {
  expect(renderableAnimals([animal('zebra'), animal('tortoise')]).map((a) => a.speciesId)).toEqual(['zebra']);
});
```

  A portré a modell nélküli fajoknál is kell (a képük megvan): a fajkártya nem függ a modelltől.
- [ ] **2.4** 27 faj importja, `MODELS` sorai (`model(url, rawLength, rawFloorY, length, walkSpeed)`;
  a megjelenített hossz és sebesség a faj valódi méretarányai szerint, a zsiráf és az elefánt a
  legnagyobb, a szurikáta a legkisebb). Az oroszlán sora saját klipekkel: eat `dog_chigouliang`.
  `PENDING_MODELS` = tortoise, meerkat, bison, reindeer, hyena, leopard, rhino.
- [ ] **2.5** `AnimalModel.tsx`: a modulszintű `useGLTF.preload` ciklus megszűnik. `mergeSkinnedParts`
  helyett közvetlen klón. `HabitatView` a `renderableAnimals`-t rajzolja, `ModelErrorBoundary`-ba
  csomagolva (hibánál semmit nem rajzol, egyszer `console.warn`).
- [ ] **2.6** `LICENSES.md` új táblázata: a Meshy Pro modellek (Alex, saját), az oroszlán CC BY 4.0;
  a régi Quaternius sorok törlődnek, mert azok a fájlok már nem a repóban vannak.
- [ ] **2.7** Kézi ellenőrzés: `localhost:5287` egy új játékkal; a Network fülön csak a zebra modellje
  töltődik. Méret feljegyzése (új játék, stresszmentés) a 8. feladathoz.
- [ ] **2.8** typecheck, lint, test; `git add`; javasolt üzenet:
  `feat(render): import Meshy animal models and load them on demand`. **OK.**

### 3. feladat: Gondozásra reagáló állatok

**Files:**
- Create: `src/render/reactions.ts`, `src/render/reactions.test.ts`, `src/render/CareEffects.tsx`
- Modify: `src/render/AnimalModel.tsx`, `src/render/PlacedObjects.tsx` (a `feedCounts` helyett
  `careCounts`)

**Interfaces:**
- Produces: `type CareCounts = ReadonlyMap<number, Readonly<Record<CareType, number>>>`;
  `reactionFor(care: CareType): 'eat' | 'hop' | 'sparkle'` (feed és water → eat, cuddle → hop,
  groom → sparkle); `hopHeight(t: number): number` (0 a 0 és `HOP_S` = 0,4 s végén, csúcs kb. 0,15
  egység).

- [ ] **3.1 Tesztek:** `reactionFor` mind a négy esetre; `hopHeight(0) === 0`,
  `hopHeight(HOP_S) === 0`, a csúcs `HOP_S/2`-nél, és `hopHeight` < 0 sosem; egy kifutón
  egymás után 10 cuddle esemény egyetlen futó reakciót ad (a reakció újraindul, nem halmozódik).
- [ ] **3.2** Megvalósítás: az etetés és itatás az eat klipet futtatja (mint ma az etetés); simogatás:
  ugrás + szívecske, ami felszáll és elhalványul (`CareEffects`, kifutónként egy példány); tisztítás:
  csillogó részecskék kb. 1 s-ig. A ritkítás változatlan.
- [ ] **3.3** typecheck, lint, test; kézi próba mind a négy gondozással; `git add`; üzenet:
  `feat(render): animate care reactions`. **OK.**

### 4. feladat: Kifutótípusok kinézete

**Files:**
- Create: `src/render/habitatProps.ts`, `src/render/habitatProps.test.ts`, `src/render/props.ts`,
  `public/props/*.glb`
- Modify: `src/render/HabitatView.tsx`, `src/data/habitats.ts` (talajszín), `public/models/LICENSES.md`

**Interfaces:**
- Consumes: a 0.4 válogatás.
- Produces: `PROPS: Record<string, PropDef>` (`url`, nyers méretek, alapméret), `HABITAT_PROPS:
  Record<habitatId, readonly string[]>`; `habitatProps(habitatId: number, defId: string, halfW: number,
  halfD: number): PlacedProp[]`, ahol `PlacedProp = { prop: string; x: number; z: number; rotY: number;
  scale: number; radius: number }`.

- [ ] **4.1 Tesztek:**

```ts
it('is deterministic per habitat id', () => {
  expect(habitatProps(7, 'swamp', 0.9, 0.9)).toEqual(habitatProps(7, 'swamp', 0.9, 0.9));
});
it('keeps every prop inside the fence and in the outer band no animal origin enters', () => {
  for (const def of ALL_HABITATS) for (let id = 1; id <= 50; id++) for (const p of habitatProps(id, def.id, 0.9, 0.9)) {
    expect(Math.abs(p.x) + p.radius).toBeLessThanOrEqual(0.9);
    expect(Math.abs(p.z) + p.radius).toBeLessThanOrEqual(0.9);
    expect(Math.abs(p.x) - p.radius >= 0.9 - ANIMAL_FENCE_MARGIN || Math.abs(p.z) - p.radius >= 0.9 - ANIMAL_FENCE_MARGIN).toBe(true);
  }
});
it('every habitat type has props and every prop has a file', () => { /* HABITAT_PROPS, existsSync */ });
```

  (A `0.9` helyett a `fenceHalfSize(2, 2)` értéke; a sugár a dísz talpának sugara, a lombkorona
  benyúlhat.)
- [ ] **4.2** Talaj: típusonként saját szín és enyhe minta (vertex-színezés vagy kis zajtextúra, a
  builder dönt). Víz a mocsárban és a sarkiban: a szélső sávban lapos, lassan mozgó felület.
- [ ] **4.3** A díszek kifutótípus és dísz szerint példányosítva rajzolódnak (egy rajzolási hívás
  díszfajtánként az összes kifutóra), az `InstancedPieces` mintájára.
- [ ] **4.4** typecheck, lint, test; képernyőkép mind a 8 típusról Alexnek; `git add`; üzenet:
  `feat(render): give each habitat type its own ground and props`. **OK.**

### 5. feladat: Épületek, díszek, ösvény, táj, ég

**Files:**
- Create: `src/render/Scenery.tsx`, `public/props/*.glb`, `docs/art/environment-assets.md` (a 0.4-ből)
- Modify: `src/render/PlacedObjects.tsx` (`ShopView`, `DecorShape`, `MainBuilding`, `PathTiles`),
  `src/render/Ground.tsx`, `src/render/Scene.tsx`, `src/render/palette.ts`, `src/data/decorations.ts`,
  `src/i18n/hu.ts`, `public/models/LICENSES.md`
- Test: `src/render/props.test.ts`

- [ ] **5.1 Teszt:** minden bolt- és díszdefiníciónak van `PROPS` modellje; minden `PROPS` fájl létezik
  és benne van a `LICENSES.md`-ben (fájlnév szerint).
- [ ] **5.2** Boltok, főépület (a bejárattal) és díszek modellből, a mostani lábnyomban és
  kattinthatóan. Új díszek a csomagból, ha vannak; áruk és vonzerejük a `decorations.ts`-ben, a
  meglévők mintájára (a vonzerő ne borítsa a `balance.test.ts`-t; ha mégis, `pnpm simulate
  --calibrate`).
- [ ] **5.3** Ösvény: kőburkolat-hatás és szegély. Rács: fűminta a sakktábla helyett. Kerítés: a
  `FenceInstances` oszlop- és léc-geometriája csomagbeli vagy finomabb formát kap, a `fence.test.ts`
  elrendezése változatlan.
- [ ] **5.4** `Scenery`: a rácson kívül 2 és 4 tile közötti széles gyűrűben fák, bokrok, dombok, példányosítva,
  `raycast` nélkül; ég színátmenet; köd, amely a távoli gyűrűt halványítja; fények a csomagszínekhez.
- [ ] **5.5** typecheck, lint, test; képernyőkép az egész pályáról; `git add`; üzenet:
  `feat(render): replace placeholder buildings and scenery with models`. **OK.**

### 6. feladat: Emberforma látogatók

**Files:**
- Modify: `src/render/Visitors.tsx`, `src/render/palette.ts`, `public/models/LICENSES.md`
- Create: `public/props/visitor-*.glb`

- [ ] **6.1** A kapszula helyett 2 és 4 közötti számú figura a 0.4-ből, figurafajtánként egy `InstancedMesh`; a mostani
  billegés, mozgás és szóródás marad. A `wander.test.ts` változatlanul PASS.
- [ ] **6.2** Mérés a stresszmentéssel (8.1 módszerével). Csontvázas animáció csak akkor, ha utána is
  ≥ 48 fps; különben marad a billegés, és ez a feljegyzésbe kerül.
- [ ] **6.3** typecheck, lint, test; `git add`; üzenet: `feat(render): draw visitors as people`. **OK.**

### 7. feladat: Kezelőfelület

**Files:**
- Modify: `src/index.css` (téma: színek, lekerekítés, árnyék, betűméret a Tailwind `@theme`-ben),
  `src/ui/*.tsx`, `src/i18n/hu.ts`
- Create: `src/ui/Icon.tsx`, `public/icons/*.svg`

**Interfaces:**
- Produces: `Icon({ name: IconName, className? })`, ahol `IconName` a pénz, prémium, XP, öt takarmány,
  víz, négy gondozás, építés, bontás, készlet, beállítások.

- [ ] **7.1 Tesztek:** minden `IconName`-hez van fájl; a `hu.ts` tartalmazza a `settings.credits`
  kulcsot, értéke pontosan: `Oroszlán modell: Meshy, CC BY 4.0`.
- [ ] **7.2** HUD ikonokkal; építés menü kártyákkal (állat: portré, név, javasolt kifutó, eledel
  ikonja, ár, nyitó szint; tárgy: ikon vagy előre renderelt kép); kifutópanel portrékkal és ikonos,
  színezett mérőkkel; állatvásárlás kártyákkal, a `hasModel` szűrés marad; Beállítások alján
  „Készítők” sor.
- [ ] **7.3** Kézi próba 1920×911-en és tablet-méretben (800×1280, érintés): minden gomb ≥ 44 px, semmi
  nem lóg ki.
- [ ] **7.4** typecheck, lint, test; `git add`; üzenet: `feat(ui): restyle the interface with icons and portraits`. **OK.**

### 8. feladat: Mérés és átadás

**Files:**
- Modify: `src/sim/stressSave.ts`, `tools/stressSave.ts`
- Create: `docs/perf/2026-12-animals-and-visuals.md`

**Interfaces:**
- Produces: `buildMixedStressSave(now, playerId, seed)`: 30 kifutó, 120 állat, legalább 20 különböző
  `hasModel` faj, mind a 8 kifutótípus; `pnpm stress-save --mixed`.

- [ ] **8.1** Teszt a vegyes mentésre (számok, fajok, típusok), majd megvalósítás.
- [ ] **8.2** Mérés: rögzített stresszmentés (kapu: átlag ≥ 48 fps), vegyes mentés (tájékoztató, 40
  alatt Alex dönt), egy kb. 20. szintű mentés a szimulátorból (cél 60 fps), hálózati méret (új játék,
  stresszmentés). Minden szám mellett a pontos mérési módszer.
- [ ] **8.3** Tab S7 FE: ha Alex el tudja érni, ő futtatja a `?debug` fps-mérővel; különben „nem mért”.
- [ ] **8.4** A mérések a `docs/perf/` dokumentumba; az `animal-models.md` Állapot oszlopa frissül.
- [ ] **8.5** typecheck, lint, test; `git add`; üzenet: `test(sim): add mixed stress save and measurements`. **OK.**
- [ ] **8.6** Végső ágszintű átnézés (fable modell), utána PR Alex kérésére.
