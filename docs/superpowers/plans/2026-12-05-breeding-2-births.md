# Tenyésztés 2: születések, párosítás, kölykök, gének, rokonság, megvalósítási terv

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A kifutókban kölykök születnek (magától lassan, párosítással díjért gyorsabban), a kölyök felnő, a gének mendeli módon öröklődnek, a rokonság rontja az esélyt, és az eladott állatokat törzskönyv őrzi, így a családfa látszik az adatlapon.

**Architecture:** Az idő egy tiszta függvényen át telik: `advanceTime(state, now)` a lejárt eseményeket (spontán születés, párosítás vége) időrendben dolgozza fel, és újraütemezi a következőt. Az események idejét a mentett véletlenből (`state.rng`) sorsolja és a kifutóban tárolja, így bezárva is ugyanaz történik. A store minden parancs előtt és után, valamint óraütésre hívja; a szimulált játékos ebben a tervben nem hívja (a szintgörbe a 3. terv), így az egyensúlyteszt nem mozdul. A családfa a szülő-azonosítókból és a törzskönyvből számolódik (`src/game/family.ts`), a gének egy tiszta modulban öröklődnek (`src/game/genetics.ts`).

**Tech Stack:** a meglévő. Új függőség nincs.

**Spec:** [docs/superpowers/specs/2026-12-05-breeding-design.md](../specs/2026-12-05-breeding-design.md). Ez a terv a „Kölyök”, „Születés”, „Gének és színváltozatok”, „Rokonság” szakaszt és az adatlap családfa-részét valósítja meg. **A 3. tervbe kerül:** a Tenyészközpont (bölcsőde, génteszt, épület), a szimulált játékos tenyésztése, a szintgörbe, a „minden szinten nyíljon valami” szabály, a fehér tigris textúrája és a gének felületi megjelenítése (amíg nincs génteszt és textúra, nincs mit mutatni). A rokon fajok párosítása (hibrid teve) kimarad (a spec a builderre bízza; nincs modell hozzá).

## Global Constraints

- A játéklogika tiszta marad: idő paraméterként, véletlen csak a `GameState.rng`-ből (`drawRandom`, `pickRandom`), soha `Math.random`.
- Mentésmigráció nincs (tesztfázis). A `version` marad 1; régi mentés érvénytelen, a meglévő `corruptBackupKey` út fut.
- A mentés zod-sémája minden új mezőt tükröz; a fordítási idejű `Equals` ellenőrzés zöld.
- Minden hangolható szám egy helyen: `src/data/balance.ts` (`BREEDING` objektum). Minden felirat a `src/i18n/hu.ts`-be, gondolatjel nélkül. Kód és komment angolul.
- A kölyök beleszámít a kifutó létszámába (`maxAdults`). Tele kifutóban nem születik kölyök, párosítás nem indítható.
- Nincs öregedés és pusztulás; a kor csak információ.
- Fizetés csak érmében.
- Egy gén csak akkor él a játékban, ha a színváltozat textúrája kész (`GeneDef.textureReady`); ebben a tervben egyik sem kész, ezért vásárolt állat nem lesz hordozó. A génlogikát a tesztek saját `GeneDef` listával hajtják.
- Minden feladat végén: `pnpm typecheck`, `pnpm lint`, `pnpm test` zöld (`pnpm test <fájlok>`, nem `pnpm exec vitest`). A `src/sim/balance.test.ts` változatlanul zöld.

## Review Focus

- Bezárt játék: a mentés 3 napig nem nyílik meg; betöltéskor minden közben esedékes születés és párosítás-vég pontosan egyszer, időrendben fut le, és a második `advanceTime` ugyanazzal a `now`-val nem változtat semmit (Task 5 teszt).
- Telítődés: egy 5/6-os kifutóban két esedékes születésből csak egy történik meg, a második elmarad, és nem ütemeződik újra, amíg nincs hely (Task 5 teszt).
- Párosításban lévő állat eladása vagy áthelyezése: `busy`; a párosítás alatt a kifutó egy helye foglalt, így vásárlással sem lehet megtölteni (Task 6 teszt).
- Kölyökből lett felnőtt: a pár akkor is ütemeződik, ha közben nem jön parancs; a születés ideje a felnőtté válás után számolódik (Task 5 teszt).
- Az eladott szülő a törzskönyvből látszik az adatlapon szürkén, a rokonság számításában is részt vesz (Task 3 és Task 8 teszt).

---

### Task 1: Tenyésztési adatok

**Files:**
- Modify: `src/data/balance.ts`, `src/data/types.ts`, `src/data/species.ts`, `src/data/names.ts`, `src/data/index.ts`
- Create: `src/data/genes.ts`, `src/data/genes.test.ts`
- Test: `src/data/data.test.ts`

**Interfaces:**
- Produces:
  - `type Rarity = 1 | 2 | 3 | 4`; `SpeciesDef.rarity: Rarity`, a fajtáblázatban fajonként kézzel megadva, a valós állatkerti szaporodás nehézsége szerint, a nyitó szinttől függetlenül (Alex döntése, 2026-12-05). 1: zebra, szamár, alpaka, mosómedve, szarvas, kecske, róka, vaddisznó, vízidisznó, szurikáta, rénszarvas, bölény; 2: farkas, hiéna, krokodil, egypúpú és kétpúpú teve, barnamedve, víziló, zsiráf, oroszlán, tigris; 3: vörös panda, óriásteknős, okapi, hópárduc, leopárd; 4: gepárd, indiai orrszarvú, orrszarvú, jegesmedve, ázsiai elefánt, elefánt, óriáspanda. Minden új fajt ugyanígy kell besorolni.
  - `BREEDING` a `balance.ts`-ben, ritkasági fokonként (index = fok − 1):
    - `spontaneousMeanMs: [24 * HOUR_MS, 48 * HOUR_MS, 96 * HOUR_MS, Infinity]` (4. fokon nincs spontán születés)
    - `pairMs: [1, 2, 3, 4].map(h => h * HOUR_MS)`
    - `pairChance: [0.9, 0.8, 0.65, 0.5]`
    - `pairFeeRate: 0.5` (a díj = `Math.round(species.cost * pairFeeRate)`)
    - `restMs: 2 * HOUR_MS` (sikertelen párosítás után)
    - `growMs: [12, 24, 36, 48].map(h => h * HOUR_MS)`
    - `kinshipPenalty: 2` (esély × `max(0, 1 − kinshipPenalty × kinship)`)
    - `birthXpRate: 3` (születéskor `species.xp.feed * birthXpRate` XP)
    - `cubAttractivenessRate: 1.5`, `variantAttractivenessRate: 2`, `variantResaleRate: 3`
    - `kinshipGenerations: 5`
  - `GeneDef { id: string; speciesId: string; dominant: boolean; carrierChance: number; priority: number; textureReady: boolean }`, `ALL_GENES`, `liveGenesOf(speciesId): GeneDef[]` (csak `textureReady`), `getGene(id)`.
  - A génlista a spec táblájának színváltozat-oszlopa (aranyzebra, fehér szamár, fekete/barna/fehér alpaka, fehér szarvas, ezüstróka, keresztróka, fekete farkas `dominant: true`, albínó mosómedve, albínó krokodil, fehér teve, fehér rénszarvas, királygepárd, fehér bölény, fekete párduc, fehér tigris, aranytigris, fehér zsiráf, barna panda, fehér oroszlán). Mind `carrierChance: 0.1`, `textureReady: false`; csak olyan faj, amelyik az `ALL_SPECIES`-ben van. `priority`: fajon belül a felsorolás sorrendje (0 nyer).
  - Névcsere: a sziklás hím listában `Wanka` → `Wayra`.

- [ ] **Step 1: Tesztek** (`genes.test.ts`, `data.test.ts`): minden gén `speciesId`-je létező faj, az id egyedi, a `priority` fajon belül egyedi; `liveGenesOf('tiger')` üres (nincs kész textúra); mind a négy ritkasági fok előfordul; a gepárd 4-es, az oroszlán 2-es; a `BREEDING` tömbjei 4 eleműek; a legritkább fok spontán ideje `Infinity`.
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** megvalósítás.
- [ ] **Step 4:** zöld; teljes csomag.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(data): add breeding numbers, rarity and colour genes`

### Task 2: Az állat és a kifutó új mezői, törzskönyv

**Files:**
- Create: `src/game/family.ts` (egyelőre csak `isAdult`), `src/game/genetics.ts` (egyelőre csak `drawBoughtGenes`)
- Modify: `src/game/types.ts`, `src/game/commands.ts`, `src/game/testAnimal.ts`, `src/game/newGame.ts`, `src/save/schema.ts`, `src/game/index.ts`
- Test: `src/game/commands.test.ts`, `src/save/migrate.test.ts`

**Interfaces:**
- Consumes: Task 1 `liveGenesOf`, `BREEDING`.
- Produces:
  - `Animal` új mezői: `adultAt: number` (vásároltnál = `bornAt`), `genes: Record<string, 0 | 1 | 2>` (a változat-másolatok száma génenként; csak a faj élő génjei szerepelnek), `restUntil: number` (0 = nem pihen).
  - `HabitatObj` új mezői: `birthAt: number | null` (a következő spontán születés ideje), `pairing: { maleId: number; femaleId: number; endsAt: number } | null`.
  - `GameState.studbook: Animal[]`: a játékból eltávozott (eladott) állatok, eladáskori adataikkal.
  - `isAdult(a: Animal, at: number): boolean` (`at >= a.adultAt`), a `src/game/family.ts`-ben (Task 3 bővíti).
  - `buyAnimal`: `genes` = `drawBoughtGenes(state, liveGenesOf(speciesId))` (`src/game/genetics.ts`, génenként `carrierChance` eséllyel 1, különben 0; az rng-ből húz); `adultAt = now`, `restUntil = 0`.
  - `sellAnimal`: az állat a `studbook` végére kerül.
  - Új kifutó: `birthAt: null`, `pairing: null`. `createNewGame`: `studbook: []`.
  - `testAnimal(id, speciesId, sex)`: `adultAt: 0`, `genes: {}`, `restUntil: 0`.

- [ ] **Step 1: Tesztek:** vásárolt állat `adultAt === now`, `restUntil === 0`, `genes` üres (a zebra génje nem kész); `drawBoughtGenes` egy saját `GeneDef` listával (`carrierChance: 1` → 1, `carrierChance: 0` → 0) és léptetett rng-vel; eladás után az állat a `studbook`-ban van változatlan mezőkkel; új kifutó `birthAt` és `pairing` null; a mentés-séma elfogadja az új állapotot, és elutasítja, ha egy gén értéke 3.
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** megvalósítás.
- [ ] **Step 4:** zöld; teljes csomag.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(game): track adulthood, genes, rest and a studbook`

### Task 3: Családfa és rokonság

**Files:**
- Create: `src/game/family.test.ts`
- Modify: `src/game/family.ts` (Task 2 hozta létre), `src/game/index.ts`

**Interfaces:**
- Consumes: Task 2 mezői.
- Produces:
  - `findAnimal(state, id): { animal: Animal; habitatId: number | null } | undefined` (élő állatnál a kifutója, törzskönyvinél `null`).
  - `childrenOf(state, id): Animal[]`, `siblingsOf(state, id): { animal: Animal; full: boolean }[]` (közös anya vagy apa; `full`, ha mindkettő közös), mindkettő élő és törzskönyvi állatokon, `id` szerint rendezve.
  - `kinship(state, aId, bId): number`: Wright-féle rokonsági együttható a közös ősökből, `BREEDING.kinshipGenerations` nemzedékig (az ősök közé maga az állat is beletartozik 0. nemzedékként, így a szülő-kölyök pár is közös őst talál): minden közös ős `A` és minden útpár (n1, n2 lépés) után `0.5 ** (n1 + n2 + 1)`; ugyanaz az állat önmagával 0.5 (nem használjuk). Szülő és kölyke: 0.25; teljes testvérek: 0.25; féltestvérek: 0.125; unokatestvérek: 0.0625; nem rokon: 0.
  - `relation(state, aId, bId): 'parent' | 'child' | 'sibling' | 'halfSibling' | 'related' | null` (a sorrend a felismerés sorrendje; `related`, ha a kinship > 0, de egyik sem a felsoroltak közül).

- [ ] **Step 1: Tesztek** egy kézzel épített háromnemzedékes állományon (két vásárolt pár, kölykeik, egy unokatestvér-pár, egy eladott szülő a törzskönyvben): a fenti öt kinship érték; `relation` minden esetre; egy eladott anya kölykeinek `siblingsOf` eredménye `full: true`; `findAnimal` a törzskönyvből `habitatId: null`; egy ismeretlen szülő-id (ami se élő, se törzskönyvi) nem dob hibát, a lánc ott véget ér.
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** megvalósítás (ősök gyűjtése nemzedékszámmal `Map<id, number[]>`-be, mert egy ős több úton is elérhető).
- [ ] **Step 4:** zöld; teljes csomag.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(game): compute family and kinship from parents and the studbook`

### Task 4: Öröklés, kölyök és színváltozat értéke

**Files:**
- Modify: `src/game/genetics.ts` (Task 2 hozta létre), `src/game/economy.ts`, `src/game/commands.ts`
- Create: `src/game/genetics.test.ts`
- Test: `src/game/economy.test.ts`, `src/game/commands.test.ts`

**Interfaces:**
- Consumes: Task 1 `GeneDef`, `BREEDING`; Task 3 `isAdult`.
- Produces:
  - `inheritGenes(state, mother: Animal, father: Animal, genes: readonly GeneDef[]): { genes: Animal['genes']; state: GameState }`: génenként mindkét szülőtől egy másolat: 2 → 1, 0 → 0, 1 → `drawRandom` < 0.5 ? 1 : 0.
  - `visibleVariant(a: Animal, genes: readonly GeneDef[]): GeneDef | null`: a látszó színváltozatok közül a legkisebb `priority`; látszik, ha `dominant ? copies >= 1 : copies === 2`.
  - `animalAttractiveness(a, at, genes)`: `species.attractiveness` × (`cubAttractivenessRate`, ha nem felnőtt) × (`variantAttractivenessRate`, ha van látszó változat). Az `attractiveness(state)` ezt használja; ehhez kap egy `at` paramétert (`attractiveness(state, at)`), és minden hívója az aktuális időt adja.
  - `animalResale(a, genes)`: `species.resale` × `variantResaleRate`, ha van látszó változat; a `sellAnimal` ezt fizeti.
  - A függvények a géneket paraméterként kapják (`liveGenesOf(a.speciesId)` a játékban), így a tesztek saját `GeneDef`-fel futnak.

- [ ] **Step 1: Tesztek:** két hordozó (1, 1) 400 kölyke közt a változatos (2) arány 0,2 és 0,3, a hordozó (1) arány 0,4 és 0,6 közé esik (rögzített mag, determinisztikus); 2 × 0 szülőnek csak 1 kölyke van; domináns génnél 1 másolat is látszik; két látszó változatból a kisebb `priority` nyer; kölyök vonzereje 1,5×, változatosé 2×, mindkettő 3×; változatos állat eladási ára 3×.
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** megvalósítás.
- [ ] **Step 4:** zöld; teljes csomag (az egyensúlyteszt változatlan, mert a vásárolt állat felnőtt és nem változatos).
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(game): inherit colour genes and value cubs and variants`

### Task 5: Az idő telése és a spontán születés

**Files:**
- Create: `src/game/time.ts`, `src/game/time.test.ts`
- Modify: `src/game/commands.ts` (közös segédek exportja: `pickName`, `withHabitat`, `findHabitat` egy belső modulba, ha kell), `src/game/index.ts`

**Interfaces:**
- Consumes: Task 1–4.
- Produces:
  - `GameEvent` új ága: `{ type: 'born'; habitatId: number; animalId: number; speciesId: string; name: string }`.
  - `freeSlots(h: HabitatObj): number`: `maxAdults − animals.length − (pairing ? 1 : 0)` (a futó párosítás egy helyet foglal).
  - `pairSince(h): number | null`: a legkorábbi idő, amikor a kifutóban egyszerre van felnőtt hím és felnőtt nőstény, aki nincs párosításban (`max(min hím adultAt, min nőstény adultAt)`); `null`, ha nincs ilyen pár.
  - `advanceTime(state, now): { state: GameState; events: GameEvent[] }`:
    1. **Ütemezés** (`schedule(state, from)`): minden kifutóban, ahol `pairSince !== null`, `freeSlots > 0`, és a faj spontán ideje véges: ha `birthAt === null`, akkor `birthAt = max(from, pairSince) + delay`, ahol `delay = −ln(1 − u) × spontaneousMeanMs[rarity − 1]` (exponenciális, `u` a `drawRandom`-ból). Ahol a feltétel nem teljesül, `birthAt = null`.
    2. Az első ütemezés `from = now`.
    3. **Ciklus:** a legkorábbi esedékes esemény (`birthAt <= now`; a 6. feladat ide teszi a `pairing.endsAt <= now`-t is) feldolgozása a saját idején `T`, utána `schedule(state, T)`, amíg van esedékes esemény.
    4. **Spontán születés `T`-kor:** ha `freeSlots === 0`, nincs születés. Különben a felnőtt (`isAdult(a, T)`), nem párosításban lévő hímek és nőstények közül `pickRandom` választ egy-egy szülőt; `drawRandom` < `max(0, 1 − kinshipPenalty × kinship)` esetén születik kölyök. A kölyök: `id = nextId`, nem `pickRandom(['m','f'])`, név `pickName`, `bornAt = T`, `adultAt = T + growMs[rarity − 1]`, gének `inheritGenes`, szülők az id-k, `restUntil = 0`. A kifutó mérői nem változnak. XP: `addXp(species.xp.feed × birthXpRate)`, a `born` esemény és az `addXp` eseményei (szintlépés) ebben a sorrendben. Utána `birthAt = null`, és a 3. pont `schedule`-ja újraütemez.
  - Ha nincs semmi esedékes és nincs mit ütemezni, a visszaadott `state` ugyanaz az objektum (`===`), így a store nem ment fölöslegesen.

- [ ] **Step 1: Tesztek** (`time.test.ts`, rögzített mag):
  - egy pár (zebra) kifutóban az első `advanceTime` beállítja a `birthAt`-et `now` után; egy hím egyedül nem kap `birthAt`-et; 4. ritkaságú faj párja sem.
  - `advanceTime` a `birthAt` utánig: pontosan egy kölyök, `bornAt === birthAt`, szülők a pár, név a listából, `born` esemény, XP nőtt; az új `birthAt` a születés után van.
  - **bezárt játék:** 3 nap egy `advanceTime`-mal ugyanannyi és ugyanolyan kölyköt ad, mint óránkénti `advanceTime` hívások sora; a második hívás ugyanazzal a `now`-val `===` állapotot ad.
  - **telítődés:** 5/6-os kifutóban az első születés után `birthAt === null`, és egy későbbi `advanceTime` sem ad kölyköt.
  - **felnövés:** egy felnőtt hím és egy kölyök nőstény: `birthAt > nőstény.adultAt`, akkor is, ha a két `advanceTime` között nincs parancs.
  - testvérpár (kinship 0.25): 200 ütemezett születésből kb. fele jön létre (0,35 és 0,65 között).
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** megvalósítás.
- [ ] **Step 4:** zöld; teljes csomag.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(game): let time pass and animals give birth on their own`

### Task 6: Párosítás

**Files:**
- Modify: `src/game/commands.ts`, `src/game/time.ts`, `src/i18n/hu.ts`
- Test: `src/game/commands.test.ts`, `src/game/time.test.ts`

**Interfaces:**
- Consumes: Task 5 `freeSlots`, `advanceTime`.
- Produces:
  - Parancs `{ type: 'startPairing'; habitatId: number; maleId: number; femaleId: number }`. Hibák: `notFound`; `wrongSex` (új: a `maleId` nem hím vagy a `femaleId` nem nőstény); `notAdult` (új); `busy` (új: már fut párosítás a kifutóban, vagy valamelyik állat pihen, `restUntil > now`); `habitatFull` (`freeSlots === 0`); `notEnoughCoins`. Siker: díj levonva (`pairFee(species)`), `pairing = { maleId, femaleId, endsAt: now + pairMs[rarity − 1] }`.
  - `pairFee(species): number`, `pairChance(state, maleId, femaleId): number` (`pairChance[rarity − 1] × max(0, 1 − kinshipPenalty × kinship)`), exportálva a felületnek.
  - `advanceTime` a `pairing.endsAt`-et is eseményként kezeli: `drawRandom < pairChance` → kölyök a két kijelölt szülőtől (ugyanaz a kölyök-előállítás, mint a spontán születésnél, egy közös függvényben), `born` esemény; különben mindkét állat `restUntil = endsAt + restMs`, és új esemény `{ type: 'pairingFailed'; habitatId: number }`. Mindkét esetben `pairing = null`.
  - `sellAnimal` és `moveAnimal`: `busy`, ha az állat a kifutó futó párosításában van. `buyAnimal` és `moveAnimal` (cél) a `freeSlots`-ot nézi, nem a `animals.length`-et.
  - A spontán születés szülőválasztása kihagyja a párosításban lévő állatokat (Task 5 már így írja).
  - Feliratok: `error.wrongSex` „Egy hím és egy nőstény kell.”, `error.notAdult` „Kölyök még nem párosítható.”, `error.busy` „Az állat épp párosításban van vagy pihen.”

- [ ] **Step 1: Tesztek:** minden hibaág; siker után az érme a díjjal kevesebb, `pairing` beállítva; `advanceTime` az `endsAt` után: sikeres ágon kölyök a két szülőtől `bornAt === endsAt`; sikertelen ágon (egy rögzített `rng` értékkel, amelynek első húzása a `pairChance` fölé esik; a teszt a `mulberry32`-vel keresi meg és konstansként rögzíti) nincs kölyök, mindkettő pihen, `pairingFailed` esemény; párosítás alatt az eladás és az áthelyezés `busy`; 5/6-os kifutóban párosítás indul, utána a vásárlás `habitatFull`.
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** megvalósítás.
- [ ] **Step 4:** zöld; teljes csomag.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(game): pair two animals for a fee`

### Task 7: Az idő a store-ban

**Files:**
- Modify: `src/store/gameStore.ts`, `src/boot.ts`, `src/App.tsx`, `src/ui/Toasts.tsx`, `src/i18n/hu.ts`
- Test: `src/store/gameStore.test.ts` (ha nincs, létrehozva), `src/boot.test.ts`

**Interfaces:**
- Consumes: Task 5–6 `advanceTime`, események.
- Produces:
  - `dispatch(cmd)`: előbb `advanceTime(state, t)`, a parancs ezen fut, siker után még egy `advanceTime(·, t)` (így egy most összeállt pár azonnal ütemeződik). Ha a parancs elbukik, az előrelépett állapot akkor is beáll. Az eseményeket (előrelépés, parancs, utólagos előrelépés) sorrendben adja a feliratkozóknak; mentés csak, ha az állapot változott.
  - `tick(): void` a store-on: `advanceTime(state, now())`; ha változott, beállít, ment, eseményeket küld.
  - `initGameStore` a betöltött állapotot egy `advanceTime`-mal adja át (a bezárt idő eseményei így induláskor lefutnak, toast nélkül is helyes az állapot).
  - App: `TICK_MS = 5000`-enként `tick()`.
  - Toast: `born` → „Új kölyök született: {name} ({species})”, `pairingFailed` → „A párosítás most nem sikerült.” (`toast.born`, `toast.pairingFailed`).

- [ ] **Step 1: Tesztek:** `dispatch` egy esedékes születés után a parancs előtt lefuttatja a születést (az állat ott van, mielőtt a parancs fut); elbukó parancs után is beáll az előrelépett állapot; `tick` változás nélkül nem hív mentést; a `born` esemény eljut egy feliratkozóhoz.
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** megvalósítás.
- [ ] **Step 4:** zöld; teljes csomag.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(store): advance game time on every action and every few seconds`

### Task 8: Az adatlap családfával és párosítással; a kölyök a pályán

**Files:**
- Modify: `src/ui/AnimalPanel.tsx`, `src/ui/animalInfo.ts`, `src/ui/HabitatPanel.tsx`, `src/render/HabitatView.tsx`, `src/render/AnimalModel.tsx`, `src/i18n/hu.ts`, `src/data/balance.ts` (`CUB_SCALE = 0.55`)
- Test: `src/ui/animalInfo.test.ts`, `src/render/HabitatView.test.ts`

**Interfaces:**
- Consumes: Task 3 `findAnimal`, `childrenOf`, `siblingsOf`, `relation`, `isAdult`; Task 6 `pairFee`, `pairChance`, `startPairing`.
- Produces:
  - `ageText` kiegészül: nem felnőtt állatnál elé kerül „Kölyök · ” (`animalPanel.cub`).
  - `pairCandidates(state, habitatId, animalId, at): { animal: Animal; chance: number; relation: Relation | null }[]`: a kifutó felnőtt, ellenkező nemű társai, akikkel a `startPairing` próbafuttatása sikerülne (a szabályok forrása a parancs).
  - `durationText(ms)`: „{h} ó {m} p”, egy óra alatt „{m} p”.
  - **Adatlap:**
    - Származás: „Itt született” (`animalPanel.bornHere`), ha van szülő.
    - Szülők, testvérek, kölykök szakasz (`animalPanel.parents`, `animalPanel.siblings`, `animalPanel.children`): név gombként, rá kattintva az adatlap arra az állatra vált (az App `setPanel`-jével, `onOpenAnimal(habitatId, animalId)`); eladott állat szürkén, „(eladva)” jelöléssel, nem kattintható. Féltestvérnél „féltestvér” jelölés. Üres szakasz nem jelenik meg.
    - Párosítás szakasz (`animalPanel.pairing`) felnőtt állatnál: a jelöltek gombként (név, esély %, díj, idő), rokon jelöltnél a `relation` felirata figyelmeztetésként („testvérek”, „szülő és kölyke”, „féltestvérek”, „rokonok”: `relation.*` kulcsok). Futó párosításnál helyette: „Párosítás {partner} társával, még {time}” (`animalPanel.pairingRunning`); pihenőnél „Pihen még {time}” (`animalPanel.resting`). Kölyöknél: „Felnő: még {time}” (`animalPanel.growsUp`).
    - Az Eladás és az áthelyezés gombjai a parancs hibáját mutatják (`busy`) a meglévő `blockedReason`-nel.
  - **Kifutó panel:** az állatsoron kölyöknél „kölyök” címke, párosításban lévőnél egy kis szív ikon (`careIcon('cuddle')` újrahasználva) és a hátralévő idő.
  - **Pálya:** a `HabitatView` a kölyköt `CUB_SCALE`-lel kicsinyítve rajzolja (`AnimalModel` új `cub: boolean` propja; a méretarány a csoport `scale`-jére szorzódik).

- [ ] **Step 1: Tesztek** (`animalInfo.test.ts`): `pairCandidates` csak felnőtt, ellenkező nemű, nem pihenő, nem párosításban lévő társat ad, rokonnál `relation`-nel; `durationText` 59 percre „59 p”, 61 percre „1 ó 1 p”; `ageText` kölyöknél a „Kölyök · ” előtaggal. `HabitatView.test.ts`: kölyök a kicsinyített méretet kapja (a meglévő renderelhető-állat teszt mintájára, egy tiszta segéden, pl. `animalScale(a, at)`).
- [ ] **Step 2:** futtatás, bukjon.
- [ ] **Step 3:** megvalósítás.
- [ ] **Step 4:** zöld; teljes csomag; böngészőben a localhoston (`window.__zoo` a mentés beállításához, az idő átugrásához egy régebbi `birthAt` beírásával): spontán születés toasttal, a kölyök kicsi a pályán, az adatlapon szülők és testvérek, kattintás a szülőre; párosítás indítása, futás közben az eladás tiltva az okkal, a párosítás vége (sikeres és sikertelen); eladott szülő szürkén; kép.
- [ ] **Step 5:** `git add`, megállás. Javasolt üzenet: `feat(ui): show family and pairing on the animal sheet and draw cubs small`
