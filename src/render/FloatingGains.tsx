import { Html } from '@react-three/drei';
import { useEffect, useState } from 'react';
import { t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { gainAnchor, type GainAnchor } from './gainAnchor';
import { MAP_LABEL_Z_RANGE } from './view';

/** How long a gain floats before it is gone; the float-gain animation (src/index.css) is stretched to this. */
const FLOAT_MS = 1400;
/** At most this many gains float at once; a burst beyond it drops the oldest. */
const MAX_FLOATING = 12;

interface Floating extends GainAnchor {
  id: number;
}

let nextId = 1;

/**
 * "+coins" over a collected shop or the main building and "+XP" over a cared-for habitat or a cleaned path, rising and
 * fading out where the click happened (gainAnchor). Collected coins are also summed up in a toast; XP is only shown here.
 */
export function FloatingGains() {
  const [gains, setGains] = useState<readonly Floating[]>([]);
  useEffect(
    () =>
      useGameStore.getState().subscribeEvents((e) => {
        const anchor = gainAnchor(useGameStore.getState().state, e);
        if (!anchor) return;
        const id = nextId++;
        setGains((g) => [...g, { ...anchor, id }].slice(-MAX_FLOATING));
        setTimeout(() => setGains((g) => g.filter((x) => x.id !== id)), FLOAT_MS);
      }),
    [],
  );
  return (
    <>
      {gains.map((g) => (
        <Html key={g.id} position={g.pos} center pointerEvents="none" zIndexRange={MAP_LABEL_Z_RANGE}>
          <span
            className={`block animate-float-gain rounded-full px-2 py-0.5 text-sm font-extrabold whitespace-nowrap shadow-board ring-2 ring-white motion-reduce:animate-none ${
              g.kind === 'coins' ? 'bg-sun text-ink' : 'bg-xp text-white'
            }`}
            style={{ animationDuration: `${FLOAT_MS}ms` }}
          >
            {g.kind === 'coins' ? t('float.coins', { coins: g.amount }) : t('float.xp', { amount: g.amount })}
          </span>
        </Html>
      ))}
    </>
  );
}
