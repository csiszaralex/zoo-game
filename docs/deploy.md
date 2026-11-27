# Telepítés Cloudflare Pagesre

A játék statikus oldal: a `pnpm build` a `dist` mappába írja, szerver nem kell hozzá. A Cloudflare Pages projektet a GitHub repóhoz kötve minden push után magától épül.

## A Pages projekt beállítása

Dashboard: Workers & Pages, Create, Pages, Connect to Git, majd a repó kiválasztása.

| Mező | Érték |
| --- | --- |
| Production branch | `main` |
| Framework preset | React (Vite), vagy None |
| Build command | `pnpm build` |
| Build output directory | `dist` |

A React (Vite) preset `npm run build` parancsot ír be, ezt át kell írni `pnpm build`-re. A mezőneveket a dokumentáció alapján írtam (ott a kimeneti mappa neve Build directory), az élő dashboardon nem ellenőriztem.

### Környezeti változók (a projekt beállításai között, Production és Preview környezetre is)

| Változó | Érték | Miért |
| --- | --- | --- |
| `NODE_VERSION` | `24.11.1` | A v3 build image alapból Node 22-t használ. |
| `PNPM_VERSION` | `10.34.9` | A v3 build image alapból pnpm 10.11.1-et használ. |

Ellenőrizve a Cloudflare build image dokumentációjában (developers.cloudflare.com/pages/configuration/build-image, 2026-11-27):

- A Node verziót a `NODE_VERSION` változó vagy a projekt gyökerében egy `.nvmrc` vagy `.node-version` fájl adja meg. A repóban jelenleg egyik fájl sincs, ezért a változót kell beállítani. A dokumentáció csak teljes verziószámot mutat példaként (`12.18.0`), ezért szerepel itt `24.11.1` (ez fut a fejlesztői gépen). Hogy a puszta `24` is működik-e, nincs ellenőrizve.
- A pnpm verzióját a `PNPM_VERSION` változó adja meg. A v3 image a `pnpm-lock.yaml`-ból nem olvassa ki a verziót. A `package.json` `packageManager` mezőjét (`pnpm@10.34.9`) a dokumentáció nem említi, ezért nem szabad rá hagyatkozni: a `PNPM_VERSION` értékének meg kell egyeznie vele. Ha a `packageManager` mező változik (`corepack use pnpm@<verzió>`), ezt a változót is át kell írni.
- A CI (`.github/workflows/ci.yml`) Node 24-et használ, a pnpm verzióját a `packageManager` mezőből veszi.

Titok vagy API kulcs nem kell a buildhez.

## Előnézeti címek

Minden nem production branch pushja előnézeti telepítést kap, a GitHub pull requestek is (ha a repón belüli branchről jönnek). Két címe van:

- egyedi cím telepítésenként: `<hash>.<projekt>.pages.dev`
- branch alias, ami mindig a branch legutóbbi telepítésére mutat: a branch neve kisbetűsítve, a nem betű és nem szám karakterek helyén kötőjellel. Például a `feat/core-loop` branch címe `feat-core-loop.<projekt>.pages.dev`.

A pontos címet a Pages projekt Deployments listája mutatja, és a pull requesten is megjelenik.

Az előnézeti címek alapból nyilvánosak. Ha ez nem kell, a projekt Settings, General részében az "Enable access policy" csak a Cloudflare fiók számára engedi megnyitni őket (a `*.pages.dev` production címet ez nem védi).

## Megnyitás tableten

1. A tableten a böngészőben nyisd meg a branch alias címét (például `https://feat-core-loop.<projekt>.pages.dev`). Kényelmesebb, ha a gépen megnyitod és QR kóddal átküldöd, vagy könyvjelzőt teszel rá: az alias cím branchenként állandó.
2. A mentés böngészőnként és címenként külön van (IndexedDB, origin szerint). A production cím, a branch alias és minden egyedi hash cím külön mentést lát. Ha egy mentést át akarsz vinni, a Beállítások panelen exportáld, és a másik címen importáld.
3. A játék egyszerre egy lapon fut címenként. Ha ugyanaz a cím egy másik lapon is nyitva van, a második lap ezt jelzi, és nem indítja el a játékot.
4. Az fps mérőt a cím végére írt `?debug` kapcsolja be, például `https://feat-core-loop.<projekt>.pages.dev/?debug`.

## Terhelési mentés

`pnpm stress-save [kimenet.json]` egy 30 kifutós, kifutónként 4 állatos, ösvényekkel és boltokkal teli mentést ír (alapból a rendszer temp mappájába, a kiírt útvonalra). A Beállítások panelen importálható, a mérés `?debug`-gal futtatható.
