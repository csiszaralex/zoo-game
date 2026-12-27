import { memo, useEffect, useMemo, useState } from 'react';
import type { Color, Object3D } from 'three';
import { CARE_TYPES, type CareType } from '../data';
import { connectedObjectIds, footprint } from '../game';
import type { DecorObj, HabitatObj, PathObj, PlacedObject, ShopObj } from '../game';
import { useGameStore } from '../store/gameStore';
import { FenceInstances } from './FenceInstances';
import { FoodPiles } from './FoodPiles';
import { cobbleTexture } from './groundTextures';
import { HabitatPropInstances } from './HabitatPropInstances';
import { HabitatView } from './HabitatView';
import { InstancedPieces, capacityFor } from './InstancedPieces';
import { LampLights } from './LampLights';
import { NotConnectedMarker } from './NotConnectedMarker';
import { objectProp, objectPropPieces, type ObjectClickTarget, type ObjectPropPiece } from './objectProps';
import { PALETTE, PATH_COLORS } from './palette';
import { pathCurbs, type CurbPiece } from './pathCurbs';
import { isDragClick, type ClickProps } from './pointer';
import { HiddenInPhoto } from './PhotoParts';
import { PropGroups } from './PropInstances';
import { propDef } from './props';
import type { CareCounts } from './reactions';
import { MAX_LAND_TILES, PATH_HEIGHT, tileCenter, tilesCenter } from './tiles';
import { Trash } from './Trash';
import { BirthdayPlate } from './BirthdayPlate';
import { HolidayDress } from './HolidayDress';
import { TrophyView } from './TrophyView';
import { Visitors } from './Visitors';
import { sightsByTile } from './visitorInterest';
import { walkableTiles } from './wander';
import { CoinMarkers } from './CoinMarkers';
import { FloatingGains } from './FloatingGains';
import { clearHovered, hoverHandlers } from './hoverCursor';

export type { ObjectClickTarget } from './objectProps';

interface PlacedObjectsProps {
  onObjectClick: (target: ObjectClickTarget) => void;
  /** False in placement mode: objects then let clicks through to the ground tile below. */
  interactive: boolean;
}

const MAX_PATHS = MAX_LAND_TILES;

/**
 * Everything placed on the grid plus the main building, with the "no path" marker on unconnected ones. The shops, the
 * decorations and the main building are models instanced by kind (objectPropPieces): a click on one opens its object.
 */
// Memoized: the hovered tile changes Scene state often, and the objects do not depend on it.
export const PlacedObjects = memo(function PlacedObjects({ onObjectClick, interactive }: PlacedObjectsProps) {
  const objects = useGameStore((s) => s.state.objects);
  const connected = useMemo(() => connectedObjectIds({ objects }), [objects]);
  const walkable = useMemo(() => walkableTiles(objects, connected), [objects, connected]);
  const sights = useMemo(() => sightsByTile(objects, walkable), [objects, walkable]);

  // Care events per habitat id and care type, read by the animals and CareEffects each frame. Subscribed once
  // here: this component is memoized, so hover changes in Scene never re-subscribe. The counters are mutated in
  // place (the Map is typed read-only for its readers).
  const [careCounts] = useState(() => new Map<number, Record<CareType, number>>());
  useEffect(
    () =>
      useGameStore.getState().subscribeEvents((e) => {
        if (e.type !== 'xpGained') return;
        let counts = careCounts.get(e.habitatId);
        if (!counts) {
          counts = Object.fromEntries(CARE_TYPES.map((c) => [c, 0])) as Record<CareType, number>;
          careCounts.set(e.habitatId, counts);
        }
        counts[e.care]++;
      }),
    [careCounts],
  );
  // Drop the counts of a habitat that is gone (ids are never reused, so nothing would read them again).
  useEffect(() => {
    for (const id of careCounts.keys()) {
      if (!objects.some((o) => o.id === id && o.kind === 'habitat')) careCounts.delete(id);
    }
  }, [objects, careCounts]);

  // The objects' pointer handlers come and go with `interactive`, so no pointerout clears what was hovered then.
  useEffect(() => clearHovered(), [interactive]);
  const clickProps = (target: ObjectClickTarget): ClickProps =>
    interactive
      ? {
          ...hoverHandlers(() => target),
          onClick: (e) => {
            e.stopPropagation();
            if (!isDragClick(e)) onObjectClick(target);
          },
        }
      : {};

  const paths = useMemo(() => objects.filter((o): o is PathObj => o.kind === 'path'), [objects]);
  const habitats = useMemo(() => objects.filter((o): o is HabitatObj => o.kind === 'habitat'), [objects]);
  const decorations = useMemo(() => objects.filter((o): o is DecorObj => o.kind === 'decor'), [objects]);
  const level = useGameStore((s) => s.state.level);
  const models = useMemo(() => objectPropPieces(objects, level), [objects, level]);
  const away = useMemo(() => nurseryAnimals(objects), [objects]);
  const onModelClick = useMemo(() => (interactive ? (p: ObjectPropPiece) => onObjectClick(p.target) : undefined), [interactive, onObjectClick]);

  return (
    <group>
      <PathTiles paths={paths} onPathClick={interactive ? onObjectClick : undefined} />
      <Trash paths={paths} bins={decorations} />
      <FenceInstances habitats={habitats} onHabitatClick={interactive ? onObjectClick : undefined} />
      <HabitatPropInstances habitats={habitats} onHabitatClick={interactive ? onObjectClick : undefined} />
      {objects.map((o) => (
        <ObjectView key={o.id} obj={o} connected={connected.has(o.id)} clickProps={clickProps(o.id)} careCounts={careCounts} away={away} />
      ))}
      <PropGroups groups={models} onPieceClick={onModelClick} pieceTarget={propTarget} />
      <FoodPiles habitats={habitats} />
      <HolidayDress />
      <LampLights groups={models} />
      <HiddenInPhoto>
        <CoinMarkers />
        <FloatingGains />
      </HiddenInPhoto>
      <Visitors tiles={walkable} sights={sights} />
    </group>
  );
});

interface ObjectViewProps {
  obj: PlacedObject;
  connected: boolean;
  clickProps: ClickProps;
  careCounts: CareCounts;
  away: ReadonlySet<number>;
}

/** Ids of the cubs in the breeding centre's nursery (drawn in no habitat meanwhile). */
function nurseryAnimals(objects: readonly PlacedObject[]): ReadonlySet<number> {
  const ids = new Set<number>();
  for (const o of objects) {
    if (o.kind !== 'centre') continue;
    for (const s of o.slots) if (s.kind === 'nursery' && s.job) ids.add(s.job.animalId);
  }
  return ids;
}

function ObjectView({ obj, connected, clickProps, careCounts, away }: ObjectViewProps) {
  switch (obj.kind) {
    case 'habitat':
      return <HabitatView obj={obj} connected={connected} clickProps={clickProps} careCounts={careCounts} away={away} />;
    case 'shop':
      // The shop's model is drawn with the others of its kind (PropGroups); here only its marker.
      return connected ? null : <ShopMarker obj={obj} clickProps={clickProps} />;
    case 'trophy':
      return <TrophyView obj={obj} clickProps={clickProps} />;
    case 'birthday':
      return <BirthdayPlate obj={obj} />;
    case 'decor':
    case 'path':
    case 'centre':
    case 'storage':
      // Decorations, the breeding centre and the storage buildings are drawn by PropGroups, paths by PathTiles.
      return null;
  }
}

function placePath(p: PathObj, target: Object3D) {
  const [x, , z] = tileCenter(p.x, p.y);
  target.position.set(x, PATH_HEIGHT / 2, z);
}

function colorPath(p: PathObj, target: Color) {
  target.set(PATH_COLORS[p.pathType]);
}

function placeCurb(c: CurbPiece, target: Object3D) {
  target.position.set(...c.pos);
  target.scale.set(...c.scale);
}

/**
 * The path tiles in one InstancedMesh (whole tiles, so neighbouring tiles join into one cobbled surface) and the curbs
 * along the path network's edges in another (pathCurbs); the curbs are not clickable, a click goes through to the
 * path tile they stand on.
 */
const pathTarget = (p: PathObj) => p.id;
const propTarget = (p: ObjectPropPiece) => p.target;

function PathTiles({ paths, onPathClick }: { paths: PathObj[]; onPathClick: ((id: number) => void) | undefined }) {
  const onPieceClick = useMemo(() => onPathClick && ((p: PathObj) => onPathClick(p.id)), [onPathClick]);
  const curbs = useMemo(() => pathCurbs(paths), [paths]);
  const curbCapacity = capacityFor(curbs.length);
  return (
    <>
      <InstancedPieces capacity={MAX_PATHS} pieces={paths} place={placePath} color={colorPath} onPieceClick={onPieceClick} pieceTarget={pathTarget} receiveShadow>
        <boxGeometry args={[1, PATH_HEIGHT, 1]} />
        {/* White: each tile's colour is its type's instance colour (colorPath). */}
        <meshStandardMaterial color="#ffffff" map={cobbleTexture()} />
      </InstancedPieces>
      <InstancedPieces key={curbCapacity} capacity={curbCapacity} pieces={curbs} place={placeCurb} onPieceClick={undefined} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={PALETTE.curb} />
      </InstancedPieces>
    </>
  );
}

/** Above a shop that no path connects to the entrance, the "no path" marker hovers a little over its model. */
const MARKER_CLEARANCE = 0.15;

/** The marker of an unconnected shop, in the shop's clickable group: a click on it opens the shop like its model. */
function ShopMarker({ obj, clickProps }: { obj: ShopObj; clickProps: ClickProps }) {
  const kind = objectProp(obj);
  const def = kind === undefined ? undefined : propDef(kind);
  const height = def ? def.rawHeight * def.scale : 0;
  return (
    <group position={tilesCenter(footprint(obj))} {...clickProps}>
      <NotConnectedMarker height={height + MARKER_CLEARANCE} clickable={clickProps.onClick !== undefined} />
    </group>
  );
}
