# Tenyésztés: terv (2. fázis, első projekt)

Dátum: 2026-12-05. A fő terv (`2026-11-26-zoo-game-design.md`) 2. fázisának első része. Az előző projekt
(`2026-12-03-animals-and-visuals-design.md`) 27 fajt hozott modellel, 7 modellre vár.

## Szándék

Alex szavaival a tenyésztés legyen **mély**: saját rendszer, amire a játékos visszajár, ne egy mellékgomb.
Az irányelv: **élvezetes legyen, és ott tükrözze a valóságot, ahol az is izgalmas.** A fajok és az alfajok
valódi nevet kapnak, a szaporítás valós szabályokat követ, ahol ettől jobb lesz a játék.

A mélységet a **tervezés** adja, nem a szerencse: a játékos családfát épít, és kitalálja, kit kivel
párosítson, hogy például fehér tigris szülessen.

## Célok

- Kölykök születnek a kifutókban, magától nagyon lassan, gyorsítva díjért.
- A kölyök felnő: magától hosszabb idő alatt, vagy a Tenyészközpont bölcsődéjében gyorsabban.
- Az állatoknak nevük, nemük, koruk, szüleik és génjeik vannak, és ezek láthatók.
- Lappangó színváltozatgének öröklődnek; a hordozókat génteszt mutatja ki.
- A rokon állatok párosítása gyengébb eredményt ad, ezért a családfának tétje van.
- A szimulált játékos is tenyészt, a szintgörbe ezzel együtt van hangolva.

## Nem cél (ebben a projektben)

- **Alfajok beszerzése** (csere, szafari, események): a földrajzi alfajok (lásd Tartalom) ebben a
  projektben adatként és modellként készülnek elő, de a játékos csak a későbbi fázisokban jut hozzájuk.
- **Állatkönyv** (enciklopédia valós tényekkel, rajzolt családfa-nézettel): külön projekt.
- **Mancsnyom, kifutófejlesztés, biombónusz:** külön projekt.
- **Öregedés:** a kor csak információ (kölyök vagy felnőtt, „3 napos”). Nem hat a szaporodásra, és az
  állat nem pusztul el (a fő terv alapszabálya: az elhanyagolásnak sincs büntetése).

## Anti-célok

- Szerencsejáték-gép: ritkaság csak szerencséből, feláldozásból vagy fizetésből. (Ezért nincs labor.)
- Könyvelés döntés nélkül: olyan szabály, amitől a játékosnak nincs érdekes döntése, és az eredménye
  sem látszik (ezért maradt ki az öregedés hatása).
- Vakon eladás: eladni csak úgy lehessen, hogy látszik, kit adsz el.
- Üres szint: olyan szintlépés, amivel semmi nem nyílik meg.
- A laptop teljesítménye ne essen a 48 fps-es kapu alá (a kölykök is állatok, beleszámítanak).

## Megközelítések

### Honnan jön a ritkaság

1. **Labor feláldozással (az eredeti):** két állatot feláldozva, szerencsével jön egy ritkább alfaj.
   Egyszerű, de szerencsejáték, és nem valósághű.
2. **Kétféle ritkaság (választott):** a **földrajzi alfaj** (grant-, chapman-zebra) beszerezhető, de
   tenyésztéssel nem „terem”: két chapman-zebrának chapman-zebra a csikója. A **színváltozat** (fehér
   tigris, fekete párduc) lappangó génből születik, ahogy a valóságban; ezt lehet tervezett tenyésztéssel
   előállítani. Alex választotta, mert valósághű és döntésekre épül.

### Hogyan indul a szaporítás

1. **Magától:** pár + szabad hely, idővel kölyök. Él az állatkert, de nincs mit eldönteni.
2. **Gombbal (az eredeti):** díj, várakozás, siker vagy kudarc. Kontroll, de az állatkert nem él.
3. **Vegyes (választott):** magától nagyon lassan, és minél ritkább a faj, annál kisebb az esélye, a
   legritkábbaknál nulla. Díjért gyorsítható párosítás. Alex választotta.

### Hogyan telnek az események

1. **Előre kisorsolt időpontok (választott):** az esemény idejét a mentés véletlenmagjából sorsoljuk és
   eltároljuk; egy tiszta függvény dolgozza fel a lejárt eseményeket. Bezárva is ugyanaz történik, a
   szimulátor és a tesztek ugyanazt hívják. A mostani mérők is időpontokból számolnak.
2. **Dobás játék közben:** percenkénti dobás, bezárt időre utólagos lejátszás. Lassú, nehezen tesztelhető.

### Családfa

1. **Teljes fa külön tárolva:** ugyanaz az információ kétszer, két helyen kell frissíteni.
2. **Szülők + törzskönyv (választott):** minden állat a két szülőjét tárolja; egy törzskönyv az eladott
   állatokat is megőrzi, így a fa nem szakad meg. Testvér, nagyszülő, rokonság ebből számolódik.

### Épület

1. **Labor és bölcsőde (az eredeti):** feláldozás nélkül a labornak nem marad feladata.
2. **Egy Tenyészközpont (választott):** bölcsőde és génteszt egy helyen, bővíthető helyekkel. A
   valóságban is az állatkert tenyészközpontjában van az állatorvos és a nevelde.

## A rendszer

### Állat

Minden állatnak van: **neve** (fajhoz illő névlistából automatikusan, a játékos átnevezheti), **neme**,
**születési ideje** (vásárolt állatnál a vásárlásé), **két szülője** (vásárolt állatnál nincs),
**alfaja** (alapból a faj alapalfaja) és **génjei**.

Az **állat adatlapja** (a kifutó panelen az állat sorára kattintva) mutatja: név (átnevezhető), nem,
kor (kölyök vagy felnőtt, „3 napos”), szülők, testvérek, kölykök (kattintva odaugrik; eladott állat
szürkén), a génteszttel ismert gének, és figyelmeztetést, ha az eladás után nem maradna pár, vagy az
állat éppen párosításban vagy bölcsődében van. **Eladás és áthelyezés csak innen indul**; a kifutó
listájáról az Eladás gomb lekerül.

**Áthelyezés:** egy állat átkerülhet egy másik kifutóba, ha ott ugyanaz a faj él (vagy üres), és van
hely.

A név az első szövegmező a játékban; a nyíl-billentyűs pásztázás már kihagyja a szövegmezőket.

### Kölyök

- **Létszám:** a kölyök beleszámít a kifutó létszámába (a faj `maxAdults` értékéig). Ha a kifutó tele
  van, nem születik kölyök, és párosítás sem indítható.
- **Neme** születéskor dől el, véletlenül.
- **Felnövés:** magától, a faj szerinti hosszabb idő alatt, vagy a Tenyészközpont bölcsődéjében
  gyorsabban. A felnőtt kölyök ugyanolyan állat, mint a többi: tartható, eladható, párosítható.
- **Mit ad:** születéskor XP-t; amíg kölyök, extra vonzerőt (a kisállatok a valóságban is
  látogatócsalogatók). Kölyök nem párosítható.
- **Külső:** a felnőtt modell kicsinyítve, élénkebb mozgással (a fő terv szerint). Ahol a valóságban a
  kölyök másképp néz ki, és ez izgalmas (a vaddisznó csíkos malaca), ott színváltozatos textúrát kaphat;
  ez a tartalomlista része, nem feltétel.

### Születés

- **Spontán:** ha egy kifutóban él legalább egy felnőtt hím és egy felnőtt nőstény, és van szabad hely,
  a következő spontán születés idejét a játék kisorsolja. Ha több felnőtt hím vagy nőstény él ott, a
  szülőpárt születéskor a véletlen választja (Alex döntése): a háttérben születő kölyök meglepetés, a
  tervezés a párosításban és az állatok elhelyezésében van. Ez **nagyon lassú**, és a faj **ritkasági
  fokától** függ; a legritkább fokon nulla (ott csak párosítással jön kölyök).
- **Párosítás (gyorsított):** a játékos az adatlapon vagy a kifutó panelen kiválaszt egy hím és egy
  nőstény felnőttet ugyanabból a kifutóból, díjat fizet, várakozás után a siker esélye szerint kölyök
  születik. A díj, az idő és az esély a ritkasági fokból és a rokonságból jön. Párosítás alatt a két
  állat nem adható el és nem helyezhető át.
- **Ritkasági fok:** fajonként egy adat (például 1-től 4-ig), ez dönti el a spontán gyakoriságot, a
  párosítás díját, idejét és esélyét. A ritkább fajok a valóságban is nehezebben szaporodnak.
- **Fizetés** (a tervező döntése): a párosítás, a bölcsőde és a génteszt díja **alappénzben** (érme)
  van. Prémiumos gyorsítás és biztos siker a 3. fázis (célok és prémium) része; ott sem lehet vele egy
  színváltozatot kikényszeríteni, mert az a szülők génjein múlik (anti-cél). A fő terv korlátja marad:
  a bölcsőde ideje a legritkább fajnál se legyen több kb. 4 óránál.
- **Sikertelen párosítás** (a tervező döntése): a díj elvész, és a pár egy pihenőidő után párosítható
  újra (a valóságban is így van). Így a kudarc valódi költség, de nem lehet gyors egymásutánban
  újrapróbálni. A siker csak azt dönti el, születik-e kölyök; hogy milyen géneket kap, azt mindig az
  öröklés.

### Gének és színváltozatok

- Egy fajnak 0, 1 vagy több **színváltozat-génje** lehet (például tigris: fehér, arany). Minden gén
  két másolatban van az állatban. A legtöbb gén **lappangó** (recesszív): a színváltozat akkor látszik,
  ha mindkét másolat a színváltozaté; egy másolattal az állat **hordozó**, de nem látszik rajta. Néhány
  gén a valóságban **domináns** (a fekete farkasé): ott egy másolat is elég, hordozó nincs. Hogy melyik
  melyik, a gén adata.
- **Öröklés:** a kölyök mindkét szülőtől véletlenül kap egy-egy másolatot (mendeli öröklés). Két hordozó
  kölykeinek kb. negyede színváltozatos, fele hordozó.
- **Több gén egyszerre** (tigris: fehér és arany is): ha egy állaton két színváltozat is látszana, a
  textúrák közül egy előre rögzített sorrend dönt (adat), új kombinált textúra nem kell.
- **Vásárolt állat:** fajonként kis eséllyel hordozó (adat), színváltozatosan nem vásárolható.
- **Génteszt** (Tenyészközpont): kimutatja egy állat génjeit; addig a játékos csak a kölykökből
  következtethet. Az ismert gének az adatlapon látszanak.
- **Színváltozat csak modellel:** egy gén csak akkor él a játékban, ha a színváltozat textúrája
  elkészült (a mostani `SPECIES_WITH_MODEL` szabály mintájára).
- **Mit ér egy színváltozat** (a tervező döntése, a fő terv „egyre ritkább és vonzóbb” elve szerint):
  a színváltozatos állat **több vonzerőt** ad, és **drágábban adható el**, mint a faj alapállata. A
  pontos szorzó a builderé. A szimulált játékos nem hajt színváltozatra (azok bónuszok), így a
  szintgörbe nem függ a szerencsés születésektől.

### Rokonság

- A rokonsági fokot a családfa számolja (a két szülő közös ősei alapján).
- **Rokon pár:** a párosítás esélye csökken, a génteszt és az adatlap figyelmeztet („testvérek”).
  Spontán születés rokon pártól is lehet, kisebb eséllyel.

### Tenyészközpont

- Egy épület (a pályára rakható, mint a boltok), egy nyitó szinttől.
- **Bölcsőde-hely:** egy kölyök oda kerül, ott gyorsabban nő fel, utána visszakerül a kifutójába (vagy
  ha az tele van, a játékos választ másik kifutót; ezt a builder dönti el, lásd lent).
- **Génteszt-hely:** egy állat tesztje időbe telik és díjba kerül.
- **Helyek száma** bővíthető (pénzért, később mancsnyomért), és az új helyek szintekhez kötött
  nyitásként a „minden szinten nyíljon valami” szabályt is szolgálják.

### Rokon fajok párosítása

Alex szerint lehetséges, de nem feltétel. **Javaslat:** csak ott, ahol a valóságban is van termékeny
hibrid, és az izgalmas: egypúpú teve × kétpúpú teve → hibrid teve (a valóságban gyakori). Az
orrszarvúk és az elefántok között nincs valós hibrid, ott nem. Ha bonyolítja az első projektet, kimarad.

## Előrehaladás és egyensúly

- **A szimulált játékos is tenyészt** (spontán születés, párosítás, bölcsőde, génteszt), és a
  szintgörbe ezzel együtt hangolódik (`pnpm simulate --calibrate`, a teljes tartalmon, ahogy most).
- **Hosszabb késői szintek:** a 10. szinttől most fix 30 aktív perc. Ez a 15. szint körül induljon
  lassan felfelé, és a 30. szint körül álljon meg 45 percnél. A korai szintek nem változnak.
- **Megmarad:** egy szint naptárban legfeljebb 2 napig tart (teszt őrzi).
- **Nem minden szinten új faj**, de **minden szinten nyíljon valami** (faj, kifutótípus, dísz,
  Tenyészközpont-hely, génteszt, később alfajforrás). A pontos nyitási sorrend és a görbe meredeksége a
  szimulátorral áll be; a szabályokat teszt őrzi.

## Tartalom

**Ebben a projektben** (Alex döntése): a tenyésztés a mostani 27 modelles fajjal épül meg. Közben
legalább egy színváltozat, a **fehér tigris** textúrája elkészül, hogy a génes út elejétől végéig
kipróbálható legyen. Az új fajok és a többi textúra az adatokba kerül, ahogy elkészülnek (a modellre
váró fajok mintájára). A színváltozat textúrája a játékban lévő modellre cserélődik (Retexture az
eredeti UV-vel, lásd `docs/art/animal-models.md`), új rig és animáció nem kell.

Ez a lista a modellgyártás alapja (a promptok: `docs/art/meshy-prompts-phase2.md`). A nevek valódiak.
Minden sor javaslat; a végleges kört Alex dönti el a kreditkeret szerint.

**Modelltípusok:**
- **Új faj:** saját modell (kép, 3D, rig, animációk), kb. 35 kredit.
- **Színváltozat és a legtöbb alfaj:** ugyanaz a háló új textúrával (Meshy Retexture). A csontváz és az
  animációk megmaradnak.
- **Formában eltérő alfaj vagy nem:** saját modell (mint az egy- és kétszarvú orrszarvú).
- **Méretben eltérő alfaj** (kodiak medve, borneói törpeelefánt): ugyanaz a modell más méretarányban,
  modell nem kell.
- **Kölyök:** a felnőtt kicsinyítve, modell nem kell.

### Nemek közti különbség

A valóságban több fajnál a hím és a nőstény jól láthatóan különbözik. Ahol ez izgalmas, a nőstény saját
modellt kap (ez a promptok között külön szerepel):
- oroszlán: a nősténynek nincs sörénye;
- gímszarvas: a nősténynek nincs agancsa (a rénszarvasnál mindkettőnek van, ott nem kell);
- gorilla: a hím ezüsthátú, a nőstény kisebb (retexture és méret elég).

### A meglévő fajok alfajai és színváltozatai

| Faj | Földrajzi alfajok (későbbi beszerzés) | Színváltozat-gének (ebben a projektben) |
| --- | --- | --- |
| Zebra (alföldi zebra) | Grant-zebra (alap), Chapman-zebra, Burchell-zebra, Crawshay-zebra | aranyzebra (amelanisztikus) |
| Szamár | Poitou-szamár (hosszú szőr) | fehér szamár (Asinara) |
| Alpaka | huacaya (alap), suri (hosszú fürtök) | fekete, barna, fehér színváltozat |
| Gímszarvas | skót gímszarvas, közép-európai gímszarvas (alap) | fehér szarvas (leucisztikus) |
| Vörös róka | | ezüstróka, keresztróka |
| Szürke farkas | eurázsiai (alap), sarki farkas (fehér), mexikói farkas | fekete farkas (domináns) |
| Mosómedve | | albínó |
| Vaddisznó | | (a malac csíkos: kölyökkülső) |
| Vörös panda | himalájai (alap), kínai vörös panda | |
| Óriásteknős | galápagosi kupolapáncélos (alap), nyeregpáncélos (saját modell) | |
| Nílusi krokodil | | albínó |
| Egypúpú teve | | fehér teve |
| Rénszarvas | tundrai (alap), erdei rénszarvas, spitzbergai rénszarvas (rövid lábú, saját modell) | fehér rénszarvas |
| Gepárd | délkelet-afrikai (alap), ázsiai gepárd | királygepárd (recesszív, valós) |
| Bölény | síksági bölény (alap), erdei bölény | fehér bölény |
| Barnamedve | eurázsiai (alap), grizzly, kodiak (nagyobb), szíriai barnamedve (világos) | |
| Leopárd | afrikai (alap), amuri leopárd, perzsa leopárd | fekete párduc (melanisztikus, recesszív) |
| Tigris | bengáli (alap), szumátrai tigris, amuri tigris, maláj tigris | fehér tigris, aranytigris |
| Ázsiai elefánt | indiai (alap), szumátrai elefánt, borneói törpeelefánt (kisebb) | |
| Zsiráf | recéshátú (alap), Rothschild-zsiráf, masai zsiráf | fehér zsiráf (leucisztikus) |
| Óriáspanda | | barna panda (qinlingi) |
| Oroszlán | afrikai (alap), ázsiai oroszlán, berber oroszlán (sötét sörény) | fehér oroszlán (Timbavati) |

Alfaj vagy színváltozat nélkül marad (valósághűen vagy mert nem izgalmas): kecske, vízidisznó,
szurikáta, hiéna, okapi, hópárduc, víziló, kétpúpú teve, indiai orrszarvú, orrszarvú, jegesmedve,
elefánt. A tartalom később bővíthető.

### Új fajok (19)

A 7 modellre váró faj (óriásteknős, szurikáta, bölény, rénszarvas, hiéna, leopárd, orrszarvú) is
ebben a körben készül.

**Kétlábúak (8):** császárpingvin, rózsás flamingó, afrikai strucc, emu, csimpánz, nyugati síkvidéki
gorilla, borneói orangután, vörös óriáskenguru. A madaraknál a Meshy kétlábú csontváza emberre készült;
a pingvin próbája dönti el, hogy működik-e (az előző projektben is így volt tervezve).

**Négylábúak (11):** sarki róka (színváltozat: kék róka), törpe víziló, maláj tapír, óriás hangyász,
jávorszarvas, alpesi kőszáli kecske, kék gnú, arab bejza, varacskos disznó, gyűrűsfarkú maki, európai
bölény.

## A builderre bízva

- A konkrét számok: ritkasági fokok, spontán gyakoriság, párosítás díja, ideje és esélye, a felnövés
  ideje, a bölcsőde és a génteszt ideje és díja, a hordozók aránya, a rokonság hatása, a kölyök XP-je
  és vonzereje. A szimulátorral hangolva, a fenti szabályokon belül.
- A Tenyészközpont nyitó szintje, mérete, ára, a helyek bővítése.
- Hova kerül a bölcsődéből a felnőtt, ha a kifutója közben megtelt.
- A névlisták (fajhoz illő, magyar és nemzetközi nevek vegyesen).
- Az adatlap és a párosítás felületének pontos kinézete (a mostani panelek stílusában).
- A mentés formája (törzskönyv, eseményidőpontok). Tesztfázisban vagyunk: mentésmigráció nem kell.
- Hogy a rokon fajok párosítása (hibrid teve) belefér-e ebbe a projektbe.
