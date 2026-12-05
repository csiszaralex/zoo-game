# Játékérzet A, megvalósítási terv

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A #15 „A” része: látogatók csak a bejáraton át, autók a látogatók szerint, út két kattintással, jobb klikkes kilépés, egyszeri lerakás, bontási kiemelés, begyűjthető pénz jelzése, egyforma magas gondozógombok három állapottal, kézre álló állatvásárlás, leírások és méretek az építőmenüben, rejtett zárolt ételek.

**Architecture:** Minden változás a megjelenítésben és a felületen van; a játéklogika és a mentés nem változik. A döntéseket tiszta segédfüggvények hozzák (tesztelhetők), a komponensek csak alkalmazzák őket.

**Tech Stack:** a meglévő. Új függőség nincs.

**Spec:** [docs/superpowers/specs/2026-12-05-game-feel-a-design.md](../specs/2026-12-05-game-feel-a-design.md)

## Global Constraints

- A játéklogika (`src/game`) és a mentés nem változik; az egyensúlyteszt változatlanul zöld.
- Minden felirat a `src/i18n/hu.ts`-be, gondolatjel nélkül. Kód és komment angolul.
- A laptop az elsődleges; a jelzések ne vigyék az fps-t a 48-as kapu alá.
- Minden feladat végén: `pnpm typecheck`, `pnpm lint`, `pnpm test` zöld (`pnpm test <fájlok>`, nem `pnpm exec vitest`); böngészős ellenőrzés a localhoston, ahol a feladat látható.

## Review Focus

- Út két kattintással, ha a vonal egy része foglalt (kifutó, bolt): a foglalt mezők kimaradnak, a többi lerakódik, az előnézet pirosan jelzi a kimaradókat (Task 3 teszt).
- Jobb klikk a pálya mozgatása közben (jobb gombos húzás, ha a kamera ezt használja): ne lépjen ki a módból; csak a húzás nélküli jobb klikk lép ki (Task 2 teszt).
- Begyűjthető pénz egy út nélküli boltnál: nincs jelzés (a bolt nem termel) (Task 5 teszt).
- A gondozógomb magassága a három állapotban és a hiányzó tétel hosszú nevével is azonos (Task 6 böngészős mérés).
- Zárolt étel a készletben, amit egy importált mentés már tartalmaz: a készletben lévő mennyiség akkor is látszik (Task 7 teszt).

---

### Task 1: Látogatók a bejáraton át, autók a látogatók szerint

**Files:**
- Modify: `src/render/Visitors.tsx`, `src/render/EntranceRoad.tsx`, `src/render/entranceLayout.ts`
- Test: `src/render/visitorAnimation.test.ts` vagy új `src/render/visitorSeat.test.ts`, `src/render/entranceLayout.test.ts`

**Interfaces:**
- Produces:
  - `entranceSeat(tiles: readonly TileXY[]): TileXY`: a bejárathoz (`ENTRANCE`) legközelebbi járható mező; a `seat` ezt használja új és elveszett útú látogatónál a véletlen mező helyett.
  - `carsFor(figures: number, stalls: number): number`: a parkoló autók száma: `min(stalls, ceil(figures / VISITORS_PER_CAR))`, `VISITORS_PER_CAR = 2`; a `parkedCars(count)` a meglévő kiosztásból az első `count` állást tölti.

- [ ] **Step 1: Tesztek:** `entranceSeat` a bejárat melletti mezőt adja egy elágazó úthálózatban; `carsFor(0, n) === 0`, `carsFor(3, 20) === 2`, `carsFor(100, 20) === 20`; `parkedCars(k)` pontosan `k` autót ad, és egy nagyobb `k` ugyanazokat az autókat tartalmazza (nem ugrálnak a színek).
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** megvalósítás.
- [ ] **Step 4:** zöld; böngészőben: egy új útdarabon nem jelenik meg látogató, az új figurák a bejáratnál lépnek be; több vonzerőnél több autó.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(render): let visitors walk in through the entrance and park their cars`

### Task 2: Jobb klikkes kilépés és egyszeri lerakás

**Files:**
- Modify: `src/App.tsx`, `src/ui/mode.ts`, `src/render/Scene.tsx`
- Test: `src/ui/mode.test.ts`

**Interfaces:**
- Produces:
  - `placesOnce(p: Placement): boolean` (`mode.ts`): igaz kifutóra, boltra és központra, hamis díszre és útra.
  - `isCancelClick(e: { button: number; moved: boolean }): boolean`: jobb gomb (2) és nem volt húzás (a kamera jobb gombos mozgatását nem szakítja meg).
  - App: sikeres lerakás után `placesOnce` esetén `NO_MODE`; a vásznon a húzás nélküli jobb klikk (és a böngésző menüjének letiltása a vásznon) `NO_MODE`-ot állít.

- [ ] **Step 1: Tesztek:** `placesOnce` a négy fajtára; `isCancelClick` bal gombra hamis, jobb gombra húzással hamis, jobb gombra húzás nélkül igaz.
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** megvalósítás.
- [ ] **Step 4:** zöld; böngészőben: kifutó lerakása után a mód kilép, padnál nem; jobb klikk kilép a lerakásból, áthelyezésből és bontásból; jobb gombos kameramozgatás nem lép ki.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(ui): leave a map mode on right click and place buildings once`

### Task 3: Út két kattintással

**Files:**
- Modify: `src/render/paintStroke.ts`, `src/render/Scene.tsx`, `src/render/PlacementGhost.tsx`, `src/App.tsx`, `src/ui/BuildMenu.tsx` (súgószöveg), `src/i18n/hu.ts`
- Create: `src/render/pathLine.ts`, `src/render/pathLine.test.ts`

**Interfaces:**
- Produces:
  - `pathLine(from: TileXY, to: TileXY): TileXY[]`: egyenes, ha egy sorban vagy oszlopban vannak; különben előbb vízszintesen `from.y` sorában `to.x`-ig, aztán függőlegesen `to.y`-ig; mindkét végpont benne, ismétlés nélkül.
  - `pathLinePlan(state, from, to): { tiles: TileXY[]; blocked: TileXY[]; cost: number }`: a vonal mezői közül a már utas mezők kimaradnak (ingyenesek), a nem lerakhatók (`canPlace` hibája) `blocked`, a többi `tiles`, `cost = tiles.length × PATH_COST`.
  - Lerakás közben (út): egy húzás nélküli kattintás az első végpontot jelöli ki (`pathAnchor`), a második lerakja a `pathLinePlan` mezőit és új kezdőpontként ott marad; a húzás a mai módon fest. Előnézet: a `PlacementGhost` a horgony és az egér közti vonalat mutatja, a lerakható mezők zölden, a kimaradók pirosan, a teljes árral a mód sávjában.

- [ ] **Step 1: Tesztek:** `pathLine` vízszintesen, függőlegesen, L alakban (a sarokmező egyszer), azonos pontra egy mező; `pathLinePlan` egy kifutón átmenő vonalra a kifutó mezői `blocked`, a meglévő út mezői sehol, az ár a többi mezőből.
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** megvalósítás.
- [ ] **Step 4:** zöld; böngészőben: két kattintás egyenes és L alakú utat rak, az előnézet és az ár a második kattintás előtt látszik, a húzás továbbra is fest, Escape és jobb klikk eldobja a horgonyt.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(ui): lay a path between two clicks`

### Task 4: Bontás kiemeléssel

**Files:**
- Modify: `src/render/highlight.ts`, `src/render/ObjectHighlight.tsx`, `src/render/palette.ts`, `src/render/Scene.tsx`, `src/App.tsx`
- Test: `src/render/highlight.test.ts`

**Interfaces:**
- Produces:
  - A kiemelés-tároló kap egy hangot: `setHighlight(id: number | null, tone: 'point' | 'demolish' = 'point')`; a `demolish` hang piros (`PALETTE.demolish`).
  - `objectAt(state, tile: TileXY): number | 'main' | null`: a mezőn álló objektum (az út is), a főépület mezőin `'main'` (nem bontható, nincs kiemelés).
  - Bontás módban a lebegő mező objektuma piros kiemelést kap; a módból kilépve a kiemelés törlődik.

- [ ] **Step 1: Tesztek:** `objectAt` kifutó bármelyik mezőjére a kifutót, útra az utat, üres mezőre `null`; a tároló hangja `demolish` beállítás után az.
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** megvalósítás.
- [ ] **Step 4:** zöld; böngészőben: bontás módban a kifutó, a bolt, a dísz és az út pirosan kiemelődik az egér alatt; kilépéskor eltűnik.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(ui): highlight what a demolish click would sell`

### Task 5: Begyűjthető pénz jelzése

**Files:**
- Create: `src/render/collectLevel.ts`, `src/render/collectLevel.test.ts`, `src/render/CoinMarkers.tsx`
- Modify: `src/render/PlacedObjects.tsx`, `src/render/palette.ts`

**Interfaces:**
- Produces:
  - `collectLevel(fill: number, pending: number): 'none' | 'small' | 'large' | 'full'`: `pending === 0` vagy `fill < 0.2` → `none`; `< 0.6` → `small`; `< 1` → `large`; különben `full`.
  - `mainFill(state, at)`: `min(eltelt, mainBuildingCapMs(level)) / mainBuildingCapMs(level)`; `shopFill(shop, at)`: `min(eltelt, SHOP_ACCRUAL_CAP_MS) / SHOP_ACCRUAL_CAP_MS`. Az út nélküli bolt `pending` 0 (a meglévő `pendingShop`), így nincs jelzés.
  - `CoinMarkers`: a főépület és minden bolt fölött egy érme a szint szerint (kicsi, nagy, lüktető nagy); 5 másodpercenként számol újra (nem minden képkockán).

- [ ] **Step 1: Tesztek:** `collectLevel` a határokon (0,19 / 0,2 / 0,59 / 0,6 / 0,99 / 1), `pending 0`-nál mindig `none`; `shopFill` 6 óra után 0,5, 13 óra után 1.
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** megvalósítás.
- [ ] **Step 4:** zöld; böngészőben (a `window.__zoo`-n át visszadátumozott `lastCollectedAt`-tel): kicsi, nagy és lüktető érme; begyűjtés után eltűnik; út nélküli boltnál nincs.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(render): show where coins are waiting to be collected`

### Task 6: Gondozógombok és állatvásárlás a kifutó panelen

**Files:**
- Modify: `src/ui/HabitatPanel.tsx`, `src/ui/Button.tsx` (ha kell egy `tone` a narancs állapothoz), `src/i18n/hu.ts`
- Create: `src/ui/careState.ts`, `src/ui/careState.test.ts`

**Interfaces:**
- Produces:
  - `careState(result: CommandResult): 'ready' | 'notNeeded' | 'short'`: siker `ready`; `notNeeded` hiba `notNeeded`; `notEnoughStock` és `notEnoughCoins` `short`; más hiba `notNeeded`.
  - A gondozógomb mindhárom állapotban ugyanannyi sort foglal (a második sor mindig ott van: a tétel, a hiány oka vagy „Most nincs rá szükség”), így a magassága nem változik; `short` állapotban narancs keret és a hiányzó tétel neve.
  - Vásárlás után a „Állat vásárlása” szakasz látótérben marad (`scrollIntoView({ block: 'nearest' })`); ha a kifutó tele van (`freeSlots ≤ 0`), a szakasz nem jelenik meg.

- [ ] **Step 1: Tesztek:** `careState` a négy esetre.
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** megvalósítás.
- [ ] **Step 4:** zöld; böngészőben: a négy gomb magassága mindhárom állapotban azonos (`getBoundingClientRect` mérés), narancs keret ételhiánynál; hat zebra vásárlása görgetés nélkül, a hatodik után eltűnik a vásárlás.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(ui): keep care buttons steady and buying animals within reach`

### Task 7: Leírások és méretek az építőmenüben, rejtett zárolt ételek

**Files:**
- Modify: `src/ui/BuildMenu.tsx`, `src/ui/StockPanel.tsx`, `src/ui/relevantStock.ts` (vagy új segéd), `src/i18n/hu.ts`
- Test: `src/ui/relevantStock.test.ts`, `src/i18n/i18n.test.ts` (vagy a meglévő felirat-teszt)

**Interfaces:**
- Produces:
  - Minden építhető elemnek (kifutó, bolt, dísz, központ) leírása: `desc.<kind>.<id>` egy rövid mondat; a boltoknál a leírás után a termelés: „+{earn} érme {period} alatt” (`durationText`-tel).
  - A kártyán méretcímke: `{size}×{size}`.
  - Egérráhúzásra (és fókuszra) a kártya fölött egy kis buborék a leírással; érintésnél a kártya alján egy sorban.
  - `knownStock(state): StockItem[]`: a víz és azok az ételek, amelyeket egy megvehető (`unlockLevel ≤ level`, modelles) faj eszik, valamint ami a készletben már van (> 0).

- [ ] **Step 1: Tesztek:** `knownStock` az 1. szinten a vizet és a füvet adja; egy húsevő faj szintjén a húst is; egy mentésben lévő, még zárolt étel (készlet > 0) is benne van; minden építhető elemnek van `desc.*` felirata.
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** megvalósítás.
- [ ] **Step 4:** zöld; böngészőben: buborék a kártyák fölött, méretcímkék, a készletben csak a megvehető fajok ételei.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(ui): describe buildings and hide food no animal eats yet`
