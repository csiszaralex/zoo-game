# A hiányzó fajok és a színváltozatok: megvalósítási terv

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a 7 modellre váró faj és a 20 hiányzó színváltozat-gén játékba kerül, így minden faj vásárolható és minden gén él.

**Architecture:** a modellek és a textúrák a meglévő Meshy-szkripttel készülnek (`tools/meshy/meshy.ts`), a
meglévő importálókkal kerülnek a `public/` alá (`tools/models/import.ts`, `tools/models/import-texture.ts`), a
játék a meglévő táblákból rajzolja őket (`MODELS`, `VARIANT_TEXTURES`). Új kód alig kell: adat, táblasorok,
tesztek, újrakalibrálás.

**Tech Stack:** TypeScript, Vitest, three.js (R3F), gltf-transform, sharp, Meshy API.

**Spec:** `docs/superpowers/specs/2026-12-08-models-and-variants-design.md`

## Global Constraints

- Kreditkeret: 550 (Alex, 2026-12-08). Minden fizetős lépés költsége a `docs/art/animal-models.md`-be kerül.
- Egy elrontott generálásra egy újrapróba fér bele; a második előtt Alexnek kell szólni.
- Amit Alex nem látott, az nem kerül a játékba: minden új modellről és textúráról kép a játékból, Alex OK-ja
  után bekötés.
- Modellválasztás: modell `meshy-6-lite` 2K, 3000 háromszög; átszínezés `meshy-6` 2K, eredeti UV-val (a
  szkript beállításai, nem változnak).
- A `tools/meshy/.env` kulcsát soha nem olvassuk és nem írjuk ki.
- Az egyensúly küszöbei nem lazulnak; ha egy bukik, megállás, Alex dönt.
- A 30. szintű parkon (`pnpm stress-save --level 30`) a kapu átlag ≥ 48 fps; a mérés külön Chrome-ablakot
  nyit, indítás előtt Alex OK-ja kell.
- Tesztek: `pnpm test`; pnpm, soha npx. Commit csak Alex OK-ja után, feladatonként.

## Review Focus

- Egy régi mentés állata, amelynek a génjei közt nincs kulcs egy most élővé vált génre: betöltődik, az alap
  textúrával rajzolódik, és nem hordozó (Task 4 teszt).
- Egy kölyök, amely homozigóta egy új génre: a színváltozat textúrájával rajzolódik, mint a felnőtt (Task 4 teszt).
- Egy játékos, aki már a 13. szint fölött jár: a génteszt helye megvásárolható, nem marad zárva (Task 4 teszt).
- Egy most élővé vált faj, amelynek nincs saját kifutótípusa a játékos parkjában: a kártyája és az ára látszik,
  az építőmenüben vásárolható (Task 2 teszt).
- Egy hiányzó textúrafájl: a teszt elbukik, mielőtt a játékban 404-es betöltés lenne (Task 4 teszt).

---

### Task 1: A 7 faj modellje (Meshy, kredit)

**Files:**
- Modify (gitignore-olt, nem commitolt): `model-trial/<id>/state.json` a hat fajnál és az orrszarvúnál
- Modify: `docs/art/animal-models.md` (A. táblázat Állapot oszlopa: kredit és animációk)

**Interfaces:**
- Produces: `model-trial/<id>/<id>.glb` (rigelt, három animációval) a `tortoise`, `meerkat`, `bison`,
  `reindeer`, `hyena`, `leopard`, `rhino` fajra; a képük `model-trial/<id>/image-text-gpt-white.png`.

- [ ] **Step 1: Az állapotfájlok előkészítése.** A `tortoise`, `meerkat`, `bison`, `reindeer`, `hyena`,
  `leopard` `state.json`-jából a `model` bejegyzés („web-app”, 0 kredit) törlése, majd
  `pnpm meshy pick <id> text-gpt-white`. Az orrszarvú `state.json`-jából a `rig` bejegyzés törlése (a
  `batch-rest.log` szerint a csontvázát nem ismerte fel a Meshy).
  Expected: `pnpm meshy plan <id>` mindegyiknél kiírja a promptot; a `state.json`-ban az `image` lépés a
  kifizetett képre mutat, `model` nincs.
- [ ] **Step 2: Generálás.** `pnpm meshy run <id>` egyenként, a hat fajra és az orrszarvúra.
  Expected: fajonként `total: … credits`, kb. 29 (orrszarvú kb. 14); a `model-trial/<id>/<id>.glb` létrejön.
  Ha egy rig vagy animáció elbukik: egy újrapróba (a hibás lépés bejegyzésének törlése), utána megállás.
- [ ] **Step 3: Kép Alexnek.** Fajonként a bemeneti kép és a Meshy modell-előnézete, mellette a három animáció
  neve (a játékbeli kép a Task 2 dolga). Expected: Alex OK-ja a 7 modellre; amit elutasít, arra egy újrapróba.
- [ ] **Step 4: Feljegyzés és commit.** Az A. táblázat Állapot oszlopa a hét sorban: kredit és animációk.
  `git add docs/art/animal-models.md`; commit: `docs(art): record the models of the seven waiting species`.

### Task 2: A 7 faj a játékban

**Files:**
- Modify: `src/data/models.ts` (`PENDING_MODELS` üres), `src/render/models.ts` (7 új `MODELS` sor)
- Create (generált): `public/models/<id>.glb`, `public/portraits/<id>.webp` a 7 fajra
- Modify: `src/sim/balance.test.ts` (a csak modelles futás tűrése)
- Modify: `docs/art/animal-models.md` (Állapot: „a játékban”; a licenc nyitott pontja)
- Test: `src/render/models.test.ts`, `src/data/data.test.ts`

**Interfaces:**
- Consumes: Task 1 `model-trial/<id>/<id>.glb`.
- Produces: `SPECIES_WITH_MODEL` = `ALL_SPECIES` (mind a 34 faj).

- [ ] **Step 1: Bukó teszt** a `src/render/models.test.ts`-ben:
  ```ts
  it('every species has a model', () => {
    expect(PENDING_MODELS.size).toBe(0);
    expect(SPECIES_WITH_MODEL).toHaveLength(ALL_SPECIES.length);
    for (const id of ['tortoise', 'meerkat', 'bison', 'reindeer', 'hyena', 'leopard', 'rhino']) expect(hasModel(id), id).toBe(true);
  });
  ```
  és (Review Focus) a `src/game/commands.test.ts`-ben: egy 21. szintű állapotban, egy üres rét kifutóval a
  `buyAnimal` `bison`-nal sikeres.
  Run: `pnpm test src/render/models.test.ts` Expected: FAIL (7 függő faj).
- [ ] **Step 2: Import.** `pnpm import-model tortoise meerkat bison reindeer hyena leopard rhino`.
  Expected: fajonként `rawLength …, rawFloorY …` sor, a `public/models/<id>.glb` és a portré létrejön.
- [ ] **Step 3: `MODELS` sorok és `PENDING_MODELS`.** Fajonként
  `model('/models/<id>.glb', rawLength, rawFloorY, length, walkSpeed)` a mért számokkal; a `length` és a
  `walkSpeed` a rokon fajhoz igazítva (bölény ~ indiai orrszarvú, rénszarvas ~ szarvas, leopárd ~ gepárd,
  hiéna ~ farkas, orrszarvú ~ indiai orrszarvú, teknős és szurikáta a méretkategóriájuk kisebb fajaihoz). A
  `PENDING_MODELS` üres halmaz.
  Run: `pnpm test src/render/models.test.ts` Expected: PASS.
- [ ] **Step 4: Tűrés vissza.** A `src/sim/balance.test.ts`-ben a `levelBounds(playable, 2 * SESSION_MINUTES)`
  hívás és a kommentje helyett `levelBounds(playable)`, mert a két futás most ugyanazokkal a fajokkal megy.
  Run: `pnpm test src/sim/balance.test.ts` Expected: PASS. Ha bukik: megállás, Alex dönt (spec).
- [ ] **Step 5: Kép a játékból.** A helyi dev szerveren egy mentés a hét faj egy-egy kifutójával (a helyi mentés
  szabadon módosítható); képernyőkép fajonként vagy egy összesítő. Expected: az állatok a földön állnak,
  méretük a rokonaikhoz illik, a járás, állás és evés animáció fut; Alex OK-ja.
- [ ] **Step 6: Dokumentáció.** Az A. táblázatban a hét sor Állapota „a játékban”; a „Licenc” pont: Alex
  2026-12-08-án privát licenccel töltötte le újra az oroszlánt, a fájl bájtra azonos, a licenc a Meshy-fiókhoz
  tartozik, a fájl nem hordozza.
- [ ] **Step 7: Teljes teszt és commit.** `pnpm test`, típusellenőrzés, lint zöld.
  Commit: `feat(render): add the models of the seven waiting species` (a `public/` fájlok, `src/`, a teszt, a doku).

### Task 3: A 20 átszínezés (Meshy, kredit)

**Files:**
- Create (gitignore-olt): `model-trial/<alap>/<új id>.png` a 19 API-s átszínezésre; a fehér oroszláné már kész
  (`model-trial/lion/lion_white.png`, Alex kézzel)
- Modify: `docs/art/animal-models.md` („Elkészült átszínezések” táblázat)

**Interfaces:**
- Consumes: Task 1 modelljei a `reindeer`, `bison`, `leopard` alapnál (`state.json` `model` lépés).
- Produces: a 20 textúra PNG-je, a spec táblázatának `<alap> → <új id>` soraival.

- [ ] **Step 1: Generálás.** `pnpm meshy retexture <új id>` a 19 id-re: `zebra_golden`, `donkey_white`,
  `alpaca_black`, `alpaca_brown`, `alpaca_white`, `deer_white`, `fox_silver`, `fox_cross`, `wolf_black`,
  `raccoon_albino`, `crocodile_albino`, `camel_white`, `reindeer_white`, `cheetah_king`, `bison_white`,
  `leopard_black`, `tiger_golden`, `giraffe_white`, `panda_brown`.
  Expected: mindegyiknél 10 kredit és a PNG a `model-trial/<alap>/` mappában.
- [ ] **Step 2: Kép Alexnek.** Egy összesítő a 20 textúráról (a fehér oroszlánnal együtt) a Task 4 játékbeli
  képei előtt nem kell; itt a Meshy előnézetei elég. Ami elcsúszott mintájú vagy stílusában kilóg: egy újrapróba.
- [ ] **Step 3: Feljegyzés és commit.** Az „Elkészült átszínezések” táblázat 20 új sora (id, alap, modell,
  kredit, dátum; a fehér oroszlánnál „kézzel, webes felület, eredeti UV”).
  Commit: `docs(art): record the colour variant textures`.

### Task 4: A 21 gén él

**Files:**
- Create (generált): `public/textures/<új id>.jpg` a 20 textúrára
- Modify: `src/data/genes.ts` (`TEXTURES_READY` mind a 21 gén), `src/render/variants.ts` (`VARIANT_TEXTURES`
  21 sor), `src/data/xpTable.ts` (újrakalibrálva)
- Test: `src/data/genes.test.ts`, `src/render/variants.test.ts`, `src/data/unlocks.test.ts`,
  `src/game/genetics.test.ts`

**Interfaces:**
- Consumes: Task 3 PNG-k.
- Produces: `liveGenesOf(id)` minden génes fajnál a teljes génlistát adja; `GENE_TEST_LEVEL` = 13.

- [ ] **Step 1: Bukó tesztek.**
  - `src/data/genes.test.ts`: `it('every gene is in play', () => { for (const g of ALL_GENES) expect(g.textureReady, g.id).toBe(true); })`
    és a mostani `goldenTiger` `false` állítás `true`-ra.
  - `src/render/variants.test.ts`: a „the white tiger is in play” helyett
    `expect(liveGenesOf('tiger').map((g) => g.id)).toEqual(['whiteTiger', 'goldenTiger'])`; a „every gene in
    play has a texture file under public” változatlan, most 21 génre fut.
  - `src/data/unlocks.test.ts`: `expect(firstGeneSpecies).toBe(1)` (a zebra), és
    `expect(CENTRE_SLOTS.find((s) => s.kind === 'geneTest')?.unlockLevel).toBe(13)`.
  - `src/game/genetics.test.ts` (Review Focus): egy állat, amelynek `genes` objektumában nincs `goldenZebra`
    kulcs, `visibleVariant(a, liveGenesOf('zebra'))` → `null`; egy kölyök `goldenZebra: 2`-vel a
    `variantTextureUrl` szerint `/textures/zebra_golden.jpg`.
  - `src/data/unlocks.test.ts` (Review Focus): egy 20. szintű állapotban a centrum génteszt helye
    megvásárolható (`buyCentreSlot` sikeres, ha a sorban ez következik).
  Run: `pnpm test src/data src/render/variants.test.ts src/game/genetics.test.ts` Expected: FAIL.
- [ ] **Step 2: Textúrák importja.** `pnpm import-texture <alap> <új id>` a 20 id-re (a fehér oroszlánnál
  `pnpm import-texture lion lion_white`). Expected: 20 `public/textures/<új id>.jpg`, mindegyik pár száz KiB.
- [ ] **Step 3: Gének élővé.** `TEXTURES_READY` mind a 21 gén id-je; `VARIANT_TEXTURES` génenként
  `'/textures/<új id>.jpg'` a spec táblázata szerint (például `goldenZebra: '/textures/zebra_golden.jpg'`).
  Run: a Step 1 parancsa. Expected: PASS.
- [ ] **Step 4: Újrakalibrálás.** `pnpm simulate --calibrate`, majd `pnpm test`.
  Expected: konvergál (max változás ≤ 2%), a teljes tesztcsomag zöld a mostani küszöbökkel. Ha egy küszöb bukik:
  megállás, Alex dönt (spec). A `pnpm simulate` kimenetéből a 30. szint napja, a génteszt-számok és az érmék a
  commit üzenetébe kerülnek.
- [ ] **Step 5: Kép a játékból.** Helyi mentés, amelyben minden génes fajnak egy homozigóta színváltozatos
  állata áll a saját fajtársa mellett; képernyőképek. Expected: a minta a helyén (csíkok, foltok nem
  csúsznak el), a stílus a többi állatéhoz illik; Alex OK-ja.
- [ ] **Step 6: Commit.** `feat(data): put every colour variant in play` (a `public/textures/`, a `src/`
  fájlok, a tesztek, az XP-tábla).

### Task 5: fps-mérés és lezárás

**Files:**
- Modify: `docs/perf/2026-12-animals-and-visuals.md` (új szakasz)

- [ ] **Step 1: Mentés.** `pnpm stress-save --level 30` (most minden faj modelles, a park más lesz, mint
  2026-12-07-én) és `pnpm stress-save --full`.
- [ ] **Step 2: Mérés Alex OK-jával.** `tools/fpsAb.ts`, A = `main`, B = ez az ág, buildenként 3 kör, a laptop
  felbontásán, képernyőképpel. Expected: a 30. szintű parkon B átlaga ≥ 48 fps. Ha nem: megállás, Alex dönt.
- [ ] **Step 3: Dokumentáció és commit.** Új szakasz a mérés számaival, a mentés leírásával és a két build
  commitjával. Commit: `docs(perf): measure the park with every species`.
