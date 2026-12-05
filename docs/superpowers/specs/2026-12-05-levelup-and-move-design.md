# Szintlépési ablak és áthelyezés: rövid terv

Alex kérése (2026-12-05): szintlépéskor egy nagyobb ablak mondja el, hogy a játékos szintet lépett, mi nyílt
meg és mit kapott; a kifutókat (állatokkal együtt) és a többi tárgyat át lehessen helyezni. A tenyésztés
előtt készül, külön ágon; a tenyésztés „minden szinten nyíljon valami” szabálya a megnyílások függvényére épít.

## Megközelítések

- **Szintlépés:** a mostani kis értesítés (toast) bővítése helyett külön ablak. Egy három másodperces
  értesítésbe nem fér el a portrék sora, és el is tűnik, mielőtt elolvasnád. Az ablak a „Szuper” gombig marad.
- **Áthelyezés:** a játéklogika `move` parancsa már megvan (rács, ösvényhez kötött díszek, önátfedés
  kezelve), és mivel az állatok és mérők a kifutó objektumon élnek, a kifutó mindenestül költözik. Csak
  felület kell. Vonszolás helyett két kattintás (kijelölés, majd új hely), mert a pálya húzásra pásztáz,
  és a lerakás már így működik; a kettő ütközne.

## Döntések

- Az ablak a középen jelenik meg: cím („Szintlépés!”), az új szint, a jutalom (érme, prémium), majd
  „Megnyílt” alatt a fajok portréval, a kifutók, a boltok és a díszek, a nevükkel.
- Több szint egyszerre (egy parancs több `levelUp` eseményt ad): egy ablak, a legmagasabb szinttel, az
  összeadott jutalommal és az összes köztes szint megnyílásaival. Ha az ablak nyitva van, az újabb
  szintlépés hozzáadódik.
- A modell nélküli fajok (`PENDING_MODELS`) nem jelennek meg a megnyílások között, mert nem vásárolhatók.
- A szintlépés toastja megszűnik; a többi toast marad.
- Áthelyezés gomb a bal oldali sávban a Bontás alatt. Mód: kattints egy kifutóra, boltra vagy díszre; a
  lerakáskor használt szellemdoboz követi az egeret (zöld, ha oda mehet); a következő kattintás áthelyezi.
  Siker után a mód marad, és a következő tárgyat lehet kijelölni. Escape vagy a „Kész” kilép.
- Ingyenes. A főépület és az ösvény nem helyezhető át (az ösvényt bontsd le és rakd újra).
- Az állat kifutók közti áthelyezése nem ide tartozik: a tenyésztés terve az állat adatlapjára teszi.

## A megvalósítóra hagyva

Az ablak pontos kinézete a meglévő `Panel`/`Cards` stílusban; az áthelyezés ikonja (négy irányú nyíl, a
többi ikon színeivel).
