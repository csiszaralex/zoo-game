# Játékérzet B, megvalósítási terv

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A #15 „B” része: arányos fogyasztás és fajonkénti fogyási idők, élelmiszer-tároló és víztorony a „Különleges” fülön, négy úttípus útcserével és halmozódó szomszédbónusszal, utcabútor az útmezőn, szemét és kuka takarítási XP-vel, 2×2-es és 3×3-as boltok és díszek, minden szám látható, és a szimulátor gépi játékosa takarít (Task 6).

**Architecture:** A szabályok tiszta függvények maradnak (`applyCommand`, `advanceTime`); a szemét egy új esemény az `advanceTime` ütemezésében, a mentett `rng`-ből. Új objektumfajta: `storage` (tároló épületek). Az út egy `PathObj.pathType` mezőt kap, a kuka egy `pathOnly` dísz (`DecorObj.fill`). A régi mentés a zod alapértékekkel töltődik be; az út mellett álló lámpásokat egy betöltéskori lépés téríti vissza. A felület csak tiszta segédfüggvények eredményét mutatja.

**Tech Stack:** a meglévő (Vite, React 19, R3F, Zustand, zod 4, Vitest). Új függőség nincs.

**Spec:** [docs/superpowers/specs/2026-12-06-game-feel-b-design.md](../specs/2026-12-06-game-feel-b-design.md)

## Global Constraints

- pnpm: `node /c/Users/csisz/AppData/Roaming/fnm/node-versions/v24.23.0/installation/node_modules/corepack/dist/pnpm.js` (a továbbiakban `pnpm`). Teszt: `pnpm test [fájlok]`, soha `pnpm exec vitest`. A dev szerver már fut az 5287-es porton, ne indítsd újra.
- Minden feladat végén: `pnpm typecheck`, `pnpm lint`, `pnpm test` zöld; ahol a feladat látható, böngészős ellenőrzés a localhoston (`window.__zoo`, a localhost mentés szabadon módosítható).
- Minden felirat a `src/i18n/hu.ts`-be, gondolatjel (– —) nélkül. Kód és komment angolul.
- Egy érték egy helyen: minden új szám a `src/data` tábláiban vagy a `src/data/balance.ts`-ben él, máshol csak hivatkozás.
- A véletlen csak a `GameState.rng`-ből jön (`src/game/random.ts`); a játéklogikában nincs `Math.random` és nincs `Date.now`.
- Régi mentés: minden új mező zod `.default()`-tal töltődik (`src/save/schema.ts`), a sémák `Equals` ellenőrzése zöld marad.
- Laptop az elsődleges: a szemétkupacok és a kukák példányosítva rajzolódnak (`InstancedMesh`), az fps nem mehet a 48-as kapu alá.
- Minden commit zöld. Ha egy feladat után a `src/sim/balance.test.ts` „the committed xp table is fresh” tesztje bukik, a feladat végén `pnpm simulate --calibrate`, és a frissített `src/data/xpTable.ts` a commit része. Ha egy küszöbteszt bukik (aktív perc, 15. szint 60 napon belül, farkas a 21. napra, érmeplafon), ne lazítsd: állj meg, és mutasd meg Alexnek a mért számokat a paranccsal; a spec szerint együtt döntenek.
- Commit: a feladat végén explicit útvonalakkal `git add`, összefoglaló Alexnek, és csak az ő OK-ja után `git commit`. Conventional Commits, egy scope, angolul, issue-szám és AI-attribúció nélkül.
- A nyílbillentyűs kameramozgatás kihagyja a görgethető paneleket: egy új görgethető panel jelölje magát úgy, ahogy a meglévők.

## Kiinduló számok (a spec szerint vagy a builderre bízott értékek, rögzítve)

| Mi | Érték | Hol |
|---|---|---|
| Úttípusok | `dirt` 1. szint 5 érme; `gravel` 5. szint 15, szemét ×0,5; `stone` 8. szint 25, +3%/szomszéd; `fancy` 14. szint 80, mindkettő | `src/data/paths.ts` |
| Szemét | 10 látogatónként óránként 1 darab; bolttól ≤2 mező (Csebisev) súly 2; mezőnként max 3; darabonként −1% vonzerő, max −30% | `balance.ts` |
| Kuka | `bin` dísz, 3. szint, 30 érme, vonzerő 0, `pathOnly`; hatótáv 3 (Csebisev), befogadóképesség 20 | `decorations.ts`, `balance.ts` |
| Takarítási XP | földi darab 1, kukás darab 2 | `balance.ts` |
| Tárolók | `waterTower` 6. szint 800 érme 2×2 +300 víz; `foodStore` 8. szint 1200 érme 2×2 +150 minden ételből | `src/data/storage.ts` |
| Új boltok | `restaurant` 12. szint 3000 érme, 300 / 120 perc, 2×2; `giftShop` 16. szint 5000, 420 / 150 perc, 2×2 | `shops.ts` |
| Új díszek | `treeGroup` 8. szint 500, vonzerő 25, 2×2; `statue` 11. szint 900, 45, 2×2; `pond` 18. szint 2500, 120, 3×3 | `decorations.ts` |
| Lámpás | `pathOnly: true` lesz | `decorations.ts` |

## Review Focus

- Útcsere egy olyan mezőn, ahol pad vagy kuka áll: a bútor marad, az út típusa cserélődik, a régi útért nem jár semmi (Task 3 teszt).
- A gépi játékos a szemét bevezetése után is tartja az ütemet (Task 6, Step 3b, `src/sim/balance.test.ts`).
- Szemét hosszú távollét után (3 nap offline, sok látogató): az `advanceTime` véges időn belül lefut, és a park telítődése után nem gyárt több eseményt (Task 6 teszt).
- Tároló eladása, amikor a készlet a kapacitás fölött maradna: tiltott, `overCapacity` hibával (Task 2 teszt).
- Régi mentés út mellett álló lámpással és út nélküli boltokkal: betöltődik, a lámpás ára visszajár, minden más érintetlen (Task 5 teszt).
- Etetés majdnem teli mérőnél (a `CARE_MIN_EMPTINESS` küszöbön): legalább 1 egység fogy, nem 0 (Task 1 teszt).

---

### Task 1: Arányos fogyasztás és fajonkénti fogyási idők

**Files:**
- Modify: `src/game/meters.ts`, `src/game/commands.ts` (`care`), `src/ui/HabitatPanel.tsx`, `src/sim/referencePlayer.ts` (`careAll`), `src/data/species.ts`
- Test: `src/game/meters.test.ts`, `src/game/care.test.ts`, `src/data/data.test.ts`

**Interfaces:**
- Produces: `careStockNeed(species: SpeciesDef, count: number, care: CareType, emptiness: number): { item: StockItem; units: number } | null`, ahol `units = Math.max(1, Math.ceil(perAnimal * count * emptiness))` (`perAnimal` a `feedUnits` vagy `waterUnits`).

- [ ] **Step 1: Failing tests.**
  - `meters.test.ts`, `careStockNeed scales with emptiness`: zebra (`feedUnits` 1), 2 állat, ürességi arány 1 → `{ item: 'grass', units: 2 }`; 0,5 → 1; 0,2 → 1; víz (`waterUnits` 2), 2 állat, 0,5 → 2.
  - `care.test.ts`, `feeding at half emptiness uses half the stock`: egy 2 zebrás kifutó etetése a `drainMs.feed` felénél pontosan 1 füvet von le.
  - `data.test.ts`, `drain times follow the species`: teve `drainMs.water` = 480 perc; víziló `water` < 150 perc; óriáspanda `feed` < 300 perc; tigris és oroszlán `feedUnits` = 4.
- [ ] **Step 2: Run** `pnpm test src/game/meters.test.ts src/game/care.test.ts src/data/data.test.ts`. Expected: FAIL (a paraméter és az értékek hiányoznak).
- [ ] **Step 3: Implement.**
  - Az új `careStockNeed` a fenti képlettel. A `care` parancs a már kiszámolt `emptiness`-t adja át.
  - A `HabitatPanel` a mostani ürességgel hívja; a `referencePlayer.careAll` a `needs[care]`-rel.
  - A `species.ts` `drainMs`/`feedUnits` változásai, a groom és cuddle marad:

    | Faj | Változás (perc) |
    |---|---|
    | camel, bactrian_camel | water 480 |
    | hippo | water 90 |
    | crocodile | water 60 |
    | capybara | water 50 |
    | panda | feed 120 |
    | tortoise | feed 300, water 240 |
    | meerkat | water 120 |
    | giraffe | water 240 |
    | tiger, lion, polar_bear | feed 420, `feedUnits` 4 |
    | cheetah, leopard, snow_leopard, hyena | feed 300, `feedUnits` 3 |
- [ ] **Step 4: Run** a Step 2 parancsát, majd `pnpm typecheck && pnpm lint && pnpm test`. Expected: PASS. (a Global Constraints újrakalibrálási szabálya szerint).
- [ ] **Step 5: Stage** a fenti fájlokat; commit üzenet: `feat(game): use stock in proportion to how empty a meter is`. Várd meg Alex OK-ját.

### Task 2: Élelmiszer-tároló és víztorony, „Különleges” fül

**Files:**
- Create: `src/data/storage.ts`
- Modify: `src/data/types.ts`, `src/data/index.ts`, `src/game/types.ts`, `src/game/grid.ts` (`sizeOf`), `src/game/commands.ts` (`defFor`, `newObject`, `sell`, `buyStock`, `move`), `src/game/economy.ts`, `src/save/schema.ts`, `src/ui/BuildMenu.tsx`, `src/ui/StockPanel.tsx`, `src/render/objectProps.ts`, `src/render/props.ts`, `tools/models/import-props.ts` (COMPOSITES), `src/i18n/hu.ts`, `src/ui/icons.ts`
- Test: `src/game/storage.test.ts` (új), `src/save/migrate.test.ts`, `src/render/props.test.ts`

**Interfaces:**
- Produces:
  - `StorageDef { id: string; unlockLevel: number; cost: number; resale: number; size: 2; capacity: Partial<Record<StockItem, number>> }`, `ALL_STORAGE`, `getStorage(id)`.
  - `StorageObj extends Base { kind: 'storage'; defId: string }`, a `PlacedObject` uniójában.
  - `stockCapacity(state: Pick<GameState, 'objects'>, item: StockItem): number` az `economy.ts`-ben: `baseCapacity` plusz minden tároló `capacity[item]`-je.
  - Új hibakód: `'overCapacity'` a `COMMAND_ERRORS`-ban.
  - A tároló áthelyezhető és bontható, mint egy bolt; a `placesOnce` (`src/ui/mode.ts`) igaz rá.
  - Építőmenü: a `centre` fül címkéje „Különleges” (`build.cat.special`), és a Tenyészközpont mellett a két tárolót is mutatja. A placement `kind: 'storage'`.

- [ ] **Step 1: Failing tests** (`storage.test.ts`).
  - `a water tower adds 300 water capacity`: 6. szinten a víztorony lerakása után a `stockCapacity(state, 'water')` 700.
  - `a food store adds 150 of every feed`: 8. szinten a fű és a hús kapacitása 350.
  - `buyStock respects the raised capacity`: 400 víz mellé 300 vásárolható, 301 `stockFull`.
  - `selling a storage that would leave stock over capacity fails`: 600 víz és egy víztorony → az eladás `overCapacity`; 400 víznél sikerül, és a `resale` jár.
  - `migrate.test.ts`: egy tároló nélküli régi mentés betöltődik.
- [ ] **Step 2: Run** `pnpm test src/game/storage.test.ts src/save/migrate.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** a logikát, a sémát (`storage` ág a `catalogId(ALL_STORAGE, 'storage')`-dzsel), a `buyStock`-ot a `stockCapacity`-vel, a `StockPanel` kapacitását a `stockCapacity`-ből.
  - Két új 2×2-es prop kind a COMPOSITES-ban a Fantasy Town elemeiből: `water-tower` (például `pillar-wood` lábak és egy kerek `fountain` vagy hordó-szerű tetőelem) és `food-store` (fa falak `wall-wood-*`, `roof-gable`, mint a főépület).
  - Utána `pnpm import-props`, és a kiírt számok a `PROPS`-ba.
- [ ] **Step 4: Run** `pnpm typecheck && pnpm lint && pnpm test`. Expected: PASS. Böngészőben: a „Különleges” fülön három kártya, a víztorony lerakható, a készletpanel 700-as kapacitást mutat.
- [ ] **Step 5: Stage**; commit: `feat(game): add a water tower and a food store that raise stock capacity`. Várd meg Alex OK-ját.

### Task 3: Úttípusok és útcsere

**Files:**
- Create: `src/data/paths.ts`
- Modify: `src/data/balance.ts` (a `PATH_COST`, `PATH_RESALE` megszűnik), `src/data/types.ts`, `src/data/index.ts`, `src/game/types.ts` (`PathObj`), `src/game/commands.ts` (`place`, `sell`), `src/save/schema.ts`, `src/render/placement.ts`, `src/render/pathLine.ts`, `src/render/PlacedObjects.tsx` (`PathTiles` szín típusonként), `src/render/palette.ts`, `src/ui/BuildMenu.tsx` (Út fül), `src/sim/referencePlayer.ts`, `src/sim/stressSave.ts`, `src/i18n/hu.ts`
- Test: `src/game/paths.test.ts` (új), `src/render/pathLine.test.ts`, `src/render/placement.test.ts`, `src/save/migrate.test.ts`

**Interfaces:**
- Produces:
  - `PathTypeId = 'dirt' | 'gravel' | 'stone' | 'fancy'`.
  - `PathDef { id: PathTypeId; unlockLevel: number; cost: number; resale: number; neighbourBonus: number; trashFactor: number }`, `ALL_PATHS`, `getPath(id)`.
  - `PathObj { kind: 'path'; pathType: PathTypeId; trash: number }`: a `trash` a földi szemét darabszáma 0 és 3 között; a Task 6 használja, itt csak 0.
  - A `place` parancs `defId`-je az útnál a `PathTypeId`; hiányában `'dirt'`.
  - `Placement` útnál: `{ kind: 'path'; defId: PathTypeId; size: 1 }`.
  - `pathLinePlan(state, from, to, type: PathTypeId)`: az azonos típusú meglévő út ingyen kimarad; a más típusú meglévő út a `tiles` közé kerül, és teljes áron számít.

- [ ] **Step 1: Failing tests** (`paths.test.ts`).
  - `placing a path of another type replaces it for free`: egy földútra kőutat rakva az objektum `id`-je marad, a `pathType` `'stone'` lesz, a coins pontosan 25-tel csökken, nincs visszatérítés.
  - `placing the same type again is occupied`.
  - `a bench on a replaced path stays`: padon álló földút cseréje után a pad megvan, ugyanazon a mezőn.
  - `selling a stone path refunds its own resale`: `getPath('stone').resale`.
  - `locked path types are refused`: 7. szinten a `stone` → `locked`.
  - `pathLine.test.ts`, `a line over existing dirt prices only the tiles of another type`.
  - `migrate.test.ts`: egy `pathType` nélküli régi út `'dirt'`, `trash` 0.
- [ ] **Step 2: Run** `pnpm test src/game/paths.test.ts src/render/pathLine.test.ts src/save/migrate.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - A `place` útnál: ha a mezőn más típusú út áll, csak a `pathType`-ot írja át (az `id` és a `trash` marad), és levonja az új árat. Azonos típusnál `occupied`; minden más esetben a mostani `canPlace` út.
  - Az Út fül négy kártyát mutat típusonként. A mostani `build.pathHint` buborék marad, kiegészülve a típus hatásával (Task 9).
  - A `PathTiles` típusonként más színt kap a `PALETTE`-ból: `dirt` a mostani `path`, a `gravel` szürkésebb, a `stone` hidegszürke, a `fancy` meleg vörösesbarna.
  - A szimulátor és a `stressSave` a `getPath('dirt').cost`-ot használja.
- [ ] **Step 4: Run** `pnpm typecheck && pnpm lint && pnpm test`. Expected: PASS. Böngészőben: egy földút-vonalra rakott kőút-vonal előnézete csak a földút mezőit árazza, lerakva szürke lesz.
- [ ] **Step 5: Stage**; commit: `feat(game): add path types and let a path replace another`. Várd meg Alex OK-ját.

### Task 4: Szomszédbónusz a vonzerőben

**Files:**
- Modify: `src/game/economy.ts`, `src/game/index.ts`
- Test: `src/game/economy.test.ts`

**Interfaces:**
- Consumes: `getPath(id).neighbourBonus` (Task 3).
- Produces:
  - `pathBonusTiles(state: GameState, obj: HabitatObj | DecorObj): number`: hány bónuszt adó (`neighbourBonus > 0`) útmező szomszédos oldallal a lábnyommal. A lábnyomon belüli mező (a pad saját mezője) nem számít.
  - `AttractivenessParts { own: number; animals: number; bonusPct: number; total: number }`.
  - `attractivenessOf(state: GameState, obj: HabitatObj | DecorObj, at: number): AttractivenessParts`, ahol `total = (own + animals) * (1 + bonusPct)` és `bonusPct = pathBonusTiles × neighbourBonus`.
  - Az `attractiveness(state, at)` ezek összege a bejárathoz kötött objektumokra (a Task 6 ezt szorozza a szemétbüntetéssel). A kuka vonzereje 0, így 0 marad.

- [ ] **Step 1: Failing tests.**
  - `a habitat ringed by stone gets 8 x 3%`: egy 2×2-es kifutó oldalai mentén 8 kőút-mező → `bonusPct` 0,24.
  - `bonus tiles stack per tile, not per type`: 2 kőút és 1 díszburkolat → 0,09.
  - `dirt and gravel give no bonus`.
  - `a bench's own tile does not count`: kőúton álló pad, mellette két kőút → 0,06.
  - `the total attractiveness includes the bonus`.
- [ ] **Step 2: Run** `pnpm test src/game/economy.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** a fenti szignatúrákkal; a szomszédság a `NEIGHBOUR_DIRS`-szel a lábnyom minden mezőjére, egy szomszédos mező egyszer számít.
- [ ] **Step 4: Run** `pnpm typecheck && pnpm lint && pnpm test`. Expected: PASS.
- [ ] **Step 5: Stage**; commit: `feat(game): let stone paths raise their neighbours' attractiveness`. Várd meg Alex OK-ját.

### Task 5: Utcabútor az útmezőn, kuka, lámpás-visszatérítés

**Files:**
- Modify: `src/data/decorations.ts` (`bin`, a `lantern` `pathOnly: true`), `src/game/types.ts` (`DecorObj.fill`), `src/game/commands.ts` (`newObject`), `src/save/schema.ts`, `src/save/migrate.ts`, `src/ui/BuildMenu.tsx` (a `pathOnly` díszek az Út fülre), `src/render/objectProps.ts` (a lámpás az útmezőn, a mező szélén), `src/i18n/hu.ts`
- Test: `src/save/migrate.test.ts`, `src/game/commands.test.ts`, `src/render/objectProps.test.ts` (ha van, különben új)

**Interfaces:**
- Produces:
  - `DecorObj { kind: 'decor'; defId: string; fill: number }`: a kuka telítettsége (0 és `BIN_CAPACITY` között), más díszeknél mindig 0; séma alapértéke 0.
  - `refundOffPathDecor(state: GameState): GameState` a `src/save/migrate.ts`-ben: minden `pathOnly` díszt, amelynek a mezőjén nincs út, eltávolít, és a teljes `cost`-ját jóváírja. A `migrate()` a `parse` után hívja.
  - `BIN_CAPACITY = 20`, `BIN_RADIUS = 3` a `balance.ts`-ben.
  - A kuka rajzát a Task 7 adja; itt a `DECOR_PROPS`-ban nincs sora (a `objectProp` undefined-ot ad).

- [ ] **Step 1: Failing tests.**
  - `migrate.test.ts`, `a lantern beside a path is refunded at full cost`: egy út melletti lámpás betöltés után eltűnik, a coins 100-zal nő.
  - `migrate.test.ts`, `a bench on a path stays`: az úton álló pad megmarad, a coins változatlan.
  - `commands.test.ts`, `a lantern needs a path tile now`: út nélkül `needsPath`.
  - `commands.test.ts`, `one piece of furniture per path tile`: kuka után lámpás ugyanoda → `occupied`.
  - `commands.test.ts`, `a placed bin starts empty`: `fill` 0.
- [ ] **Step 2: Run** `pnpm test src/save/migrate.test.ts src/game/commands.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** A Díszek fül a `pathOnly` díszeket nem mutatja, az Út fül a négy úttípus után a padot, a lámpást és a kukát. A lámpás modellje a pad mintájára az útmezőn áll, a mező szélére tolva, hogy a látogatók elférjenek.
- [ ] **Step 4: Run** `pnpm typecheck && pnpm lint && pnpm test`. Expected: PASS. Böngészőben: a localhost mentés út melletti lámpásai újratöltés után eltűnnek, az áruk megjelenik a coinsban.
- [ ] **Step 5: Stage**; commit: `feat(game): put lanterns and bins on path tiles`. Várd meg Alex OK-ját.

### Task 6: Szemét a játéklogikában

**Files:**
- Create: `src/game/trash.ts`, `src/game/trash.test.ts`
- Modify: `src/sim/referencePlayer.ts`, `src/data/balance.ts`, `src/game/types.ts` (`GameState.trashAt`), `src/game/time.ts` (`nextDue`, `schedule`, `advanceTime`), `src/game/economy.ts`, `src/game/commands.ts` (`cleanTrash`, `emptyBin`), `src/game/index.ts`, `src/save/schema.ts`
- Test: `src/game/trash.test.ts`, `src/game/time.test.ts`, `src/save/migrate.test.ts`

**Interfaces:**
- Consumes: `PathObj.trash`, `PathDef.trashFactor` (Task 3); `DecorObj.fill`, `BIN_CAPACITY`, `BIN_RADIUS` (Task 5); `attractiveness` (Task 4).
- Produces:
  - Konstansok a `balance.ts`-ben:

    | Konstans | Érték |
    |---|---|
    | `TRASH_VISITORS_PER_PIECE` | 10 |
    | `TRASH_SHOP_RADIUS` | 2 |
    | `TRASH_SHOP_WEIGHT` | 2 |
    | `TRASH_MAX_PER_TILE` | 3 |
    | `TRASH_PENALTY_PER_PIECE` | 0.01 |
    | `TRASH_PENALTY_MAX` | 0.3 |
    | `TRASH_XP_GROUND` | 1 |
    | `TRASH_XP_BIN` | 2 |
  - `GameState.trashAt: number | null`, séma alapértéke `null`.
  - `trashPenalty(state: Pick<GameState, 'objects'>): number`, értéke `min(TRASH_PENALTY_MAX, TRASH_PENALTY_PER_PIECE × a földi darabok összege)`. A `visitorsPerHour` = `attractiveness × (1 − trashPenalty) × VISITORS_PER_ATTRACTIVENESS`.
  - `trashIntervalMs(state, at): number | null`: `HOUR_MS × TRASH_VISITORS_PER_PIECE / visitorsPerHour`; 0 látogatónál null.
  - `dropTrash(state: GameState): GameState`: egy darab a súlyozott véletlen útmezőre.
    - Jelöltek: a bejárathoz kötött utak. Súly: 1, vagy `TRASH_SHOP_WEIGHT`, ha egy bolt lábnyomától legfeljebb `TRASH_SHOP_RADIUS` (Csebisev); szorozva a típus `trashFactor`-ával.
    - Ha a kiválasztott mezőtől `BIN_RADIUS`-on belül van kötött, nem teli kuka, a legközelebbibe kerül (holtversenyben a kisebb `id`), `fill + 1`.
    - Különben, ha a mezőn kevesebb mint `TRASH_MAX_PER_TILE` darab van, `trash + 1`; ha nem, a darab elvész.
  - `trashSaturated(state): boolean`: egyetlen kötött útmező sem fogadhat már darabot. Ekkor a `trashAt` null marad.
  - Az `advanceTime` új `Due`-ja: `{ kind: 'trash'; at }`. A `schedule` beállítja a `trashAt = from + interval` értéket, ha az null, van látogató, és nem telített. Lejártakor `dropTrash`, majd `trashAt = at + interval` (az új állapotból számolva), vagy null.
  - Parancsok:
    - `{ type: 'cleanTrash'; pathId: number }`: `trash × TRASH_XP_GROUND` XP, a `trash` 0 lesz; ha nincs szemét, `nothingToCollect`.
    - `{ type: 'emptyBin'; binId: number }`: `fill × TRASH_XP_BIN` XP, a `fill` 0 lesz; ha üres, `nothingToCollect`.
  - Új esemény: `{ type: 'cleaned'; id: number; xp: number }`, utána az `addXp` eseményei (szintlépés).

- [ ] **Step 1: Failing tests** (`trash.test.ts`, egy kötött úttal, bolttal és rögzített `rng`-vel).
  - `the interval follows visitors`: 100 látogató/óra → 6 perc.
  - `trash lands near shops twice as often`: 2000 `dropTrash` egy bolt melletti és egy távoli mezőre (egyenlő hossz, kuka nélkül, a 3-as plafon megkerülésével a tesztben `trash` 0-ra visszaállítva): az arány 1,8 és 2,2 között.
  - `a bin within 3 tiles catches the trash until full`: 20 darab a kukába, a 21. a földre.
  - `gravel halves the weight`.
  - `the penalty is 1% per piece, capped at 30%`: 12 darab → 0,12; 40 darab → 0,3.
  - `cleanTrash gives 1 XP per piece and clears the tile`.
  - `emptyBin gives 2 XP per piece and empties the bin`.
  - `time.test.ts`, `three days offline ends and stops at saturation`: 3 nap `advanceTime` egyetlen hívásban, a futás befejeződik, utána minden kötött útmezőn 3 darab vagy teli kuka van, a `trashAt` null.
  - `time.test.ts`, `the same now gives the same state`: két egyforma hívás azonos állapotot ad (a meglévő idempotencia).
  - `migrate.test.ts`: `trashAt` nélküli mentés → null.
- [ ] **Step 2: Run** `pnpm test src/game/trash.test.ts src/game/time.test.ts src/save/migrate.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** a fenti szignatúrákkal. A súlyozott választás egy `rng`-húzással történik (`src/game/random.ts`), a jelöltek determinisztikus sorrendjében (objektumsorrend).
- [ ] **Step 3b: A gépi játékos takarít** (`src/sim/referencePlayer.ts`, a spec „Szimulátor” szakasza).
  - A `step` a `collectAll` után egy új `cleanAll(now)`-t hív: minden szemetes utat `cleanTrash`, minden nem üres kukát `emptyBin`.
  - A `buildHabitat` és a `buildShop` az utak lerakása után, ha a kuka már fel van oldva, és a frissen lerakott első útmezőtől `BIN_RADIUS`-on belül nincs kuka, oda kukát rak (ha van rá pénz).
  - Utána `pnpm simulate --calibrate`, és `pnpm test src/sim/balance.test.ts`: minden küszöb a mostani értékével zöld, különben a Global Constraints megállási szabálya.
- [ ] **Step 4: Run** `pnpm typecheck && pnpm lint && pnpm test`. Expected: PASS.
- [ ] **Step 5: Stage**; commit: `feat(game): let visitors drop trash that bins catch and cleaning rewards`. Várd meg Alex OK-ját.

### Task 7: Szemét és kuka a pályán, takarítás kattintással

**Files:**
- Create: `src/render/Trash.tsx`, `src/render/trashLayout.ts`, `src/render/trashLayout.test.ts`
- Modify: `src/render/PlacedObjects.tsx`, `src/render/objectProps.ts` (a kuka nem `DECOR_PROPS`, hanem példányosított geometria), `src/render/highlight.ts` (`objectAt`), `src/ui/mode.ts` (`objectClickAction`), `src/App.tsx`, `src/render/palette.ts`, `src/ui/Toasts.tsx`, `src/i18n/hu.ts`
- Test: `src/render/trashLayout.test.ts`, `src/ui/mode.test.ts`

**Interfaces:**
- Consumes: a Task 6 parancsai és a `cleaned` esemény; `PathObj.trash`, `DecorObj.fill`.
- Produces:
  - `trashPieces(paths: readonly PathObj[]): { pos: [number, number, number]; scale: number }[]`: mezőnként `trash` darab kis kupac, a mező közepétől determinisztikus eltolással (az `id`-ből), hogy ne fedjék egymást.
  - `objectClickAction(target, state)` két új eredménye:
    - `'clean'`: szemetes útmező, a parancs `cleanTrash`;
    - `'empty'`: nem üres kuka, a parancs `emptyBin`.

    A meglévő `collect` / `open` / `close` mellé kerülnek.

- [ ] **Step 1: Failing tests.**
  - `trashLayout.test.ts`, `one piece per unit of trash, inside the tile`: 3 darab → 3 elem, mind a mező határain belül.
  - `mode.test.ts`, `a click on a littered path cleans it`.
  - `mode.test.ts`, `a click on a clean path still closes the panel`.
  - `mode.test.ts`, `a click on a bin with trash empties it`.
  - `mode.test.ts`, `a click on an empty bin closes the panel`.
- [ ] **Step 2: Run** `pnpm test src/render/trashLayout.test.ts src/ui/mode.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - A `Trash.tsx` két `InstancedMesh`: kupacok (kis, alacsony poliszámú gömbök vagy kockák, `PALETTE.trash`) és kukák (henger, `PALETTE.bin`).
  - A teli kuka fölé ugyanaz a lüktető jelzés kerül, mint a `CoinMarkers` teli boltjánál, kuka ikonnal vagy színnel.
  - A `cleaned` esemény a toast és a lebegő XP útján jelenik meg, ahogy az `xpGained`.
- [ ] **Step 4: Run** `pnpm typecheck && pnpm lint && pnpm test`. Expected: PASS. Böngészőben:
  - `window.__zoo` segítségével szemetet adsz egy útra, a kupac megjelenik, és egy kattintás XP-vel eltünteti;
  - egy kuka a közelben gyűjt, és teli jelzést kap;
  - az fps a 48-as kapu fölött marad (a meglévő mérés szerint).
- [ ] **Step 5: Stage**; commit: `feat(render): draw trash and bins and clean them with a click`. Várd meg Alex OK-ját.

### Task 8: 2×2-es és 3×3-as boltok és díszek

**Files:**
- Modify: `src/data/shops.ts`, `src/data/decorations.ts`, `src/data/types.ts` (`ShopDef.size: 1 | 2`, `DecorationDef.size: 1 | 2 | 3`), `src/render/objectProps.ts`, `src/render/props.ts`, `tools/models/import-props.ts`, `src/sim/referencePlayer.ts` (`buildShop` csak `size === 1` boltot választ, mert a `SHOP_SLOTS` egymezős), `src/i18n/hu.ts` (nevek és `desc.*`)
- Test: `src/data/data.test.ts`, `src/render/props.test.ts`, `src/game/commands.test.ts`

**Interfaces:**
- Consumes: `CoinMarkers` és `collectLevel` (meglévők), a 2×2-es bolt fölött is működjenek.
- Produces: a Kiinduló számok táblázat öt új tétele, és a prop kindok:

  | Tétel | Prop kind | Miből |
  |---|---|---|
  | `restaurant` | `restaurant` | Fantasy Town falak és tető, 2×2 |
  | `giftShop` | `gift-shop` | Fantasy Town fal és `banner-*` |
  | `treeGroup` | `tree-group` | 3 Nature Kit fa |
  | `statue` | `statue` | `statue_obelisk` vagy `statue_column` |
  | `pond` | `pond` | lapos víz-geometria `lily_large`-dzsal és kövekkel; ha a COMPOSITES nem tud vizet, kódból épített korong egy saját komponensben |

- [ ] **Step 1: Failing tests.**
  - `data.test.ts`, `big shops and decorations have their sizes`: étterem 2, ajándékbolt 2, szobor 2, facsoport 2, tavacska 3.
  - `commands.test.ts`, `a 3x3 pond needs nine free tiles`.
  - `props.test.ts`: minden új tétel modellje belefér a lábnyomába (a meglévő szabály szerint).
- [ ] **Step 2: Run** `pnpm test src/data/data.test.ts src/game/commands.test.ts src/render/props.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement**; utána `pnpm import-props`, és a kiírt `rawRadius`/`rawHeight` a `PROPS`-ba.
- [ ] **Step 4: Run** `pnpm typecheck && pnpm lint && pnpm test`. Expected: PASS. Böngészőben: mind az öt lerakható, a 2×2-es bolt út mellett termel, és az érmejelzés a közepe fölött áll.
- [ ] **Step 5: Stage**; commit: `feat(game): add two big shops and three big decorations`. Várd meg Alex OK-ját.

### Task 9: Minden érték látható

**Files:**
- Create: `src/ui/valueInfo.ts`, `src/ui/valueInfo.test.ts`
- Modify: `src/ui/BuildMenu.tsx` (`infoOf`), `src/ui/HabitatPanel.tsx`, `src/ui/Hud.tsx`, `src/ui/StockPanel.tsx`, `src/i18n/hu.ts`
- Test: `src/ui/valueInfo.test.ts`

**Interfaces:**
- Consumes: `attractivenessOf`, `AttractivenessParts` (Task 4); `trashPenalty`, `visitorsPerHour` (Task 6); `stockCapacity` (Task 2); `careStockNeed` (Task 1).
- Produces: tiszta szöveg-összerakók a `valueInfo.ts`-ben, mind `string`-et adnak:
  - `buildInfo(kind, id)`: a mostani `infoOf` utódja.
    - díszeknél és kifutóknál „Vonzerő +N”;
    - útnál a típus hatása („Szomszédoknak +3% vonzerő”, „Fele annyi szemét”);
    - kukánál „20 darabot fogad, 3 mezőre hat”;
    - tárolónál „+300 víz” vagy „+150 minden ételből”;
    - boltnál a mostani termelés.
  - `animalInfo(species)`: „Vonzerő +N, étel X óránként (Y egység), víz Z óránként”.
  - `habitatAttractivenessLine(parts)`: „Vonzerő N (kifutó A, állatok B, útbónusz +C%)”.
  - `parkSummary(state, at)`: „Vonzerő N, L látogató/óra, szemét −P%”.
  - `stockCapacityLine(state, item)`: „K / Kap (alap A, tárolók +T)”.
  - `binFillLine(fill)`: „12/20”.

- [ ] **Step 1: Failing tests** (`valueInfo.test.ts`). Minden függvényre egy-egy teszt pontos magyar kimenettel, például:
  - `buildInfo('path', 'fancy')` tartalmazza a „+3%” és a „fele annyi szemét” szöveget;
  - `parkSummary` egy 12 darabos szemétnél „−12%”-ot mutat;
  - `animalInfo(getSpecies('camel'))` „víz 8 óránként”.
- [ ] **Step 2: Run** `pnpm test src/ui/valueInfo.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - A `BuildMenu` buborékja `buildInfo`; az állatkártya (a meglévő állatkatalógus és a kifutó vásárlógombja) `animalInfo`.
  - A `HabitatPanel` fejlécében `habitatAttractivenessLine`. A gondozógomb második sorában mindig ott a mostani adag, például „2 fű”, nem csak hiánynál.
  - A `Hud` vonzerő-pirulája kattintásra a `parkSummary`-t mutatja, a szintdoboz mintájára. A `StockPanel` a `stockCapacityLine`-t, a kuka kattintásra vagy rámutatásra a `binFillLine`-t.
- [ ] **Step 4: Run** `pnpm typecheck && pnpm lint && pnpm test`. Expected: PASS. Böngészőben minden felsorolt hely látszik, és a gondozógombok magassága változatlanul egyforma (58 px).
- [ ] **Step 5: Stage**; commit: `feat(ui): show every value a decision depends on`. Várd meg Alex OK-ját.
