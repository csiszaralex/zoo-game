import type { AnimalAnchors } from './CareEffects';

/** The animals drawn in a habitat now, in its local coordinates, and where its centre stands in the world. */
interface HabitatPlace {
  x: number;
  z: number;
  anchors: AnimalAnchors;
}

/** By habitat id. Filled by HabitatView and read by the visitors, who look at the animals (Visitors). */
const places = new Map<number, HabitatPlace>();

/** Registers a habitat's animals; returns the function that takes them out again. */
export function registerAnimals(habitatId: number, place: HabitatPlace): () => void {
  places.set(habitatId, place);
  return () => {
    if (places.get(habitatId) === place) places.delete(habitatId);
  };
}

/** Where an animal stands in the world now, or null when it is not drawn. */
export function animalPlace(habitatId: number, animalId: number): { x: number; z: number } | null {
  const place = places.get(habitatId);
  const anchor = place?.anchors.get(animalId);
  return place && anchor ? { x: place.x + anchor.x, z: place.z + anchor.z } : null;
}

/** The drawn animal of a habitat nearest to world point (x, z), or null when none is drawn (its model still loads). */
export function nearestAnimal(habitatId: number, x: number, z: number): number | null {
  const place = places.get(habitatId);
  if (!place) return null;
  let best: number | null = null;
  let bestDist = Infinity;
  for (const [id, a] of place.anchors) {
    const dist = Math.hypot(place.x + a.x - x, place.z + a.z - z);
    if (dist < bestDist) {
      best = id;
      bestDist = dist;
    }
  }
  return best;
}
