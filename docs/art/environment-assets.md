# Környezeti modellek válogatása (Kenney)

A kifutók díszei, a boltok, a díszek, a táj és a látogatók modelljei. Mind a négy csomag Kenney munkája, CC0 licenccel (a csomagok `License.txt` fájlja szerint). Hivatkozás nem kötelező, de a `public/models/LICENSES.md` minden bekerült fájlnál felsorolja a csomagot.

| Csomag | Verzió | Letöltés | Forrásmappa a gitignore-olt `model-trial/assets/` alatt |
| --- | --- | --- | --- |
| Nature Kit | 2.1 | kenney.nl, `kenney_nature-kit.zip`, 10,5 MB | `nature-kit/Models/GLTF format/` (a `.glb` fájlok) |
| Fantasy Town Kit | 2.0 | kenney.nl, `kenney_fantasy-town-kit_2.0.zip`, 3,9 MB | `fantasy-town-kit/Models/GLB format/` |
| Mini Characters | 2.0 | kenney.nl, `kenney_mini-characters.zip`, 4,0 MB | `mini-characters/Models/GLB format/` |
| Food Kit | 2.0 | kenney.nl, `kenney_food-kit.zip`, 4,6 MB | `food-kit/Models/GLB format/` |

A Fantasy Town Kit és a Mini Characters modelljei egy közös `Textures/colormap.png` színtérképet használnak. A Fantasy Town tárgyak színtérképét a `pnpm import-props` csúcspontszínekbe süti (`bakeColormap`, `tools/models/import-props.ts`): a színtérkép egyszínű és függőleges színátmenetes mezőkből áll, és minden háromszög UV-ja egy mezőn belül marad, így a három csúcs texelének interpolációja visszaadja a textúrát (az itt használt fájlokon legfeljebb 1/255 eltérés). A Food Kit saját `colormap.png` színtérképe ugyanilyen felépítésű, és ugyanígy sül be, de a színátmenetei egy háromszögön belül kevésbé egyenletesek: az itt használt fájlokon legfeljebb 18/255 eltérés, háromszögenként 15 véletlen ponton mérve (árnyalatnyi, sosem másik szín). Így minden tárgy egy közös, textúra nélküli anyaggal rajzolódik. A Nature Kit modelljei textúra nélküliek, csak anyagszínük van.

## Színek

A Nature Kit lombja és a sziklák teteje türkiz, ami elüt a játék fűzöld talajától és a Meshy állatoktól. Az import ezeket az anyagszíneket a játék zöldjére cseréli (anyagnév vagy színérték szerint), a többi színt meghagyja. A pontos leképezés az import feladata; ellenőrzés: képernyőkép a játékból. A sivatagi kövek kékesszürke `stone` anyaga homokkőszínt kap (`PROP_VARIANTS` a `tools/models/import-props.ts`-ben, `_sand` végű díszfajták).

## Válogatás

A „Szerep” oszlop a játékbeli felhasználás; a „Fájl” a csomag mappájában lévő név, kiterjesztés nélkül.

### Boltok, főépület, bejárat (5. feladat)

| Szerep | Fájl | Csomag |
| --- | --- | --- |
| `feedingStation` (állateledel) | `stall-green` | Fantasy Town |
| `toyBooth` (játékbolt) | `stall-red` | Fantasy Town |
| `friesBooth` (sült krumpli) | `cart-high`, cégérként a tetején nagy `fries` (Food Kit) | Fantasy Town, Food Kit |
| `drinkStand` (italos) | `stall` és `lantern` együtt, cégérként a pulton nagy `soda` (Food Kit) | Fantasy Town, Food Kit |
| `popcornStand` (pattogatott kukoricás) | `stall`, négy `pillar-wood` és `roof-high-point`: pult négy oszlopon, piros gúlatető alatt, cégérként a tető csúcsán nagy `corn` (Food Kit) | Fantasy Town, Food Kit |
| `cafe` (kávézó, 2 × 2) | `wall-wood-doorway-square`, `wall-wood-window-round`, két `roof-point` (kékre színezve), elöl `overhang`, `stall-bench` és `stall-stool`: fa ház kerek ablakokkal, két kék gúlatetővel és terasszal, cégérként az előtetőn nagy `cupcake` (Food Kit) | Fantasy Town, Food Kit |
| `iceCreamCart` (fagylaltos kocsi) | `cart`, `pillar-wood` és `roof-point`: alacsony kocsi türkiz napernyővel, cégérként a napernyő csúcsán nagy `ice-cream` (Food Kit) | Fantasy Town, Food Kit |
| `bakery` (pékség, 2 × 2) | `wall-doorway-square`, `wall-window-small`, két `roof-high-window`, `chimney` és `chimney-top`: kőház, előre lejtő piros tető két tetőablakkal, kéménnyel, cégérként a gerincen nagy `loaf-baguette` (Food Kit) | Fantasy Town, Food Kit |
| `balloonStand` (lufiárus) | `stall`, `poles-horizontal`, `banner-red` és `banner-green`: pult egy piros és egy zöld zászlós állvány előtt | Fantasy Town |
| `pizzeria` (pizzéria, 2 × 2) | `wall-doorway-square-wide`, `wall-window-stone`, két `roof-high-flat`, `chimney` és `lantern`: kőház lapos piros tetővel és a kemence kéményével, cégérként a tetőn nagy `pizza` (Food Kit) | Fantasy Town, Food Kit |
| `cottonCandy` (vattacukros) | `tent_smallOpen` (Nature Kit) és `stall-stool`: kis rózsaszín sátor egy székkel, cégérként mellette nagy `lollypop` (Food Kit), a kamera felé fordítva | Nature Kit, Fantasy Town, Food Kit |
| `toyStore` (játékáruház, 2 × 2) | `wall-wood-doorway-square-wide`, `wall-wood-window-small`, két `roof-high-point`, az oldalfalon `banner-red` és `banner-green`: fa ház két piros gúlatetővel | Fantasy Town |
| `photoBooth` (fotóstand) | három `poles`, `banner-red`, `roof-flat` és `stall-stool`: három oldalán oszlopos fülke lapos türkiz tetővel, elöl piros függönnyel | Fantasy Town |
| `bookshop` (könyvesbolt, 2 × 2) | `wall-wood-door`, `wall-wood-window-stone`, két `roof-window`, két `lantern`: fa ház, előre lejtő türkiz tető két tetőablakkal, az ajtó mellett lámpák | Fantasy Town |
| `hotDogStand` (hot dogos) | `stall`, négy `pillar-wood`, `roof-gable-top` és két `stall-stool`: pult négy oszlopon, türkiz nyeregtető alatt, előtte két szék, cégérként a gerincen nagy `hot-dog` (Food Kit) | Fantasy Town, Food Kit |
| `safariShop` (szafaribolt, 2 × 2) | `wall-wood-doorway-square-wide-curved`, `wall-wood-detail-diagonal`, két `roof` (zöldre színezve), `fence` és `tent_detailedOpen` (Nature Kit): ferdén merevített fa ház előre lejtő zöld tetővel, oldalt kerítés, elöl sátor | Fantasy Town, Nature Kit |
| `coffeeKiosk` (kávés kioszk) | `wall-wood-window-small`, `wall-wood` és `roof-point`: egycellás kis ház türkiz gúlatetővel, cégérként a tető csúcsán nagy `cup-coffee` (Food Kit) | Fantasy Town, Food Kit |
| `iceCreamParlour` (fagylaltozó, 2 × 2) | `wall-doorway-round`, `wall-window-glass`, két `roof-flat` (palaszürkére színezve), két `overhang`, két `stall-stool`: kőház üvegablakokkal, lapos palaszürke tetővel, elöl előtetőkkel és székekkel, cégérként a tetőn nagy `sundae` (Food Kit) | Fantasy Town, Food Kit |
| Főépület | `wall-wood-door`, `wall-wood-window-shutters`, `roof-gable` darabokból összerakva (két cella, cellánként egy két végén zárt `roof-gable`, ezért a `roof-gable-end` nem kellett) | Fantasy Town |
| A főépület nagyobb lépcsői (10., 25., 40. szint) | falakból, tetőkből, toronysisakokból, boltívből, zászlókból és lámpásokból összerakva, a 40. szinten szökőkúttal és virágokkal (`tools/models/mainBuilding.ts`) | Fantasy Town, Nature Kit |
| Tenyészközpont | `wall-door`, `wall-window-glass`, `roof-high-gable` darabokból összerakva, a főépület elrendezésével (két cella), de kőfallal és magas tetővel, hogy ne tévesszék össze vele; 2 × 2 mezőn áll | Fantasy Town |
| Bejárat | `hedge-large-gate` | Fantasy Town |

Az összerakott modellek darabjai és helyük a `COMPOSITES` táblában vannak (`tools/models/import-props.ts`), a boltok és díszek modellje a `SHOP_PROPS` és `DECOR_PROPS` táblában (`src/render/objectProps.ts`). Az egy mezős boltok a saját mezőjükön, a 2 × 2 boltok a 2 × 2 mezőjükön belül állnak (`props.test.ts`). A 2 × 2 boltok a főépület elrendezését követik (két cella), de mindegyiknek más a fala, a teteje és a díszítése, hogy ne tévesszék össze őket egymással, a főépülettel és a Tenyészközponttal. A Fantasy Town darabjainak egyetlen anyaga van (`colormap`), és a színtérkép csúcspontszínekbe sül, ezért egy darabot csak egészében lehet színezni: az anyag színe szorozza minden csúcs színét, így egy csatornát csak csökkenteni tud. A türkiz tetőből így kék, zöld vagy palaszürke lesz (`roofTint`, a `PALETTE` `roofBlue`, `roofGreen` és `roofSlate` színe felé; a `roofBlue` kékjét a türkiz nem éri el, ezért kicsit fakóbb), sárga vagy narancs nem. A kávézó kék, a szafaribolt zöld, a fagylaltozó palaszürke tetőt kap. A könyvesbolt türkiz marad: a tetőablakos `roof-window` faszínű részei kék vagy palaszürke színezéssel bordóvá válnának, a zöld pedig már a szafaribolté. A boltokat ezen túl a darabok választása különbözteti meg. Tizenegy boltnak van cégére, egy felnagyított Food Kit étel (a tetőn, az előtetőn vagy a bolt mellett), hogy messziről is látszódjon, mit árulnak: a sült krumplisnak, az italosnak, a pattogatott kukoricásnak, a kávézónak, a fagylaltos kocsinak, a pékségnek, a pizzériának, a vattacukrosnak, a hot dogosnak, a kávés kioszknak és a fagylaltozónak. A darabot a `Part` `scale` mezője nagyítja. Kilenc bolt cégér nélkül marad: az etetőállomás, a játékbolt, az étterem, az ajándékbolt, a lufiárus, a játékáruház, a fotóstand, a könyvesbolt és a szafaribolt. Az étterem ételt árul, de cégére nincs.

### Díszek (5. feladat)

| Szerep | Fájl | Csomag |
| --- | --- | --- |
| `rock` | `rock_largeA` | Nature Kit |
| `bush` | `plant_bushLarge` | Nature Kit |
| `tree` | `tree_oak` | Nature Kit |
| `bench` | `stall-bench` | Fantasy Town |
| Új dísz: szökőkút | `fountain-round` | Fantasy Town |
| Új dísz: lámpa | `lantern` | Fantasy Town |
| Új dísz: virágágyás | `flower_yellowB`, `flower_redA` | Nature Kit |
| `hedge` (sövény) | `hedge-large` | Fantasy Town |
| `hedgeGate` (sövénykapu) | `hedge-large-gate` | Fantasy Town |
| `purpleFlowers` (lila virágágyás) | `flower_purpleA`, `flower_purpleC` | Nature Kit |
| `yellowFlowers` (sárga virágágyás) | `flower_yellowA`, `flower_yellowC` | Nature Kit |
| `pottedPlant` (cserepes növény) | `pot_large`, `plant_bushLarge`, `flower_redA`, `flower_yellowA` | Nature Kit |
| `pumpkinPatch` (tökágyás) | `crops_dirtDoubleRow` | Nature Kit |
| `mushroomRing` (gombakör) | `mushroom_red`, `mushroom_tanTall`, `mushroom_redTall`, `mushroom_tan`, `grass_leafs` | Nature Kit |
| `logPile` (farönkrakás) | `log_stackLarge`, `mushroom_tanGroup` | Nature Kit |
| `stump` (öreg fatönk) | `stump_roundDetailed`, `mushroom_redGroup`, `grass_leafs` | Nature Kit |
| `palm` (pálma) | `tree_palmDetailedTall`, `plant_flatShort` | Nature Kit |
| `palmGrove` (pálmaliget) | `tree_palmDetailedTall`, `tree_palmBend`, `tree_palmDetailedShort`, `plant_bushLarge`, `rock_tallH`, `plant_flatTall` | Nature Kit |
| `cactusGarden` (kaktuszkert) | `platform_beach`, `cactus_tall`, `cactus_short`, `stone_tallF`, `stone_smallFlatA`, `flower_redB` | Nature Kit |
| `sandstone` (homokkő szikla) | `stone_tallA`, `stone_tallJ`, `stone_tallH`, `stone_smallFlatA`, `grass_large` | Nature Kit |
| `tent` (sátor) | `tent_detailedOpen`, `log`, `pot_small`, `sign` | Nature Kit |
| `campfire` (tábortűz) | `campfire_stones`, `campfire_logs`, `plant_flatTall` | Nature Kit |
| `canoes` (kenuk) | `log`, `canoe`, `canoe_paddle` | Nature Kit |
| `autumnTree` (őszi fa) | `tree_detailed_fall` | Nature Kit |
| `snowyPine` (havas fenyő) | `tree_pineRoundA`, `stone_smallFlatA` | Nature Kit |
| `snowyGrove` (havas fenyves) | `tree_pineTallC_detailed`, `tree_pineRoundA`, `tree_pineRoundC`, `stone_smallFlatA` | Nature Kit |
| `obelisk` (obeliszk) | `statue_block`, `statue_obelisk`, `plant_bushLarge` | Nature Kit |
| `ruins` (romos oszlopsor) | `platform_stone`, `statue_column`, `statue_columnDamaged`, `statue_block`, `stone_smallFlatA`, `stone_largeA`, `plant_bushLarge`, `grass_large` | Nature Kit |
| `windmill` (szélmalom) | `wall-rounded`, `roof-high-point`, `windmill`, `fence`, `crops_wheatStageB`, `plant_bushLarge` | Fantasy Town, Nature Kit |
| `watermill` (vízimalom) | `roof-high-gable`, `fountain-center`, `watermill`, `wall-door`, `wall-window-shutters`, `wall`, `lily_large`, `plant_bushLarge`, `plant_flatTall`, `log_stack` | Fantasy Town, Nature Kit |
| `pine` (fenyő) | `tree_pineRoundA` | Nature Kit |

A témák szerinti díszek összerakása a `DECOR_COMPOSITES` táblában van (`tools/models/decorProps.ts`). A csomagban nincs havas fa: ugyanaz a fenyő fehéren, kicsit feljebb tolva ül a zöldön, így minden ág teteje fehér, alatta zöld perem marad. A láng egy narancsra és sárgára színezett levélcsomó. A csomag `windmill` és `watermill` fájlja csak a vitorla és a kerék, a torony és a ház falakból és tetőből készült.

### Szülinapi torta

A `birthday-cake` (`COMPOSITES`, `tools/models/import-props.ts`) a Food Kit `cake-birthday` darabja a Nature Kit lapított `statue_block` talapzatán. Az év számát a játék rajzolja a talapzat két látható oldalára (`src/render/BirthdayPlate.tsx`).

### Ünnepi díszek

Az összeállításuk a `HOLIDAY_COMPOSITES` táblában van (`tools/models/holidayProps.ts`). A Nature Kit és a Food Kit darabjai mellett saját, egyszerű formákból állnak (golyó, tojás, szív, szellem, csillag és társaik, `tools/models/shapes.ts`), mert ilyen fájl nincs a csomagokban. A `garland-<ünnep>` füzér a bejárati úton áll az ünnep alatt.

### Évszakok színei

A tavasz, a nyár, az ősz és a tél ugyanazokat a modelleket használja, csak a színük más (`SEASON_LOOKS`, `src/render/season.ts`): a lomb és a fű árnyalata, télen fehér a felfelé néző lapokon.

### Étel az etetőtálcán

A tálcán lévő hús, hal és gyümölcs a Food Kit változatlan darabja (`COMPOSITES`, `tools/models/import-props.ts`): `meat-raw`, `meat-ribs`, `fish`, `apple`, `orange` és `banana`, a játékban `food-<név>` néven. A tálca, a széna- és a gabonahalom kódból készül (`src/render/FoodPiles.tsx`), színük a `PALETTE` `wood`, `hay` és `grain` értéke.

A kifutók berendezése (`src/render/equipment.ts`) három összerakott darab a Fantasy Town és a Nature Kit elemeiből (`COMPOSITES`): `animal-pool` (kerek medence kövekkel és tavirózsával), `climbing-frame` (egy alacsony és egy magas fadobogó rönkökkel) és `animal-shelter` (zöld nyeregtető négy karcsú oszlopon, a nyitott oldala a kamera felé néz, és egy zebra is alá fér). Képük a panelhez: `public/equipment`, `pnpm import-portraits decor`.

### Kifutótípusok díszei (4. feladat)

| Kifutó | Fájlok (Nature Kit) |
| --- | --- |
| Rét (`meadow`) | `flower_purpleA`, `flower_yellowA`, `plant_bush`, `stump_oldTall` |
| Szavanna (`savanna`) | `tree_plateau`, `crops_wheatStageB`, `grass`, `rock_tallF` |
| Sziklás (`rocky`) | `rock_tallC`, `rock_tallG`, `rock_tallI`, `plant_bushSmall` |
| Erdő (`forest`) | `tree_pineTallA`, `tree_default_dark`, `stump_oldTall`, `mushroom_redGroup`, `mushroom_redTall` |
| Mocsár (`swamp`) | `lily_large`, `plant_flatTall`, `tree_thin_dark`, `crops_bambooStageB`; víz: saját felület |
| Sivatag (`desert`) | `cactus_tall`, `cactus_short`, `stone_tallG`, `stone_tallF` (homokkőre színezve) |
| Dzsungel (`jungle`) | `tree_palmDetailedTall`, `plant_bushLargeTriangle`, `crops_bambooStageB`, `flower_redA` |
| Sarki (`arctic`) | `stone_tallC`, `stone_tallI`, `stone_tallE`; víz: saját felület |

A díszek a kifutó külső sávjában állnak, ahová állat nem lép, ezért a talpuk sugara korlátos (`PROP_MAX_RADIUS`, `src/render/habitatProps.ts`). Ezért magas, keskeny modellek: egy széles, lapos szikla ekkora talppal csak kavics lenne. A sarki kifutó `stone_tall*` köveket kap, mert ezeken nincs a `rock_*` modellek zöld (`grass`) teteje.

### Táj a pálya körül (5. feladat, sűrű erdő: 8b)

`tree_default`, `tree_oak_dark`, `tree_pineRoundA`, `plant_bushDetailed`, `rock_largeC` (Nature Kit, `SCENERY_PROPS` a `src/render/sceneryLayout.ts`-ben). Ezek sűrű gyűrűt adnak a rács körül, a rács szélétől `SCENERY_OUTER` távolságig: ez az erdő széle.

Mögöttük az erdő lombja saját geometria, nem Kenney modell: négyzetes darabokra osztott példányosított hálók, hogy a képen kívüli darabok kimaradjanak a rajzolásból (`forestLayout`, `forestChunks`, `src/render/forestLayout.ts`; geometria: `crownGeometry`, `src/render/forestGeometry.ts`). Egy korona egy alacsony poligonszámú, lapos árnyalású ikozaéder, az alsó öt lapja nélkül 15 háromszög. Színe a `PALETTE` néhány zöldje (`canopyDeep`, `leafDark`, `leaf`, `bush`), alul kissé sötétebb. A koronák között a talaj látszik, amelynek színe attól függ, milyen mélyen van az erdőben (`forestDepth`, `groundShade`): az erdő szélétől (a gyűrű felőli oldalon és az út, a parkoló melletti sáv mögött) az első `MEADOW_DEPTH` egységen a rét színe, utána világos erdőzöld (`forestEdge`), és csak legalább `FLOOR_DEPTH` egységgel beljebb lesz a sötét erdőtalaj (`forestFloor`), ahol a koronák már sűrűn takarják. Így a szélen nincs sötét csík, a mélyben megmarad a mélység érzete. A lomb belső széle ritkább és alacsonyabb, kifelé sűrűsödik és emelkedik, így nem fal. Ugyanaz a nézetszabály vonatkozik rá, mint a fákra (`hidesZoo`): a kamera felőli oldalon semmi nem takarja a pályát.

Az erdő minden nézetet kitölt, amit a kamera enged (legkisebb zoom, a pásztázás minden határa, 4:3 és 21:9 közötti képarány). A szükséges kiterjedést (`VIEW_REACH`, `src/render/viewReach.ts`) a kamera állandóiból számolja a kód, a teszt (`viewReach.test.ts`) ellenőrzi. A köd csak a legtávolabbi látható erdőt halványítja kicsit (`FAR_HAZE`, `src/render/fog.ts`). A korábbi dombok kimaradtak: a sűrű erdőben kopasz foltnak hatottak volna, és helyet vettek el a fáktól.

Bejárati út és parkoló (saját geometria, csak megjelenítés, a játéklogikában és a mentésben nincs nyomuk; `src/render/entranceLayout.ts`, `entranceGeometry.ts`, `EntranceRoad.tsx`). A világosszürke betonút (`PALETTE.concrete`) a bejárat előtti macskaköves szakasz végétől, a kötény alsó szélétől egyenesen kifut a látható rész széléig (`FOREST_HALF`). Valamivel szélesebb a macskaköves szakasznál, olyan magas, mint az ösvény, a két szélén vékony szegély fut (`roadCurb`). Az út bal oldalán van a parkoló, a 25. szinttől lejjebb, mert a nagyobb főépület átér az út fölött (`YARDS`): ugyanaz a beton, két sor felfestett állás (`parkingLine`) között egy sáv, 4,4 × 3 egység. Az állások egy részén egyszerű, dobozokból épített autók állnak, néhány színben, példányosítva (két rajzolás: fényezés, illetve ablakok és kerekek). Egyik sem takarja a pályát (`hidesZoo`, valódi magasságukkal).

Az erdő szélét az út és a parkoló mentén is egész fák adják: a tisztás körüli sávban (`EDGE_BAND`) Kenney fák, bokrok és sziklák állnak egy sűrű sorban, réti zöld szegélyen. A lomb koronái ezen a sávon túl kezdődnek, a saját sugarukkal is, és a tisztás közelében csak a teljes lomb része állhat, magányos korona nem. A pályára vonatkozó nézetszabály a parkolóra és az út bejárat közeli szakaszára is érvényes (`hidesClearing`; az út addig, ameddig a kezdő nézet mutatja, `ROAD_KEPT_IN_VIEW`): a kamera felőli oldalukon fa helyett bokor vagy szikla áll (vagy semmi), a túlsó oldalukon fák is állhatnak, és a lomb koronái sem takarják őket: előttük alacsonyabbra lépnek le.

### Látogatók (6. feladat)

`character-female-a`, `character-female-c`, `character-male-b`, `character-male-e` (Mini Characters). Mindegyikben van csontváz és `idle`, `walk` klip (kb. 230 és 260 KiB között fájlonként). A csontvázas animáció belefért és megépült, a következő bekezdés írja le.

A játékban `visitor-<név>` néven állnak (`VISITOR_PROPS`, `src/render/props.ts`). Az import (`bakePose`, `tools/models/import-props.ts`) az `idle` klip első kockájába pózolja őket (a `static` klip a kötési póz, vízszintesen kitartott karokkal, azaz T-póz; az `idle` első kockájában a karok 45 fokkal lejjebb vannak). A csontváz helyett minden csúcs megkapja a csuklója indexét (mind a négy fájlon minden csúcs pontosan egy csuklóhoz tartozik), a csukló node-ok és a `walk`, `idle` klip megmarad, a többi klip törlődik. A játék betöltéskor mintavételezi a két klipet csuklómátrixokká, egy kis float textúrába csomagolja, és a látogatók anyaga a csúcsárnyalóban mozgatja velük a figurát (`src/render/visitorAnimation.ts`, `src/render/visitorMaterial.ts`). A színtérkép ugyanúgy csúcspontszínekbe sül, mint a Fantasy Town tárgyaknál (a négy fájlon legfeljebb 1,3/255 eltérés, háromszögenként 15 véletlen ponton mérve). Fájlonként 62 és 81 KiB között.

## Kimaradt

- A Nature Kit izometrikus és oldalnézeti PNG-i: a játék 3D.
- A Mini Characters fantasy és sci-fi alakjai (lovag, robot, zombi, idegen, katona, rabló): nem illenek egy állatkert látogatói közé.
- A Fantasy Town lépcsőelemei, és azok a fal- és tetőelemek, amelyeket egyik összerakott modell sem használ.
