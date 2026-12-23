/** The local calendar day of a time as YYYY-MM-DD (sv-SE writes dates that way). */
export const localDay = (at: number): string => new Date(at).toLocaleDateString('sv-SE');
