# Mentésverziók

Minden kiadott játéknak meg kell nyitnia a korábbi mentéseket. A verziószám a `SAVE_VERSION` (`src/game/saveVersion.ts`).

**Mikor nő a szám?** Ha változik, mi lehet egy mentésben: új vagy átalakított mező, de új faj, bolt, dísz, tulajdonság vagy más
azonosító is. Egy régebbi játék ugyanis ezeket sem ismeri. A `versions.test.ts` megáll, ha a szám nem nőtt.

**Teendők N-ről N+1-re**

1. A `SAVE_VERSION` értéke N+1.
2. A `src/save/migrate.ts` `migrations` táblájába kerül egy N lépés. Ha csak új azonosító jött, elég a szám átírása. A lépés konkrét
   értékeket ír be, nem a játék állandóit, mert azok később változhatnak.
3. `N+1.json`: az `N.json` másolata az új verzióban, és minden új dologból van benne egy.
4. A `shape-(N+1).json` fájlt a teszt írja meg: `node node_modules/vitest/vitest.mjs run src/save/versions -u`.
5. A korábbi `*.json` fájlok és lépések nem változnak. Ha a `-u` egy már kiadott verzió `shape` fájlját írta át, az 1. lépés kimaradt.

**Fájlok**

- `1-oldest.json`: 1-es mentés a később hozzáadott mezők nélkül. `1.json`: az utolsó 1-es alak.
- `N.json`: befagyasztott mentés, minden fajta tárggyal.
- `shape-N.json`: mi lehet egy N verziójú mentésben (a zod sémából).
