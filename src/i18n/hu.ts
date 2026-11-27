/**
 * Every Hungarian text of the UI. Keys: `<kind>.<id>` for definition names (kind as in DefKind in
 * ./t), `error.<CommandError>` for command errors, the rest per screen. `{name}` marks a variable for t().
 */
export const hu = {
  'species.zebra': 'Zebra',
  'species.donkey': 'Szamár',
  'species.alpaca': 'Alpaka',
  'species.deer': 'Szarvas',
  'species.fox': 'Róka',
  'species.wolf': 'Farkas',

  'habitat.meadow': 'Rét',
  'habitat.forest': 'Erdő',
  'habitat.rocky': 'Sziklás',

  'shop.feedingStation': 'Etetőállomás',
  'shop.toyBooth': 'Játékbolt',
  'shop.friesBooth': 'Sültkrumplis',
  'shop.drinkStand': 'Italstand',

  'decor.rock': 'Szikla',
  'decor.bush': 'Bokor',
  'decor.tree': 'Fa',
  'decor.bench': 'Pad',

  'stock.grass': 'Fű',
  'stock.meat': 'Hús',
  'stock.grain': 'Gabona',
  'stock.fish': 'Hal',
  'stock.fruit': 'Gyümölcs',
  'stock.water': 'Víz',

  'error.outOfBounds': 'A pályán kívül nem lehet építeni.',
  'error.occupied': 'Ez a hely foglalt.',
  'error.entranceBlocked': 'A bejáratot nem lehet elzárni.',
  'error.needsPath': 'Ezt csak ösvényre lehet tenni.',
  'error.notEnoughCoins': 'Nincs elég érméd.',
  'error.locked': 'Még nincs feloldva.',
  'error.notFound': 'Nem található.',
  'error.stockFull': 'Nem fér el a raktárban.',
  'error.habitatNotEmpty': 'Előbb add el az állatokat.',
  'error.habitatFull': 'A kifutó megtelt.',
  'error.wrongSpecies': 'Ide csak azonos fajú állat kerülhet.',
  'error.notNeeded': 'Most nincs rá szükség.',
  'error.notEnoughStock': 'Kevés a készlet.',
  'error.nothingToCollect': 'Még nincs mit begyűjteni.',

  'care.feed': 'Etetés',
  'care.water': 'Itatás',
  'care.groom': 'Ápolás',
  'care.cuddle': 'Simogatás',

  'meter.feed': 'Étel',
  'meter.water': 'Víz',
  'meter.groom': 'Ápoltság',
  'meter.cuddle': 'Kedv',

  'sex.m': 'Hím',
  'sex.f': 'Nőstény',

  'common.close': 'Bezárás',
  'common.coins': '{coins} érme',
  'common.amount': '{amount} {item}',

  'hud.coins': 'Érme',
  'hud.premium': 'Prémium',
  'hud.level': '{level}. szint',
  'hud.xp': '{xp} / {next} XP',
  'hud.build': 'Építés',
  'hud.stock': 'Készlet',

  'build.title': 'Építés',
  'build.cat.habitat': 'Kifutók',
  'build.cat.shop': 'Boltok',
  'build.cat.decor': 'Díszek',
  'build.cat.path': 'Ösvény',
  'build.path': 'Ösvény',
  'build.unlockAt': '{level}. szinttől',
  'build.placing': '{name} lerakása',
  'build.placeHint': 'Koppints egy mezőre a lerakáshoz.',
  'build.pathHint': 'Húzással több mezőre rakhatsz ösvényt.',
  'build.done': 'Kész',

  'habitatPanel.animals': 'Állatok: {count} / {max}',
  'habitatPanel.empty': 'Még nincs állat a kifutóban.',
  'habitatPanel.care': 'Gondozás',
  'habitatPanel.buy': 'Állat vásárlása',
  'habitatPanel.sellAnimal': 'Eladás +{coins}',
  'habitatPanel.sellHabitat': 'Kifutó eladása +{coins}',

  'stockPanel.title': 'Készlet',
  'stockPanel.amount': '{amount} / {capacity}',
  'stockPanel.buy': '+{amount} ({cost} érme)',

  'toast.levelUp': 'Szintlépés! {level}. szint, jutalom: {coins} érme és {premium} prémium.',
  'toast.collected': '+{coins} érme begyűjtve.',
  'toast.xpGained': '+{amount} XP',
} satisfies Record<string, string>;
