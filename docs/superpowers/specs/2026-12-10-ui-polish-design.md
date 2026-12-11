# Felület csomag: rövid terv

Issue-k: #22–#34 (címke: `felület`). Alex kérései 2026-12-10-ről és a 2026-12-09-i átnézés UI/UX javaslatai
(`docs/game/how-the-game-works.md`, 14. fejezet).

## Miért

A cél, hogy laptopon a mindennapi játék súrlódásmentes legyen: kevesebb gomb, egyértelmű visszajelzés, és a játék
megmondja, miért nem sikerül valami. Játékszabály nem változik (kivétel nincs), ezért szimulátoros újrakalibrálás nem kell.

## Nem cél

- A „Mindet” gondozásgomb (Alex döntése: nem kell).
- A bontás megerősítése és a bolt eladás előtti begyűjtése: az a #2, külön.
- Hang.

## Megközelítés

Egy ág (`feat/ui-polish`), egy PR, issue-nként egy commit, amely lezárja az issue-t. Három-négy issue-nként
megállás és közös commit-jóváhagyás.

## Döntések

- **#22** A bal oldali sáv Készlet gombja kikerül; a Készlet panel a felső sáv áruiból nyílik (ma is így működik).
- **#23** A Beállítások egy kis kerek gomb a prémium mellett, jobbra.
- **#24** Ha egy kattintás a jelenetben semmit nem talál el (például az erdőt), és nem húzás volt, a nyitott panel
  bezárul, ahogy a telek üres mezőjére kattintáskor. Módban (lerakás, bontás, áthelyezés) a kattintás nem lép ki.
- **#25** Előbb a böngészőben reprodukálni. A kód szerinti valószínű ok: két azonos összegű begyűjtés ugyanazt az
  értesítést adja, és a második kitörli és újra beteszi az elsőt. A begyűjtés visszajelzése lebegő „+érme” lesz a
  begyűjtött épület fölött (#32-vel együtt).
- **#26** A kifutó eladás gombja csak üres kifutónál jelenik meg.
- **#27** Az árnyékkamera a telek szélén álló objektumok árnyékát is lefedi, és az erdő talaja fogad árnyékot.
  fps-mérés előtte és utána (Alex OK-jával).
- **#28** A bejárati mező a hozzá oldalról csatlakozó ösvények közül a legdrágább típus kinézetét kapja; csatlakozó
  ösvény nélkül a mai macskakő marad.
- **#29** Egyetlen „Építési mód” gomb. Bekapcsolva a szintjelző alatt választó jelenik meg: Építés, Bontás,
  Áthelyezés. Építésben lerakás után a mód visszavisz az építési menübe (nem ugyanazt a tárgyat rakja tovább, ahogy
  Alex 2026-12-05-i kérése szerint); a mód addig marad, amíg a gombbal vagy Escape-pel ki nem kapcsolják.
- **#30** A módsáv a lerakás előnézetének okát mutatja (`blockedReason` az egér alatti mezőre), és szól, ha a
  lerakott objektum nem lesz bekötve.
- **#31** Szövegjavítások az issue listája szerint.
- **#32** Rövid üzenet eladáskor és vásárláskor (új `sold` esemény), lebegő „+érme” és „+XP” a helyszínen, mutató
  kurzor a kattintható objektumok fölött.
- **#33** Gyorsbillentyűk; a betű a gombokon is látszik. A konkrét kiosztás a megvalósításkor, a böngésző saját
  billentyűit (Ctrl+…) nem foglalja.
- **#34** A fehér szöveg alatti zöld és piros legalább 4,5:1 kontrasztú; be- és kilépő animáció az értesítéseknek,
  ünneplés szintlépéskor, `motion-reduce` változattal.

## A megvalósítóra bízva

Komponensek felosztása, ikonok, animációk időzítése, a billentyűkiosztás részletei.
