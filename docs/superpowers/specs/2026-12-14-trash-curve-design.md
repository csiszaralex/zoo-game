# Lassabb, logaritmikus szemét (#38)

## Cél és ok

Alex kérése (2026-12-10): a szemét lassabban jöjjön, játék közben néha egy-egy darab, és 12 óra távollét után is
csak kb. 10% legyen a büntetés (kb. 10 darab a földön). Ma a büntetés a 2. naptól minden reggel a 30%-os plafonon áll
(`docs/game/how-the-game-works.md`, 14.2), a kuka és a burkolat csak perceket nyer.

Ma 10 látogatónként esik egy darab (`TRASH_VISITORS_PER_PIECE`), a látogatók száma pedig a játék alatt kb.
harmincszorosára nő (mérés, `simulateDetailed` nap végi állapota: 1. nap 92, 3. nap 545, 7. nap 1862, 60. nap 3035
látogató óránként). Egyenes arányú hullással a késői park 12 perc alatt is kb. 60 darabot kapna.

## Célok

- 12 óra távollét után, tiszta parkból indulva, a késői parkban (kb. 3000 látogató/óra) kb. 10 darab a földön, a korai
  parkban kevesebb.
- Egy 12 perces munkamenet alatt tiszta, kuka nélküli parkból 1–3 darab.
- Hosszabb távollét után lassan tovább gyűlik, a 30%-os plafon a napokig elhanyagolt parké marad.

## Nem cél

- A büntetés mértéke (1% darabonként, legfeljebb 30%), a kuka, a burkolat és a takarítás XP-je nem változik.
- A szemét megjelenése a pályán nem változik.

## Megközelítések

- **A) Lassuló hullás (Alex döntése):** a következő darabig eltelő idő a földön fekvő darabokkal exponenciálisan nő,
  így a darabszám az idővel logaritmikusan gyűlik, és a látogatószám is csak a logaritmuson át hat.
- **B) A látogatók logaritmusával arányos, ritkább hullás:** időben egyenes marad, 36 óra után újra plafon. Elvetve.
- **C) Csak kisebb arány:** a harmincszoros látogatóskála miatt vagy a korai park nem kap szemetet, vagy a késői
  éjszakára újra plafon. Elvetve.

## A szabály

- Két darab között eltelt idő: `HOUR_MS × TRASH_VISITORS_PER_PIECE / látogató óránként × TRASH_SLOWDOWN ^ N`, ahol N a
  földön fekvő darabok száma, amikor az időpont kiosztódik (`trashIntervalMs`, `src/game/trash.ts`). A kukában lévő
  darab nem számít bele.
- A boltok közelsége, a burkolat (`trashFactor`) és a kuka a mai módon hat.
- Kiindulási értékek (folytonos közelítésből, a mérés véglegesíti): `TRASH_VISITORS_PER_PIECE` kb. 190,
  `TRASH_SLOWDOWN` kb. 1,56. Ezekkel 3000 látogató/óránál 12 óra után kb. 10 darab és 12 perc alatt kb. 2; 545-nél
  kb. 6 és 0–1; 92-nél kb. 3.

## Döntések (az én hívásaim)

- **A takarítás újraütemez:** ha a takarítás csökkenti a földön fekvő darabokat, a következő darab ideje a mostani N-nel
  újra kiosztódik. Különben 10 darab után kiosztott, több órás várakozás a takarítás után is megmaradna.
- **A meglévő mentések** a következő darabnál már az új szabállyal számolnak; mentésátírás nem kell (teszt szakasz).

## Mérés után (Alex döntései)

- **Állandók:** `TRASH_VISITORS_PER_PIECE` = 90, `TRASH_SLOWDOWN` = 1,6. Mérés a referenciajátékos kitakarított
  parkján, darabok a földön (a számok egy helyen: `docs/game/how-the-game-works.md`, 6. fejezet).
- **A kuka nem lassít:** a késői park kukái egy munkamenet minden darabját elkapják, ezért a munkamenet-cél (1–3
  darab) a kukák nélküli parkra szól, és a teszt is azon méri. A változat, amelyben a kukába esett darab is lassít, a
  kukás park földjét mindig tisztán hagyta (36 óra alatt is 0 darab), így a 10%-os cél csak kuka nélkül állt volna.
  Elvetve.
- **Kalibrálás:** az új szabállyal a kalibrálás nem konvergált (40 kör, háromkörös ciklus): a 8. és a 9. szint
  rövidebb egy munkamenetnél, és az 1. nap esti munkamenete a tábla szerint hol az egyiken, hol a másikon kezdődött,
  a 9. szint mérése 553 és 699 között ugrott. A mérés azóta a munkamenet XP-jét a szinteken töltött percek arányában
  osztja el (`measuredXpTable`), így konvergál; a lapos vég (33. szinttől) zaja körönként 2–4%. A ritka szintek
  összevonása nem segített volna: a határ eltolódásával az összevonás is átbillen.
- **Gyorsabb eleje:** az új mérés a munkamenet eleji XP-löketet arra a szintre is számolja, amelyre a löket után ér a
  játékos, ezért az 1–9. szint együtt kb. 48 aktív perc (cél 63, a régi méréssel 72), a 10. szint az 1,5. napon jön a
  2,3. helyett. Alex: „Az eleje mindig gyorsabb, szerintem ez nem baj.” A 10. szinttől a célidő ± egy munkamenet
  marad, és ezt teszt őrzi.
- **A szimulátor is újraütemez takarítás után** (`cleanAll`), ahogy a játék minden parancs után (`gameStore`).

## Ami az építőre marad

- A két állandó végleges értéke szimulált méréssel: 12 óra távollét a 10. és a 40. szint körüli parkban, egy 12 perces
  munkamenet a késői parkban.
- Újrakalibrálás (`pnpm simulate --calibrate`), mert a takarítás XP-je és a büntetés változik.
- Ha egy meglévő egyensúlyi küszöb elbukik, a mért számokkal Alex elé kerül, nem lazítjuk.
- A 14. fejezet 14.2 2. pontjának szemétmondata és a „Szemét” leírás frissítése.

## Ellenőrzés

- Egységteszt: a második darab ideje `TRASH_SLOWDOWN`-szor hosszabb, ha egy darab már a földön van; kukába esett
  darab után nem.
- Egységteszt: takarítás után a következő darab ideje a kisebb N-nel számol.
- Szimulált mérés a fenti célokra, a számok a dokumentumban a lekérdezéssel együtt.
