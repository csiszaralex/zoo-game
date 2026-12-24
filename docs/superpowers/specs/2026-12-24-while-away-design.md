# „Míg távol voltál” kártya (C3)

## Cél és ok

Kilenc óra után két üzenet villant fel 3 másodpercre, nevek nélkül. A visszatérő játékos egy helyen lássa, mi jó történt, és mivel kezdje.

## Nem cél

- Rossz hír a kártyán. A sikertelen párosítás rövid üzenet marad.
- Begyűjtő gomb játék közben. Ott marad a kattintás és a végighúzás.
- Az egyensúly változása: a gomb ugyanazt az érmét adja, amit a kattintás.

## Megközelítések

- **A) A mentés tudja, mikor játszottak utoljára (`GameState.playedAt`; Alex jóváhagyta):** egy szabály a bezárt játékra, a rejtett lapra és
  az alvó gépre.
- **B) Becslés a meglévő adatokból** (utolsó gondozás, begyűjtés): aki csak nézelődött, azt távollévőnek venné. Elvetve.

## A szabály

- Legalább egy óra távollét után (`AWAY_CARD_MS`) a kártya mutatja: a váró érméket egy „Begyűjtöm” gombbal; a kölyköket képpel és névvel;
  a bölcsődében felnőtt és a genetikailag tesztelt állatokat; egy javaslatot, mivel érdemes kezdeni.
- Egy listában legfeljebb öt állat áll, a többi „és még N”. Kattintásra az állat lapja nyílik, a kártya bezárul.
- A javaslat az a gondozás, amelyre a legtöbb kifutó vár, és az a végighúzó eszköz lesz kiválasztva. Ha mindenhez készlet hiányzik, a Készlet
  panelre visz.
- Amit a kártya elmond, arról nem jön értesítés.
- Az első lépések közben nincs kártya, és akkor sem, ha nincs mit mondania.

## Döntések (az én hívásaim)

- A `playedAt` legfeljebb percenként íródik, hogy az álló játék ne mentsen 5 másodpercenként.
- Rejtett lapon a játék nem lép, visszatéréskor egyszerre pótolja az időt. Az eredmény ugyanaz (`advanceTime`), és nem jelenik meg
  értesítés, amikor senki sem látja.
- Szintlépéskor előbb a szintlépés ablak látszik, utána a kártya.
- A régi mentés nem tudja, mikor játszottak vele, ezért ott a kártya a második visszatéréstől jön.
- A nyitva és látható lap mellől felálló játékos nem számít távollévőnek.

## Ellenőrzés

- Egységtesztek a távollét szabályára, a kártya tartalmára és a store-ra.
- Böngészős teszt: kilenc óra után begyűjtés, ugrás a kölyökhöz, újratöltés után nincs kártya.
