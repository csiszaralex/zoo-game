# Tenyésztés 3: Tenyészközpont, gének a felületen, fehér tigris, megvalósítási terv

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A pályára rakható Tenyészközpont bölcsődével (a kölyök gyorsabban nő fel) és génteszttel (kiderül, kik hordozók), bővíthető, szintekhez kötött helyekkel; a gének az adatlapon látszanak; a fehér tigris textúrája elkészül, így a génes út elejétől végéig játszható; minden szinten nyílik valami.

**Architecture:** A központ új objektumfajta (`kind: 'centre'`), a boltok mintájára rakható, egy állatkertben egy lehet. A helyei (`slots`) a központban tárolódnak, mindegyiknek lehet egy futó feladata (`job`); a feladat végét az `advanceTime` dolgozza fel, ugyanúgy, mint a párosítás végét. A bölcsőde a kölyök `adultAt`-ját hozza előre, és a kölyök közben a kifutója létszámában marad (így visszatéréskor mindig van helye), csak a pályán nem látszik. A színváltozatos állat a modelljén a változat textúráját kapja.

**Tech Stack:** a meglévő; a textúrához a Meshy API (Retexture), a meglévő `tools/meshy` szkript bővítésével.

**Spec:** [docs/superpowers/specs/2026-12-05-breeding-design.md](../specs/2026-12-05-breeding-design.md), „Tenyészközpont”, „Gének és színváltozatok”, „Előrehaladás” (csak a „minden szinten nyíljon valami” szabály) és „Tartalom” (fehér tigris). **A 4. tervbe kerül:** a szimulált játékos tenyésztése, a hosszabb késői szintek és a szintgörbe újramérése. **Kimarad:** a rokon fajok párosítása (hibrid teve), mert nincs hozzá modell.

## Global Constraints

- A játéklogika tiszta marad: idő paraméterként, véletlen csak a `GameState.rng`-ből.
- Mentésmigráció nincs (tesztfázis); a séma minden új mezőt tükröz, az `Equals` ellenőrzés zöld.
- Minden hangolható szám a `src/data/balance.ts`-ben vagy a központ adattáblájában; minden felirat a `src/i18n/hu.ts`-be, gondolatjel nélkül.
- Fizetés csak érmében. A bölcsőde ideje a legritkább fajnál se legyen több 4 óránál (spec).
- Egy állatkertben egy Tenyészközpont.
- A Meshy kredit költése (a fehér tigris átszínezése, 10 kredit) Alex külön OK-ja után indul; a kulcs a `tools/meshy/.env`-ben van, soha nem olvassuk ki és nem írjuk ki.
- Minden feladat végén: `pnpm typecheck`, `pnpm lint`, `pnpm test` zöld (`pnpm test <fájlok>`, nem `pnpm exec vitest`). A `src/sim/balance.test.ts` zöld marad (a szimulátor nem rak központot).

## Review Focus

- A bölcsődében lévő kölyök eladása, áthelyezése: `busy`; a kifutó létszámában közben is benne van, így a kifutó nem telhet túl visszatéréskor (Task 3 teszt).
- A központ eladása futó feladattal: `busy` (különben a feladat sosem érne véget) (Task 2 teszt).
- Második központ lerakása: `alreadyBuilt` (Task 2 teszt).
- Bezárt játék alatt lejáró bölcsőde és génteszt: időrendben, a párosításokkal és születésekkel együtt, pontosan egyszer (Task 3 teszt).
- Egy szint sem üres a 2. szinttől az utolsó fajt nyitó szintig (Task 1 teszt).

---

### Task 1: A központ adatai és a „minden szinten nyíljon valami” szabály

**Files:**
- Modify: `src/data/types.ts`, `src/data/balance.ts`, `src/data/unlocks.ts`, `src/data/index.ts`
- Create: `src/data/centre.ts`
- Test: `src/data/unlocks.test.ts`, `src/data/data.test.ts`

**Interfaces:**
- Produces:
  - `CentreDef { id: string; unlockLevel: number; cost: number; resale: number; size: 2 }`; `BREEDING_CENTRE: CentreDef` = `{ id: 'breedingCentre', unlockLevel: 13, cost: 6000, size: 2 }` (`resale` a `resaleOf`-fal).
  - `type CentreSlotKind = 'nursery' | 'geneTest'`; `CENTRE_SLOTS: readonly { kind: CentreSlotKind; unlockLevel: number; cost: number }[]` = `[{ nursery, 13, 0 }, { geneTest, 14, 2000 }, { nursery, 21, 15000 }, { geneTest, 24, 25000 }, { nursery, 28, 40000 }]`. Az első hely a központtal jár (ára 0); a többit a központ paneljén kell megvenni, a nyitó szinttől.
  - `BREEDING` bővül: `nurseryMs: [1, 2, 3, 4].map(h => h * HOUR_MS)`, `nurseryFeeRate: 0.1`, `geneTestMs: HOUR_MS`, `geneTestFeeRate: 0.2` (a díj = `Math.round(species.cost * rate)`).
  - `Unlock.kind` bővül: `'centre' | 'centreSlot'`; az `unlocksAt` a központot és a helyeket is visszaadja (`{ kind: 'centreSlot', id: 'nursery' | 'geneTest' }`). A szintlépési ablak ikont és nevet kap hozzájuk (Task 4).
  - `LAST_CONTENT_LEVEL`: a legnagyobb `unlockLevel` a modelles fajok között (számolt, nem beírt).

- [ ] **Step 1: Tesztek:** `unlocksAt(13)` tartalmazza a központot és egy bölcsődehelyet; `unlocksAt(14)` egy génteszthelyet; **minden szint 2-től `LAST_CONTENT_LEVEL`-ig nem üres**; a legritkább fok bölcsődeideje ≤ 4 óra; a `CENTRE_SLOTS` nyitó szintjei nem csökkennek, az első hely ára 0.
- [ ] **Step 2:** futtatás, bukjon (ma a 13., 14., 21., 24., 28. szint üres).
- [ ] **Step 3:** megvalósítás.
- [ ] **Step 4:** zöld; teljes csomag.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(data): add the breeding centre and fill every level with an unlock`

### Task 2: A központ a játékban

**Files:**
- Modify: `src/game/types.ts`, `src/game/grid.ts`, `src/game/commands.ts`, `src/save/schema.ts`, `src/game/index.ts`, `src/i18n/hu.ts`, `src/game/testAnimal.ts`
- Test: `src/game/commands.test.ts`, `src/game/grid.test.ts`, `src/save/migrate.test.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - `CentreObj extends Base { kind: 'centre'; defId: string; slots: CentreSlot[] }`, `CentreSlot { kind: CentreSlotKind; job: { habitatId: number; animalId: number; endsAt: number } | null }`; `PlacedObject` bővül vele.
  - `Animal.geneTested: boolean` (vásárlásnál és születéskor `false`; `testAnimal`-ban `false`).
  - `place` a `kind: 'centre'`-t is elfogadja: rács és út szabálya mint a boltnál, mérete 2; az új központ egy üres bölcsődehellyel indul; második központ: új hiba `alreadyBuilt`.
  - `sell` a központra: `busy`, ha van futó feladat; különben a `resale`.
  - Új parancs `{ type: 'buyCentreSlot'; centreId: number }`: a következő meg nem vett `CENTRE_SLOTS` elem (sorrendben); hibák `notFound`, `locked` (szint), `notNeeded` (mind megvéve), `notEnoughCoins`.
  - `sizeOf` és a rács ismeri a központot; a `move` parancs is (a boltok mintájára).
  - Felirat: `error.alreadyBuilt` „Tenyészközpont már van az állatkertben.”

- [ ] **Step 1: Tesztek:** lerakás a 13. szinten egy bölcsődehellyel, a 12.-en `locked`; második `alreadyBuilt`; `buyCentreSlot` sorrendben nyitja a helyeket, szint alatt `locked`, a végén `notNeeded`; eladás futó feladattal `busy`, anélkül a visszatérítés; a séma elfogadja a központot és elutasít egy ismeretlen `kind`-ú helyet.
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** megvalósítás.
- [ ] **Step 4:** zöld; teljes csomag.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(game): build a breeding centre and buy its places`

### Task 3: Bölcsőde és génteszt

**Files:**
- Modify: `src/game/commands.ts`, `src/game/time.ts`, `src/i18n/hu.ts`
- Test: `src/game/commands.test.ts`, `src/game/time.test.ts`

**Interfaces:**
- Consumes: Task 2.
- Produces:
  - `{ type: 'startNursery'; habitatId: number; animalId: number }`: a kölyök (`!isAdult`) egy szabad bölcsődehelyre kerül; `adultAt = min(adultAt, now + nurseryMs[rarity − 1])`, a job `endsAt` ugyanez; díj `nurseryFee(species)`. Hibák: `notFound`, `noCentre` (új), `notNeeded` (már felnőtt), `busy` (már bölcsődében), `centreFull` (új: nincs szabad hely ilyen fajtából), `notEnoughCoins`.
  - `{ type: 'startGeneTest'; habitatId: number; animalId: number }`: egy szabad génteszthely, `endsAt = now + geneTestMs`, díj `geneTestFee(species)`. Hibák: `notFound`, `noCentre`, `notNeeded` (már tesztelt), `busy` (már teszten), `centreFull`, `notEnoughCoins`.
  - `inCentre(state, animalId): CentreSlotKind | null` (a `src/game/zoo.ts`-ben): a `sellAnimal` és a `moveAnimal` `busy`, ha az állat bölcsődében vagy teszten van.
  - Az `advanceTime` a központ feladatainak végét is eseményként kezeli, időrendben a születésekkel és a párosításokkal: bölcsőde végén a job törlődik, esemény `{ type: 'grownUp'; habitatId; animalId }`; génteszt végén az állat `geneTested = true`, esemény `{ type: 'geneTested'; habitatId; animalId }`.
  - Feliratok: `error.noCentre` „Ehhez Tenyészközpont kell.”, `error.centreFull` „Nincs szabad hely a Tenyészközpontban.”

- [ ] **Step 1: Tesztek:** a bölcsőde előrehozza a felnövést, levonja a díjat, a kölyök a kifutó létszámában marad; felnőttre `notNeeded`, központ nélkül `noCentre`, foglalt helynél `centreFull`; bölcsődében lévő kölyök eladása és áthelyezése `busy`; a génteszt vége után `geneTested`; **bezárt játék:** egy születés, egy párosítás vége, egy bölcsőde vége és egy génteszt vége egyetlen `advanceTime`-ban időrendben fut le (az események sorrendje az `endsAt` szerint), és a második hívás `===` állapotot ad.
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** megvalósítás (a `nextDue` egy közös listát kap: születés, párosítás, központi feladat).
- [ ] **Step 4:** zöld; teljes csomag.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(game): grow cubs in the nursery and test genes`

### Task 4: A központ a pályán és a panelje

**Files:**
- Modify: `src/render/PlacedObjects.tsx`, `src/render/objectProps.ts`, `src/render/HabitatView.tsx`, `src/ui/BuildMenu.tsx`, `src/ui/LevelUpDialog.tsx`, `src/ui/icons.ts`, `src/ui/panels.ts`, `src/App.tsx`, `src/i18n/hu.ts`, `src/ui/mode.ts` (áthelyezés és bontás)
- Create: `src/ui/CentrePanel.tsx`, `public/icons/centre.svg`

**Interfaces:**
- Consumes: Task 1–3.
- Produces:
  - **Modell:** a főépület modellje (`MAIN_BUILDING_PROP`) a központ 2×2 helyére méretezve, a tető anyaga más színnel (`PALETTE.centreRoof`), hogy ne tévessze össze a játékos. Ideiglenes megoldás, amíg saját modell nem készül; a `docs/art/environment-assets.md`-be bekerül egy sor erről.
  - **Építés menü:** a központ a boltok kategóriájában (vagy saját „Tenyésztés” kategóriában, ha a menü ezt egyszerűbben adja), egyszer rakható; lerakott központ után a kártyán az `alreadyBuilt` ok áll.
  - **Kattintás** a központra: `OpenPanel` új ága `{ kind: 'centre'; id: number }`; a `followState` bezárja, ha a központ eltűnik.
  - **Panel** (`CentrePanel`): a helyek listája (fajta, a futó feladat állata névvel és a hátralévő idő `durationText`-tel, vagy „Szabad”), a következő megvehető hely gombja árral és a nyitó szint okával (`blockedReason`), lent a központ eladása.
  - **Bölcsődében lévő kölyök** nem látszik a kifutóban: a `renderableAnimals` kap egy kihagyandó id-halmazt.
  - **Szintlépési ablak:** a `centre` és `centreSlot` nyitások ikonnal és névvel (`unlock.centre`, `unlock.nursery`, `unlock.geneTest`).
  - Feliratok: `centre.title` „Tenyészközpont”, `centre.nursery` „Bölcsőde”, `centre.geneTest` „Génteszt”, `centre.free` „Szabad”, `centre.buySlot` „Új hely: {kind}”, `centre.sell` „Tenyészközpont eladása”, `toast.grownUp` „{name} felnőtt.”, `toast.geneTested` „{name} génteszte kész.”

- [ ] **Step 1: Tesztek:** `followState` a központ eltűnésekor `null`; `renderableAnimals` kihagyja a bölcsődében lévő kölyköt; az `unlocksAt` nyitásai mind kapnak ikont és nevet (a meglévő ikon-teszt mintájára).
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** megvalósítás.
- [ ] **Step 4:** zöld; teljes csomag; böngészőben a localhoston: lerakás, panel, hely vásárlása, bontás és áthelyezés; kép.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(ui): place the breeding centre and show its places`

### Task 5: Bölcsőde, génteszt és gének az adatlapon

**Files:**
- Modify: `src/ui/AnimalPanel.tsx`, `src/ui/animalInfo.ts`, `src/ui/HabitatPanel.tsx`, `src/ui/Toasts.tsx`, `src/i18n/hu.ts`
- Test: `src/ui/animalInfo.test.ts`

**Interfaces:**
- Consumes: Task 3 parancsai és eseményei.
- Produces:
  - `geneLines(a: Animal, genes: readonly GeneDef[]): { gene: GeneDef; status: 'shows' | 'carrier' | 'clear' }[]`: génenként, a `visibleVariant` szabályával (`shows`: látszik, `carrier`: egy másolat lappangó génből, `clear`: nincs).
  - **Adatlap:**
    - Kölyöknél a „Felnő” sor mellett „Bölcsődébe” gomb díjjal és idővel; a parancs hibája (`noCentre`, `centreFull`, `notEnoughCoins`) a gomb oka. Bölcsődében: „Bölcsődében, még {time}”.
    - **Gének** szakasz, ha a fajnak van élő génje: a látszó színváltozat neve mindig látszik; teszt után génenként „látszik”, „hordozó” vagy „nincs”; teszt előtt „Génteszt” gomb díjjal (a hibák mint fent), teszt közben „Génteszt, még {time}”.
  - **Kifutó panel:** a bölcsődében lévő kölyök során „bölcsődében” címke.
  - **Toast:** `grownUp` és `geneTested` a fenti szövegekkel.
  - Feliratok: `gene.whiteTiger` „fehér tigris” és a többi gén neve a `src/data/genes.ts` sorrendjében (`gene.<id>`), `animalPanel.genes` „Gének”, `animalPanel.geneShows` „látszik”, `animalPanel.geneCarrier` „hordozó”, `animalPanel.geneClear` „nincs”, `animalPanel.geneTest` „Génteszt”, `animalPanel.geneTestRunning` „Génteszt, még {time}”, `animalPanel.nursery` „Bölcsődébe”, `animalPanel.inNursery` „Bölcsődében, még {time}”, `habitatPanel.inNursery` „bölcsődében”.

- [ ] **Step 1: Tesztek** (`animalInfo.test.ts`): `geneLines` lappangó génre 0/1/2 másolattal `clear`/`carrier`/`shows`, domináns génre 1 másolattal `shows`; minden `ALL_GENES` id-nek van `gene.<id>` felirata.
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** megvalósítás.
- [ ] **Step 4:** zöld; teljes csomag; böngészőben: kölyök bölcsődébe és vissza (a pályán eltűnik, majd felnőttként visszajön, toast), génteszt egy tigrisen (Task 6 után a gének is látszanak; ha a Task 6 még nincs kész, egy tesztgénnel a `window.__zoo`-n át); kép.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(ui): send cubs to the nursery and show tested genes`

### Task 6: A fehér tigris

**Files:**
- Modify: `tools/meshy/meshy.ts`, `docs/art/animal-models.md`, `src/data/genes.ts`, `src/render/AnimalModel.tsx`, `src/render/HabitatView.tsx`, `src/render/models.ts` (vagy egy új `src/render/variants.ts`)
- Create: `public/textures/tiger_white.png` (a Meshy eredménye, 1024 px-re kisebbítve)
- Test: `src/render/models.test.ts` (vagy `variants.test.ts`), `src/data/genes.test.ts`

**Interfaces:**
- Consumes: Task 5 `visibleVariant`.
- Produces:
  - `pnpm meshy retexture <alap id> <új id>`: a `docs/art/meshy-prompts-phase2.md` `<alap> → <új>` sorának promptjával Retexture a rig előtti modellen (`model-trial/<alap>/model.glb` feladat-azonosítója), `enable_original_uv: true`, PBR nélkül, Meshy 6, 2K; csak a `base_color` PNG-t menti `model-trial/<alap>/<új>.png` néven; a `state.json` mintájára folytatható. **A futtatás előtt megállás Alex OK-jáért (10 kredit).**
  - A textúra importja: 1024 px-re kisebbítve `public/textures/tiger_white.png`; a `TEXTURES_READY` halmazba bekerül a `whiteTiger`; a génhez a textúra útvonala adatként (`VARIANT_TEXTURES: Record<geneId, url>`).
  - `AnimalModel` új propja `variantTexture: string | null`: ha van, a modell klónozott anyagainak alapszín-térképe erre cserélődik (`flipY = false`, `SRGBColorSpace`, mint a glTF textúráknál); a többi tigris anyaga érintetlen.
  - `HabitatView` átadja a `visibleVariant` textúráját.

- [ ] **Step 1: Tesztek:** `liveGenesOf('tiger')` a fehér tigrist adja; minden `textureReady` génnek van létező fájlja a `public/textures`-ben (fájlrendszer-ellenőrzés a teszben); a variáns-választó segéd két látszó gén közül a kisebb `priority` textúráját adja.
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** a Meshy parancs megírása, **megállás Alex OK-jáért**, futtatás, a textúra ellenőrzése (a minta a helyén, a stílus illik), import, bekötés.
- [ ] **Step 4:** zöld; teljes csomag; böngészőben: két hordozó tigris párosítása a `window.__zoo`-n át addig, amíg fehér kölyök születik (vagy egy fehér tigris beírása), a pályán fehér, a többi tigris narancs; fps a meglévő mérés szerint nem esik; kép.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(render): draw the white tiger variant`
