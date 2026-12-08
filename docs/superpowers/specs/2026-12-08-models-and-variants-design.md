# A hiányzó fajok és a színváltozatok modelljei

## Miért

Alex a 10. szinten jár. A tenyésztés génrendszere kész, de a 21 színváltozat-génből csak a fehér tigris
játszik, mert csak annak van textúrája (`TEXTURES_READY`, `src/data/genes.ts`). Hét faj pedig a
modelljére vár (`PENDING_MODELS`, `src/data/models.ts`), ezért nem vásárolható. Alex döntése
(2026-12-08): ebben a körben **minden tervezett faj legyen élő, és minden színváltozat**, így a génteszt
és a tervezett tenyésztés mindenhol működik. Az új fajok (a 19-es lista) ráérnek utána.

## Célok

- A 7 modellre váró faj játékba kerül: óriásteknős (`tortoise`), szurikáta (`meerkat`), bölény
  (`bison`), rénszarvas (`reindeer`), hiéna (`hyena`), leopárd (`leopard`), orrszarvú (`rhino`).
  A `PENDING_MODELS` üres lesz.
- A 20 hiányzó színváltozat-gén textúrát kap és élővé válik (`TEXTURES_READY` mind a 21 gént
  tartalmazza):

  | Gén | Átszínezés (promptfájl sora) |
  | --- | --- |
  | `goldenZebra` | `zebra → zebra_golden` |
  | `whiteDonkey` | `donkey → donkey_white` |
  | `blackAlpaca`, `brownAlpaca`, `whiteAlpaca` | `alpaca → alpaca_black`, `alpaca_brown`, `alpaca_white` |
  | `whiteDeer` | `deer → deer_white` |
  | `silverFox`, `crossFox` | `fox → fox_silver`, `fox_cross` |
  | `blackWolf` | `wolf → wolf_black` |
  | `albinoRaccoon` | `raccoon → raccoon_albino` |
  | `albinoCrocodile` | `crocodile → crocodile_albino` |
  | `whiteCamel` | `camel → camel_white` |
  | `whiteReindeer` | `reindeer → reindeer_white` |
  | `kingCheetah` | `cheetah → cheetah_king` |
  | `whiteBison` | `bison → bison_white` |
  | `blackPanther` | `leopard → leopard_black` |
  | `goldenTiger` | `tiger → tiger_golden` |
  | `whiteGiraffe` | `giraffe → giraffe_white` |
  | `brownPanda` | `panda → panda_brown` |
  | `whiteLion` | `lion → lion_white` |

- Minden kész modell és textúra a játékban látszik és megfelel a többi állat stílusának.
- Az egyensúly tesztjei zöldek maradnak: az XP-tábla újrakalibrálva, a küszöbök változatlanok.

## Nem cél

- A 19 új faj (kétlábúak és négylábúak), a nemek közti különbség (nőstény oroszlán, szarvas, gorilla)
  és a földrajzi alfajok (Chapman-zebra, amuri tigris stb.): ezek a promptfájlban maradnak egy későbbi
  körre. A földrajzi alfajok a tenyésztési spec szerint most még nem is szerezhetők meg.
- A #17 kifutótípusonkénti réstesztje: a 7 faj két rést kitölt (hiéna a szavannán, bölény a réten), a
  többihez új fajok kellenek.
- Új renderelési technika: a színváltozat a meglévő úton rajzolódik (`VARIANT_TEXTURES`,
  `src/render/variants.ts`).

## Anti-célok

- Stílusában kilógó állat vagy textúra kerül a játékba, mert „kész lett”: amit Alex nem látott, az nem
  kerül be.
- Kredit elfolyik újrapróbákra mérés nélkül: minden lépés költsége feljegyezve, a keret 550 kredit.
- A laptop teljesítménye a 48 fps-es kapu alá esik a 197 állatos 30. szintű parkon (a 298 állatos teli
  park Alex 2026-12-08-i döntése szerint kivétel).

## Megközelítések

1. **Mindent az API-n, szkriptből (választott).** `pnpm meshy run <id>` a 3D-modellt, a rigot és a
   három animációt (járás, állás, evés: a Meshy `ACTIONS` klipjei, `tools/meshy/meshy.ts`) készíti,
   `pnpm meshy retexture <új id>` az átszínezést. Kb. 385 kredit (6 × (15 modell + 5 rig + 9 animáció),
   az orrszarvúnak új rig és animáció 14, 19 × 10 átszínezés az API-n; a fehér oroszlán kézzel készült).
   Megismételhető, Alexnek csak a fehér oroszlánnál kellett kattintania (lásd lent).
2. **Modell az API-n, rig és animáció kézzel a webes felületen.** Kb. 290 kredit, de hat fajnál Alex
   kézi munkája, és nem ismételhető szkriptből. Elvetve, mert a megtakarítás csak 3–4 fajra lenne elég.

Alex az 1.-et választotta, a keret 550 kredit (2026-12-08), ebben a tartalék már benne van.

## Amit Alex eldöntött

- Sorrend: előbb a 7 faj modellje (a rénszarvas, a bölény és a leopárd színváltozata a saját modelljük
  átszínezése), utána a 20 átszínezés.
- Minden kész modellről és textúráról kép készül a játékból, és Alex látja, mielőtt bekötésre kerül.
- A modellválasztás a 2. fázisé (`docs/art/animal-models.md`, „Melyik modellt válaszd”): kép
  `gpt-image-2` fehér háttérrel (ez a hét fajnál már kész és ki van fizetve), modell `meshy-6-lite` 2K,
  3000 háromszög; átszínezés `meshy-6` 2K, eredeti UV-val.

## Ami a mostani állapotból következik

- A hat fajnál (az orrszarvún kívül) a `model-trial/<id>/state.json` a modell lépést „web-app” jelzéssel,
  0 kredittel jegyzi, ezért a `run` átugraná. Ezt a bejegyzést törölni kell, és a már kifizetett képet
  (`image-text-gpt-white.png`, `candidates.json`) a `pick <id> text-gpt-white` választja ki bemenetnek.
- Az orrszarvú rigje használhatatlan: az animáció lépés HTTP 400-zal állt meg, mert a Meshy nem ismerte
  fel a csontvázat (`model-trial/batch-rest.log`). A `state.json` rig bejegyzését törölni kell, és új rig
  készül (5 kredit), utána az animációk (9). Ha az új rig is elbukik, a builder megáll, és Alex dönt (új
  modell kb. 29 kredit, vagy más út). Alex tapasztalata (2026-12-08): az API-n készült modellt a webes
  felületen sem tudta rigelni, ezért a webes rig itt nem tartalék.
- **A fehér oroszlán kézzel készül (Alex, 2026-12-08).** A játék oroszlánja a webes felületen készült
  (`model-trial/lion-manual/lion.glb`, `SPECIAL.lion` a `tools/models/import.ts`-ben), más hálóval és UV-val,
  mint az API-s `model-trial/lion`. A `pnpm meshy retexture lion_white` az API-s modellt színezné át, és a
  textúra nem illene a játék oroszlánjára. Alex lépései a Meshy webes felületén:
  1. A saját munkaterületén nyissa meg azt az oroszlánmodellt, amelyből a játék oroszlánja készült (a kézzel
     készült, 10K-ra remesh-elt oroszlán), és válassza az átszínezést (Retexture).
  2. Szövegprompt: a `docs/art/meshy-prompts-phase2.md` `lion → lion_white` sora. Modell: Meshy 6, 2K,
     PBR kikapcsolva, **„Keep original UV” bekapcsolva**.
  3. Letöltés: csak az alapszín-textúra (base color, PNG), mentve ide: `model-trial/lion/lion_white.png`.
  4. Bekötés (a builder dolga): `pnpm import-texture lion lion_white`, majd a játékban ellenőrizve, hogy a
     textúra a helyén ül.
  **Elkészült (Alex, 2026-12-08):** a fehér, és ráadásként az ázsiai és a berber oroszlán is (a két földrajzi
  alfaj későbbi körre, most nem kerül játékba). Alex teljes GLB-t töltött le; a forrásuk
  `model-trial/lion/lion_white.glb`, `lion_asiatic.glb`, `lion_barbary.glb`, az alapszín-textúra kivéve
  `model-trial/lion/<id>.png` néven (4096 px). Mindhárom pontosan a játék oroszlánjának 2743 UV-pontját
  használja (mérve a `model-trial/lion-manual/lion.glb`-hez, 2026-12-09), tehát a textúra ráillik.
- **Licenc:** Alex az eredeti oroszlánt (`model-trial/lion-manual/lion.glb`, bájtra azonos) privát licenccel
  töltötte le újra (2026-12-08), így a `docs/art/animal-models.md` CC BY 4.0-s nyitott pontja lezárható.
- A génteszt helye a centrumban (`GENE_TEST_LEVEL`, `src/data/centre.ts`) a legkorábbi élő génes faj
  nyitó szintjéhez igazodik, legalább a centrum szintjéhez. Most a tigris miatt 29, a zebra génjével 13
  lesz. Ez a kód szándéka; az ezt rögzítő teszt (`src/data/unlocks.test.ts`) az új értékre íródik át. A
  30000 érmés ára marad (a builder döntése); ha emiatt egyensúlyi küszöb bukik, a builder megáll, és Alex dönt.
- A bekötés a meglévő eszközökkel: `pnpm import-model <id>` (modell, portré, méretek a `MODELS` sorához),
  `pnpm import-texture <alap> <új id>` (1024 px JPEG a `public/textures/` mappába), a gén a
  `TEXTURES_READY`, az útvonal a `VARIANT_TEXTURES` táblába.
- A színváltozatok élővé válása az egyensúlyt mozgatja (dupla vonzerő, géntesztek, eladási ár): utána
  `pnpm simulate --calibrate`, és a balance tesztek zöldek a mostani küszöbökkel. A csak modelles futás
  24 perces tűrése (Alex, 2026-12-08: „amíg a hiányzó modellek meg nem jönnek”) a 7 faj után visszamegy
  egy munkamenetre (12 perc), ha a teszt így zöld; ha nem, Alex dönt.
- A 30. szintű parkon (`pnpm stress-save --level 30`) a 48 fps-es kaput újra kell mérni, mert új modellek
  kerülnek bele. A mérés külön Chrome-ablakot nyit, indítás előtt Alex OK-ja kell. Ha a kapu nem tart, a
  builder megáll, és Alex dönt (a teljesítményjavítás a tabletes kör, nem ez a projekt).

## A builderre bízva

- A feladatok határai és sorrendje a fenti függőségeken belül.
- Hogyan mutatja meg az eredményt Alexnek (képernyőképek a játékból, egy kép fajonként vagy egy
  összesítő).
- A `MODELS` sorainak méretarányai (a `import-model` mérése alapján, a rokon fajok méretéhez igazítva).
- Mit tesz egy elrontott generálással: egy újrapróba belefér, a második előtt Alexnek kell szólni.
