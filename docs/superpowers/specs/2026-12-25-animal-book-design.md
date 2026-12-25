# Állatkönyv és tenyésztési tippek (D2, D3)

## Cél és ok

21 színváltozat van, de eddig semmi nem jelezte, hogy léteznek, és azt sem, hogyan lehet hozzájuk jutni. A könyv megmutatja, mit érdemes keresni, a tippek azt, hogyan.

## Nem cél

- A kész lap jutalma (az állat aranyszobra) a második kör.
- Új mentett adat, és bármi, ami az egyensúlyt érinti.

## Megközelítések

- **A) Mindent a meglévő állatokból és az eladottak törzskönyvéből olvasni (Alex jóváhagyta):** a régi park könyve is kitöltődik, a mentés nem változik.
- **B) Külön mentett album:** gyorsabban olvasható, de a régi parkoknál üres lenne, és elcsúszhat a valóságtól. Elvetve.

## A szabály

- **Könyv** (könyv gomb a beállítások mellett, F billentyű): 34 faj rácsban, amelyik még nem élt a parkban, az sziluett. Az állatlapról is nyílik.
- **Fajlap:** 2–3 valós tény, az első állat neve és napja, hány élt és hány született itt, alatta a színváltozatok.
- **Színváltozat:** az első állat saját színű képe, neve és napja, addig sziluett a következő lépéssel (`variantStep`).
- **Párosítás:** ha mindkét állat átesett génteszten, a partner alatt ott a színváltozat esélye kölyök esetén.
- **Hordozó** jelet kap a kifutó állatlistájában, de csak génteszt után.
- **Ünneplés:** a park első ilyen állatánál ablak nyílik a saját színű képpel. A szintlépés és a visszatérő kártya megelőzi.

## Döntések (az én hívásaim)

- A könyv csak azt mondja, amit a játékos is tudhat: a teszteletlen állat rejtett génjéről hallgat.
- Két hordozó közül azt a párt ajánlja, amelyiknek a legnagyobb az esélye, tehát rokont csak akkor, ha nincs más.
- A domináns színváltozatnál (fekete farkas) nem hordozót kér: ott egy vett állat is lehet ilyen.
- A képeket a `pnpm import-portraits` rajzolja a játék modelljeiből, letöltés nélkül.
- A tények forrása a szövegük mellett áll (`src/i18n/facts.ts`).

## Ellenőrzés

- Egységteszt a könyv adataira, a következő lépésre, az esélyekre, az ünneplés feltételére, és arra, hogy minden fajnak van ténye és képe.
- Böngészős teszt: megszületik az első ezüstróka, jön az ünneplés, és a könyvben megvan.
