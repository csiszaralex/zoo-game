# Fajonként változatosabb mozgás (#48)

## Cél és ok

Alex kérése (#48): az állatok mozgása legyen véletlenszerűbb, és fajonként kicsit más (tempó, megállások, csoportos viselkedés), mert most sablonos az állatkert.

Ma minden faj ugyanígy viselkedik (`src/render/AnimalModel.tsx`): elsétál egy véletlen pontra, 2–8 mp-ig áll (`IDLE_MIN_S`, `IDLE_MAX_S`), etetés vagy itatás után 4 mp-ig eszik (`EAT_S`). Minden négylábú a kutya klipjeit használja (`MESHY_DOG_CLIPS`), és egymástól függetlenül kóborol.

**Siker:** egy kifutóra ránézve látszik, milyen fajta állat él benne. A csordák együtt mozognak, a nagymacskák sokat pihennek, a kicsik fürgék, és a mozgásuk a saját klipjeikkel történik.

## Célok

1. **Saját klipek:** a 11 faj, amelynek új rigje és klipcsomagja van (`docs/art/animal-models.md`, „Fajonkénti mozgás”), ezeket használja a játékban:
   - tigris, leopárd, gepárd;
   - zebra, szamár;
   - szarvas, rénszarvas;
   - bölény;
   - farkas, hiéna, róka.
2. **Vérmérséklet:** fajonként más a lépéstempó, a megállások hossza és az evés hossza.
3. **Laza csorda (A változat, Alex döntése):**
   - A csoportban élő fajok (`SpeciesDef.group`) egymás közelében maradnak. Az új célpontjukat a kifutóbeli fajtársaik közepe köré választják, így együtt sodródnak, de nem libasorban.
   - Időnként egy állat szabad célpontot kap, így a csorda lassan vándorol a kifutóban.
   - A magányos fajok úgy kóborolnak, mint eddig, csak a saját vérmérsékletükkel.

## Nem cél

- A farok és más testrészek külön mozgása (#49), az új fajok bekötése (a 2. fázis 7 modellje) és a nemenkénti modell. Ezek a saját csomagjukban jönnek.
- Az oroszlán új mozgása: azt Alex készíti a kézzel készült modelljére. Addig marad a mostani klipje.
- Vezér és követő alakzat (B változat): a 2×2-es kifutóban tolongás lenne belőle.

## Ellen-célok (ha így lesz, akkor sem jó)

- A csorda egy kupacba torlódik, vagy az állatok egymásba sétálnak és ott állnak.
- Egy állat a kerítésen kívülre néz vagy lép (a mostani `animalArea` határ mindenre érvényes marad).
- Csúszó lábak: a lépéstempó elszakad a járás klipjétől.
- Mérhetően rosszabb fps a teljes stresszparkon (35 kifutó, 316 állat).
- Bármi a mentésben vagy a játékszabályokban: ez csak megjelenítés.

## Megközelítések

- **A) Laza csorda (választott):** kifutónként egy közös pont (a csoportfajú állatok átlagos helye). A célválasztás e köré súlyoz. Kicsi munka, nem torlódik, alig hat az fps-re.
- **B) Vezér és követők:** egy állat indul, a többi utána. Követési és ütközési logika kell hozzá, a kis kifutóban zsúfolt. Elvetve.
- **C) Csak vérmérséklet:** a csoportos viselkedésből semmi nem valósul meg. Elvetve.

## Döntések (az én hívásaim, ahol nincs jelölve)

- **Hol él az adat:** a vérmérséklet megjelenítési adat, ezért a `src/render/models.ts` `ModelDef`-jébe kerül, egy vérmérséklet-profil névvel. Az, hogy egy faj csoportban él, már a `SpeciesDef.group`-ban van, ezt használjuk, nem másoljuk le.
- **Profilok:** néhány nevesített profil, nem fajonkénti szabad számok, hogy a fajok egymáshoz képest következetesek maradjanak:
  - `calm`: hosszú állás, lassabb lépés (bölény, víziló, elefántok, orrszarvúak, medvék, panda, teknős);
  - `prowl`: nagyon hosszú pihenés, megfontolt járás (nagymacskák);
  - `alert`: rövid állás, gyakori irányváltás (szurikáta, mosómedve, róka, vörös panda, szarvasfélék);
  - `default`: a mostani értékek.
  - A számok a profilokban vannak egy helyen. Az állás ideje egy tartomány, a lépéstempó a `walkSpeed` szorzója, kis egyedi szórással (állatonként ±10%), hogy két fajtárs se mozogjon egyformán.
- **Csorda:**
  - A közös pont a kifutó csoportfajú állatainak átlagos helyzete, képkockánként a már meglévő pozíciókból (`AnimalAnchors`).
  - Új célpont a közös pont körül, legfeljebb kb. 0,8 egység sugarú körben, a kifutó területére szorítva. Az esetek kb. 20%-ában szabad célpont, ettől vándorol a csorda.
  - Egyetlen állatnál nincs csorda.
- **Klipek bekötése:** a `model-trial/<id>/<id>-<csomag>.glb` fájlok a `pnpm import-model` útján kerülnek a `public/models/<id>.glb` helyére. Az új rig miatt a `rawLength` és a `rawFloorY` újramérendő (a szkript kiírja), a klipnevek a `ModelDef.clips`-be kerülnek. A `models.test.ts` ellenőrzi, hogy a fájlokban megvannak.
- **Lépéstempó:** a `walkSpeed` mostani „hossz kétharmada” szabálya a kutyás járásra lett hangolva. Az új járásklipeknél szemre kell ellenőrizni, hogy nem csúszik a láb, és szükség esetén fajonként igazítani.

## Ami az építőre marad

- A profilok pontos számai (állásidő-tartományok, tempószorzók), szemre hangolva a böngészőben.
- A csorda sugarának és a szabad célpont arányának finomhangolása.
- Az import útvonala, ha a `pnpm import-model` nem tud más fájlnevet olvasni (`<id>-<csomag>.glb`): kis bővítés vagy átnevezés.

## A csorda kivétele (2026-12-13, a megvalósítás után)

A laza csorda elkészült, de a záró átnézés és a szimuláció szerint a mai kifutókban nem működhet. Minden kifutó 2×2-es
(a kerítés fél mérete 0,94), a csoportos fajokból 4–10 állat él benne (`HEADCOUNT`), így a mozgástér ±0,19 és ±0,64
között van. Az átlagos távolság két állat között, véletlen célponthoz mérve, és a párok aránya, amelyek fél testhossznál
közelebb állnak (20 000 célválasztás):

| Faj (létszám) | Véletlen | Sugár 0,8 | Sugár 0,5 | Sugár 0,35 |
| --- | --- | --- | --- | --- |
| szurikáta (10) | 5% | −6% / 6% | −28% / 10% | −41% / 16% |
| vízidisznó (10) | 14% | −5% / 15% | −27% / 25% | −41% / 39% |
| zebra (6) | 43% | −1% / 43% | −18% / 57% | −33% / 75% |
| bölény (4) | 76% | +1% / 75% | −10% / 84% | −26% / 94% |
| elefánt (4) | 100% | +1% / 100% | 0% / 100% | 0% / 100% |

A választott 0,8-as sugárnál a csorda nem látszik, kisebb sugárnál torlódik (ellen-cél). Alex döntése: a csorda most
kikerül, és a 2×2-nél nagyobb kifutókkal jöhet vissza. A kód a `ffe0213` commitban van (`src/render/herd.ts`,
`tools/herdSim.ts`).

## Ellenőrzés

- Egységtesztek a tiszta függvényekre: a profil feloldása, a csorda közepe és a célpont választása (a kifutón belül marad, a közép körül van, egy állatnál nincs csorda).
- `models.test.ts`: az új klipnevek a fájlokban.
- Böngészőben szemre: csordák együtt, nincs torlódás, nincs csúszó láb.
- fps A/B mérés a teljes stresszparkon (`tools/fpsAb.ts`), az előző mérések módszerével.
