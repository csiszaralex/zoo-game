import type { EquipmentKind } from '../data';

// The piece of equipment in a habitat (HabitatObj.equipment): its model (render only); equipmentPlace (habitatProps.ts) says
// where it stands.

/** Prop kind of each piece (PROPS). */
export const EQUIPMENT_PROPS: Readonly<Record<EquipmentKind, string>> = { pool: 'animal-pool', climber: 'climbing-frame', shelter: 'animal-shelter' };
/** The largest foot radius of a piece at its scale: it reaches into the animals' area, so it is kept small. */
export const EQUIPMENT_RADIUS = 0.42;
