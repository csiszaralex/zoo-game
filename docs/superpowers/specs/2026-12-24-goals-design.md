# Célok (B3 maradéka és D1)

## Cél és ok

Az „Első lépések” után a játékosnak nincs célja. Folyamatos játéknál a 4. szint az 5., az 5. szint a 25. percben jön
(`simulateDetailed`, egy 90 perces menet, 1–3. mag), közben kevés az új élmény. Legyen mindig egy következő cél, nyomás nélkül.

## Nem cél

- Lejáró cél, sorozat, büntetés a kihagyott napért.
- XP a célokért: a szintgörbe mérése ne változzon miattuk.

## Megközelítések

- **A) Közös rendszer (Alex döntése):** a B3 egyszeri „először” jutalmai a cél-kártya kötött kezdő céljai, utána jönnek a D1 céljai.
- **B) Külön „először” jutalmak és külön célok:** két kártya és két fizetési szabály ugyanarra. Elvetve.
- **C) A #45 4 óránként frissülő küldetései:** a gyakori benézést jutalmazza. Elvetve (D1).

## A szabály

- **Kezdő célok** (csak új játékban): második faj, első bónusz, első takarítás, első bolti begyűjtés, első dísz, kölyök egy második
  fajból. Bármilyen sorrendben teljesülhetnek, mindegyik egyszer fizet 100 érmét.
- **Cél mostanra:** a park állapotához illő cél. Érmét fizet: 100-at, vagy negyedórányi belépőt, ha az több. Naponta legfeljebb három.
- **Cél a hétre:** 3 prémium, hetente egyszer, hétfőtől új.
- **Saját cél:** egy faj vagy színváltozat, ami még sosem élt a parkban. 5 prémium.
- Mind ingyen cserélhető, a csere az addigi haladást elveszi.
- A korábbi mentések kezdő célok nélkül töltődnek be.

## Döntések (az én hívásaim)

- A haladás a játék eseményeiből és az állapotból számolódik (`trackGoals`), a `gameStore` minden parancs és óraütés után
  lefuttatja. Nem húz véletlen számot: a következő cél fajtája körbe jár.
- A nap és a hét UTC szerint vált, vagyis magyar idő szerint hajnali 1 vagy 2 órakor.
- A kezdő célok az első lépések alatt is teljesülhetnek és fizetnek, a kártya utánuk jelenik meg.
- A kártya eltűnik, amíg a körmenü nyitva van, mert egymásra kerülnének.
- A szimulált játékos is megkapja a célok pénzét, az XP-tábla mérése nem.

## Ellenőrzés

- Egységtesztek a fizetésre, a napi és heti korlátra, a cserére, a saját célra és a mentésre.
- Balance tesztek a célok pénzével együtt, és egy folyamatosan játszott első óra.
- Böngészős teszt: az első lépések után a kártya megnyitja a panelt, és kiválasztható egy saját cél.
