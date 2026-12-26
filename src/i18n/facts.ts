/** The facts of the animal book (AlbumPanel) by species id, each with the page it was checked on. */
export const FACTS: Readonly<Record<string, readonly { text: string; source: string }[]>> = {
  zebra: [
    {
      text: 'Minden zebra csíkmintája egyedi, nincs belőle két egyforma.',
      source: 'https://en.wikipedia.org/wiki/Zebra',
    },
    {
      text: 'A zebra naponta akár hét órát is alszik, nappal állva, éjszaka fekve.',
      source: 'https://en.wikipedia.org/wiki/Zebra',
    },
    {
      text: 'A zebrák egymást tisztogatják, és ez erősíti köztük a kapcsolatot.',
      source: 'https://en.wikipedia.org/wiki/Zebra',
    },
  ],
  donkey: [
    {
      text: 'A szamár ordítása több mint három kilométerre is elhallatszik.',
      source: 'https://en.wikipedia.org/wiki/Donkey',
    },
    {
      text: 'A szamár nagy füle messzi hangokat is felfoghat, és talán a hűtésben is segít.',
      source: 'https://en.wikipedia.org/wiki/Donkey',
    },
    {
      text: 'A makacsnak tartott szamár valójában óvatos: nem szívesen tesz olyat, amit veszélyesnek érez.',
      source: 'https://en.wikipedia.org/wiki/Donkey',
    },
  ],
  alpaca: [
    {
      text: 'Az alpakák közös vécéhelyet használnak, és ahol ez van, ott nem legelnek.',
      source: 'https://en.wikipedia.org/wiki/Alpaca',
    },
    {
      text: 'Ha egy alpaka veszélyt észlel, éles, ordításra emlékeztető hanggal riasztja a csapatot.',
      source: 'https://en.wikipedia.org/wiki/Alpaca',
    },
    {
      text: 'A zaklatott vagy ijedt alpaka köpéssel is jelezheti, hogy elege van.',
      source: 'https://en.wikipedia.org/wiki/Alpaca',
    },
  ],
  deer: [
    {
      text: 'A gímszarvasbika minden évben lehullatja az agancsát, majd újat növeszt.',
      source: 'https://en.wikipedia.org/wiki/Red_deer',
    },
    {
      text: 'A növekvő agancsot bársonyos, erekkel teli bőr borítja, amely táplálja a csontot.',
      source: 'https://en.wikipedia.org/wiki/Red_deer',
    },
    {
      text: 'Minden gímszarvasborjú pettyesen születik, és a pöttyei a nyár végére eltűnnek.',
      source: 'https://en.wikipedia.org/wiki/Red_deer',
    },
  ],
  fox: [
    {
      text: 'A vörös róka meghallja az egér cincogását nagyjából száz méterről.',
      source: 'https://en.wikipedia.org/wiki/Red_fox',
    },
    {
      text: 'A vörös róka akár kétméteres kerítést is átugrik, és jól úszik.',
      source: 'https://en.wikipedia.org/wiki/Red_fox',
    },
    {
      text: 'Úgy tűnik, a róka a Föld mágneses terét is segítségül hívja, amikor a hó alatt vadászik.',
      source: 'https://en.wikipedia.org/wiki/Red_fox',
    },
  ],
  wolf: [
    {
      text: 'A farkasfalka rendszerint egy család: a szülőpár és a kölykeik.',
      source: 'https://en.wikipedia.org/wiki/Wolf',
    },
    {
      text: 'A farkas üvöltését jó körülmények között akár 130 négyzetkilométeres területen is hallani.',
      source: 'https://en.wikipedia.org/wiki/Wolf',
    },
    {
      text: 'A farkasok illatjelekkel jelölik ki, meddig tart a területük.',
      source: 'https://en.wikipedia.org/wiki/Wolf',
    },
  ],
  raccoon: [
    {
      text: 'A mosómedve legfontosabb érzéke a tapintás, mellső mancsai rendkívül érzékenyek.',
      source: 'https://en.wikipedia.org/wiki/Raccoon',
    },
    {
      text: 'A mosómedve hátrafordítja a hátsó lábát, így fejjel lefelé is le tud mászni a fáról.',
      source: 'https://en.wikipedia.org/wiki/Raccoon',
    },
    {
      text: 'A mosómedve ügyesen úszik, és akár órákig is a vízben maradhat.',
      source: 'https://en.wikipedia.org/wiki/Raccoon',
    },
  ],
  goat: [
    {
      text: 'A kecske pupillája vízszintes csík alakú, ezért oldalra nagyon széles a látómezeje.',
      source: 'https://en.wikipedia.org/wiki/Goat',
    },
    {
      text: 'A kecske kíváncsi állat, szinte mindent megkóstol, hogy kiderítse, ehető-e.',
      source: 'https://en.wikipedia.org/wiki/Goat',
    },
    {
      text: 'Egyes kutatások szerint a kecske olyan okos, mint a kutya.',
      source: 'https://en.wikipedia.org/wiki/Goat',
    },
  ],
  boar: [
    {
      text: 'A vaddisznó szaglása olyan kitűnő, hogy Németországban kábítószer keresésére is használják.',
      source: 'https://en.wikipedia.org/wiki/Wild_boar',
    },
    {
      text: 'A vaddisznó gallyakból, fűből és levelekből épített fészekben hozza világra a malacait.',
      source: 'https://en.wikipedia.org/wiki/Wild_boar',
    },
    {
      text: 'Ha egy vadmalac elveszíti az anyját, a csapat többi kocája befogadja.',
      source: 'https://en.wikipedia.org/wiki/Wild_boar',
    },
  ],
  capybara: [
    {
      text: 'A vízidisznó a ma élő legnagyobb rágcsáló.',
      source: 'https://en.wikipedia.org/wiki/Capybara',
    },
    {
      text: 'A vízidisznó remekül úszik, és akár öt percig is visszatartja a lélegzetét a víz alatt.',
      source: 'https://en.wikipedia.org/wiki/Capybara',
    },
    {
      text: 'A vízidisznó szeme, füle és orrlyuka magasan ül a fején.',
      source: 'https://en.wikipedia.org/wiki/Capybara',
    },
  ],
  meerkat: [
    {
      text: 'Amíg a többiek élelmet keresnek, egy-egy szurikáta őrt áll és figyeli a veszélyt.',
      source: 'https://en.wikipedia.org/wiki/Meerkat',
    },
    {
      text: 'A felnőtt szurikáták megtanítják a kicsiknek, hogyan bánjanak el egy mérges skorpióval.',
      source: 'https://en.wikipedia.org/wiki/Meerkat',
    },
    {
      text: 'A szurikáták üregrendszerében két-három szintnyi alagút is húzódhat.',
      source: 'https://en.wikipedia.org/wiki/Meerkat',
    },
  ],
  red_panda: [
    {
      text: 'A vörös panda megnyúlt csuklócsontja afféle hüvelykujjként segít megfogni a bambuszt.',
      source: 'https://en.wikipedia.org/wiki/Red_panda',
    },
    {
      text: 'Ha melege van, a vörös panda hason fekve, lógó lábakkal pihen egy faágon.',
      source: 'https://en.wikipedia.org/wiki/Red_panda',
    },
    {
      text: 'A vörös panda hosszú farka segít megtartani az egyensúlyt mászás közben.',
      source: 'https://en.wikipedia.org/wiki/Red_panda',
    },
  ],
  tortoise: [
    {
      text: 'Az óriásteknősök átlagosan száz évig vagy még tovább is élhetnek.',
      source: 'https://en.wikipedia.org/wiki/Giant_tortoise',
    },
    {
      text: 'Az óriásteknős hónapokig kibírja élelem és édesvíz nélkül.',
      source: 'https://en.wikipedia.org/wiki/Giant_tortoise',
    },
    {
      text: 'Az óriásteknős képes lebegni a vízen, miközben a fejét a felszín fölött tartja.',
      source: 'https://en.wikipedia.org/wiki/Giant_tortoise',
    },
  ],
  hyena: [
    {
      text: 'A foltos hiénáknál a nőstények nagyobbak a hímeknél.',
      source: 'https://en.wikipedia.org/wiki/Spotted_hyena',
    },
    {
      text: 'A foltos hiéna erős állkapcsával és fogaival még a vastag csontokat is szétroppantja.',
      source: 'https://en.wikipedia.org/wiki/Spotted_hyena',
    },
    {
      text: 'A foltos hiéna kuncogó hangokat is kiad, nevető hiénának is hívják.',
      source: 'https://en.wikipedia.org/wiki/Spotted_hyena',
    },
  ],
  crocodile: [
    {
      text: 'A krokodilnak nincs verejtékmirigye, ezért gyakran tátott szájjal hűti magát.',
      source: 'https://en.wikipedia.org/wiki/Crocodile',
    },
    {
      text: 'A kikelni készülő kis krokodilok csipogással hívják az anyjukat, hogy ássa ki a fészket.',
      source: 'https://en.wikipedia.org/wiki/Crocodile',
    },
    {
      text: 'A krokodilmama a szájában viszi a vízhez a frissen kikelt kicsinyeit.',
      source: 'https://en.wikipedia.org/wiki/Crocodile',
    },
  ],
  okapi: [
    {
      text: 'Bár a lába csíkos, mint a zebráé, az okapi legközelebbi élő rokona a zsiráf.',
      source: 'https://en.wikipedia.org/wiki/Okapi',
    },
    {
      text: 'Az okapi hosszú, sötét nyelvével leveleket tépked, és tisztálkodni is azzal szokott.',
      source: 'https://en.wikipedia.org/wiki/Okapi',
    },
    {
      text: 'Az okapi úgy lépked, hogy az azonos oldali mellső és hátsó lába egyszerre mozdul.',
      source: 'https://en.wikipedia.org/wiki/Okapi',
    },
  ],
  camel: [
    {
      text: 'A dromedár púpjában nem víz, hanem zsír raktározódik.',
      source: 'https://en.wikipedia.org/wiki/Dromedary',
    },
    {
      text: 'A dromedár hosszú, dupla sorú szempillát visel.',
      source: 'https://en.wikipedia.org/wiki/Dromedary',
    },
    {
      text: 'A dromedár akkor is boldogul, ha testének vízkészletéből több mint harminc százalékot elveszít.',
      source: 'https://en.wikipedia.org/wiki/Dromedary',
    },
  ],
  reindeer: [
    {
      text: 'A szarvasfélék közül egyedül a rénszarvasnál szokott a nőstényeknek is agancsa nőni.',
      source: 'https://en.wikipedia.org/wiki/Reindeer',
    },
    {
      text: 'A rénszarvas az ember számára láthatatlan ultraibolya fényt is érzékeli.',
      source: 'https://en.wikipedia.org/wiki/Reindeer',
    },
    {
      text: 'A rénszarvas térdénél az inak járás közben kattogó hangot adhatnak.',
      source: 'https://en.wikipedia.org/wiki/Reindeer',
    },
  ],
  cheetah: [
    {
      text: 'A gepárd kevesebb mint három másodperc alatt gyorsul óránként közel száz kilométeres sebességre.',
      source: 'https://en.wikipedia.org/wiki/Cheetah',
    },
    {
      text: 'A gepárd szeme sarkától a szájáig fekete „könnycsík” húzódik.',
      source: 'https://en.wikipedia.org/wiki/Cheetah',
    },
    {
      text: 'Az izgatott gepárd olyan hangon csipog, mintha madár volna.',
      source: 'https://en.wikipedia.org/wiki/Cheetah',
    },
  ],
  snow_leopard: [
    {
      text: 'A hópárduc nem tud ordítani.',
      source: 'https://en.wikipedia.org/wiki/Snow_leopard',
    },
    {
      text: 'A hópárduc vastag, bozontos farkát alvás közben takaróként az arca elé hajtja.',
      source: 'https://en.wikipedia.org/wiki/Snow_leopard',
    },
    {
      text: 'A hópárduc széles mancsa elosztja a súlyát, így könnyebben jár a havon.',
      source: 'https://en.wikipedia.org/wiki/Snow_leopard',
    },
  ],
  bison: [
    {
      text: 'Lomhának látszik, pedig az amerikai bölény óránként több mint 50 kilométeres sebességgel is fut.',
      source: 'https://en.wikipedia.org/wiki/American_bison',
    },
    {
      text: 'Az amerikai bölény közel 1,8 méter magasra is fel tud ugrani.',
      source: 'https://en.wikipedia.org/wiki/American_bison',
    },
    {
      text: 'A bölényborjak az első két hónapban világosabb színűek, mint a felnőttek.',
      source: 'https://en.wikipedia.org/wiki/American_bison',
    },
  ],
  brown_bear: [
    {
      text: 'A barnamedve vállán lévő púp tiszta izom, amely az ásásban segíti.',
      source: 'https://en.wikipedia.org/wiki/Brown_bear',
    },
    {
      text: 'A barnamedve bocsai vakon és csupaszon születnek, alig fél kilósan.',
      source: 'https://en.wikipedia.org/wiki/Brown_bear',
    },
    {
      text: 'A barnamedve tavasztól őszig akár a testsúlyát is megduplázhatja, hogy átvészelje a telet.',
      source: 'https://en.wikipedia.org/wiki/Brown_bear',
    },
  ],
  hippo: [
    {
      text: 'A víziló legközelebbi élő rokonai a bálnák és a delfinek.',
      source: 'https://en.wikipedia.org/wiki/Hippopotamus',
    },
    {
      text: 'A víziló bőre vöröses váladékot termel, amely természetes naptejként védi.',
      source: 'https://en.wikipedia.org/wiki/Hippopotamus',
    },
    {
      text: 'A víziló víz alatt is tud aludni, és ébredés nélkül jön fel levegőért.',
      source: 'https://en.wikipedia.org/wiki/Hippopotamus',
    },
  ],
  leopard: [
    {
      text: 'Minden leopárd foltmintázata egyedi.',
      source: 'https://en.wikipedia.org/wiki/Leopard',
    },
    {
      text: 'A leopárd olyan erős, hogy a saját súlyánál nehezebb zsákmányt is felvonszol a fára.',
      source: 'https://en.wikipedia.org/wiki/Leopard',
    },
    {
      text: 'A leopárd ügyesen mászik, és fejjel előre is le tud jönni a fáról.',
      source: 'https://en.wikipedia.org/wiki/Leopard',
    },
  ],
  bactrian_camel: [
    {
      text: 'Ha a kétpúpú teve sokáig szűkösen eszik, a púpjai összeesnek és oldalra dőlnek.',
      source: 'https://en.wikipedia.org/wiki/Bactrian_camel',
    },
    {
      text: 'A kétpúpú teve havat is eszik, hogy vízhez jusson.',
      source: 'https://en.wikipedia.org/wiki/Bactrian_camel',
    },
    {
      text: 'A kétpúpú teve orrlyukai bezárhatók, így homokviharban sem megy beléjük a por.',
      source: 'https://en.wikipedia.org/wiki/Bactrian_camel',
    },
  ],
  indian_rhino: [
    {
      text: 'Az indiai orrszarvú kiváló úszó.',
      source: 'https://en.wikipedia.org/wiki/Indian_rhinoceros',
    },
    {
      text: 'Az indiai orrszarvú félig fogásra alkalmas ajkával ragadja meg a fűszálakat.',
      source: 'https://en.wikipedia.org/wiki/Indian_rhinoceros',
    },
    {
      text: 'Az indiai orrszarvú bőrredői a dagonyázás után is megtartják a vizet.',
      source: 'https://en.wikipedia.org/wiki/Indian_rhinoceros',
    },
  ],
  polar_bear: [
    {
      text: 'A jegesmedve fehér bundája alatt fekete bőr rejtőzik.',
      source: 'https://en.wikipedia.org/wiki/Polar_bear',
    },
    {
      text: 'A jegesmedve fedőszőrei belül üregesek, ez segít melegen maradni és a vízen lebegni.',
      source: 'https://en.wikipedia.org/wiki/Polar_bear',
    },
    {
      text: 'A jegesmedve úszás közben széles mellső mancsaival evez, a hátsó lábaival pedig kormányoz.',
      source: 'https://en.wikipedia.org/wiki/Polar_bear',
    },
  ],
  rhino: [
    {
      text: 'Az orrszarvú szarva keratinból áll, ugyanabból az anyagból, mint a hajunk és a körmünk.',
      source: 'https://en.wikipedia.org/wiki/Rhinoceros',
    },
    {
      text: 'Az afrikai orrszarvúak szívesen dagonyáznak a sárban, mert az hűsíti őket.',
      source: 'https://en.wikipedia.org/wiki/White_rhinoceros',
    },
    {
      text: 'Az orrszarvúnak kitűnő a szaglása, ez segít neki észrevenni a veszélyt.',
      source: 'https://en.wikipedia.org/wiki/White_rhinoceros',
    },
  ],
  tiger: [
    {
      text: 'Ahogy nekünk az ujjlenyomatunk, úgy a tigrisnek a csíkmintája egyedi.',
      source: 'https://en.wikipedia.org/wiki/Tiger',
    },
    {
      text: 'A tigris remek úszó, és forró napokon szívesen megmártózik a vízben.',
      source: 'https://en.wikipedia.org/wiki/Tiger',
    },
    {
      text: 'A tigris fülének hátoldalán feltűnő fehér folt van, fekete kerettel.',
      source: 'https://en.wikipedia.org/wiki/Tiger',
    },
  ],
  asian_elephant: [
    {
      text: 'Az ázsiai elefánt ormánya egyetlen ujjszerű nyúlványban végződik, az afrikaié kettőben.',
      source: 'https://en.wikipedia.org/wiki/Asian_elephant',
    },
    {
      text: 'Az ázsiai elefánt eszközöket is tud használni.',
      source: 'https://en.wikipedia.org/wiki/Asian_elephant',
    },
    {
      text: 'Az ázsiai elefánt olyan mély morgó hangokat is kiad, amelyeket az ember nem hall.',
      source: 'https://en.wikipedia.org/wiki/Asian_elephant',
    },
  ],
  giraffe: [
    {
      text: 'A zsiráf hosszú nyakában ugyanúgy hét csigolya van, mint a legtöbb emlősében.',
      source: 'https://en.wikipedia.org/wiki/Giraffe',
    },
    {
      text: 'A zsiráf nyelve nagyjából 45 centiméter hosszú és sötét színű.',
      source: 'https://en.wikipedia.org/wiki/Giraffe',
    },
    {
      text: 'Minden zsiráf foltmintázata egyedi.',
      source: 'https://en.wikipedia.org/wiki/Giraffe',
    },
  ],
  panda: [
    {
      text: 'Az óriáspanda újszülött bocsa rózsaszín, vak, és 150 grammnál is könnyebb.',
      source: 'https://en.wikipedia.org/wiki/Giant_panda',
    },
    {
      text: 'Az óriáspanda csuklóján egy hüvelykujjszerű csontnyúlvány segít fogni a bambuszt.',
      source: 'https://en.wikipedia.org/wiki/Giant_panda',
    },
    {
      text: 'Az óriáspanda étrendje szinte teljesen bambuszból áll.',
      source: 'https://en.wikipedia.org/wiki/Giant_panda',
    },
  ],
  elephant: [
    {
      text: 'Az afrikai szavannaelefánt a ma élő legnagyobb szárazföldi állat.',
      source: 'https://en.wikipedia.org/wiki/African_bush_elephant',
    },
    {
      text: 'Az afrikai elefánt nagy fülét legyezgetve hűti magát.',
      source: 'https://en.wikipedia.org/wiki/African_bush_elephant',
    },
    {
      text: 'Az elefántcsaládot egy idősebb nőstény, a matriarcha vezeti.',
      source: 'https://en.wikipedia.org/wiki/African_elephant',
    },
  ],
  lion: [
    {
      text: 'Az oroszlán naponta nagyjából húsz órát tölt pihenéssel.',
      source: 'https://en.wikipedia.org/wiki/Lion',
    },
    {
      text: 'Az oroszlánkölykök pettyesen születnek, a foltok a felnövés során halványulnak el.',
      source: 'https://en.wikipedia.org/wiki/Lion',
    },
    {
      text: 'A kisebb csoportokra szakadt oroszlánfalka ordítással tartja a kapcsolatot.',
      source: 'https://en.wikipedia.org/wiki/Lion',
    },
  ],
  ibex: [
    {
      text: 'A kőszáli kecske nőstényei és gidái a Cingino-gát meredek falára is felmásznak, hogy sót nyaljanak róla.',
      source: 'https://en.wikipedia.org/wiki/Alpine_ibex',
    },
    {
      text: 'A kőszáli kecske szarva egész életében nő, a gyűrűiből meg lehet becsülni a korát.',
      source: 'https://en.wikipedia.org/wiki/Alpine_ibex',
    },
    {
      text: 'A 19. században alig száz kőszáli kecske maradt, mind egyetlen olasz vidéken. Ma már több tízezren élnek az Alpokban.',
      source: 'https://en.wikipedia.org/wiki/Alpine_ibex',
    },
  ],
  oryx: [
    {
      text: 'Az arab bejza a hetvenes évek elejére kihalt a vadonból, 1980-tól állatkertekben született állatokat telepítettek vissza.',
      source: 'https://en.wikipedia.org/wiki/Arabian_oryx',
    },
    {
      text: 'Az arab bejza messziről megérzi az esőt, és elindul a frissen kihajtó növények felé.',
      source: 'https://en.wikipedia.org/wiki/Arabian_oryx',
    },
    {
      text: 'Az elveszített szarv nem nő vissza, és egy ilyen, félszarvú bejza ihlethette az egyszarvú legendáját.',
      source: 'https://en.wikipedia.org/wiki/Arabian_oryx',
    },
  ],
  flamingo: [
    {
      text: 'A rózsás flamingó a színét a táplálékában lévő festékanyagoktól kapja, a fiókái még szürkék.',
      source: 'https://en.wikipedia.org/wiki/Greater_flamingo',
    },
    {
      text: 'A flamingó fejjel lefelé eszik, a csőrével szűri ki az apró rákokat és az algákat az iszapos vízből.',
      source: 'https://en.wikipedia.org/wiki/Greater_flamingo',
    },
    {
      text: 'Az adelaide-i állatkert egyik flamingója legalább 83 évet élt.',
      source: 'https://en.wikipedia.org/wiki/Greater_flamingo',
    },
  ],
  moose: [
    {
      text: 'A jávorszarvas a legnagyobb szarvasféle a világon.',
      source: 'https://en.wikipedia.org/wiki/Moose',
    },
    {
      text: 'A jávorszarvas több mint öt métert is lemerül a tófenéken nőtt növényekért.',
      source: 'https://en.wikipedia.org/wiki/Moose',
    },
    {
      text: 'A jávorszarvas víz alatt be tudja zárni az orrlyukait.',
      source: 'https://en.wikipedia.org/wiki/Moose',
    },
  ],
  tapir: [
    {
      text: 'A maláj tapír fekete-fehér mintája megtöri a teste körvonalát, a fekvő állat így könnyen sziklának látszik.',
      source: 'https://en.wikipedia.org/wiki/Malayan_tapir',
    },
    {
      text: 'A tapírborjú barna bundáján fehér csíkok és pettyek vannak, ezek néhány hónapos korára eltűnnek.',
      source: 'https://en.wikipedia.org/wiki/Malayan_tapir',
    },
    {
      text: 'A maláj tapír a legnagyobb a négy ma élő tapírfaj közül, és az egyetlen, amelyik nem Amerikában él.',
      source: 'https://en.wikipedia.org/wiki/Malayan_tapir',
    },
  ],
  pygmy_hippo: [
    {
      text: 'A törpe víziló feleakkora magas, mint a nagy víziló, és a súlya a negyedét sem éri el.',
      source: 'https://en.wikipedia.org/wiki/Pygmy_hippopotamus',
    },
    {
      text: 'A törpe víziló a nap nagy részét vízben rejtőzve tölti, és alkonyatkor jön ki legelni.',
      source: 'https://en.wikipedia.org/wiki/Pygmy_hippopotamus',
    },
    {
      text: 'A törpe víziló bőre olyan váladékkal fényes, amely a napsugárzástól is védheti.',
      source: 'https://en.wikipedia.org/wiki/Pygmy_hippopotamus',
    },
  ],
};

export const factsOf = (speciesId: string): readonly string[] => (FACTS[speciesId] ?? []).map((f) => f.text);
