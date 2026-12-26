import { Html } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useState } from 'react';
import { ALL_AREAS, type AreaId } from '../data';
import { defName, t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { Button } from '../ui/Button';
import { Price } from '../ui/Cards';
import { DefPicture, Icon } from '../ui/Icon';
import { ISOLATE } from './isolate';
import { PALETTE } from './palette';
import { areaRect, tileCenter, type TileXY } from './tiles';
import { MAP_LABEL_Z_RANGE } from './view';

/** Height of a sign over the ground, in world units. */
const SIGN_HEIGHT = 1;
/** The tile each sign stands on: its area's middle, on the right side of the screen nearer the left, clear of the build menu and the build tools (a 1280 px wide window at the starting view). */
const SIGN_TILES: Readonly<Record<AreaId, TileXY>> = { brook: { x: -2, y: 7 }, oldForest: { x: 16, y: 11 }, hilltop: { x: 5, y: -1 } };
/** Lifts the marked ground over the forest floor. */
const MARK_Y = 0.02;

interface AreaSignsProps {
  /** Whether the signs show (build mode). */
  show: boolean;
  /** The area whose dialog is open, or null: its ground is marked. */
  asked: AreaId | null;
  onPick: (area: AreaId) => void;
}

/**
 * Over every area not bought yet a sign with its name and its price, or the level that opens it; a click asks whether to
 * buy it (AreaDialog). The ground of the area under the pointer, or asked about, is marked through its trees.
 */
export function AreaSigns({ show, asked, onPick }: AreaSignsProps) {
  const owned = useGameStore((s) => s.state.areas);
  const level = useGameStore((s) => s.state.level);
  const [hovered, setHovered] = useState<AreaId | null>(null);
  // As in CareBubbles: an Html mounted before R3F connects its events stays blank.
  const connected = useThree((s) => s.events.connected);
  if (!show || !connected) return null;
  return ALL_AREAS.filter((a) => !owned.includes(a.id)).map((a) => {
    const r = areaRect(a.id);
    const { x: signX, y: signY } = SIGN_TILES[a.id];
    const [sx, , sz] = tileCenter(signX, signY);
    const [x, z] = [(r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2];
    return (
      <group key={a.id}>
        {(hovered === a.id || asked === a.id) && (
          <mesh position={[x, MARK_Y, z]} rotation-x={-Math.PI / 2} renderOrder={2} raycast={() => null}>
            <planeGeometry args={[a.width, a.height]} />
            <meshBasicMaterial color={PALETTE.stepArrow} transparent opacity={0.45} depthTest={false} fog={false} />
          </mesh>
        )}
        <Html position={[sx, SIGN_HEIGHT, sz]} center zIndexRange={MAP_LABEL_Z_RANGE}>
          <span className="block" onPointerEnter={() => setHovered(a.id)} onPointerLeave={() => setHovered(null)} {...ISOLATE}>
            <Button className="cursor-pointer whitespace-nowrap" onClick={() => onPick(a.id)}>
              <span className="flex items-center gap-2">
                <DefPicture kind="area" id={a.id} className="size-9" />
                <span className="flex flex-col items-start">
                  {defName('area', a.id)}
                  {level < a.unlockLevel ? (
                    <span className="inline-flex items-center gap-1 text-xs text-ink-soft">
                      <Icon name="lock" className="size-4" />
                      {t('build.unlockAt', { level: a.unlockLevel })}
                    </span>
                  ) : (
                    <Price coins={a.cost} />
                  )}
                </span>
              </span>
            </Button>
          </span>
        </Html>
      </group>
    );
  });
}
