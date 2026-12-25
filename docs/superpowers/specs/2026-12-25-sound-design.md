# Hang (C4)

## Cél és ok

A park élőbb, a tettekre azonnali válasz jön.

## Nem cél

- Zene.
- Olyan hang, amelynek a jelentése nem látszik a képernyőn is.

## Megközelítések

- **A) Letöltött CC0 hangok, saját kis Web Audio lejátszó (Alex jóváhagyta):** pontos hangerő, hézag nélküli ismétlés, nincs új függőség.
- **B) Hangkönyvtár (pl. howler):** a kétféle hangerőhöz és néhány rövid hanghoz nem ad eleget. Elvetve.
- **C) Kódból előállított hangok:** licenc nem kell, de játékszerűbb és nehezebben hangolható. Elvetve.

## A szabály

- Halk állatkerti alapzaj (madarak, látogatók, gyerekek, néha távoli majom és oroszlán), és rövid hang: gomb, érme, a négy gondozás, takarítás, lerakás, születés, cél, szintlépés, hiba.
- Ami egyszerre történik, abból csak a legfontosabb szól (`EFFECTS` sorrendje). Ugyanaz a hang 140 ms-on belül nem indul újra.
- A Beállításokban két csúszka és némítás, billentyűvel M. A böngészőben tárolódik (`zoo-sound`), nem a mentésben.
- A simogatás az adott faj hangja, a születés ugyanaz magasabban (`src/sound/voices.ts`). Akinek nincs saját felvétele, rokon vagy hasonló állatét kapja.
- Az első kattintásig vagy billentyűig nincs hang, mert a böngésző nem engedi. A hangok addigra betöltődnek. Rejtett lapon és némítva a hang áll.

## Döntések (az én hívásaim)

- A sikertelen párosításnak nincs hangja, a semleges üzenetnek („6 perc múlva”) sem.
- A gondozási bónusz, a kész bölcsőde és a kész génteszt a cél hangját kapja.
- Minden rövid hang leghangosabb 50 ezredmásodperce azonos szintre kerül, néhány kézi eltéréssel (`tools/sounds/import.ts`).
- Ha egy hang nem töltődik be, a játék nélküle megy tovább.

## Ellenőrzés

- Egységteszt az események hangjára, a fontossági sorrendre, a tárolt beállításokra, valamint arra, hogy minden hanghoz van fájl és licencsor.
- Böngészős teszt: a hangok az első kattintás előtt betöltődnek, az a kattintás már hallatszik, a némítás újratöltés után is megmarad.
- A hangokat Alex hallgatja meg. Az első válogatásból a parkzajt (kakas szólt benne), az etetést, az itatást, az ápolást, a simogatást és a születést
  cserélte le.
