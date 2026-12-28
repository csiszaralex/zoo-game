# Telepítés Cloudflare Pagesre

A játék statikus oldal: a `pnpm build` a `dist` mappába írja, és szerver nélkül is játszható. A fiókokhoz egy kis szerver tartozik (lásd Fiókok). A Cloudflare Pages projektet a GitHub repóhoz kötve a `main` minden pushja (PR merge) után magától épül.

## A Pages projekt beállítása

Dashboard: Workers & Pages, Create, Pages, Connect to Git, majd a repó kiválasztása.

| Mező | Érték |
| --- | --- |
| Production branch | `main` |
| Framework preset | React (Vite), vagy None |
| Build command | `pnpm build` |
| Build output directory | `dist` |

A React (Vite) preset `npm run build` parancsot ír be, ezt át kell írni `pnpm build`-re. A mezőneveket a dokumentáció alapján írtam (ott a kimeneti mappa neve Build directory), az élő dashboardon nem ellenőriztem.

### Környezeti változók (a projekt beállításai között, a Production környezetre)

| Változó | Érték | Miért |
| --- | --- | --- |
| `PNPM_VERSION` | `10.34.9` | A v3 build image alapból pnpm 10.11.1-et használ. |

Ellenőrizve a Cloudflare build image dokumentációjában (developers.cloudflare.com/pages/configuration/build-image, 2026-11-27):

- A Node verziót a `NODE_VERSION` változó vagy a projekt gyökerében egy `.nvmrc` vagy `.node-version` fájl adja meg. A verzió egyetlen helye a repó `.node-version` fájlja: ezt olvassa a Cloudflare, a CI és az fnm is. `NODE_VERSION` változót ne állíts be, mert a dokumentáció nem írja, melyik nyer, ha mindkettő van. Node frissítéskor csak a `.node-version` fájlt kell átírni.
- A pnpm verzióját a `PNPM_VERSION` változó adja meg. A v3 image a `pnpm-lock.yaml`-ból nem olvassa ki a verziót. A `package.json` `packageManager` mezőjét (`pnpm@10.34.9`) a dokumentáció nem említi, ezért nem szabad rá hagyatkozni: a `PNPM_VERSION` értékének meg kell egyeznie vele. Ha a `packageManager` mező változik (`corepack use pnpm@<verzió>`), ezt a változót is át kell írni.
- A CI (`.github/workflows/ci.yml`) csak PR-en fut, egyszer. A mainbe csak PR-ből kerül commit, így a merge utáni futás ugyanazokat a fájlokat nézné újra. Ez addig igaz, amíg egyszerre egy PR készül: ha közben más is bekerült a mainbe, merge előtt a PR branchét a friss mainre kell tenni. Kézzel bármelyik branchen indítható (Actions, CI, Run workflow). Privát repónál a futás perceit a GitHub számlázza.
- A CI (`.github/workflows/ci.yml`) a Node verzióját a `.node-version` fájlból, a pnpm verzióját a `packageManager` mezőből veszi.
- A Node 26 telepítése nem tartalmazza a corepacket (fnm-mel telepített 26.14.0-n ellenőrizve). A Cloudflare build image a Node 24.11.1-es buildlog szerint npm-mel külön telepíti (`corepack@0.36.0`, ez Node 26-ot is támogat); hogy Node 26-tal is így megy, a váltás utáni első build logja igazolja. A CI a `pnpm/action-setup` lépéssel kapja a pnpm-et. Helyben Node 26 alatt a pnpm-hez egyszer kell: `npm install --global corepack@latest`, majd `corepack enable`.

Titok vagy API kulcs nem kell a buildhez.

## Ingyenes keret

A projekt a Cloudflare Free csomagján fut. A határok a developers.cloudflare.com/pages/platform/limits, a build watch paths és a branch control szabályai a developers.cloudflare.com/pages/configuration/build-watch-paths és /branch-build-controls oldal szerint (2026-11-30):

| Határ | Free csomag |
| --- | --- |
| Build havonta | 500 |
| Egyszerre futó build | 1 |
| Build időkorlát | 20 perc |
| Fájl oldalanként | 20 000 (a `dist` most kb. 480 fájl) |
| Egy fájl mérete | 25 MiB (a `dist` most összesen 17 MB) |

A statikus fájlok forgalmára az oldal nem ad meg határt. Csak a `/api` alatti kérések futtatnak Pages Functiont (`functions/api`), ezek a Workers napi 100 000 kérésébe számítanak.

Az egyetlen határ, amibe belefuthatunk, a havi 500 build. Ezért csak a `main` épít, vagyis egy build egy PR merge:

- **Settings, Build, Branch control:** Production branch `main`, "Enable automatic production branch deployments" bekapcsolva, Preview branch: **None**. Más branch pushja így nem épít.
- **Settings, Build, Build watch paths:** Exclude paths `docs/*` és `.github/*`, így a csak dokumentációt vagy CI-t érintő merge sem épít (a `*` az alkönyvtárakra is illeszkedik). A szűrő nem él, ha egy push 20 vagy több commitot, 3000 vagy több fájlt, vagy egyetlen fájlváltozást sem tartalmaz: ilyenkor mindig épít.

Hogy az 501. build sorba áll vagy elutasítva jön vissza, a dokumentáció nem írja, nem ellenőriztem.

## Hiányzó fájl

A `public/404.html` miatt a Pages a nem létező címre 404-et ad `Cache-Control: no-store` fejléccel. **Ne töröld:** nélküle a játék oldalát adja
200-zal, és a `public/_headers` egy évre megőrizteti azt a fájl helyén. Ez történt 2026-12-28-án: kiadás közben az új oldal már kint volt, a fő szkript
még nem mindenhol, a Cloudflare a szkript címén a HTML-t őrizte meg, és a játék nem indult el.

Ha mégis rossz tartalom ragad egy címen, a gyorsítótár a böngészős kérésre (`Origin` fejléc) külön változatot tart, ezért így kell nézni:
`curl -sI -H "Origin: https://zoo-game.csalex.dev" <cím>`. A szerverét a gyorsítótár ürítése javítja, a böngészőkét csak egy új kiadás, amelyben a
fájlnak új neve van.

## Kapcsolat nélküli indulás

A fordítás a `sw.js` fájlba írja a játék összes fájljának listáját. Ha a kiadás elromlik miatta, a javítás egy új kiadás: a böngésző a `sw.js`-t
minden megnyitáskor újra lekéri. Üres vagy hiányzó `sw.js` nem kapcsolja ki a már telepítettet, ahhoz olyan `sw.js` kell, amely törli magát
(`self.registration.unregister()`) és a gyorsítótárait.

Ha a játék új címre költözik, a régi címen a `/` átirányítható, de a `/sw.js` maradjon ott, a fenti, magát törlő változattal: átirányított `sw.js`-t a
böngésző nem fogad el.

## Fiókok

A szerver a `server` mappában van, a Cloudflare a `functions/api/[[path]].ts` fájlon át hívja. Amíg az alábbi három beállítás bármelyike hiányzik, a
`/api/me` azt feleli, hogy nincsenek fiókok, és a játék ugyanúgy megy, mint nélkülük.

| Név | Hol | Mi |
| --- | --- | --- |
| `DB` | Bindings, D1 | a `wildnest` adatbázis, a táblái a `migrations` mappában (fiókok, belépések, parkok) |
| `GOOGLE_CLIENT_ID` | Variables | az éles Google-kliens azonosítója |
| `GOOGLE_CLIENT_SECRET` | Variables, Secret | a titka; a gitbe, a chatbe és a naplóba soha nem kerül |

- A Google-kliens visszatérő címe: `https://zoo-game.csalex.dev/api/auth/callback`. Új domainnél ezt is fel kell venni.
- Az adatbázis tábláit ez a repo kezeli, nem az infra. Az új migráció a `migrations` mappába kerül, és **a merge előtt** kell lefuttatni:
  `pnpm db d1 migrations list wildnest --remote` megmutatja, mi vár futásra, `pnpm db d1 migrations apply wildnest --remote` lefuttatja.
  Hogy mi futott már le, azt az adatbázis `d1_migrations` táblája tartja számon.
- Ehhez egyszer be kell lépni: `pnpm db login --scopes account:read user:read d1:write`. Ez a belépés csak a D1-adatbázisokat írhatja, de a
  Cloudflare-fiók összes D1-adatbázisát.
- Külön mentés az adatbázisról nincs: a D1 Time Travel 7 napra visszaállítható, a parkok pedig a játékosok böngészőjében is megvannak.
- **Helyben:** `pnpm account-server` a kész játékot a szerverrel együtt a `http://localhost:8788` címen adja, a teszt kliens adatait a `.dev.vars` fájlból
  veszi. A helyi fiókok a `.wrangler/accounts.db` fájlban vannak.
- **Hány játékos van:** `SELECT count(*) FROM accounts` mind, `SELECT count(*) FROM accounts WHERE seen_day >= unixepoch() / 86400 - 6` az elmúlt hét nap.
  Ezek a fiókosok; mindenki más látogatását a Cloudflare Web Analytics számolja.

## Cím

Az éles cím `https://zoo-game.csalex.dev`. Beállítás: a Pages projektben Custom domains, Set up a domain, `zoo-game.csalex.dev`. Mivel a `csalex.dev` zóna a Cloudflare-en van, a CNAME rekordot a Pages magától létrehozza. Kézzel előre felvenni tilos: a dokumentáció szerint akkor a cím 522-es hibát ad. A `<projekt>.pages.dev` cím ezután is elérhető marad.

Előnézeti címek nincsenek, mert a Preview branch None. Egy branchet helyben, `pnpm build` és `pnpm exec vite preview` paranccsal lehet kipróbálni.

## Megnyitás tableten

1. A tableten a böngészőben nyisd meg a `https://zoo-game.csalex.dev` címet. Kényelmesebb, ha könyvjelzőt vagy kezdőképernyő ikont teszel rá.
2. A mentés böngészőnként és címenként külön van (IndexedDB, origin szerint). A `zoo-game.csalex.dev` és a `<projekt>.pages.dev` cím külön mentést lát. Ha egy mentést át akarsz vinni, a Beállítások panelen exportáld, és a másik címen importáld.
3. A játék egyszerre egy lapon fut címenként. Ha ugyanaz a cím egy másik lapon is nyitva van, a második lap ezt jelzi, és nem indítja el a játékot.
4. Az fps mérőt a cím végére írt `?debug` kapcsolja be: `https://zoo-game.csalex.dev/?debug`.

## Terhelési mentés

`pnpm stress-save [kimenet.json]` egy 30 kifutós, kifutónként 4 állatos, ösvényekkel és boltokkal teli mentést ír (alapból a rendszer temp mappájába, a kiírt útvonalra). A Beállítások panelen importálható, a mérés `?debug`-gal futtatható.
