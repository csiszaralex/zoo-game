/**
 * The version of GameState as a save holds it. It grows by one with every change of what a save may hold: a field, but
 * also a new species, decoration or any other id. The migration to it and its frozen save are in src/save/versions.
 */
export const SAVE_VERSION = 2;
