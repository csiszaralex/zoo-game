# Végighúzás és a nap első gondozása (C1 és E5)

## Cél és ok

Késői játékban érkezéskor kb. 140 gondozó kattintás vár (35 kifutó × 4 mérő). A végighúzás ezt néhány mozdulatra csökkenti, de az út és
a sorrend a játékosé marad. A rendszeres játékot jutalom ösztönzi, nem büntetés (Alex döntése, a betegség ötlete helyett).

## Nem cél

- „Mindet” gomb (elvetve, `2026-12-11-care-design.md`).
- Sorozat, amely megszakadhat, vagy veszteség a kihagyott napért.
- Automatikus vásárlás húzás közben.

## Megközelítések

- **A) Eszközsor a térkép alján (Alex döntése):** kiválasztott eszközzel a bal húzás gondoz, a nézetet a jobb gomb mozgatja, mint az
  ösvényrajzolásnál.
- **B) Húzás a buborékból:** a bal húzás ma a nézetet mozgatja, a kettő összekeveredne. Elvetve.
- **A nap első gondozása 1,5× vagy 2×:** a 2× könnyebben érthető, és a napi egy belépést segíti jobban (Alex döntése).

## A szabály

- Öt eszköz: etetés, itatás, ápolás, simogatás, valamint begyűjtés és takarítás. Billentyűk: 1–5. Kilépés: Esc, jobb kattintás, vagy
  újra ugyanaz az eszköz.
- Amin a húzás áthalad, arra lefut az eszköz. Kattintásra csak arra, ami az egér alatt van. Amit nem kell gondozni, azt szó nélkül átugorja.
- Ha kevés a készlet, tételenként és húzásonként egyszer szól.
- Kifutónként és gondozásfajtánként a nap első gondozása dupla XP-t ad, és a gondozógombon ez látszik.

## Döntések (az én hívásaim)

- A húzás a talaj mezőit és az egér alatti modellt is nézi, mert egy magas épület eltakarja a mögötte lévő mezőt.
- Egy húzás egy dolgot egyszer gondoz vagy gyűjt be, akkor is, ha többször áthalad rajta.
- Kiválasztott gondozásnál minden kifutó fölött buborék áll, ahol a gondozás elvégezhető. A buborék nem fog el kattintást.
- Az eszközsor akkor jelenik meg, amikor már van állat a parkban, építési módban és nyitott körmenünél nem látszik.
- Az „első ma” a mérő utolsó feltöltésének napjából adódik, ezért nincs új mentett adat. A vásárolt vagy áthelyezett állat is állítja a
  mérőket: amelyik kifutó ma kapta az első állatát, ott a dupla XP másnap jár először.
- A nap UTC szerint vált, magyar idő szerint hajnali 1 vagy 2 órakor, mint a céloknál.
- Az XP-tábla újra van mérve, mert a referenciajátékos is megkapja a dupla XP-t.
- A 10. szint fölötti szintidők 12 perces határát a teszt a három kalibrációs mag átlagán nézi. Egyetlen futásban egy szint teljes egészében egy
  belépésre eshet. Ez a dupla XP előtt is előfordult: a 2-es magon a 10. szint 12, a 14. 17,5 perc volt a 30 helyett.

## Ellenőrzés

- Egységtesztek a dupla XP-re, a nap váltására és az eszközökre.
- Balance tesztek az új táblával, és egy napi egyszer belépő játékossal.
- Böngészős teszt: két kifutó megetetése egy húzással, hiányzó víz, a főépület begyűjtése.
