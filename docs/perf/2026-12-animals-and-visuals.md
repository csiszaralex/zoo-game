# Mérések: Állatok és látvány (2026-12-04, 2026-12-05, 2026-12-07, 2026-12-08)

Az „Állatok és látvány” projekt végén mért számok. A kapu és a célok forrása a spec Anti-célok
része: [2026-12-03-animals-and-visuals-design.md](../superpowers/specs/2026-12-03-animals-and-visuals-design.md).

## Környezet és módszer

- **Gép:** Alex laptopja, `ANGLE (Intel, Intel(R) UHD Graphics (0x0000A788) Direct3D11)`, Chrome 157.
- **Ablak:** 1707×842 CSS px, DPR 1,5 (a vászon 2560×1263 képpont). A spec alapmérése 1920×911-es
  ablakban, DPR 1-gyel készült (1920×911 képpont), a mostani tehát kb. 1,85-ször több képpontot rajzol.
- **Build:** production (`pnpm exec vite build`), kiszolgálva `pnpm exec vite preview` paranccsal. A
  laptop felbontású táblázat a `b5ed070` commit és a vegyes mentés munkakönyvtári kódja szerint
  készült, tehát az erdő előtt; a plafon alatti mérések buildjeit ott sorolom fel.
- **Mentés betöltése:** a mentés JSON-ja a build mellé másolva, egy azonos eredetű oldalról az
  IndexedDB `keyval-store` / `keyval` tár `zoo-save` kulcsára írva, majd az oldal újratöltve.
- **fps:** betöltés után 8 és 12 s közötti várakozás, majd 3 × 10 s `requestAnimationFrame` mérés a
  konzolból: fps = képkockák száma / eltelt idő, p95 = a képkockák közti idők 95. percentilise.
- **Előfeltétel:** a Chrome előtérben, semmi nem takarja. Takart vagy terhelt ablakban a Chrome
  1707×898-as nézetet és hamis számokat ad (ugyanezzel a builddel 33,3 / 29,7 / 24,1 fps-t); ilyen
  mérés nem számít.
- **Hálózat:** a Resource Timing API (`performance.getEntriesByType('resource')`)
  `transferSize` (átvitt, tömörítve) és `decodedBodySize` (kicsomagolt) összege. A `transferSize`
  csak üres gyorsítótárnál értelmes, ezért ahol a gyorsítótár már meleg volt, a kicsomagolt méret
  szerepel. A JS és a CSS tömörítve kb. 400 kB (a build szerint a JS gzip-pel 397 kB); a modellek és
  a tárgyak binárisak, alig tömörülnek.

## fps a laptop felbontásán

| Mentés | Tartalom | 3 × 10 s fps | p95 (ms) | Cél |
| --- | --- | --- | --- | --- |
| Rögzített stresszmentés (`pnpm stress-save`) | 30 kifutó, 120 állat, 4 faj, 3 kifutótípus, 10. szint | 59,9 / 59,6 / 58,5 | 16,9 / 16,9 / 17,0 | kapu: átlag ≥ 48 ✅ |
| Vegyes mentés (`pnpm stress-save --mixed`) | 30 kifutó, 120 állat, 20 faj, mind a 8 kifutótípus | 57,7 / 53,4 / 58,6 | 17,0 / 33,4 / 16,9 | tájékoztató, 40 alatt Alex dönt ✅ |
| 20. szintű mentés (`pnpm stress-save --level 20`) | a referenciajátékos a 11. napon: 20. szint, 36 kifutó, 138 állat (ebből 40 modell nélküli faj, ezek nem látszottak; a mostani generátor 143 állatot ad, mind kirajzolható) | 59,8 / 55,2 / 59,9 | 16,8 / 33,3 / 16,9 | 60 fps ✅ (a 60 Hz-es kijelző a plafon) |

Az erdő (Task 8b) kapuját ugyanígy, 1707×842-es ablakban mértük, felváltva az erdő előtti és az
erdős buildet, 3 × 10 s-ig: erdő előtt 60 / 60 / 59,9 és 59,9 / 60 / 59,9, erdővel 59,4 / 59,7 / 59,9
és 58 / 56,8 / 53,3 fps. A kapu (átlag ≥ 48) teljesül.

A 60 fps a kijelző frissítési plafonja (vsync), ezért a tartalék ebből nem látszik. A rajzolási
terhelés a Task 6 mérése szerint a stresszmentésen kb. 316 rajzolási hívás és 872 ezer háromszög
képkockánként (WebGL2 `drawElements*`/`drawArrays*` számlálóval), ennek kb. 720 ezer része az
állatoké az árnyékmenettel együtt.

## Relatív költség a plafon alatt (2026-12-05)

A spec Anti-céljai szerint a rögzített stresszmentés fps-e legfeljebb 5%-kal romolhat. A laptop
felbontásán minden build a 60 fps-es plafonon fut, ott ez nem mérhető. Ezért a mérés nagyobb
felbontáson készült, ahol minden build a plafon alatt marad.

- **Eszköz:** `tools/fpsAb.ts` (a használata a fájl elején). Külön Chrome indul ideiglenes profillal,
  emulált 2560×1264 CSS px-es nézettel, DPR 2-vel (5120×2528 képpont, a laptopos vászon kb. négyszerese;
  a játék legfeljebb DPR 2-vel rajzol). A vsync bekapcsolva marad.
- **Menet:** a két build felváltva (A, B, A, B), buildenként 12 s várakozás, majd 3 × 10 s mérés;
  összesen buildenként 6 mérés átlaga. Mérés közben a gépen semmi más nem futott.
- **Ellenőrzés:** minden körről képernyőkép készült. A kiinduló build (`ce034df`) a vegyes és a 20.
  szintű mentést sérültnek vette (még nem ismerte a bennük lévő fajokat) és üres játékot rajzolt,
  ezért ott nincs érvényes összehasonlítás.
- **Elvetett módszer:** a Chrome vsync és képkockakorlát nélkül (`--disable-gpu-vsync`,
  `--disable-frame-rate-limit`) nem használható, mert akkor a `requestAnimationFrame` nem várja meg a
  videókártyát (1024 fps-t mért).

| Összehasonlítás (rögzített stresszmentés) | A: fps / p95 | B: fps / p95 | B az A-hoz |
| --- | --- | --- | --- |
| A = `ce034df` (az ág kiindulása), B = `294722a` | 42,1 / 29,1 ms | 29,9 / 38,9 ms | −29,0% |
| A = `4013a6b` (erdő előtt), B = `294722a` | 29,1 / 39,7 ms | 27,1 / 44,0 ms | −7,0% |

A mostani build (`294722a`) ugyanezen a felbontáson: vegyes mentés 24,4 fps (p95 48,0 ms), 20. szintű
mentés 26,2 fps (p95 43,9 ms).

**Értelmezés:** a romlás kb. négyötöde már az erdő előtt megvolt (állatmodellek, díszek, sétáló
látogatók; az állatok az árnyékmenettel képkockánként kb. 720 ezer háromszöget rajzolnak), az erdő és a
záró javítások kb. 7%-ot tesznek hozzá. Ugyanaz a build két külön mérésben kb. 10%-kal eltérhet
(29,9 és 27,1 fps), ezért csak a felváltva mért párok vethetők össze.

**Döntés (Alex, 2026-12-05):** az 5%-os határ túllépését ezen az ágon elfogadjuk, mert a laptopon minden
mentés a plafonon fut. A tartalékot a tabletes kör állítja vissza (lásd lent).

## Nagyobb létszám (tenyésztés 4. terve, 2026-12-07)

A 4. terv kifutónként 3–10 állatot enged (a kölyök is beleszámít), a referenciajátékos pedig vegyes
parkot épít. A rögzített stresszmentés kifutónként rögzítetten 4 állatot tesz be, ezért a nagyobb
létszámot a 30. szintű mentés mutatja (`pnpm stress-save --level 30`): a referenciajátékos a 23. napon,
35 kifutó, 197 állat, mind modelles faj.

- **Eszköz és nézet:** `tools/fpsAb.ts` a laptop felbontásán (1707×842 CSS px, DPR 1,5), buildenként
  3 kör × 3 × 10 s, felváltva. Minden körről képernyőkép készült, mindkét build a teljes parkot rajzolta.
- **Buildek:** A = `19e1edb` (az ág kiindulása, a game feel B csúcsa), B = `2609908`. A `main` (`6c5b64c`)
  ezen az ágon készült mentést sérültnek veszi (a game feel B mentési mezőit még nem ismeri) és üres
  játékot rajzol, ezért vele nincs érvényes pár.

| Mentés | A: fps / p95 | B: fps / p95 | B az A-hoz |
| --- | --- | --- | --- |
| 30. szintű mentés (35 kifutó, 197 állat) | 49,2 / 33,4 ms | 49,4 / 33,4 ms | +0,3% |
| Rögzített stresszmentés (30 kifutó, 120 állat) | 59,9 / 17,0 ms | 60,0 / 16,9 ms | +0,3% |

**Értelmezés:** a 4. terv kódja ugyanazon a mentésen nem lassít. A 30. szintű park a kaput (átlag ≥ 48)
kevéssel teljesíti, és a p95 33,4 ms: a képkockák egy része már nem fér bele a 16,7 ms-ba, és a vsync
miatt 33,3 ms-ra ugrik. A lassulást tehát a nagyobb park okozza, nem az új kód. A tartalékot a tabletes
kör (egyszerűsített állatmodellek, állatárnyék) adhatja vissza.

Egy korábbi, kétkörös mérésben B a rögzített mentésen egy körben 39 fps-t mért (a másikban 60-at);
a fenti háromkörös ismétlésben mind a 9 mérés a plafonon volt, ezért ezt egyszeri zavarnak veszem.

### Legrosszabb eset: 298 állat (2026-12-08)

A spec „akár 300 állat”-ot ír, ezt a teli mentés méri (`pnpm stress-save --full`): 35 kifutó, mindegyik a
létszámkorlátig töltve a négy legnagyobb létszámú modelles fajjal (vízidisznó 10, mosómedve, róka és vörös
panda 8), összesen 298 állat. Ugyanaz a módszer, mint fent; B = `e38eec0`.

| Mentés | A: fps / p95 | B: fps / p95 | B az A-hoz |
| --- | --- | --- | --- |
| Teli mentés (`--full`, 35 kifutó, 298 állat) | 44,0 / 33,5 ms | 44,0 / 33,5 ms | −0,1% |

A kapu (átlag ≥ 48) itt nem teljesül. Egy előzetes mérés ugyanennyi állattal, de a 30. szintű park
elrendezésében (14 bolt) 42,9 / 43,9 fps-t adott, tehát az eredmény nem a mentés elrendezésén múlik.

**Döntés (Alex, 2026-12-08):** a létszámok maradnak (kicsi 8/10, közepes 5/6, nagy 3/4). A 298 állatos park
szélsőséges eset, a referenciajátékos valódi parkja (197 állat) a kapun belül van. A tartalékot a tabletes kör
állítja vissza (lásd lent), és ennek a mentésnek is a kapun belül kell lennie utána.

### Minden faj modellel (2026-12-09)

A hét addig modellre váró faj (teknős, szurikáta, bölény, rénszarvas, hiéna, leopárd, orrszarvú) és a 21
színváltozat bekerült a játékba, ezért a mentések parkja megváltozott. Mindkét mentés ezen az ágon készült:

- `pnpm stress-save --level 30`: a referenciajátékos a 23. napon, 35 kifutó, 185 állat 18 fajból, ebből 50 az
  új fajokból; látható színváltozat nincs benne.
- `pnpm stress-save --full`: 35 kifutó, 316 állat 4 fajból (a négy legnagyobb létszámú modelles faj most a
  szurikátát is tartalmazza), ebből 90 az új fajokból.

Ugyanaz a módszer, mint fent (1707×842 CSS px, DPR 1,5, buildenként 3 kör × 3 × 10 s, felváltva, minden körről
képernyőkép). A = `main` (`53a1a7f`), B = `8ad536f`. A `main` az új fajok állatait nem rajzolja ki (náluk még
nincs modell), ezért A kevesebb állatot mutat: a különbség az új állatok ára, nem a kódé.

| Mentés | A: fps / p95 | B: fps / p95 | B az A-hoz |
| --- | --- | --- | --- |
| 30. szintű mentés (185 állat; A ebből 135-öt rajzol) | 59,9 / 16,9 ms | 48,0 / 33,4 ms | −19,9% |
| Teli mentés (316 állat; A ebből 226-ot rajzol) | 48,8 / 33,4 ms | 38,0 / 33,5 ms | −22,1% |

**Értelmezés:** a 30. szintű park a kaput (átlag ≥ 48) épp csak tartja: a B 9 méréséből 5 48 alatt volt
(46,7–49,6). A 2026-12-07-i 197 állatos park 49,2-t adott; most kevesebb állat van, de 18 különböző faj. Hogy a
több külön modell okozza-e a lassulást, nem mértük. A teli park 316 állattal 38 fps, a 2026-12-08-i 298 állatos 44-gyel
szemben. A tartalékot a tabletes kör állíthatja vissza (lásd lent).

### Árnyék a telken kívül (2026-12-10)

A telek szélén álló víztorony árnyéka a rács szélén elvágódott (#27): az árnyékkamera csak a rácsot és 2 sort
fedett le, és a telken kívül semmi nem fogadott árnyékot. Két változatot mértünk a 30. szintű mentésen
(`pnpm stress-save --level 30`: 35 kifutó, 185 állat), ugyanazzal a módszerrel, mint fent. A = `b9c78c1`.

| Változat | A: fps / p95 | B: fps / p95 | B az A-hoz |
| --- | --- | --- | --- |
| B: kamera +4 mező, a talaj, a díszletek és a fák koronái is fogadnak árnyékot | 47,1 / 33,4 ms | 45,5 / 33,4 ms | −3,4% |
| C: kamera +4 mező, csak a talaj fogad árnyékot | 46,5 / 33,4 ms | 47,9 / 33,4 ms | +3,1% |

**Értelmezés:** a koronák árnyékfogadása mérhetően drága, a talajé a szóráson belül van, ezért a C került be. Az
A két mérése (47,1 és 46,5) a 2026-12-09-i 48,0 alatt van ugyanazzal a kóddal és mentéssel: a laptop állapota
ennyit szór, a kapu tartaléka nulla.

### Gondozási buborékok (2026-12-12)

A gondozás csomag minden gondozásra váró kifutó fölé egy drei `Html` buborékot tesz (`src/render/CareBubbles.tsx`).
A legrosszabb esetet a teli mentés adja (`pnpm stress-save --full` a `main` kódjával: 35 kifutó, 316 állat), minden
kifutó minden mérőjét üresre állítva, így a B mind a 35 buborékot rajzolja. A módszer a fenti: `tools/fpsAb.ts` a
laptop felbontásán (1707×842 CSS px, DPR 1,5), buildenként 3 kör × 3 × 10 s, felváltva. A képernyőképeken mindkét
build a teljes parkot rajzolta, a B a 35 buborékot is. A = `main` (`4994bc4`), B = `6980a56`.

| Mentés | A: fps / p95 | B: fps / p95 | B az A-hoz |
| --- | --- | --- | --- |
| Teli mentés, minden mérő üres (35 buborék) | 41,7 / 33,5 ms | 42,6 / 33,5 ms | +2,0% |

**Értelmezés:** a 35 buborék a szóráson belül van (a mérések 40,1 és 43,4 fps között szórnak), a sprite-os B
megközelítésre nincs szükség. A teli park mindkét builddel 48 fps alatt fut, ezt a buborékok nem rontják.

### Fajonkénti mozgás (2026-12-13)

A #48 csomag 11 fajnak saját klipcsomagot ad, minden fajnak vérmérsékletet (`src/render/temper.ts`), a csoportos
fajoknak laza csordát (ez a mérés után kikerült, lásd a #48 specet). A teli mentés (`pnpm stress-save --full`) csak
négy fajt tartalmaz, ezért az első 11 kifutóban a fajt a 11 új klipes fajra cseréltük, kifutónként 4 állattal
(35 kifutó, 260 állat). A mentés így készült:

```sh
pnpm stress-save --full model-trial/stress-motion.json
node -e '
const fs = require("fs"); const p = "model-trial/stress-motion.json"; const s = JSON.parse(fs.readFileSync(p, "utf8"));
const ids = ["tiger","leopard","cheetah","zebra","donkey","deer","reindeer","bison","wolf","hyena","fox"];
const habitats = s.objects.filter((o) => o.animals);
ids.forEach((id, i) => { habitats[i].animals = habitats[i].animals.slice(0, 4); habitats[i].animals.forEach((a) => (a.speciesId = id)); });
fs.writeFileSync(p, JSON.stringify(s));'
```

A módszer a fenti: `tools/fpsAb.ts` a laptop felbontásán (1707×842 CSS px, DPR 1,5), buildenként 3 kör × 3 × 10 s, felváltva. A
két build statikus szerverről futott (`python -m http.server`), mert a Vite egyszerre csak egy `preview`-t enged. A
képernyőképeken mindkét build a teljes parkot rajzolta. A = `main` (`5497ca0`), B = `ffe0213`.

| Mentés | A: fps / p95 | B: fps / p95 | B az A-hoz |
| --- | --- | --- | --- |
| Teli mentés, 11 kifutóban az új klipes fajok | 46,2 / 33,4 ms | 46,3 / 33,4 ms | +0,3% |

**Értelmezés:** a különbség a szóráson belül van (A: 44,8–47,4 fps, B: 45,2–47,1 fps). Az új klipek, a vérmérséklet
és a csorda nem rontja mérhetően az fps-t.

## Apró mozgások: farok, fül, fej (2026-12-25)

`tools/fpsAb.ts` a laptop felbontásán (1707×842 CSS px, DPR 1,5), 3 kör × 2 × 8 s, felváltva, a teli mentéssel
(`pnpm stress-save --full`: 35 kifutó, 316 állat). A = `ca3ba64` (`main`), B = ugyanez az apró mozgásokkal. A képernyőkép szerint a B
a teljes parkot rajzolta.

| Mentés | A: fps / p95 | B: fps / p95 | B az A-hoz |
| --- | --- | --- | --- |
| Teli mentés (316 állat) | 40,8 / 33,5 ms | 39,4 / 33,5 ms | −3,3% |

**Módszer:** egy projektmappából egyszerre csak egy `vite preview` futhat (`vite:command-lock`), a második csendben leáll, és a mérés a
Chrome hibaoldalát méri 60 fps-sel. Az A változatot ezért külön mappából kell kiszolgálni, és a képernyőképeket mindig meg kell nézni.

## Etetőtálcák (2026-12-26)

Ugyanaz a mérés (`tools/fpsAb.ts`, 1707×842 CSS px, DPR 1,5, 3 kör × 2 × 8 s, felváltva, teli mentés). A = `019b023` (`main`), B = ugyanez az
etetőtálcákkal. A képernyőkép szerint a B a teljes parkot rajzolta.

| Mentés | A: fps / p95 | B: fps / p95 | B az A-hoz |
| --- | --- | --- | --- |
| Teli mentés (316 állat) | 38,7 / 33,5 ms | 39,2 / 33,5 ms | +1,3% |

**Értelmezés:** a különbség a szóráson belül van (A: 36,8–39,7 fps, B: 35,3–41,6 fps).

## Napszakok és lámpafény (2026-12-26)

Ugyanaz a mérés, a teli mentésben mind az 50 ösvényen egy-egy lámpással. A = `f8bb716` (`main`), B = a napszakokkal, a mérés idejére állandó
estére állítva (minden lámpafény látszik, ez a legrosszabb eset).

| Kör | A: fps | B: fps |
| --- | --- | --- |
| 1. | 41,4 / 39,1 | 40,9 / 38,8 |
| 2. | 27,7 / 28,5 | 30,4 / 27,6 |
| 3. | 23,1 / 26,7 | 24,0 / 25,2 |
| Átlag | 31,1 | 31,1 |

**Értelmezés:** nincs mérhető különbség. A 2. és a 3. körre a gép mindkét változatnál lelassult (az okát nem vizsgáltuk), ezért az átlag nem
vethető össze a korábbi mérésekkel, csak a két változat egymással.

## Több látogató: 40 helyett 60 alak (2026-12-26)

`tools/fpsAb.ts`, 1707×842 CSS px, DPR 1,5, teli mentés. A = `860c748` (`main`, 40 alak), B = a mérés idejére fixen 60 alakra állítva
(a valódi skála ebben a mentésben 37-et adna).

| Mérés | A: fps | B: fps |
| --- | --- | --- |
| 8 kör × 1 × 6 s, 5 s várakozással | 29,9 (20,3–38,6) | 29,5 (22,9–40,0) |
| 1–2. kör ebből, a gép lassulása előtt | 38,6 / 37,8 | 39,4 / 40,0 |

**Értelmezés:** nincs mérhető különbség. A gép kb. egy perc folyamatos terhelés után mindkét változatnál 20–30 fps-re lassul. Emiatt egy első,
3 × 2 × 8 s-os mérés (A 31,6, B 28,9) nem volt használható: a lassulás a két változatot nem egyformán érte. Rövid, sűrűn váltott körökkel kell mérni.

## Kifutó-berendezés (2026-12-26)

`tools/fpsAb.ts`, 1707×842 CSS px, DPR 1,5, `pnpm stress-save --full` (35 kifutó, mindben egy elem, 316 állat), 6 kör × 1 × 6 s, 5 s várakozással.
A = ugyanez a változat, de az elemek kirajzolása nélkül, B = az elemekkel.

| | A: fps | B: fps |
| --- | --- | --- |
| Átlag (szélső körök) | 41,4 (39,4–42,3) | 40,5 (37,5–42,3) |

**Értelmezés:** nincs mérhető különbség. A két `vite preview` külön gyökérmappából fusson: közös mappából a második el sem indult, és a mérés
egy hibaoldalt mért 60 fps-sel. A képernyőképeket ezért mindig meg kell nézni.

## Egyszerűbb állatformák és minőségi szintek (2026-12-26)

Teli mentés (`pnpm stress-save --full`: 35 kifutó, mindben berendezés, 316 állat), 1707×842 CSS px, DPR 1,5, látható Chrome-ablakban.

**Mi mennyit hoz.** Egy oldalon, egy ideiglenes kapcsolóval felváltva, 3 × 4 mp változatonként, az alap 12 méréssel:

| Változat | fps | A CPU rajzolási ideje |
| --- | --- | --- |
| Alap (`ea65e6a`) | 38,9 (36–40) | 9,0 ms |
| Állatok 3000 helyett 800 háromszöggel | 45,6 | 9,9 ms |
| Ugyanez csak az árnyékukban | 38,3 | 9,2 ms |
| Árnyék minden 2. képkockában | 42,5 | 7,6 ms |
| 1024-es árnyéktérkép 2048 helyett | 38,3 | 9,0 ms |
| Állatárnyék nélkül | 44,4 | 6,8 ms |
| Minden árnyék nélkül | 50,8 | 6,6 ms |
| Animáció minden 2. képkockában / soha | 39,7 / 38,0 | 8,5 / 9,0 ms |
| DPR 1,25 / 1 | 40,3 / 45,4 | 9,3 / 8,3 ms |
| Állatok nélkül | 59,4 | 5,3 ms |
| 800 háromszög, árnyék és animáció minden 2. képkockában | 56,1 | 7,7 ms |

A teli parkban képkockánként 2,24 millió háromszög volt az árnyékmenettel együtt; ezt főleg a videokártya fogja. Az animáció ritkítása és a kisebb
árnyéktérkép nem hoz mérhetőt, ezért kimaradt.

**A textúra.** Csak az alakot figyelve a 800 háromszöges zebra és tigris csíkjai széttörtek. Nyolc fajon az átlagos színhiba (255-ből) 44,3 volt; a
textúra helyzetét is figyelve 800 háromszöggel 11,3, 1200-zal 7,4. Ez utóbbi került be.

**A kész változat** (`tools/fpsAb.ts`, `--runs 1 --seconds 6 --settle 6`, felváltva):

| | A: fps | B: fps |
| --- | --- | --- |
| A = `ea65e6a`, B = magas szint, 5 kör | 38,1 (34,9–39,6) | 51,9 (48,1–55,8), +36% |
| A = magas, B = közepes szint, 4 kör | 51,9 (48,6–53,8) | 60,0 (a kijelző határa) |

A gép melegedése utáni sebességet és az alacsony szint végleges értékét külön nem mértük. Az alacsony szint a közepesnél nem lehet mérhetően gyorsabb ezen a
gépen, a gyengébb gépeknek szól.

## Hálózati méret

| Eset | Letöltött adat | Ebből |
| --- | --- | --- |
| Új játék | 1,54 MB (`decodedBodySize`); átvitelben kb. 0,5 MB | JS és CSS 1,45 MB (átvitelben 399 kB), 7 tárgy 94 kB, ikonok 3,7 kB, állatmodell nincs |
| Rögzített stresszmentés, üres gyorsítótárral | 3,32 MB (`transferSize`) | 4 állatmodell 2,35 MB, 27 tárgy 564 kB, JS és CSS 399 kB |
| Vegyes mentés | 14,2 MB (`decodedBodySize`) | 20 állatmodell 12,0 MB |
| 20. szintű mentés | 6,8 MB (`decodedBodySize`) | 8 állatmodell 4,8 MB |

Indításkor csak a mentésben szereplő fajok modelljei töltődnek le (az új játék egyet sem tölt). Az ág
előtti hálózati méretet nem mértük.

## Tablet (Galaxy Tab S7 FE)

Nem mért, későbbi optimalizálás. Alex döntése (2026-12-03): a laptopon legyen szép és élvezhető, a
tablet másodlagos. A legnagyobb tartalék az állatok háromszögszáma (kb. 720 ezer képkockánként az
árnyékmenettel): egyszerűsített állatmodellek vagy az állatárnyék elhagyása a tableten. A tabletes kör
ezzel a plafon alatti méréssel (`tools/fpsAb.ts`) ellenőrizze a javulást, és a teli mentésen
(`pnpm stress-save --full`) a laptopos kaput is.
