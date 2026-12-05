# Tenyésztés 1: az állatok személyazonossága, megvalósítási terv

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Minden állatnak neve, születési ideje és (később kitöltött) szülei vannak; az állatnak saját adatlapja van, ahonnan átnevezhető, eladható és másik kifutóba áthelyezhető.

**Architecture:** A játéklogika kap egy mentett véletlenállapotot (`GameState.rng`), mert innentől a játék maga sorsol (név most, születés és öröklés a 2. tervben). Az állat új mezői az `Animal` típusba kerülnek; két új parancs (`renameAnimal`, `moveAnimal`). A felület új panelt kap (`AnimalPanel`), a kifutó panel állatsorai erre nyitnak.

**Tech Stack:** a meglévő. Új függőség nincs.

**Spec:** [docs/superpowers/specs/2026-12-05-breeding-design.md](../specs/2026-12-05-breeding-design.md). Ez a terv a spec „Állat” szakaszát valósítja meg, a családfa nélkül. A születés, a kölyök, a gének, a rokonság, a törzskönyv és a Tenyészközpont a 2. terv; a szimulált játékos, a szintgörbe és a fehér tigris a 3. terv.

## Global Constraints

- A játéklogika tiszta marad: idő paraméterként, véletlen csak a `GameState.rng`-ből, soha `Math.random`.
- Mentésmigráció nincs (tesztfázis). A `version` marad 1; egy régi mentés a séma szerint érvénytelen, a játék biztonsági mentést készít róla és új játékot indít (a meglévő `corruptBackupKey` út). A localhost és a zoo-game.csalex.dev mentése így deploy után újraindul; ezt Alex tudja.
- A mentés zod-sémája (`src/save/schema.ts`) minden új mezőt tükröz; a fordítási idejű `Equals` ellenőrzés zöld.
- Minden felirat a `src/i18n/hu.ts`-be; a kód és a kommentek angolul.
- Minden feladat végén: `pnpm typecheck`, `pnpm lint`, `pnpm test` zöld (`pnpm test <fájlok>`, nem `pnpm exec vitest`).
- Egy állat neve 1–20 karakter a szélek levágása után.

## Review Focus

- Átnevezés üres vagy csak szóközből álló névre: elutasítva (`invalidName`), a régi név marad (Task 2 teszt).
- Az utolsó állat áthelyezése egy kifutóból: a forrás kiürül, a cél a forrás mérőit kapja, nem tele mérőket; különben az ide-oda áthelyezés ingyen feltöltené a mérőket (Task 3 teszt).
- Áthelyezés ugyanabba a kifutóba, tele kifutóba, más fajú kifutóba: `notNeeded`, `habitatFull`, `wrongSpecies` (Task 3 teszt).
- Az adatlap nyitva van, és az állatot eladják vagy áthelyezik: eladásnál a kifutó panel jön vissza; áthelyezésnél az adatlap az új kifutóban marad nyitva (Task 4).
- A névmezőben a nyilak és az Escape: a nyilak a szöveget mozgatják, nem a pályát (a meglévő szabály a szövegmezőkre); az Escape bezárja a panelt, gépelés közben is (Task 4 böngészős ellenőrzés).

---

### Task 1: Mentett véletlenállapot

**Files:**
- Create: `src/game/random.ts`, `src/game/random.test.ts`
- Modify: `src/render/random.ts` (a `seeded` a közös lépést használja)
- Modify: `src/game/types.ts`, `src/game/newGame.ts`, `src/game/index.ts`, `src/save/schema.ts`

**Interfaces:**
- Produces:
  - `GameState.rng: number`: a mulberry32 állapota (uint32). `createNewGame` a `seed`-ből indítja (`seed >>> 0`).
  - `mulberry32(a: number): { value: number; next: number }`: egy lépés, `value` [0, 1)-ben. A `render/random.ts` `seeded` függvénye erre épül, így a generátor egy helyen van.
  - `drawRandom(state: GameState): { value: number; state: GameState }`: egy szám és az előrelépett állapot.
  - `pickRandom<T>(state: GameState, items: readonly T[]): { item: T; state: GameState }` (üres listára dob).

- [ ] **Step 1: Tesztek:** `mulberry32` ugyanarra az állapotra ugyanazt adja; a `seeded(s)` első három értéke egyezik a `mulberry32` láncolt első háromával (a render rétegben semmi nem változik); `drawRandom` két hívása különböző értéket ad, és az eredeti state változatlan; `createNewGame(…, seed 42).rng === 42`.
- [ ] **Step 2:** `pnpm test src/game/random.test.ts`, bukjon.
- [ ] **Step 3:** megvalósítás; a séma `rng: z.number()`.
- [ ] **Step 4:** zöld; teljes typecheck, lint, test.
- [ ] **Step 5:** `git add`, megállás Alex OK-jáig. Javasolt üzenet: `feat(game): keep a seeded random state in the game state`

### Task 2: Név, születési idő, szülők, átnevezés

**Files:**
- Create: `src/data/names.ts`, `src/data/names.test.ts`
- Modify: `src/data/index.ts`, `src/game/types.ts`, `src/game/commands.ts`, `src/game/commands.test.ts`, `src/save/schema.ts`, `src/i18n/hu.ts`

**Interfaces:**
- Consumes: Task 1 `pickRandom`.
- Produces:
  - `Animal` új mezői: `name: string`, `bornAt: number`, `motherId: number | null`, `fatherId: number | null`.
  - `NAMES: Readonly<Record<string, Readonly<Record<Sex, readonly string[]>>>>` (`src/data/names.ts`, kulcs: kifutótípus id): a faj javasolt kifutója szerint (`SpeciesDef.habitat`) választott névlista; `namesFor(speciesId: string, sex: Sex): readonly string[]`, nemenként legalább 12 név. A builder döntése: a kifutótípus a név „földrajza” (szavanna: szuahéli, erdő és rét: magyar és közép-európai, dzsungel: hindi és maláj, sivatag: arab, sarkvidék: inuit és északi, sziklás: andoki és alpesi, mocsár: vegyes).
  - `MAX_NAME_LENGTH = 20` (`src/data/balance.ts` mellé, vagy a `names.ts`-be; egy helyen).
  - `buyAnimal`: `name` a listából, előnyben a kifutókban még nem használt nevek (ha mind foglalt, bármelyik); `bornAt = now`; szülők `null`.
  - Parancs: `{ type: 'renameAnimal'; habitatId: number; animalId: number; name: string }`. A név levágva; 1–20 karakter, különben `invalidName` (új `CommandError`, `error.invalidName` felirat: „A név 1–20 karakter lehet.”).

- [ ] **Step 1: Tesztek**
  - `names.test.ts`: minden `ALL_HABITATS` id-hoz és mindkét nemhez legalább 12 név, mind ≤ 20 karakter, nincs ismétlés egy listán belül.
  - `commands.test.ts`: `buyAnimal` után az állatnak van neve a faj kifutójának listájáról, `bornAt === NOW`, szülei `null`; két egyforma kezdőállapotból ugyanaz a név (determinizmus); egy második azonos nemű állat más nevet kap; `renameAnimal` levágja a szóközöket; üres és 21 karakteres névre `invalidName`, a state nem változik; ismeretlen állatra `notFound`.
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** megvalósítás, séma (`name: z.string()`, `bornAt: z.number()`, `motherId`/`fatherId: z.number().nullable()`).
- [ ] **Step 4:** zöld; teljes csomag. A `src/sim/balance.test.ts` is zöld legyen (a szimulált játékos nem változik).
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(game): give animals a name, a birth time and parents`

### Task 3: Állat áthelyezése másik kifutóba

**Files:**
- Modify: `src/game/commands.ts`, `src/game/commands.test.ts`

**Interfaces:**
- Produces: parancs `{ type: 'moveAnimal'; fromHabitatId: number; animalId: number; toHabitatId: number }`. Szabályok: a cél üres vagy ugyanaz a faj él benne (`wrongSpecies`), a célban van hely a faj `maxAdults` értékéig (`habitatFull`), a cél nem a forrás (`notNeeded`), ismeretlen kifutó vagy állat `notFound`. Ingyenes. Az állat minden mezője változatlan. Ha a cél üres volt, a cél a forrás mérőit kapja (nem tele mérőket); ha nem volt üres, a saját mérői maradnak.

- [ ] **Step 1: Tesztek:** a fenti négy hiba; sikeres áthelyezés után az állat a célban van, változatlan mezőkkel, a forrásból eltűnt, az érme ugyanannyi; az utolsó állat áthelyezése üres célba: a cél mérői = a forrás régi mérői.
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** megvalósítás.
- [ ] **Step 4:** zöld; teljes csomag.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(game): move an animal to another habitat`

### Task 4: Az állat adatlapja

**Files:**
- Create: `src/ui/AnimalPanel.tsx`, `src/ui/animalInfo.ts`, `src/ui/animalInfo.test.ts`
- Modify: `src/ui/HabitatPanel.tsx`, `src/App.tsx`, `src/i18n/hu.ts`

**Interfaces:**
- Consumes: Task 2 és 3 parancsai.
- Produces:
  - `ageText(bornAt: number, at: number): string` (`animalInfo.ts`): 1 óra alatt „ma érkezett”, 24 óra alatt „{h} órás”, fölötte „{d} napos” (lefelé kerekítve). A kölyök/felnőtt felirat a 2. tervben jön, addig minden állat felnőtt.
  - `leavesNoPair(h: HabitatObj, animalId: number): boolean`: igaz, ha a kifutóban most van legalább egy hím és egy nőstény, az állat nélkül már nem.
  - `moveTargets(state: GameState, fromHabitatId: number, animalId: number): HabitatObj[]`: a kifutók, ahová a `moveAnimal` próbafuttatása sikerülne (a hibák forrása a parancs maradjon, ne ismételt szabály).
  - `OpenPanel` új ága: `{ kind: 'animal'; habitatId: number; animalId: number }`.

- [ ] **Step 1: Tesztek** (`animalInfo.test.ts`): `ageText` a három sávra és a határokra (59 perc, 1 óra, 23 óra 59 perc, 24 óra, 3,5 nap → „3 napos”); `leavesNoPair` egy hím egy nőstény kifutóban a hímre igaz, két hím egy nőstény kifutóban az egyik hímre hamis, egynemű kifutóban hamis; `moveTargets` csak az üres vagy azonos fajú, nem tele, nem forrás kifutókat adja.
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** megvalósítás.
  - **Kifutó panel:** az állatsor egy gomb (portré, név, nem ikon, faj neve kisebben), az adatlapot nyitja; az Eladás gomb lekerül a sorról.
  - **Adatlap** (`Panel`, cím: az állat neve, ikon `paw`): nagy portré; névmező (`input`, `maxLength` 20, Enterre és fókuszvesztésre `renameAnimal`, hibás névnél a régi név áll vissza és a hiba toastként jön); nem; kor (`ageText`); „Vásárolt” származás (szülő nélkül). Áthelyezés szakasz: a `moveTargets` kifutói gombként (a kifutó neve és a létszám), üresen a „Nincs hová áthelyezni” szöveg. Eladás gomb (`danger`, ár), fölötte figyelmeztetés, ha `leavesNoPair`. Vissza gomb a kifutó panelre.
  - **App:** a kifutó panel az `onOpenAnimal(animalId)`-del nyitja az adatlapot. Az App feliratkozása (ma: a kifutó panel bezárul, ha a kifutó eltűnik) kibővül: ha az adatlap állata eltűnik a kifutójából, és máshol megvan (áthelyezés), az adatlap az új `habitatId`-vel marad; ha sehol sincs (eladás), a kifutó panel nyílik vissza; ha a kifutó sincs, minden bezárul.
  - Feliratok: `animalPanel.name` „Név”, `animalPanel.sex` „Nem”, `animalPanel.age` „Kor”, `animalPanel.origin` „Származás”, `animalPanel.bought` „Vásárolt”, `animalPanel.move` „Áthelyezés”, `animalPanel.noTarget` „Nincs hová áthelyezni.”, `animalPanel.sell` „Eladás”, `animalPanel.noPairWarning` „Eladás után nem marad pár a kifutóban.”, `animalPanel.back` „Vissza a kifutóhoz”, `animalPanel.ageNew` „ma érkezett”, `animalPanel.ageHours` „{hours} órás”, `animalPanel.ageDays` „{days} napos”.
- [ ] **Step 4:** zöld; teljes csomag; böngészőben a localhoston: adatlap megnyitása, átnevezés (Enter, fókuszvesztés, üres név), nyilak a névmezőben nem mozgatják a pályát, áthelyezés másik zebrás kifutóba (az adatlap követi), eladás figyelmeztetéssel (visszajön a kifutó panel); kép.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(ui): add the animal panel with rename, move and sell`
