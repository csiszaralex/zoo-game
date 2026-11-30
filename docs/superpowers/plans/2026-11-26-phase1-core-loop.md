# 1. fázis: alaphurok, megvalósítási terv

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Játszható alaphurok böngészőben: pálya, lerakás, ösvény, dísz, bolt, 6 faj animált 3D modellel, négy gondozási mérő, takarmánykészlet, alappénz, XP és szintek, mentés, felzárkózás betöltéskor, egyensúly-szimulátor.

**Architecture:** A játéklogika (`src/game/`) keretrendszer nélküli, tiszta TypeScript: `applyCommand(state, command, now)` új állapotot és eseményeket ad. Minden időfüggő érték abszolút időbélyegből számolódik (pl. a mérő telítettsége a `lastFilledAt`-ból), így a felzárkózás nem igényel szimulációs ciklust. A React Three Fiber jelenet (`src/render/`) és a React + Tailwind UI (`src/ui/`) csak olvassa az állapotot egy Zustand store-on át, és parancsokat küld.

**Tech Stack:** Vite 8.4, React 19.3, TypeScript 7.0, three 0.187, @react-three/fiber 9.8, @react-three/drei 10.7, Zustand 5.1, Tailwind 4.3 (@tailwindcss/vite), Zod 4.6, idb-keyval 6.3, Vitest 5.1, fake-indexeddb 6.2, tsx 4.23. Csomagkezelő: pnpm 10.

**Spec:** [docs/superpowers/specs/2026-11-26-zoo-game-design.md](../specs/2026-11-26-zoo-game-design.md). Kutatás: [docs/research/2026-11-26-original-game-notes.md](../../research/2026-11-26-original-game-notes.md).

**Nem része ennek a tervnek** (későbbi fázisok): raktár (depó) és raktárba tétel, tükrözés, tárolóépületek, szaporítás, labor, bölcsőde, alfajok, mancsnyom, kifutófejlesztés, biombónusz, betegség, szemét és kukák, látogatói gondolatbuborék, napi célok, díjak, gyűjtemények, prémium valuta felhasználása, asszisztensek, szerencsekerék, szafari, bővítés, második állatkert, események, PWA, egzotikus modellek (0. fázis).

## Global Constraints

- Csak a mechanika és a számok vehetők át az eredetiből. Név, grafika, karakterek, hangok, szövegek sajátok. A „Zoomumba”, „PetPenny”, „ZooDollar” név sehol nem szerepelhet a kódban vagy a felületen.
- `src/game/` nem importálhat Reactot, three-t, Zustandot, böngésző API-t (`window`, `indexedDB`, `Date.now`). Az időt mindig paraméterként kapja (`now: number`, epoch ms).
- Valódi pénzes fizetés nincs és nem is készül elő.
- Minden felületi szöveg a `src/i18n/hu.ts`-ből jön, a komponensekben nincs beégetett magyar szöveg.
- Függőség csak `pnpm add` / `pnpm add -D` paranccsal kerül be, `npx` helyett `pnpm exec` / `pnpm dlx`.
- Verziók: a Tech Stack sorban megadottak (a terv írásakor ellenőrzött legfrissebb stabilak).
- Elsődleges cél: Alex laptopja, Chrome, 60 fps. Másodlagos: Galaxy Tab S7 FE, Chrome, legalább 30 fps, érintés (húzás, csípő nagyítás).
- Git: minden feladat végén explicit útvonalakkal `git add`, összefoglaló Alexnek, **várni az OK-ra**, csak utána `git commit`. Egy OK egy commit. Conventional Commits, pontosan egy scope, angolul. Semmilyen AI-hivatkozás (`Co-Authored-By`, „Generated with”) a commitban vagy a PR-ban. Subagent nem commitol. Push és PR csak Alex kérésére.
- Minden kommentben és dokumentumban leírt tényt a kódon kell ellenőrizni.
- Minden feladat végén `pnpm typecheck`, `pnpm lint` és `pnpm test` hibátlan. A lint oxlint típusos szabályokkal (`.oxlintrc.json`), mert a `typescript-eslint` nem támogatja a TypeScript 7-et. Szabályt kikapcsolni csak indoklással szabad, a kivétel kommentben a sor fölött.

## Review Focus

1. **Visszafelé járó óra** (`now` kisebb, mint egy tárolt időbélyeg, pl. a gép óráját visszaállították): a mérő telítettsége [0,1] között marad, bolt- és belépőbevétel soha nem negatív. Teszt: 5. és 7. feladat.
2. **Nagyon hosszú távollét** (30 nap): betöltéskor nincs túlcsordulás vagy lefagyás, a boltbevétel 12 óránál, a belépő a szintfüggő plafonnál megáll. Teszt: 7. feladat.
3. **Sérült vagy régebbi mentés:** érvénytelen JSON vagy séma esetén a mentés nem törlődik csendben. Félrerakódik `save-corrupt-<ts>` kulccsal, és a játékos értesítést kap. Teszt: 9. feladat.
4. **Két nyitott lap** ugyanazzal a mentéssel: a második lap nem írhatja felül az elsőt. Web Locks API-val csak egy lap futtatja a játékot, a többi üzenetet mutat. Teszt: 9. feladat.
5. **Gyors ismételt parancsok** (dupla kattintás, kevés pénz vagy készlet): pénz és készlet soha nem lesz negatív, a második parancs hibakódot ad. Teszt: 6. feladat (véletlen parancssorozat invariánsa).

---

## Fájlszerkezet

```
package.json, pnpm-lock.yaml, tsconfig.json, vite.config.ts, index.html, .gitignore
.github/workflows/ci.yml                 typecheck + test + build
src/main.tsx, src/App.tsx, src/index.css
src/game/types.ts                        állapot- és parancstípusok
src/game/grid.ts                         határ, ütközés, ösvény-összeköttetés
src/game/meters.ts                       mérők telítettsége időből
src/game/progression.ts                  xpToNext, addXp, szintlépés
src/game/economy.ts                      vonzerő, látogatók, belépő, boltbevétel
src/game/commands.ts                     applyCommand és a parancskezelők
src/game/newGame.ts                      createNewGame
src/game/index.ts                        publikus API (csak innen importál a többi réteg)
src/data/types.ts                        definíciótípusok
src/data/species.ts, habitats.ts, shops.ts, decorations.ts, stock.ts
src/data/balance.ts                      minden hangolható konstans és képlet
src/data/index.ts                        keresők (getSpecies stb.)
src/save/schema.ts                       Zod séma a GameState-re
src/save/migrate.ts                      verziómigrációk
src/save/storage.ts                      IndexedDB mentés/betöltés, debounce, lap-zár
src/save/exportImport.ts                 fájlba mentés, fájlból betöltés
src/store/gameStore.ts                   Zustand store, dispatch, eseménybusz
src/render/Scene.tsx, IsoCamera.tsx, Ground.tsx, PlacedObjects.tsx,
           HabitatView.tsx, AnimalModel.tsx, Visitors.tsx, PlacementGhost.tsx
src/render/models.ts                     GLB nyilvántartás, klipnév-leképezés
src/ui/Hud.tsx, BuildMenu.tsx, HabitatPanel.tsx, StockPanel.tsx,
       Toasts.tsx, SettingsPanel.tsx
src/i18n/hu.ts, src/i18n/t.ts
tools/simulate.ts                        egyensúly-szimulátor (CLI)
src/sim/referencePlayer.ts               a szimulált játékos (szimulátor és teszt közösen használja)
public/models/*.glb                      CC0 állatmodellek
public/models/LICENSES.md                forrás és licenc modellenként
```

A tesztek a forrás mellett vannak (`*.test.ts`).

---

### Task 1: Repó, váz, CI

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`, `src/main.tsx`, `src/App.tsx`, `src/index.css`, `.github/workflows/ci.yml`, `src/smoke.test.ts`

**Interfaces:**
- Produces: `pnpm dev`, `pnpm build`, `pnpm test` (`vitest run`), `pnpm typecheck` (`tsc --noEmit`), `pnpm simulate` (`tsx tools/simulate.ts`) szkriptek.

- [ ] **Step 1: Git repó, a dokumentumok első commitja `main`-re.** `git init -b main`, `.gitignore` (`node_modules`, `dist`, `.superpowers/`, `*.local`). `git add docs/ .gitignore`, összefoglaló, **Alex OK**, majd `git commit -m "docs: add design, research notes and phase 1 plan"`. Utána `git switch -c feat/core-loop`, a további munka ezen az ágon megy.
- [ ] **Step 2: Vite React TS váz** `pnpm create vite@8.4.0 . --template react-ts` alapján (vagy kézzel, ha a mappa nem üres), a minta tartalmát törölni. Függőségek: `pnpm add react react-dom three @react-three/fiber @react-three/drei zustand zod idb-keyval`, `pnpm add -D typescript vite @vitejs/plugin-react tailwindcss @tailwindcss/vite vitest fake-indexeddb tsx @types/three @types/node`. `tsconfig.json`: `strict: true`, `noUncheckedIndexedAccess: true`. Tailwind a `@tailwindcss/vite` pluginnal, `src/index.css`: `@import "tailwindcss";`.
- [ ] **Step 3: Füsttest** `src/smoke.test.ts`: `it('runs', () => expect(1 + 1).toBe(2))`.
- [ ] **Step 4: Ellenőrzés.** `pnpm typecheck && pnpm test && pnpm build`. Elvárt: mindhárom 0 kóddal fut, `dist/index.html` létrejön.
- [ ] **Step 5: CI** `.github/workflows/ci.yml`: push és pull_request eseményre, `pnpm/action-setup` + Node 24, `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test`, `pnpm build`.
- [ ] **Step 6: Commit (Alex OK után).** `git add package.json pnpm-lock.yaml tsconfig.json vite.config.ts index.html src/main.tsx src/App.tsx src/index.css src/smoke.test.ts .github/workflows/ci.yml` → `chore(repo): scaffold vite react app with ci`

---

### Task 2: Definíciótípusok és kezdő tartalom

**Files:**
- Create: `src/data/types.ts`, `src/data/species.ts`, `src/data/habitats.ts`, `src/data/shops.ts`, `src/data/decorations.ts`, `src/data/stock.ts`, `src/data/balance.ts`, `src/data/index.ts`
- Test: `src/data/data.test.ts`

**Interfaces:**
- Produces:
```ts
export type FeedType = 'grass' | 'meat' | 'grain' | 'fish' | 'fruit';
export type StockItem = FeedType | 'water';
export type CareType = 'feed' | 'water' | 'groom' | 'cuddle';
export type Sex = 'm' | 'f';

export interface SpeciesDef {
  id: string; unlockLevel: number; cost: number; resale: number;
  attractiveness: number; maxAdults: number; feed: FeedType;
  feedUnits: number; waterUnits: number;          // egy állatra, egy etetésre/itatásra
  drainMs: Record<CareType, number>;              // teljesről üresre ennyi idő alatt
  xp: Record<CareType, number>;                   // egy állatra, teljesen üres mérőnél
  model: string;                                  // kulcs a render/models.ts-ben
}
export interface HabitatDef { id: string; unlockLevel: number; cost: number; resale: number; attractiveness: number; size: 2; groundColor: string }
export interface ShopDef { id: string; unlockLevel: number; cost: number; resale: number; earn: number; periodMs: number; size: 1 }
export interface DecorationDef { id: string; unlockLevel: number; cost: number; resale: number; attractiveness: number; size: 1; pathOnly: boolean }
export interface StockDef { id: StockItem; price: number; baseCapacity: number }
export const PATH_COST: number; export const PATH_RESALE: number;

// src/data/index.ts
export function getSpecies(id: string): SpeciesDef;     // ismeretlen id-re throw
export function getHabitat(id: string): HabitatDef;
export function getShop(id: string): ShopDef;
export function getDecoration(id: string): DecorationDef;
export function getStock(id: StockItem): StockDef;
export const ALL_SPECIES: readonly SpeciesDef[]; // stb. a többire is
```
- `balance.ts` az egyetlen hely a hangolható számokra: `START_COINS = 1000`, `START_PREMIUM = 10`, `GRID_SIZE = 15`, `ENTRANCE = { x: 7, y: 14 }`, `CARE_MIN_EMPTINESS = 0.1`, `SHOP_ACCRUAL_CAP_MS = 12 * 3600_000`, `LEVEL_UP_PREMIUM = 3`, továbbá a 6. és 7. feladat képletei.

- [ ] **Step 1: Failing teszt** `src/data/data.test.ts`:
  - `all ids are unique within each category`
  - `every species references an existing feed type and model key`
  - `drain order matches the original: cuddle < water <= feed < groom` (minden fajra)
  - `zebra matches the original numbers`: `unlockLevel 1, cost 80, drainMs.feed 90 min, water 45 min, groom 120 min, cuddle 5 min, feedUnits 1, waterUnits 2`
  - `there is at least one unlockable item at level 1 in each category`
- [ ] **Step 2:** `pnpm test src/data` → FAIL (modulok hiányoznak).
- [ ] **Step 3: Tartalom.** 6 faj a CC0 modellekhez: `zebra` (1), `donkey` (2), `alpaca` (3), `deer` (5), `fox` (7), `wolf` (9). Fű: zebra, szamár, alpaka, szarvas; hús: róka, farkas. A számok a kutatási jegyzet arányait követik (magasabb szint: drágább, ritkább gondozás, több XP), a zebra a teszt szerinti. 3 kifutó (`meadow` 1, `forest` 3, `rocky` 6), 4 bolt az eredeti számaival (etetőállomás 2. szint 150 / 50 per 30 perc; játékbolt 4. szint 200 / 65 per 45 perc; sültkrumpli 7. szint 350 / 80 per 50 perc; italstand 9. szint 1000 / 95 per 65 perc), 4 dísz (szikla 1 vonzerő, bokor, fa, pad 7 vonzerő `pathOnly: true`), készlet: takarmány 3–6 ár, víz 1, alapkapacitás takarmányra 200, vízre 400. Az id-k angolok, a megjelenő név az i18n-ből jön.
- [ ] **Step 4:** `pnpm test src/data` → PASS.
- [ ] **Step 5: Commit (Alex OK után).** `git add src/data/` → `feat(data): add definition types and starter content`

---

### Task 3: Rács, ütközés, ösvény-összeköttetés

**Files:**
- Create: `src/game/types.ts`, `src/game/grid.ts`
- Test: `src/game/grid.test.ts`

**Interfaces:**
- Produces (`src/game/types.ts`):
```ts
export interface MeterState { lastFilledAt: number }
export interface Animal { id: number; speciesId: string; sex: Sex }
interface Base { id: number; x: number; y: number }
export interface HabitatObj extends Base { kind: 'habitat'; defId: string; animals: Animal[]; meters: Record<CareType, MeterState> }
export interface ShopObj extends Base { kind: 'shop'; defId: string; lastCollectedAt: number }
export interface DecorObj extends Base { kind: 'decor'; defId: string }
export interface PathObj extends Base { kind: 'path' }
export type PlacedObject = HabitatObj | ShopObj | DecorObj | PathObj;
export interface GameState {
  version: 1; playerId: string; createdAt: number; seed: number;
  coins: number; premium: number; xp: number; level: number;
  stock: Record<StockItem, number>;
  mainBuilding: { lastCollectedAt: number };
  objects: PlacedObject[]; nextId: number;
}
```
- Produces (`src/game/grid.ts`):
```ts
export function footprint(o: { kind: PlacedObject['kind']; x: number; y: number }): { x: number; y: number }[];
export function canPlace(state: GameState, kind: PlacedObject['kind'], size: number, x: number, y: number, ignoreId?: number): GridError | null;
export type GridError = 'outOfBounds' | 'occupied' | 'entranceBlocked' | 'needsPath';
export function connectedObjectIds(state: GameState): Set<number>;
```
- A belépő (`ENTRANCE`) mindig ösvénynek számít, nem tárolt objektum, nem építhető rá. Egy objektum akkor kapcsolódik, ha a lábnyomával oldalasan szomszédos csempék közül legalább egy olyan ösvény, amely a belépőből ösvényeken át elérhető (BFS, csak oldalas szomszédság). Az ösvény maga is a halmazba kerül, ha elérhető. A `pathOnly` dísz akkor kapcsolódik, ha a saját csempéje elérhető ösvény. `pathOnly` dísz csak ösvénycsempére tehető (ekkor az ösvénnyel osztozik a csempén); ez a `canPlace`-ben `needsPath` hibát ad, ha nem ösvényre kerülne.

- [ ] **Step 1: Failing teszt:**
  - `rejects placement outside the 15x15 grid` (`x: 14, size 2` → `outOfBounds`)
  - `rejects overlapping footprints` (két 2×2 kifutó egy csempét átfedve → `occupied`)
  - `rejects building on the entrance tile` → `entranceBlocked`
  - `habitat next to a path chain from the entrance is connected`; `habitat with a gap in the path is not connected`
  - `diagonal path does not connect`
  - `ignoreId allows moving an object onto its own previous tiles`
- [ ] **Step 2:** `pnpm test src/game/grid` → FAIL.
- [ ] **Step 3: Implementáció** a fenti szignatúrákkal.
- [ ] **Step 4:** `pnpm test src/game/grid` → PASS.
- [ ] **Step 5: Commit (Alex OK után).** `git add src/game/types.ts src/game/grid.ts src/game/grid.test.ts` → `feat(game): add grid placement and path connectivity`

---

### Task 4: Új játék, parancsok: lerakás, mozgatás, eladás, készletvásárlás

**Files:**
- Create: `src/game/newGame.ts`, `src/game/commands.ts`, `src/game/index.ts`
- Test: `src/game/commands.test.ts`

**Interfaces:**
- Consumes: `canPlace`, `footprint` (Task 3), `get*` keresők (Task 2).
- Produces:
```ts
export function createNewGame(now: number, playerId: string, seed: number): GameState;
export type Command =
  | { type: 'place'; kind: 'habitat' | 'shop' | 'decor' | 'path'; defId?: string; x: number; y: number }
  | { type: 'move'; id: number; x: number; y: number }
  | { type: 'sell'; id: number }
  | { type: 'buyStock'; item: StockItem; amount: number }
  | { type: 'buyAnimal'; habitatId: number; speciesId: string; sex: Sex }   // Task 6
  | { type: 'sellAnimal'; habitatId: number; animalId: number }            // Task 6
  | { type: 'care'; habitatId: number; care: CareType }                    // Task 6
  | { type: 'collect'; target: 'main' | number };                          // Task 7
export const COMMAND_ERRORS = ['outOfBounds', 'occupied', 'entranceBlocked', 'needsPath',
  'notEnoughCoins', 'locked', 'notFound', 'stockFull', 'habitatNotEmpty', 'habitatFull',
  'wrongSpecies', 'notNeeded', 'notEnoughStock', 'nothingToCollect'] as const;
export type CommandError = (typeof COMMAND_ERRORS)[number];   // a GridError minden értékét tartalmazza
export type GameEvent =
  | { type: 'levelUp'; level: number; coins: number; premium: number }
  | { type: 'xpGained'; amount: number; habitatId: number; care: CareType }
  | { type: 'collected'; target: 'main' | number; coins: number };
export type CommandResult = { ok: true; state: GameState; events: GameEvent[] } | { ok: false; error: CommandError };
export function applyCommand(state: GameState, cmd: Command, now: number): CommandResult;
```
- Az állapot immutábilis: `applyCommand` soha nem módosítja a bemenetet. Eladás: a `resale` jóváírása; nem üres kifutó eladása `habitatNotEmpty`. Ösvény eladása megengedett (a lekapcsolt objektumok ettől nem működnek, ez szándékos), kivéve ha `pathOnly` dísz áll rajta (`occupied`). Ösvény nem mozgatható, mint az eredetiben: `move` ösvényre `notFound`. Új bolt `lastCollectedAt = now`.

- [ ] **Step 1: Failing teszt:**
  - `new game starts with START_COINS, START_PREMIUM, level 1, xp 0, empty grid, stock at 0`
  - `placing a habitat deducts its cost and assigns nextId`
  - `placing a locked item fails with locked`; `without enough coins fails with notEnoughCoins and state is unchanged`
  - `selling refunds resale; selling a habitat with animals fails with habitatNotEmpty`
  - `buyStock adds units and deducts price*amount; exceeding baseCapacity fails with stockFull`
  - `applyCommand never mutates its input` (`structuredClone` előtte és utána, `toEqual`)
- [ ] **Step 2:** FAIL. **Step 3:** implementáció (a `buyAnimal`, `sellAnimal`, `care`, `collect` ágak itt még `notFound`-ot adhatnak, a 6. és 7. feladat tölti ki). **Step 4:** `pnpm test src/game` → PASS.
- [ ] **Step 5: Commit (Alex OK után).** `git add src/game/newGame.ts src/game/commands.ts src/game/index.ts src/game/commands.test.ts` → `feat(game): add new game and build commands`

---

### Task 5: Szintek és XP

**Files:**
- Create: `src/game/progression.ts`
- Modify: `src/data/balance.ts`
- Test: `src/game/progression.test.ts`

**Interfaces:**
- Produces:
```ts
// balance.ts
export function targetMinutes(level: number): number;            // L<10: 3 + (L-1)*12/9; L>=10: 30
export function expectedXpPerActiveMinute(level: number): number; // monoton nem csökkenő, a szimulátorral kalibrált
export function levelUpCoins(level: number): number;
// progression.ts
export function xpToNext(level: number): number;   // = Math.round(expectedXpPerActiveMinute(L) * targetMinutes(L))
export function addXp(state: GameState, amount: number): { state: GameState; events: GameEvent[] };
```
- `addXp` több szintet is léphet egyszerre; minden szintlépés `levelUpCoins(L)` alappénzt és `LEVEL_UP_PREMIUM` prémiumot ad, és `levelUp` eseményt.
- `expectedXpPerActiveMinute` kezdő alakja a builderé (pl. a feloldott fajok XP-jéből számolt darabonkénti lineáris tábla), a 8. feladat kalibrálja.

- [ ] **Step 1: Failing teszt:**
  - `xpToNext is non-decreasing for levels 1..500`
  - `growth is at most linear after level 20`: minden `L` 20..500-ra `xpToNext(L) <= xpToNext(20) * (1 + 0.05 * (L - 20))` (az anti-exponenciális szabály őre)
  - `addXp crossing two thresholds emits two levelUp events and grants 2*LEVEL_UP_PREMIUM`
  - `addXp keeps the remainder xp after leveling`
- [ ] **Step 2:** FAIL. **Step 3:** implementáció. **Step 4:** PASS.
- [ ] **Step 5: Commit (Alex OK után).** `git add src/game/progression.ts src/game/progression.test.ts src/data/balance.ts` → `feat(game): add level curve tied to expected xp income`

---

### Task 6: Állatok és gondozás

**Files:**
- Create: `src/game/meters.ts`
- Modify: `src/game/commands.ts`
- Test: `src/game/meters.test.ts`, `src/game/care.test.ts`, `src/game/invariants.test.ts`

**Interfaces:**
- Consumes: `addXp` (Task 5).
- Produces:
```ts
export function fullness(meter: MeterState, drainMs: number, now: number): number; // clamp [0,1]; now < lastFilledAt → 1
export function habitatNeeds(h: HabitatObj, now: number): Record<CareType, number>; // üresség 0..1 mérőnként; üres kifutóra mind 0
```
- `buyAnimal`: az első állat határozza meg a kifutó faját (`wrongSpecies` más fajra), `maxAdults` felett `habitatFull`, `locked`, `notEnoughCoins`. Új kifutóban a mérők `lastFilledAt = now` (teli).
- `care`: üres kifutó vagy `emptiness < CARE_MIN_EMPTINESS` → `notNeeded`. `feed`: `feedUnits × állatszám` a faj takarmányából, `water`: `waterUnits × állatszám` vízből, nem lehet részben (`notEnoughStock`); `groom` és `cuddle` nem fogyaszt. XP = `round(xp[care] × állatszám × emptiness)`, `xpGained` esemény, `addXp`. Utána `lastFilledAt = now`.
- `sellAnimal`: `resale` jóváírás, utolsó állat eladása után a kifutó fajtalanná válik.

- [ ] **Step 1: Failing teszt:**
  - `fullness is 1 right after filling and 0 after drainMs`, `0.5 at half`
  - `fullness clamps to 1 when now is before lastFilledAt` (Review Focus 1)
  - `feeding 3 zebras at an empty meter consumes 3 grass and grants 3 * xp.feed`
  - `feeding with only 2 grass for 3 zebras fails with notEnoughStock and consumes nothing`
  - `care right after filling fails with notNeeded`
  - `cuddle grants xp without consuming stock`
  - `invariant: 2000 random commands never make coins or stock negative` (Review Focus 5): rögzített seedű saját mulberry32 a tesztben, véletlen parancsok véletlen időlépésekkel; minden lépés után `coins >= 0` és minden `stock >= 0`, és sikertelen parancs után az állapot változatlan.
- [ ] **Step 2:** FAIL. **Step 3:** implementáció. **Step 4:** `pnpm test src/game` → PASS.
- [ ] **Step 5: Commit (Alex OK után).** `git add src/game/meters.ts src/game/commands.ts src/game/meters.test.ts src/game/care.test.ts src/game/invariants.test.ts` → `feat(game): add animals and care meters`

---

### Task 7: Vonzerő, látogatók, belépő, boltbevétel

**Files:**
- Create: `src/game/economy.ts`
- Modify: `src/game/commands.ts`, `src/data/balance.ts`
- Test: `src/game/economy.test.ts`

**Interfaces:**
- Consumes: `connectedObjectIds` (Task 3).
- Produces:
```ts
// balance.ts
export const VISITORS_PER_ATTRACTIVENESS: number; export const TICKET_PRICE: number;
export function mainBuildingCapMs(level: number): number;   // szinttel nő, legfeljebb SHOP_ACCRUAL_CAP_MS
// economy.ts
export function attractiveness(state: GameState): number;   // csak a connectedObjectIds-ben lévő kifutók (saját + állataik) és díszek
export function visitorsPerHour(state: GameState): number;
export function pendingMainBuilding(state: GameState, now: number): number;
export function pendingShop(shop: ShopObj, connected: boolean, now: number): number; // nem kapcsolódó bolt: 0
```
- Bolt: `floor(min(now - lastCollectedAt, SHOP_ACCRUAL_CAP_MS) / periodMs) × earn`. Gyűjtéskor, ha a plafon nem volt elérve, `lastCollectedAt += ciklusok × periodMs` (a megkezdett ciklus nem vész el); ha elérte, `lastCollectedAt = now`. Negatív eltelt idő 0.
- Belépő: `visitorsPerHour × TICKET_PRICE × min(now - lastCollectedAt, mainBuildingCapMs(level)) / 1h`, lefelé kerekítve; gyűjtéskor `lastCollectedAt = now`.
- `collect` parancs: 0 esetén `nothingToCollect`, különben `collected` esemény.

- [ ] **Step 1: Failing teszt:**
  - `unconnected habitat adds no attractiveness; connecting it with a path adds it`
  - `shop pays earn per full period and keeps the partial cycle after collecting`
  - `shop accrual stops at 12 hours` (Review Focus 2: 30 nap után is pontosan `floor(12h / periodMs) × earn`)
  - `main building accrual stops at mainBuildingCapMs(level) after 30 days` (Review Focus 2)
  - `clock moved backwards yields 0 pending, never negative` (Review Focus 1)
  - `collect with nothing pending fails with nothingToCollect`
- [ ] **Step 2:** FAIL. **Step 3:** implementáció. **Step 4:** PASS.
- [ ] **Step 5: Commit (Alex OK után).** `git add src/game/economy.ts src/game/commands.ts src/game/economy.test.ts src/data/balance.ts` → `feat(game): add visitors, admissions and shop income`

---

### Task 8: Egyensúly-szimulátor és a szintgörbe kalibrálása

**Files:**
- Create: `src/sim/referencePlayer.ts`, `tools/simulate.ts`
- Modify: `src/data/balance.ts`, `src/data/species.ts` (ha a mérőidőket rövidíteni kell)
- Test: `src/sim/balance.test.ts`

**Interfaces:**
- Consumes: `createNewGame`, `applyCommand`, `habitatNeeds`, `pendingShop`, `pendingMainBuilding`, `connectedObjectIds` (Task 4–7).
- Produces:
```ts
export interface SimOptions { days: number; sessions: { startHour: number; minutes: number }[]; stepSeconds: number; seed: number }
export const REFERENCE_PLAYER: SimOptions; // sessions: 8:00, 13:00, 20:00, egyenként 12 perc; stepSeconds 30; days 60
export interface LevelRecord { level: number; reachedAt: number; activeMinutes: number; calendarHours: number }
export function simulate(opts: SimOptions): LevelRecord[];
```
- A játékos stratégiája lépésenként, sorrendben: begyűjt mindent, amiből van; gondoz minden kifutót, ahol szükséges (hiányzó készletet megvesz, ha van rá pénz); ha marad pénz, előbb a meglévő kifutókat tölti fel párokkal a legjobb feloldott fajból, aztán új kifutót tesz le egy előre rögzített elrendezésben (ösvény a belépőtől felfelé a 7. oszlopban, a kifutók felváltva bal és jobb oldalra), aztán boltot. Az aktív perc a munkamenetek összhossza, nem a kattintások ideje.
- `tools/simulate.ts` táblázatot ír a konzolra: szint, aktív perc, naptári óra, és a végén a leglassabb szint.

- [ ] **Step 1: Failing teszt** `src/sim/balance.test.ts` (a `REFERENCE_PLAYER`-rel):
  - `every level takes at most 2 calendar days` (a spec kemény plafonja)
  - `levels 1-9 take at most 15 active minutes each`
  - `levels 10+ take between 20 and 45 active minutes each` (spec: kb. 30)
  - `reaches at least level 15 in 60 days`
- [ ] **Step 2:** `pnpm test src/sim` → FAIL.
- [ ] **Step 3: Implementáció és kalibráció.** `pnpm simulate` futtatása, `expectedXpPerActiveMinute` és szükség esetén a mérőidők hangolása `balance.ts`-ben és `species.ts`-ben, amíg a teszt át nem megy. A 2. feladat zebra-tesztje továbbra is igaz kell maradjon; ha a zebra idejét kellene módosítani, állj meg és jelezd.
- [ ] **Step 4:** `pnpm test` → minden PASS. A `pnpm simulate` kimenetét (szintenkénti táblázat) az összefoglalóba bemásolni.
- [ ] **Step 5: Commit (Alex OK után).** `git add src/sim/ tools/simulate.ts src/data/balance.ts src/data/species.ts` → `feat(sim): add balance simulator and calibrate level curve`

---

### Task 9: Mentés, betöltés, egy lap zárolása, store

**Files:**
- Create: `src/save/schema.ts`, `src/save/migrate.ts`, `src/save/storage.ts`, `src/save/exportImport.ts`, `src/store/gameStore.ts`
- Test: `src/save/storage.test.ts`, `src/save/migrate.test.ts`

**Interfaces:**
- Consumes: `GameState`, `applyCommand`, `createNewGame`.
- Produces:
```ts
export const SAVE_KEY = 'zoo-save';
export type LoadResult = { kind: 'loaded'; state: GameState } | { kind: 'new'; state: GameState } | { kind: 'corrupt'; state: GameState; backupKey: string };
export function loadGame(now: number): Promise<LoadResult>;        // corrupt: új játék + a régi nyers érték 'save-corrupt-<now>' kulcson
export function saveGame(state: GameState): Promise<void>;
export function createDebouncedSaver(delayMs: number): { schedule(s: GameState): void; flush(): Promise<void> };
export function acquireSingleTabLock(onLocked: () => void): Promise<boolean>; // navigator.locks 'zoo-game', ifAvailable
export function migrate(raw: unknown): GameState;                  // verziónként lépcsős, a végén Zod validáció; hibára throw
export function exportSave(state: GameState): Blob;                // application/json
export function importSave(file: File): Promise<GameState>;        // migrate-en át
// gameStore.ts
interface GameStore { state: GameState; dispatch(cmd: Command): CommandResult; subscribeEvents(fn: (e: GameEvent) => void): () => void }
export const useGameStore: UseBoundStore<StoreApi<GameStore>>;
```
- A store `dispatch`-e `Date.now()`-t ad át, sikeres parancs után `schedule`-öl. `visibilitychange` (hidden) és `pagehide` esetén `flush`. A store az egyetlen hely, ahol `Date.now()` hívódik.

- [ ] **Step 1: Failing teszt** (`fake-indexeddb/auto`):
  - `save then load returns an equal state`
  - `missing save returns kind new`
  - `invalid JSON keeps the raw value under save-corrupt-<ts> and returns kind corrupt` (Review Focus 3)
  - `schema-invalid save (e.g. coins: "x") returns kind corrupt and does not overwrite the backup`
  - `migrate accepts a valid v1 object and rejects version 99`
  - `second acquireSingleTabLock call returns false while the first holds it` (Review Focus 4; a `navigator.locks` mockolva, ha a környezetben nincs)
  - `debounced saver writes once for several schedules within the delay`
- [ ] **Step 2:** FAIL. **Step 3:** implementáció. **Step 4:** PASS.
- [ ] **Step 5: Commit (Alex OK után).** `git add src/save/ src/store/` → `feat(save): add indexeddb persistence with single-tab lock`

---

### Task 10: CC0 állatmodellek

**Files:**
- Create: `public/models/{zebra,donkey,alpaca,deer,fox,wolf}.glb`, `public/models/LICENSES.md`, `src/render/models.ts`
- Test: `src/render/models.test.ts`

**Interfaces:**
- Produces:
```ts
export interface ModelDef { url: string; scale: number; clips: { idle: string; walk: string; eat: string } }
export const MODELS: Record<string, ModelDef>;   // kulcs = SpeciesDef.model
```

- **Megjegyzés:** A Farm csomag lámájának csak Idle és Jump klipje van (nincs járás), ezért szamár (Animated Animal Pack) lett helyette, Alex jóváhagyásával.
- [ ] **Step 1: Letöltés Alex engedélyével.** Fájlletöltés: előbb meg kell nevezni Alexnek a fájlt, a forrást és a méretet, és csak OK után letölteni. Források: Quaternius „Animated Animal Pack” és „Farm Animal Pack” (poly.pizza, CC0). A csomagokat külön üres mappába (`scratchpad`) kicsomagolni, csak a 6 szükséges glTF/GLB-t átmásolni `public/models/`-ba. `LICENSES.md`: fájlonként forrás URL, szerző, licenc (CC0), letöltés dátuma.
- [ ] **Step 2: Klipnevek feltérképezése.** Egy rövid Node szkripttel (a scratchpadben, nem a repóban) a GLB-k animációs klipneveit kiolvasni (`GLTFLoader` vagy a GLB JSON chunkja), és ezek alapján kitölteni a `MODELS` `clips` mezőit. Ha egy faj nem tartalmaz evés klipet, az `eat` az `idle` klip legyen, és ezt jelezni.
- [ ] **Step 3: Teszt** `src/render/models.test.ts`: `every species model key exists in MODELS`, `every model file exists under public/models` (`fs.existsSync`).
- [ ] **Step 4:** `pnpm test src/render` → PASS.
- [ ] **Step 5: Commit (Alex OK után).** `git add public/models/ src/render/models.ts src/render/models.test.ts` → `feat(render): add cc0 animal models and clip mapping`

---

### Task 11: 3D jelenet: kamera, talaj, lerakott objektumok

**Files:**
- Create: `src/render/Scene.tsx`, `src/render/IsoCamera.tsx`, `src/render/Ground.tsx`, `src/render/PlacedObjects.tsx`, `src/render/PlacementGhost.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `useGameStore` (Task 9), `footprint`, `canPlace` (Task 3).
- Produces: `<Scene onTileClick(x, y) onObjectClick(id) placement={ { kind, defId, size } | null } />`. Csempe középpontja a világban: `(x - GRID_SIZE/2 + 0.5, 0, y - GRID_SIZE/2 + 0.5)`, 1 csempe = 1 egység.
- Ortografikus kamera izometrikus szögből (45° forgatás, kb. 35° dőlés), drei `MapControls`: húzás mozgat, görgő és csípés nagyít, forgatás tiltva, a mozgatás a rácsra korlátozva. Talaj: csempés rács, a belépő és a főépület a rács alsó szélén. Objektumok egyszerű, saját low-poly geometriával: kifutó = talajszín + kerítés, bolt = doboz tetővel, dísz = szikla/bokor/fa/pad primitív, ösvény = lapos csempe. Nem kapcsolódó kifutó és bolt fölött kis „nincs ösvény” jelzés. Lerakáskor szellemkép a kurzor alatti csempén, zöld ha `canPlace` null, piros ha nem.

- [ ] **Step 1: Implementáció.**
- [ ] **Step 2: Ellenőrzés.** `pnpm typecheck && pnpm test`, majd `pnpm dev` és böngészőben (Chrome): a rács látszik, húzással mozog, görgővel nagyít; egy tesztállapotban (dev konzolból dispatch) lerakott ösvény, kifutó, bolt, dísz megjelenik; a lekapcsolt kifutón a jelzés látszik. Konzolhiba nincs.
- [ ] **Step 3: Commit (Alex OK után).** `git add src/render/Scene.tsx src/render/IsoCamera.tsx src/render/Ground.tsx src/render/PlacedObjects.tsx src/render/PlacementGhost.tsx src/App.tsx` → `feat(render): add isometric scene with placed objects`

---

### Task 12: Animált állatok és látogatók

**Files:**
- Create: `src/render/HabitatView.tsx`, `src/render/AnimalModel.tsx`, `src/render/Visitors.tsx`
- Modify: `src/render/PlacedObjects.tsx`

**Interfaces:**
- Consumes: `MODELS` (Task 10), `useGameStore().subscribeEvents` (Task 9), `visitorsPerHour` (Task 7).
- Az állatok mozgásállapota csak a megjelenítésben él, nem kerül a mentésbe. Minden állat: véletlen célpont a kifutó belsejében (a kerítéstől 0,2 egység beljebb), `walk` klip mozgás közben, `idle` 2–8 mp állás. `xpGained` esemény `care: 'feed'`-del az adott kifutóra: az állatok 4 mp-re `eat` klipre váltanak. Modellpéldány: drei `useGLTF` + `SkeletonUtils.clone`, állatonként saját `AnimationMixer` (`useAnimations`).
- Látogatók: egyszerű saját low-poly alak (kapszula fejjel), véletlenszerűen sétálnak a kapcsolódó ösvénycsempéken, darabszámuk `min(40, round(visitorsPerHour / 10))`.
- Teljesítmény: a kamerától távoli vagy a képen kívüli állatok mixerét ritkábban frissíteni (builder választja a módját).

- [ ] **Step 1: Implementáció.**
- [ ] **Step 2: Ellenőrzés böngészőben:** egy kifutóba vett 3 zebra járkál, áll, nem lép ki a kerítésen; etetéskor esznek; a látogatók csak ösvényen mennek. Konzolhiba nincs.
- [ ] **Step 3: Commit (Alex OK után).** `git add src/render/HabitatView.tsx src/render/AnimalModel.tsx src/render/Visitors.tsx src/render/PlacedObjects.tsx` → `feat(render): animate animals and visitors`

---

### Task 13: Felület: HUD, építés, kifutó panel, készlet, értesítések

**Files:**
- Create: `src/i18n/hu.ts`, `src/i18n/t.ts`, `src/ui/Hud.tsx`, `src/ui/BuildMenu.tsx`, `src/ui/HabitatPanel.tsx`, `src/ui/StockPanel.tsx`, `src/ui/Toasts.tsx`
- Modify: `src/App.tsx`
- Test: `src/i18n/i18n.test.ts`

**Interfaces:**
- Consumes: `useGameStore`, `habitatNeeds`, `xpToNext`, `pendingShop`, `pendingMainBuilding`, a `get*` keresők.
- Produces: `t(key: keyof typeof hu, vars?: Record<string, string | number>): string`. A `hu` objektum tartalmazza minden definíció megjelenő nevét (`species.zebra` stb.) és minden `CommandError` szövegét (`error.notEnoughCoins` stb.).
- HUD: alappénz, prémium, szint, XP-sáv, készlet röviden. Építésmenü kategóriákkal (kifutó, bolt, dísz, ösvény), zárolt elemek a feloldási szinttel szürkén. Lerakás módban a csempére kattintás `place` parancsot küld, Escape vagy gomb kilép; ösvény módban húzással több csempe. Kifutóra kattintva panel: 4 mérő sávja, gondozás gombok (tiltva, ha `notNeeded` vagy kevés a készlet, a gombon az ok), állat vásárlás hím/nőstény, eladás. Boltra és főépületre kattintás `collect`. Hibák és események (`levelUp`, `collected`, `xpGained`) rövid értesítésként. Minden gomb legalább 44×44 px (tablet).

- [ ] **Step 1: Failing teszt** `src/i18n/i18n.test.ts`:
  - `every species, habitat, shop, decoration and stock id has a hu name`
  - `every CommandError has a hu message` (a `COMMAND_ERRORS` tömbön végigmenve, Task 4)
  - `t replaces {vars}`
- [ ] **Step 2:** FAIL. **Step 3:** implementáció. **Step 4:** `pnpm test` → PASS.
- [ ] **Step 5: Ellenőrzés böngészőben:** új játékból kiindulva végigjátszani: ösvény a belépőtől, kifutó, 2 zebra, fű és víz vásárlás, etetés, itatás, simogatás, XP nő, szintlépés értesítés, bolt lerakás, bevétel gyűjtése, oldal újratöltése után az állapot megmarad. Konzolhiba nincs.
- [ ] **Step 6: Commit (Alex OK után).** `git add src/i18n/ src/ui/Hud.tsx src/ui/BuildMenu.tsx src/ui/HabitatPanel.tsx src/ui/StockPanel.tsx src/ui/Toasts.tsx src/App.tsx` → `feat(ui): add hud, build menu and habitat panel`

---

### Task 14: Beállítások, teljesítménymérés, telepítés

**Files:**
- Create: `src/ui/SettingsPanel.tsx`, `tools/stressSave.ts`, `docs/deploy.md`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `exportSave`, `importSave`, `acquireSingleTabLock`, `LoadResult` (Task 9).
- Beállítások panel: mentés exportálása fájlba, importálás fájlból (hibás fájlra hibaüzenet, az aktuális állapot marad). Ha a betöltés `corrupt` volt, induláskor üzenet a mentett kulcs nevével. Ha a lap-zár nem sikerült, a játék helyett „a játék már nyitva van egy másik lapon” üzenet.
- `tools/stressSave.ts`: generál egy exportálható mentést 30 kifutóval, kifutónként 4 állattal, ösvénnyel és boltokkal (a 15×15 rácsba, ha nem fér el ennyi, a lehető legtöbbel, és ezt kiírja), importálható a beállítások panelen.
- `docs/deploy.md`: Cloudflare Pages beállítás (build: `pnpm build`, kimenet: `dist`, Node 24), az előnézeti címek használata tableten.

- [ ] **Step 1: Implementáció.**
- [ ] **Step 2: Teljesítménymérés.** A stresszmentést betöltve, drei `<Stats />`-szal (csak `?debug` paraméterrel látszik) mérni a laptopon Chrome-ban 30 mp-ig: cél 60 fps. Az eredményt (átlag fps, a mentés tartalma, a böngésző és gép) az összefoglalóba írni. Ha nincs meg a cél, megállni és jelezni, nem optimalizálni találgatásból.
- [ ] **Step 3: Teljes ellenőrzés.** `pnpm typecheck && pnpm test && pnpm build`, minden 0 kóddal.
- [ ] **Step 4: Commit (Alex OK után).** `git add src/ui/SettingsPanel.tsx tools/stressSave.ts docs/deploy.md src/App.tsx` → `feat(ui): add settings with save export and import`
- [ ] **Step 5: GitHub és Cloudflare (csak Alex kifejezett kérésére, élő rendszer).** Előbb leírni a pontos parancsot és okát: `gh repo create <név> --private --source . --push` (a név Alexé), majd `git push -u origin feat/core-loop`, `gh pr create`, `gh pr checks --watch`. A Cloudflare Pages összekötését Alex végzi a saját fiókjában a `docs/deploy.md` alapján. Merge csak Alex utasítására.

---

### Task 15: Jelenet teljesítménye: kerítések és állatmodellek összevonása

A Task 14 mérése a 60 fps célt nem érte el. Mérés 2026-11-27-én: Chrome 157, csak az Intel UHD integrált kártya, a terheléses mentés (30 kifutó, 120 állat, 50 ösvény, 6 bolt). Az alapállapot 13,3 fps volt, képkockánként 2486 rajzolási hívással és 468 620 háromszöggel. Állatok nélkül 47,2 fps és 1062 hívás, kerítés nélkül 1495 hívás, árnyék nélkül 1262 hívás. 1-es pixelaránnyal az eredmény nem változott. A `gl.render` processzorideje 54,9 ms volt egy 73,5 ms-os képkockából. A szűk keresztmetszet tehát a processzor oldali rajzolás, vagyis a hívások száma és a csontváz animáció.

**Files:**
- Modify: `src/render/HabitatView.tsx`, `src/render/PlacedObjects.tsx`, `src/render/AnimalModel.tsx`
- Create (a builder dönti el a pontos bontást): `src/render/FenceInstances.tsx` vagy hasonló, `src/render/mergeSkinned.ts` és `src/render/mergeSkinned.test.ts`

**Interfaces:**
- Kerítés: az összes kifutó oszlopai egyetlen `InstancedMesh`-be kerülnek, a lécek egy másikba (vagy egy közös egységkocka-geometriába méretezett példányokkal), ugyanúgy, mint a `PathTiles` a `PlacedObjects.tsx`-ben. A kinézet (méretek, színek, árnyékvetés) nem változik. A kifutóra kattintás továbbra is a kifutó panelt nyitja: a kerítés példányain a kattintás ugyanazt a kifutó-azonosítót adja, vagy a kerítés nem fogja el a kattintást, és az a talajfoltra esik.
- Állatmodell: fajonként egyszer, betöltéskor (a cache-elt gltf-ből) a modell `SkinnedMesh` részei egyetlen `SkinnedMesh`-sé vonódnak össze. A részek közös csontvázat használnak, és csak a `baseColorFactor`-ban különböznek (fémesség 0,4, érdesség ~0,415 mindenhol, textúra nincs; a zebrának van `COLOR_0` attribútuma). Az összevont geometria `color` attribútumot kap: az eredeti anyag színe (lineáris térben) szorozva a meglévő csúcspontszínnel, ha van. Egyetlen anyag `vertexColors: true`-val, a közös fémesség és érdesség értékkel. Ha egy modell részei mégis eltérő fémességet, érdességet vagy textúrát használnak, a függvény dobjon érthető hibával (ne vonjon össze csendben rosszul). A klónozás (`SkeletonUtils.clone`), az animáció, a mixer-ritkítás és a takarítás változatlanul marad, csak az összevont jelenetet klónozzuk.
- `mergeSkinned` (vagy hasonló nevű) tiszta függvény a `src/render`-ben, unit tesztelve node környezetben, valódi three objektumokkal.

- [ ] **Step 1: Failing teszt** a `mergeSkinned` függvényre:
  - `merges every skinned part into one skinned mesh that keeps the skeleton and bind matrix`
  - `bakes each part's material color into the vertex colors, multiplied by existing vertex colors`
  - `throws when parts differ in metalness, roughness or texture`
  - `keeps the total vertex and index count`
- [ ] **Step 2:** FAIL. **Step 3:** implementáció (kerítés és állatmodell). **Step 4:** `pnpm typecheck && pnpm lint && pnpm test` → PASS.
- [ ] **Step 5: Ellenőrzés böngészőben (a controller végzi):** a kifutók, kerítések és állatok ugyanúgy néznek ki, mint előtte (képernyőkép összevetés), az állatok animálnak, etetéskor esznek, a kifutóra kattintás a panelt nyitja. Konzolhiba nincs. Teljesítmény: ugyanazzal a terheléses mentéssel és módszerrel (képkockák közti idő, `gl.info.render.calls`) mérni, és közvetlenül egymás után összevetni a Task 15 előtti builddel, mert a gép teljesítménye ingadozik.
- [ ] **Step 6:** Ha a mérés így is 60 fps alatt marad, a következő lépés (az állatok valódi árnyéka helyett sötét folt a talajon) látható változás, ezért előtte képernyőképpel Alex elé kerül, és csak az ő OK-jával készül el.
- [ ] **Step 7: Commit (Alex OK után),** külön commit a kerítésre és az állatmodellre, ha egymástól függetlenek: `perf(render): instance habitat fences`, `perf(render): merge animal model parts into one mesh`.
