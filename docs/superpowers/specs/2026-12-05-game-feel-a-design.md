# Játékérzet A: kényelmi és visszajelzési javítások (rövid terv)

Dátum: 2026-12-05. Forrás: Alex visszajelzései a #15-ös issue-ban. Ez a csomag a #15 „A” része: csupa
kényelmi és visszajelzési javítás, tervezési döntés nélkül. A „B” rész (többféle út, kisebb és nagyobb boltok és
díszek, élelmiszer-tároló és víztorony, szemét és kuka, arányos fogyasztás, a „Tenyésztés” fül feltöltése) külön
beszélgetés és terv; utána jön a tenyésztés 4. terve (szimulátor és szintgörbe).

## Szándék

A játék kezelése legyen kézre álló, és amit a játékos lát, ne vezesse félre: ne teremjenek látogatók a semmiből,
ne kelljen egyesével utat rakni, látszódjon, hol van begyűjthető pénz, és a gombok ne ugráljanak.

## Mi épül (Alex jóváhagyta)

1. **Látogatók csak a bejáraton át:** egy új látogatófigura, és az is, akinek az útja megszűnt, a bejáratnál jelenik
   meg, és onnan sétál be. Nem ugrik véletlen útmezőre.
2. **Autók a látogatók szerint:** a parkolóban a parkoló autók száma a látogatófigurák számát követi (ma fix).
3. **Út két kattintással:** az első kattintás a kezdőpont, a második a végpont, köztük egyenes út; ha a két pont nem
   egy sorban vagy oszlopban van, L alakú (előbb vízszintesen, aztán függőlegesen). A második kattintás előtt a
   teljes vonal előnézete látszik az árral; a már meglévő útmezőkért nem kell fizetni. Az egérrel húzás
   megmarad.
4. **Jobb klikk** kilép a lerakásból, az áthelyezésből és a bontásból.
5. **Lerakás egyszer:** a kifutó, a bolt és a Tenyészközpont lerakása után a mód kilép. A dísz és az út ismételhető.
6. **Bontás kiemeléssel:** bontás módban az egér alatti objektum pirosan kiemelődik.
7. **Begyűjthető pénz jelzése** a főépület és a boltok fölött, a felhalmozás plafonjához mért telítettség szerint:
   20% alatt nincs jelzés, 20 és 60% között kicsi érme, 60% fölött nagy érme, 100%-nál (már nem gyűlik tovább) a
   nagy érme lüktet. (A küszöbök Alex ötlete, a lüktetés a tervező javaslata.)
8. **Gondozógombok három állapotban**, mindegyikben egyforma magasan: „nincs rá szükség” (halvány), „nincs alapanyag
   vagy pénz” (narancs, a hiányzó tétellel), „mehet”.
9. **Kifutó panel:** állatvásárlás után a vásárlógombok látótérben maradnak; tele kifutónál a vásárlás nem látszik.
10. **Építőmenü:** egérráhúzásra rövid leírás (a boltoknál a termeléssel), és méretcímke (1×1, 2×2) a kártyán.
11. **Készlet:** csak azok az ételek látszanak, amelyeket már egy megvehető faj eszik; a víz mindig.

## Megközelítések

Mindegyik pontnak egy kézenfekvő megoldása van a meglévő kódban (a látogatók, a lerakási mód, a meglévő kiemelés,
a gombkomponens és a panelek bővítése), ezért nem volt mit választani. Az egyetlen alternatíva az útnál volt: a
húzás helyett csak két kattintás. Alex a két kattintást kérte; a húzás megmarad, mert érintőképernyőn kényelmes.

## Korlátok

- A játéklogika nem változik (a gazdaság és az egyensúly a B rész és a 4. terv dolga); a mentés formája sem.
- A laptop elsődleges; a jelzések ne vigyék az fps-t a 48-as kapu alá.
- Minden felirat a `src/i18n/hu.ts`-be, gondolatjel nélkül.

## A builderre bízva

A pontos színek és méretek, az érmejelzés kinézete és a leírások szövege.
