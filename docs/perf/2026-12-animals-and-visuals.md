# Mérések: Állatok és látvány (2026-12-04)

Az „Állatok és látvány” projekt végén mért számok. A kapu és a célok forrása a spec Anti-célok
része: [2026-12-03-animals-and-visuals-design.md](../superpowers/specs/2026-12-03-animals-and-visuals-design.md).

## Környezet és módszer

- **Gép:** Alex laptopja, `ANGLE (Intel, Intel(R) UHD Graphics (0x0000A788) Direct3D11)`, Chrome 157.
- **Ablak:** 1707×842 CSS px, DPR 1,5 (a vászon 2560×1263 képpont). A spec alapmérése 1920×911-es
  ablakban, DPR 1-gyel készült (1920×911 képpont), a mostani tehát kb. 1,85-ször több képpontot rajzol.
- **Build:** production (`pnpm exec vite build`) a `b5ed070` commit és a vegyes mentés
  munkakönyvtári kódja szerint, kiszolgálva `pnpm exec vite preview --port 5291` paranccsal.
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

## fps

| Mentés | Tartalom | 3 × 10 s fps | p95 (ms) | Cél |
| --- | --- | --- | --- | --- |
| Rögzített stresszmentés (`pnpm stress-save`) | 30 kifutó, 120 állat, 4 faj, 3 kifutótípus, 10. szint | 59,9 / 59,6 / 58,5 | 16,9 / 16,9 / 17,0 | kapu: átlag ≥ 48 ✅ |
| Vegyes mentés (`pnpm stress-save --mixed`) | 30 kifutó, 120 állat, 20 faj, mind a 8 kifutótípus | 57,7 / 53,4 / 58,6 | 17,0 / 33,4 / 16,9 | tájékoztató, 40 alatt Alex dönt ✅ |
| 20. szintű mentés (`pnpm stress-save --level 20`) | a referenciajátékos a 11. napon: 20. szint, 36 kifutó, 138 állat | 59,8 / 55,2 / 59,9 | 16,8 / 33,3 / 16,9 | 60 fps ✅ (a 60 Hz-es kijelző a plafon) |

A 60 fps a kijelző frissítési plafonja (vsync), ezért a tartalék ebből nem látszik. A rajzolási
terhelés a Task 6 mérése szerint a stresszmentésen kb. 316 rajzolási hívás és 872 ezer háromszög
képkockánként (WebGL2 `drawElements*`/`drawArrays*` számlálóval), ennek kb. 720 ezer része az
állatoké az árnyékmenettel együtt.

## Hálózati méret

| Eset | Letöltött adat | Ebből |
| --- | --- | --- |
| Új játék | 1,54 MB (`decodedBodySize`); átvitelben kb. 0,5 MB | JS és CSS 1,45 MB (átvitelben 399 kB), 7 tárgy 94 kB, ikonok 3,7 kB, állatmodell nincs |
| Rögzített stresszmentés, üres gyorsítótárral | 3,32 MB (`transferSize`) | 4 állatmodell 2,35 MB, 27 tárgy 564 kB, JS és CSS 399 kB |
| Vegyes mentés | 14,2 MB (`decodedBodySize`) | 20 állatmodell 12,0 MB |
| 20. szintű mentés | 6,8 MB (`decodedBodySize`) | 8 állatmodell 4,8 MB |

Indításkor csak a mentésben szereplő fajok modelljei töltődnek le (az új játék egyet sem tölt).

## Tablet (Galaxy Tab S7 FE)

Nem mért, későbbi optimalizálás. Alex döntése (2026-12-03): a laptopon legyen szép és élvezhető, a
tablet másodlagos. A legnagyobb tartalék az állatok háromszögszáma (kb. 720 ezer képkockánként az
árnyékmenettel): egyszerűsített állatmodellek vagy az állatárnyék elhagyása a tableten.
