# Első lépések (B1, B2 és a B3 első kölyke)

## Cél és ok

Egy új játékos ma nem tudja, mit csináljon: nincs cél, és az első gondozást kérő buborék percekig várat magára. Legyen
mindig egy következő lépése, és az első percekben is legyen mit tennie, egészen az első kölyökig.

## Nem cél

- Kötött bemutató, amely lezárja a játékot.
- A D1 céljai. Ugyanez a kártya később azokat is mutathatja.
- XP a lépésekért: a szintgörbe mérése ne változzon miatta.

## Megközelítések

- **A) Kihagyható, állapotból számolt lista (Alex döntése):** a kártya egyetlen következő lépést mutat, és kiemeli hozzá a
  gombot vagy a helyet. A lépések bármilyen sorrendben teljesülhetnek.
- **B) Kötött bemutató:** lezárja a játékot, amíg végig nem kattintják, és minden felületváltozásnál elromolhat. Elvetve.
- **C) Csak célok, mutatás nélkül:** nem mondja meg, hol a gomb. Elvetve.

## A szabály

1. Kifutó, 2. ösvény a bejáratig, 3. pár, 4. fű és víz, 5. etetés és itatás, 6. begyűjtés a főépületből, 7. bolt, 8. kölyök.

- Lépésenként 50 érme, az utolsóval 5 prémium. Egy lépés csak egyszer fizet, eladás után sem jön vissza.
- „Kihagyom”: a lista végleg eltűnik, a még ki nem fizetett jutalom elvész.
- A park legelső állata 40%-os étellel és vízzel érkezik.
- Amíg a parkban nem született kölyök, az elindított párosítás biztos, és ha másik nem fut, 10 percig tart.
- A korábbi mentések lista nélkül töltődnek be.

## Döntések (az én hívásaim)

- A lépések teljesülését az `advanceTime` végén nézzük, mert az minden parancs után lefut (`gameStore` `dispatch`).
- A biztos első kölyök nem a listához kötött, hanem ahhoz, hogy született-e már kölyök. Így a kihagyó játékos is megkapja.
- A gombok maguk kérdezik meg, rájuk mutat-e a lépés (`usePointed`), így a kártya nem függ a panelek állapotától.

## Ellenőrzés

- Egységteszt: a teljes lista végigjátszása a kezdő érmékből, a sorrenden kívüli lépés, a kihagyás, az éhes első állat, a
  biztos első párosítás.
- Böngészős teszt a kész játékon az első gondozásig és a kihagyásig.
- A balance tesztek változatlan küszöbökkel.
