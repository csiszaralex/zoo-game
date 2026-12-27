# Állatmodellek gyártása (Meshy)

Az első 40 faj modellje. A mostani 6 faj (zebra, szamár, alpaka, szarvas, róka, farkas) is újrakészül, mert a játékban minden állatnak egységes stílusúnak kell lennie, és a mostani CC0 modellek stílusa más.

## Közös lépések minden állathoz

1. **Kép (Text to Image):** az alábbi sablon, a `{ALANY}` helyére a táblázat Alany oszlopa, a `{TARTÁS}` helyére a csoport tartása. Ha a felület enged stílusreferenciát, add meg az oroszlán képét. A négy változatból a legegyszerűbbet, legkevésbé részleteset válaszd.

   ```
   cute low poly stylized {ALANY}, chunky faceted polygons, flat shading, simple solid colors, big friendly eyes, slightly chibi proportions, full body, three-quarter side view, {TARTÁS}, limbs clearly separated from the body, single animal, plain white background, no ground, game asset
   ```

2. **Modell (Image to 3D):** a kiválasztott képből.
3. **Remesh:** 3000 háromszög, low poly.
4. **Rig:** a csoportnál írt típus. A középvonal a test bal és jobb felét választja el: az orr hegyén, a hát közepén és a farok tövén fusson végig.
5. **Animáció:** a játéknak háromféle kell: járás (walk), egy helyben állás (idle), evés (eat). Csak az adott csoportnak készült animációt válaszd. Ha nincs evés, a legközelebbit (például fejlehajtás), és jegyezd fel a nevét.
6. **Letöltés:** GLB, ha állítható, 1024-es színtextúrával. Fájlnév: `<id>.glb` (a táblázat id oszlopa), helye a repó gitignore-olt `model-trial/` mappája.
7. **Feljegyzés:** az Állapot oszlopba a felhasznált kredit és a választott animációk neve.

Költség: az oroszlán képe, modellje és 10K-s remeshe a webes felületen, ingyenes csomagban 24 kredit volt (2026-12-02). Az API árlistája (docs.meshy.ai/en/api/pricing, 2026-12-02) szerint egy faj:

| Lépés | API | Kredit |
| --- | --- | --- |
| Kép | Text to Image, `nano-banana-2` | 6 |
| Modell színtextúrával, 3000 háromszögre remesh-elve | Image to 3D, `meshy-6-lite`, 2K | 15 |
| Rig | Rigging | 5 |
| Három animáció | Animation, 3 kredit animációnként | 9 |
| **Összesen** | | **35** |

Az API-n a remesh az Image to 3D része (`target_polycount`), külön lépés nem kell. 40 faj így 1400 kredit, újrapróbákkal kb. 1700.

## Melyik modellt válaszd (2. fázis)

A promptok: `docs/art/meshy-prompts-phase2.md`. A modellválasztás ugyanaz, mint a meglévő 27 fajnál,
hogy a stílus egységes maradjon.

| Lépés | Modell | Kredit (docs.meshy.ai/en/api/pricing, 2026-12-05) |
| --- | --- | --- |
| Kép (Text to Image) | GPT Image (`gpt-image-2`), fehér háttérrel, háttéreltávolítás nélkül | 9 |
| Modell (Image to 3D) | Meshy 6 Lite (`meshy-6-lite`), 2K textúra, 3000 háromszög, PBR nélkül | 15 |
| Rig, animáció | mint fent (Quadruped vagy Humanoid) | 5 + 3 animációnként |
| Átszínezés (Retexture) | Meshy 6 (`meshy-6`), 2K | 10 |

Az átszínezés ára nem függ a modelltől, ezért ott az erősebb Meshy 6 a kiindulás. Ha a fehér tigris
próbáján a stílusa elüt a többitől, a Meshy 6 Lite a tartalék.

## Átszínezés (Retexture): színváltozat és alfaj

A színváltozat és a legtöbb alfaj ugyanaz a háló új textúrával. A játék a kész, animált modellen csak a
textúrát cseréli, ezért rig és animáció nem kell hozzá.

**Miért működik:** a rig előtti modell (`model-trial/<id>/model.glb`) és a rigelt modell (`rigged.glb`)
UV-térképe azonos. A kész, animált modellben a csúcsok kicsit szét vannak bontva, de a UV-pontok
ugyanazok (a tigrisen mérve 2026-12-05: 3632 és 3638 csúcs, mindkettőben 2855 különböző UV-pont).

1. **Mit színezz át:** a **rig előtti** modellt, vagyis az Image to 3D eredményét. A webes felületen ez
   a faj első, rig nélküli modellje; az API-n a `model-trial/<id>/model.glb`, feltöltve (`model_url`). A
   feladat azonosítója (`input_task_id`) nem jó: a Meshy néhány nap után törli a feladat fájljait
   (`expires_at`), utána 404-et ad (2026-12-09-én az összes korábbi feladat így járt).
2. **Retexture:** a promptos fájl `<alap> → <új id>` sorához tartozó prompt a stílusleírás
   (`text_style_prompt`). **Az eredeti UV megtartása kötelezően bekapcsolva** (webes felületen „Keep
   original UV”, API-n `enable_original_uv: true`): enélkül új UV-térkép készül, és a textúra nem illik a
   játékban lévő modellre. PBR kikapcsolva, 2K.
3. **Letöltés:** csak az alapszín-textúra kell (`base_color`, PNG), fájlnév `<új id>.png`, helye
   `model-trial/<alap id>/`. A modellfájl nem kell.
4. **Ellenőrzés:** a Meshy előnézetén a minta a helyén van (csíkok a testen, nem elcsúszva), és a
   stílus a többi állatéhoz illik.
5. **Feljegyzés:** a felhasznált kredit és a választott modell (Meshy 6 vagy 6 Lite).
6. **Bekötés a játékba:** `pnpm import-texture <alap id> <új id>` 1024 px-es WebP-képet készít belőle a
   `public/textures/` mappába (`tools/models/import-texture.ts`); a gén a `TEXTURES_READY` halmazba
   (`src/data/genes.ts`), az útvonala a `VARIANT_TEXTURES` táblába (`src/render/variants.ts`) kerül.

Elkészült átszínezések:

| Új id | Alap | Modell | Kredit | Dátum |
| --- | --- | --- | --- | --- |
| `tiger_white` | `tiger` | Meshy 6, 2K, eredeti UV | 10 | 2026-12-05 |
| `zebra_golden` | `zebra` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-09 |
| `donkey_white` | `donkey` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-09 |
| `alpaca_black` | `alpaca` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-09 |
| `alpaca_brown` | `alpaca` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-09 |
| `alpaca_white` | `alpaca` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-09 |
| `deer_white` | `deer` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-09 |
| `fox_silver` | `fox` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-09 |
| `fox_cross` | `fox` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-09 |
| `wolf_black` | `wolf` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-09 |
| `raccoon_albino` | `raccoon` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-09 |
| `crocodile_albino` | `crocodile` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-09 |
| `camel_white` | `camel` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-09 |
| `reindeer_white` | `reindeer` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-09 |
| `cheetah_king` | `cheetah` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-09 |
| `bison_white` | `bison` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-09 |
| `leopard_black` | `leopard` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-09 |
| `tiger_golden` | `tiger` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-09 |
| `giraffe_white` | `giraffe` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-09 |
| `panda_brown` | `panda` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-09 |
| `lion_white` | `lion` | kézzel, webes felület, Meshy 6, 2K, eredeti UV (Alex) | webes | 2026-12-08 |
| `zebra_chapman` | `zebra` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `zebra_burchell` | `zebra` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `zebra_crawshay` | `zebra` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `donkey_poitou` | `donkey` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `alpaca_suri` | `alpaca` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `deer_scottish` | `deer` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `wolf_arctic` | `wolf` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `wolf_mexican` | `wolf` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `boar_piglet` | `boar` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `red_panda_chinese` | `red_panda` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `reindeer_woodland` | `reindeer` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `cheetah_asiatic` | `cheetah` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `bison_wood` | `bison` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `brown_bear_grizzly` | `brown_bear` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `brown_bear_syrian` | `brown_bear` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `leopard_amur` | `leopard` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `leopard_persian` | `leopard` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `tiger_sumatran` | `tiger` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `tiger_amur` | `tiger` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `tiger_malayan` | `tiger` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `asian_elephant_sumatran` | `asian_elephant` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `giraffe_rothschild` | `giraffe` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `giraffe_masai` | `giraffe` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `lion_asiatic` | `lion` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `lion_barbary` | `lion` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `zonkey` | `donkey` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `liger` | `lion` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `tigon` | `tiger` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `grolar_bear` | `brown_bear` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `asian_elephant_white` | `asian_elephant` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `hippo_pink` | `hippo` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `capybara_albino` | `capybara` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `goat_black` | `goat` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |
| `fox_arctic` | `fox` | Meshy 6, 2K, eredeti UV, API (`model_url`) | 10 | 2026-12-13 |

A 2026-12-13-i sorok még nincsenek a játékban: a stílusukat (4. lépés) a bekötéskor kell ellenőrizni.

## A flamingó

A forrása `model-trial/flamingo/web.glb`, a `pnpm import-model flamingo` a `tools/models/flamingo.ts` szabályai szerint alakítja:

- a nyak és a fej csontja a négylábúakéval egyező nevet kap, így a fejét is tudja fordítani (`limbBones`, `src/render/limbs.ts`);
- a kezdőpontja a talpáról a fele magasságába kerül, mint a többi modellnél;
- a `Walking` a járása, a `Short_Breathe_and_Look_Around` az állása. Az evése (`peck`) a `Male_Bend_Over_Pick_Up` elejéből készül:
  lehajol, háromszor csippent és feláll. A lehajlás mélyebb része nem jó, ott a teste kettéhajlik.

A pingvinnél ugyanez az út járható.

## Fajonkénti mozgás (2026-12-13)

A négylábúak eddig mind a kutya klipjeit kapták (`dog_walk`, `dog_dog_squat`, `dog_eat`). A `pnpm meshy reanimate <id> <csomag>` újrarigeli a faj rig előtti modelljét (`model-trial/<id>/model.glb`), és a csomag klipjeivel animálja (`CLIP_SETS`, `tools/meshy/meshy.ts`). Az eredmény `model-trial/<id>/<id>-<csomag>.glb`, a játékba a `CLIP_SETS` (`src/render/models.ts`) köti be: minden `MODELS` sor `clipSet` mezője a csomagot nevezi meg. A `pnpm import-model` a `<id>-<csomag>.glb` fájlt olvassa (`modelSourceName`, `tools/models/source.ts`). Az új járásklipek 1,2–1,6 mp hosszúak a kutya 0,67 mp-es klipje helyett, és lassabban rakják a lábat, ezért a játék csomagonként gyorsabban játssza le őket (`WALK_CLIP_RATE`, `src/render/models.ts`). A szorzót a `tools/models/stroke.ts` méri: a láb hátrafelé mozgásának sebességét veti össze a `walkSpeed` értékkel.

| Faj | Csomag | Klipek (járás, állás, evés) | Kredit |
| --- | --- | --- | --- |
| `tiger`, `leopard`, `cheetah` | `cat` | `leopard_walk_fight_forward`, `leopard_idle`, `dog_eat` | 14 fajonként |
| `zebra`, `donkey` | `horse` | `horse_Walk`, `horse_Idle`, `fawn_idle01` | 14 fajonként |
| `deer`, `reindeer` | `deer` | `deer_walk`, `deer_idle`, `fawn_idle01` | 14 fajonként |
| `bison` | `cattle` | `cattle_Fwalk`, `cattle_idle`, `fawn_idle01` | 14 |
| `wolf`, `hyena`, `fox` | `wolf` | `wolf_walk_fight_forward`, `wolf_idle`, `dog_eat` | 14 fajonként |

Ezeknél a `model-trial` modellje ugyanaz a háló, mint a játékbeli (a csúcsszámok egyeznek). Az oroszlánnál nem: a játékbeli a kézzel készült modell (`lion-manual`), ezért a `lion-cat.glb` nem használható, az oroszlán mozgását Alex a webes felületen készíti el.

## Szkriptből

`pnpm meshy run <id>` ugyanezt a sort futtatja az API-n, `pnpm meshy retexture <új id>` pedig az átszínezést a promptfájl `<alap> → <új id>` sorából, a kulcsot a gitignore-olt `tools/meshy/.env` fájlból olvassa (`MESHY_API_KEY=...`). Az állatokat, a sablont és a tartást ebből a dokumentumból veszi, ezért itt kell átírni őket. Részletek: `tools/meshy/meshy.ts` fejléce.

## Sorrend

Az 1. kör a próba: öt különböző testalkat. A 2. kör a mostani 6 faj, a 3. kör a többi. A 2. és 3. kör csak akkor indul, ha az 1. kör modelljei a játékban beváltak (stílus, animáció, fps).

## A. Négylábúak (rig: Quadruped), 39 faj és két nőstény

`{TARTÁS}` = `standing on all four legs in a neutral pose`

| # | Kör | Állat | id | Alany | Élőhely (javaslat) | Eledel | Megjegyzés | Állapot |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | oroszlán | `lion` | lion with a big fluffy mane | szavanna | meat | átlagos négylábú | a játékban |
| 2 | 1 | zsiráf | `giraffe` | giraffe with a long neck and brown patches | szavanna | grass | hosszú nyak, a rig próbája | a játékban |
| 3 | 1 | elefánt | `elephant` | African elephant with big ears and short tusks | szavanna | grass | nehéz test, ormány | a játékban |
| 4 | 1 | krokodil | `crocodile` | crocodile with a long tail | mocsár | meat | alacsony test, rövid lábak | a játékban |
| 5 | 2 | zebra | `zebra` | zebra with black and white stripes | szavanna | grass | most is a játékban | a játékban |
| 6 | 2 | szamár | `donkey` | grey donkey with long ears | rét | grass | most is a játékban | a játékban |
| 7 | 2 | alpaka | `alpaca` | fluffy alpaca | sziklás | grass | most is a játékban | a játékban |
| 8 | 2 | szarvas | `deer` | red deer stag with antlers | erdő | grass | most is a játékban | a játékban |
| 9 | 2 | róka | `fox` | red fox with a bushy tail | erdő | meat | most is a játékban | a játékban |
| 10 | 2 | farkas | `wolf` | grey wolf | erdő | meat | most is a játékban | a játékban |
| 11 | 3 | orrszarvú | `rhino` | rhinoceros with two horns | szavanna | grass |  | a játékban (API, 2026-12-09: rig 5 + animáció 9 kredit (a régi modellre új rig); klipek dog_walk, dog_dog_squat, dog_eat) |
| 12 | 3 | víziló | `hippo` | hippopotamus | mocsár | grass |  | a játékban |
| 13 | 3 | gepárd | `cheetah` | cheetah with black spots | szavanna | meat |  | a játékban |
| 14 | 3 | tigris | `tiger` | orange tiger with black stripes | dzsungel | meat |  | a játékban |
| 15 | 3 | barnamedve | `brown_bear` | brown bear | erdő | fish |  | a játékban |
| 16 | 3 | jegesmedve | `polar_bear` | white polar bear | sarki | fish |  | a játékban |
| 17 | 3 | óriáspanda | `panda` | giant panda | erdő | grass |  | a játékban |
| 18 | 3 | teve | `camel` | dromedary camel with one hump | sivatag | grass |  | a játékban |
| 19 | 3 | kecske | `goat` | mountain goat with curved horns | sziklás | grass |  | a játékban |
| 20 | 3 | hópárduc | `snow_leopard` | snow leopard with a long thick tail | sziklás | meat |  | a játékban |
| 21 | 3 | mosómedve | `raccoon` | raccoon with a striped tail | erdő | fruit |  | a játékban |
| 22 | 3 | vörös panda | `red_panda` | red panda with a striped tail | erdő | fruit |  | a játékban |
| 23 | 3 | vízidisznó | `capybara` | capybara | mocsár | grass |  | a játékban |
| 24 | 3 | óriásteknős | `tortoise` | giant tortoise with a domed shell | rét | grass | páncél, rövid lábak | a játékban (API, 2026-12-09: modell 15 + rig 5 + animáció 9 = 29 kredit; klipek dog_walk, dog_dog_squat, dog_eat) |
| 25 | 3 | vaddisznó | `boar` | wild boar with small tusks | erdő | grain |  | a játékban |
| 26 | 3 | indiai orrszarvú | `indian_rhino` | Indian rhinoceros with a single horn and armor-like skin folds | mocsár | grass | az orrszarvú párja, egy szarv | a játékban |
| 27 | 3 | ázsiai elefánt | `asian_elephant` | Asian elephant with small ears | dzsungel | grass | az elefánt párja, kis fül | a játékban |
| 28 | 3 | kétpúpú teve | `bactrian_camel` | Bactrian camel with two humps and shaggy fur | sivatag | grass | a teve párja, két púp | a játékban |
| 29 | 3 | okapi | `okapi` | okapi with striped legs | dzsungel | fruit | a zsiráf rokona | a játékban |
| 30 | 3 | leopárd | `leopard` | leopard with rosette spots | dzsungel | meat |  | a játékban (API, 2026-12-09: modell 15 + rig 5 + animáció 9 = 29 kredit; klipek dog_walk, dog_dog_squat, dog_eat) |
| 31 | 3 | hiéna | `hyena` | spotted hyena | szavanna | meat |  | a játékban (API, 2026-12-09: modell 15 + rig 5 + animáció 9 = 29 kredit; klipek dog_walk, dog_dog_squat, dog_eat) |
| 32 | 3 | rénszarvas | `reindeer` | reindeer with large antlers | sarki | grass |  | a játékban (API, 2026-12-09: modell 15 + rig 5 + animáció 9 = 29 kredit; klipek dog_walk, dog_dog_squat, dog_eat) |
| 33 | 3 | bölény | `bison` | American bison with a shaggy hump | rét | grass |  | a játékban (API, 2026-12-09: modell 15 + rig 5 + animáció 9 = 29 kredit; klipek dog_walk, dog_dog_squat, dog_eat) |
| 34 | 3 | szurikáta | `meerkat` | meerkat | sivatag | meat | kicsi test | a játékban (API, 2026-12-09: modell 15 + rig 5 + animáció 9 = 29 kredit; klipek dog_walk, dog_dog_squat, dog_eat) |
| 41 | 4 | oroszlán (nőstény) | `lion_female` | lioness without a mane | szavanna | meat | a `lion` nősténye |  modell kész, a játékban még nincs (API, 2026-12-13: kép 9 + modell 15 + rig 5 + animáció 9 = 38 kredit; klipek dog_walk, dog_dog_squat, dog_eat) |
| 42 | 4 | gímszarvas (ünő) | `deer_female` | red deer hind, female deer without antlers | erdő | grass | a `deer` nősténye |  modell kész, a játékban még nincs (API, 2026-12-13: kép 9 + modell 15 + rig 5 + animáció 9 = 38 kredit; klipek dog_walk, dog_dog_squat, dog_eat) |
| 43 | 4 | jávorszarvas | `moose` | moose with broad palmate antlers | sarki | grass |  | a játékban (API, 2026-12-13: kép 9 + modell 15 + rig 5 + animáció 9 = 38 kredit; klipek dog_walk, dog_dog_squat, dog_eat) |
| 44 | 4 | arab bejza | `oryx` | Arabian oryx, white with long straight horns | sivatag | grass |  | a játékban (API, 2026-12-13: kép 9 + modell 15 + rig 5 + újrarig 5 + animáció 9 = 43 kredit, az első rig csontvázát a Meshy nem ismerte fel; klipek dog_walk, dog_dog_squat, dog_eat) |
| 45 | 4 | alpesi kőszáli kecske | `ibex` | Alpine ibex with long curved ridged horns | sziklás | grass |  | a játékban (API, 2026-12-13: kép 9 + modell 15 + rig 5 + animáció 9 = 38 kredit; klipek dog_walk, dog_dog_squat, dog_eat) |
| 46 | 4 | törpe víziló | `pygmy_hippo` | pygmy hippopotamus, small and round with dark glossy skin | mocsár | grass |  | a játékban (API, 2026-12-13: kép 9 + modell 15 + rig 5 + animáció 9 = 38 kredit; klipek dog_walk, dog_dog_squat, dog_eat) |
| 47 | 4 | tapír | `tapir` | Malayan tapir with a black front, white middle and black legs and a short trunk | dzsungel | fruit |  | a játékban (API, 2026-12-13: kép 9 + modell 15 + rig 5 + animáció 9 = 38 kredit; klipek dog_walk, dog_dog_squat, dog_eat) |

## B. Kétlábúak (rig: Humanoid, kísérlet), 6 faj

`{TARTÁS}` = `standing upright on two legs in a neutral pose, arms or wings held away from the body`

A Meshy humanoid rigje emberre készült. Majomnál jól illhet, madárnál és kengurunál bizonytalan: ezt a pingvin dönti el az 1. körben.

| # | Kör | Állat | id | Alany | Élőhely (javaslat) | Eledel | Megjegyzés | Állapot |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 35 | 1 | pingvin | `penguin` | emperor penguin | sarki | fish | kétlábú próba; a csőre nem ér a földig (lehajolva a modell összegyűrődik): megemelt etetőtálca kell neki, a `Male_Bend_Over_Pick_Up` klip 0,5–0,95 s közti szakaszával | |
| 36 | 3 | csimpánz | `chimpanzee` | chimpanzee | dzsungel | fruit | emberszerű, várhatóan jó | |
| 37 | 3 | gorilla | `gorilla` | silverback gorilla | dzsungel | fruit | emberszerű, várhatóan jó | |
| 38 | 3 | kenguru | `kangaroo` | kangaroo with a long tail | sivatag | grass | ugrál, bizonytalan | |
| 39 | 3 | strucc | `ostrich` | ostrich with long legs | szavanna | grain | madár, bizonytalan | |
| 40 | 3 | flamingó | `flamingo` | pink flamingo | mocsár | fish | madár, a webes felületen készült, emberi klipekkel; a képe nem maradt meg, a portréját a modellből rajzolja a `pnpm import-portraits` | a játékban |

## Nyitott pontok

- **Élőhelyek:** a játékban most rét, erdő és sziklás kifutó van. A szavanna, dzsungel, sarki, sivatag és mocsár javaslat, a phase 2 tervében dől el.
- **Licenc (lezárva, 2026-12-08):** a fizetős csomagban készült modell a miénk, a Meshyt nem kell feltüntetni. Az ingyenes csomagban készült oroszlánt Alex privát licenccel töltötte le újra; a fájl bájtra azonos a játékbelivel, a licenc a Meshy-fiókhoz tartozik, a fájl nem hordozza (`public/models/LICENSES.md`).
