# Szintlépési ablak és áthelyezés: megvalósítási terv

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Szintlépéskor ablak a jutalommal és a megnyílásokkal; áthelyezési mód a kifutóknak (állatokkal), boltoknak és díszeknek.

**Architecture:** A megnyílások tiszta függvénye a `src/data/`-ba kerül (a tenyésztés is erre épít), az ablak
állapota egy kis Zustand store a `src/ui/`-ban, amely a `levelUp` eseményeket gyűjti. Az áthelyezés a meglévő
`move` parancsot használja: a `Placement` kap egy `moveId` mezőt, így a szellemdoboz, a próbafuttatás és a
kattintás változatlan úton megy, csak a parancs lesz `move`.

**Tech Stack:** a meglévő (React 19, R3F 9, Zustand 5, Tailwind 4, Vitest). Új függőség nincs.

**Spec:** [docs/superpowers/specs/2026-12-05-levelup-and-move-design.md](../specs/2026-12-05-levelup-and-move-design.md)

## Global Constraints

- Minden felirat a `src/i18n/hu.ts`-be kerül, magyarul; a kód és a kommentek angolul, a meglévő stílusban.
- A játéklogika (`src/game/`) nem változik, kivéve a `sizeOf` exportját.
- A modell nélküli fajok (`hasModel` hamis) nem jelennek meg megnyílásként.
- Minden feladat végén: `pnpm typecheck`, `pnpm lint`, `pnpm test` zöld.
- Nem kerül be új mentési mező; a mentés sémája változatlan.

## Review Focus

- Egy etetés több szintet léptet: egy ablak, a legmagasabb szint, összeadott jutalom, minden köztes megnyílás (Task 1 teszt).
- 34 feletti szint: üres megnyílás-lista, az ablak csak a jutalmat mutatja, „Megnyílt” szakasz nélkül (Task 1 teszt, Task 2).
- Áthelyezés kijelölése után a tárgy saját régi helyére vagy önmagával átfedve: a `move` megengedi (ignoreId), a szellem zöld (Task 3 teszt).
- Ösvényhez kötött dísz (pad) áthelyezése ösvény nélküli helyre: piros szellem, kattintáskor a `needsPath` hiba (Task 3 teszt).
- Áthelyezés közben megnyitott kifutópanel: áthelyezés módban a kifutóra kattintás kijelöl, nem nyit panelt (Task 3 teszt a `mode.ts` függvényén).

---

### Task 1: Megnyílások és szintlépés-összegzés (tiszta logika)

**Files:**
- Create: `src/data/unlocks.ts`, `src/data/unlocks.test.ts`
- Modify: `src/data/index.ts` (export)
- Create: `src/ui/levelUp.ts`, `src/ui/levelUp.test.ts`

**Interfaces:**
- Produces:
  - `type Unlock = { kind: 'species' | 'habitat' | 'shop' | 'decor'; id: string }`
  - `unlocksAt(level: number): Unlock[]`: minden, aminek `unlockLevel === level`, sorrend: species, habitat, shop, decor, azon belül a táblázat sorrendje; fajból csak a `SPECIES_WITH_MODEL`.
  - `interface LevelUpSummary { fromLevel: number; toLevel: number; coins: number; premium: number }` (`fromLevel` az első elért szint)
  - `addLevelUp(prev: LevelUpSummary | null, e: { level: number; coins: number; premium: number }): LevelUpSummary`
  - `summaryUnlocks(s: LevelUpSummary): Unlock[]`: `unlocksAt` a `fromLevel..toLevel` szintekre, összefűzve.

- [ ] **Step 1: Tesztek** (`unlocks.test.ts`, `levelUp.test.ts`)
  - `unlocksAt(2)` tartalmazza `{kind:'species', id:'donkey'}`, `{kind:'shop', id:'feedingStation'}`, `{kind:'decor', id:'flowerBed'}`, `{kind:'decor', id:'tree'}`, és a fajok vannak elöl.
  - `unlocksAt(13)` nem tartalmazza a `tortoise`-t (modellre vár).
  - `unlocksAt(35)` üres.
  - Minden `ALL_SPECIES`/`ALL_HABITATS`/`ALL_SHOPS`/`ALL_DECORATIONS` elem (modell nélküli fajok kivételével) pontosan egyszer szerepel `unlocksAt(1..40)` összesítésében, és az 1-es szint elemei is (a kezdő szintet senki nem „lépi”, de a függvény ne tegyen kivételt).
  - `addLevelUp(null, {level:5, coins:150, premium:1})` → `{fromLevel:5, toLevel:5, coins:150, premium:1}`; utána `{level:6, coins:175, premium:1}` → `{fromLevel:5, toLevel:6, coins:325, premium:2}`.
  - `summaryUnlocks({fromLevel:5,toLevel:6,…})` = `[...unlocksAt(5), ...unlocksAt(6)]`.
- [ ] **Step 2:** futtasd, bukjon: `pnpm test src/data/unlocks.test.ts src/ui/levelUp.test.ts`
- [ ] **Step 3:** valósítsd meg a fenti szignatúrákat.
- [ ] **Step 4:** futtasd, legyen zöld; majd a teljes `pnpm typecheck && pnpm lint && pnpm test`.
- [ ] **Step 5:** `git add` a fenti fájlokkal, és állj meg Alex jóváhagyásáig. Javasolt üzenet: `feat(progression): list what each level unlocks`

### Task 2: Szintlépési ablak

**Files:**
- Create: `src/ui/LevelUpDialog.tsx`
- Modify: `src/ui/levelUp.ts` (store), `src/ui/Toasts.tsx` (a `levelUp` toast megszűnik), `src/App.tsx` (ablak beillesztése), `src/i18n/hu.ts`

**Interfaces:**
- Consumes: Task 1 összes exportja; `useGameStore.getState().subscribeEvents`; `Portrait`, `Icon`, `Button`, `defName`, `formatNumber`.
- Produces: `useLevelUpStore` (`{ summary: LevelUpSummary | null }`), `dismissLevelUp(): void`, `<LevelUpDialog />` (paraméter nélkül; maga iratkozik fel az eseményekre, mint a `Toasts`).

- [ ] **Step 1: Teszt** a store-ra (`levelUp.test.ts` bővítése): két egymás utáni `levelUp` esemény a játékstore-on át (`initGameStore` + `subscribeEvents`, ahogy a `mode.test.ts` teszi) egy összegzést ad `toLevel`-lel a másodikra; `dismissLevelUp()` után `summary === null`.
- [ ] **Step 2:** futtasd, bukjon.
- [ ] **Step 3:** store és komponens. Az ablak: áttetsző háttér a pálya fölött (`pointer-events-auto`, a kattintás nem megy át a pályára), középen kártya a `Panel` színeivel; cím `levelUp.title`, alatta `hud.level` az új szinttel, „Jutalom” sor érme és prémium ikonnal, „Megnyílt” rács: faj → `Portrait` + név, a többi → az ikonja (`KIND_ICON` / `DEF_ICONS`) + név (`defName`); a szakasz elmarad, ha üres. Gomb: `levelUp.ok`. Escape és Enter is bezárja; az Escape-et `preventDefault`-tal fogja el, hogy az App ne zárjon mellette panelt (ugyanaz a minta, mint a `LevelBadge`-nél). Új kulcsok: `levelUp.title` = „Szintlépés!”, `levelUp.reward` = „Jutalom”, `levelUp.unlocked` = „Megnyílt”, `levelUp.ok` = „Szuper”. A `toast.levelUp` kulcs és a `Toasts` esete törlődik (az `eventText` `null`-t ad, és a `Toasts` kihagyja).
- [ ] **Step 4:** zöld tesztek, typecheck, lint; böngészőben a localhoston (a dev szerver fut az 5287-es porton): a konzolon `__zoo.getState().dispatch(...)` gondozással vagy a mentés XP-jének emelésével szintlépés, az ablak megjelenik, több szint egyszerre egy ablak, kép a 2-es szint megnyílásairól.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(ui): show a level-up dialog with rewards and unlocks`

### Task 3: Áthelyezési mód

**Files:**
- Modify: `src/game/grid.ts`, `src/game/index.ts` (`sizeOf` export `objectSize` néven)
- Modify: `src/render/placement.ts`, `src/render/placement.test.ts`
- Modify: `src/ui/mode.ts`, `src/ui/mode.test.ts`
- Modify: `src/App.tsx`, `src/ui/Hud.tsx` (`ActionDock`), `src/ui/BuildMenu.tsx` (`MoveBar`), `src/ui/icons.ts`, `src/i18n/hu.ts`
- Create: `public/icons/move.svg`

**Interfaces:**
- Produces:
  - `Placement` nem ösvény ága kap `moveId?: number` mezőt; `placeCommand` `moveId` esetén `{ type: 'move', id: moveId, x, y }`-t ad.
  - `movePlacement(obj: PlacedObject): Placement | null` (`placement.ts`): ösvényre `null`, egyébként `{ kind, defId, size: objectSize(obj), moveId: obj.id }`.
  - `Mode` új ága: `{ kind: 'move'; placement: Placement | null }`; `toggleMove(mode: Mode): Mode`; `placementOf` a move ág `placement`-jét is visszaadja; `moveTarget(target: ObjectClickTarget, state: GameState): Placement | null` (a főépületre és ösvényre `null`).

- [ ] **Step 1: Tesztek**
  - `placement.test.ts`: `placeCommand({ kind:'habitat', defId:'meadow', size:2, moveId:7 }, 3, 4)` = `{ type:'move', id:7, x:3, y:4 }`; `movePlacement` ösvényre `null`, kifutóra a mérete 2; `placementAllowed` egy kifutó áthelyezésére egy mezővel arrébb (önátfedés) `true`; ösvényhez kötött pad ösvény nélküli mezőre `false`.
  - `mode.test.ts`: `toggleMove(NO_MODE)` = `{kind:'move', placement:null}`, újra megnyomva `NO_MODE`; a bontás és a lerakás felülírja, és fordítva; `moveTarget('main', s)` = `null`; egy kifutó id-jére a `movePlacement` eredménye; a store-on át `runCommand(placeCommand(movePlacement(h), x, y))` után a kifutó az új helyen van, az állatai és a mérői változatlanok.
- [ ] **Step 2:** futtasd, bukjon.
- [ ] **Step 3:** megvalósítás. Az `App`:
  - `onObjectClick` move módban: ha nincs kijelölés, `moveTarget` → `setMode({kind:'move', placement})`, panel nem nyílik; bontás logikája változatlan.
  - `onTileClick` move módban kijelöléssel: `runCommand(placeCommand(...))`, sikerre `setMode({kind:'move', placement:null})`; kijelölés nélkül csak a panelt zárja.
  - A `Scene` a `placementOf(mode)`-ot kapja, így kijelöléskor a szellem és a kattintás-kezelés a lerakásé.
  - `ActionDock`: `onMove`, `moving` a bontás mintájára, a Bontás alatt, ikon `move`.
  - `MoveBar`: kijelölés nélkül `move.pickHint`, kijelöléssel `move.placeHint` és a tárgy neve (`placementName`).
  - Kulcsok: `hud.move` = „Áthelyezés”, `move.title` = „Áthelyezés”, `move.pickHint` = „Koppints egy kifutóra, boltra vagy díszre az áthelyezéséhez.”, `move.placeHint` = „Koppints az új helyére. {name}”.
  - `move.svg`: négyirányú nyíl, 24×24 viewBox, a meglévő ikonok színeivel (pl. `#5c7363`, `#ffc531`); `ICON_NAMES`-be felvéve (az `icons.test.ts` ellenőrzi a fájlt).
- [ ] **Step 4:** zöld tesztek, typecheck, lint; böngészőben: egy kifutó állatokkal áthelyezve, az állatok az új helyen sétálnak, a mérők ugyanazok; egy pad csak ösvényre mehet; Escape kilép; kép.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(ui): move habitats, shops and decorations`
