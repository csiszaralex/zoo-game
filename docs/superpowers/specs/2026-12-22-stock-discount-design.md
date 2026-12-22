# Nagy tételben olcsóbb étel és víz (#41)

## Cél és ok

Alex: „Leginkább szerintem ami hiányzik az az, hogy olcsobb legyen nagyobban vásárolni.” Ma a +10 és a +50 gomb
ugyanazon az egységáron számol (`stockCost`, `src/game/economy.ts`). A nagyobb csomag legyen egységenként olcsóbb, és
ez látszódjon a gombon.

## Nem cél

- Az egységárak (`src/data/stock.ts`) nem változnak. A #40 ezért külön munka nélkül lezárult: az árak már eltérnek.
- Az etetés súlya a pénzmérlegben nem nő. A referenciajátékos a begyűjtött pénz 1,8%-át költi készletre (mérés:
  `simulateDetailed(REFERENCE_PLAYER)`, 1. mag, 60 nap, a `stockBought` események ára a `collected` összegéhez).
- A kapacitás és a raktárak nem változnak (#42).

## Megközelítések

- **A) Nagyobb csomag, olcsóbb egységár (Alex döntése):** fix gombok, a kedvezmény a megvett mennyiségtől függ. Egy
  pillantásra látszik a megtakarítás, és kevesebb a kattintás.
- **B) „Tele” gomb sávos árral:** a legkevesebb kattintás, de az ár minden alkalommal más. Elvetve.
- **C) Csak a +50 olcsóbb:** a nagy készleteknél alig érezni. Elvetve.

## A szabály

| Mennyiség egy vásárlásban | Kedvezmény | víz | fű | hús |
| --- | --- | --- | --- | --- |
| 10 | nincs | 10 | 30 | 60 |
| 50-től | 10% | 45 | 135 | 270 |
| 200-tól | 25% | 150 | 450 | 900 |

- A kedvezmény az egész vásárlásra jár, az ár egészre kerekül.
- A Készlet panel gombjai: +10, +50, +200. A kedvezményes gomb kiírja a százalékot is.
- Az étel alapkapacitása 200, ezért a +200 raktár nélkül csak üres készletnél fér be. Ez szándékos: a raktárnak több
  értelme lesz. Ami nem fér be, azt a gomb a mai módon tiltja (`stockFull`).

## Döntések (az én hívásaim)

- A sávok egy táblában vannak a `src/data` alatt, a gombok mennyiségei is ebből jönnek, így a szám egy helyen él.
- A szabály a `stockCost`-ban van, ezért a parancs, a panel és a referenciajátékos ugyanazt az árat látja.
- A küszöb alatti vásárlás drágább lehet a küszöbnél (49 fű 147, 50 fű 135). A felületen ez nem fordul elő, mert csak
  a fix csomagok vehetők.

## Ellenőrzés

- Egységteszt: a táblázat árai, a 49 és 50, valamint a 199 és 200 egység határa, a parancs a kedvezményes árat vonja le.
- A meglévő balance tesztek, köztük az XP-tábla frissessége. Ha valamelyik elbukik, a számok Alex elé kerülnek.
- A panel megnézése a játékban: a három gomb és a százalék elfér a laptopon.
- `docs/game/how-the-game-works.md`: az 5.4 fejezet és a Készlet panel leírása frissül.
