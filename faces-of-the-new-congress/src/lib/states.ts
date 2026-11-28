// States, House seat counts and display helpers used to check state/district consistency.
//
// Seat counts: U.S. Census Bureau, 2020 Census Apportionment Results (Table 1), which set House seats for the
// elections of 2022–2030: https://www.census.gov/data/tables/2020/dec/2020-apportionment-data.html
// The counts must total 435 (checked in lib.test.ts). Mid-decade redistricting moves lines, not seat counts.

export const HOUSE_SEATS: Record<string, number> = {
  AL: 7, AK: 1, AZ: 9, AR: 4, CA: 52, CO: 8, CT: 5, DE: 1, FL: 28, GA: 14,
  HI: 2, ID: 2, IL: 17, IN: 9, IA: 4, KS: 4, KY: 6, LA: 6, ME: 2, MD: 8,
  MA: 9, MI: 13, MN: 8, MS: 4, MO: 8, MT: 2, NE: 3, NV: 4, NH: 2, NJ: 12,
  NM: 3, NY: 26, NC: 14, ND: 1, OH: 15, OK: 5, OR: 6, PA: 17, RI: 2, SC: 7,
  SD: 1, TN: 9, TX: 38, UT: 4, VT: 1, VA: 11, WA: 10, WV: 2, WI: 8, WY: 1,
};

/** Non-voting House seats: one per jurisdiction, written as district "AL". */
export const NON_STATE_SEATS: Record<string, "Delegate" | "Resident Commissioner"> = {
  DC: "Delegate", AS: "Delegate", GU: "Delegate", MP: "Delegate", VI: "Delegate", PR: "Resident Commissioner",
};

export const STATE_NAMES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado",
  CT: "Connecticut", DE: "Delaware", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho",
  IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana",
  ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi",
  MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey",
  NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma",
  OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota",
  TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington",
  WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
  DC: "District of Columbia", AS: "American Samoa", GU: "Guam", MP: "Northern Mariana Islands",
  VI: "U.S. Virgin Islands", PR: "Puerto Rico",
};

export const stateName = (code: string): string => STATE_NAMES[code] ?? code;

export function ordinal(n: number): string {
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`;
  return `${n}${({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
}

/** "U.S. Senate · Ohio", "U.S. House · Ohio's 7th District", "U.S. House · Wyoming (at-large)", "U.S. House · Guam (Delegate)". */
export function seatLabel(p: { chamber: "House" | "Senate"; state: string; district: number | "AL" | null }): string {
  const name = stateName(p.state);
  if (p.chamber === "Senate") return `U.S. Senate · ${name}`;
  if (NON_STATE_SEATS[p.state]) return `U.S. House · ${name} (${NON_STATE_SEATS[p.state]})`;
  if (p.district === "AL") return `U.S. House · ${name} (at-large)`;
  return `U.S. House · ${name}'s ${ordinal(p.district as number)} District`;
}

/** Compact seat label for grids: "Senate · Texas", "House · TX-21", "House · VT (at-large)", "House · Guam (Delegate)". */
export function seatShort(p: { chamber: "House" | "Senate"; state: string; district: number | "AL" | null }): string {
  if (p.chamber === "Senate") return `Senate · ${stateName(p.state)}`;
  if (NON_STATE_SEATS[p.state]) return `House · ${stateName(p.state)} (${NON_STATE_SEATS[p.state]})`;
  if (p.district === "AL") return `House · ${p.state} (at-large)`;
  return `House · ${p.state}-${p.district}`;
}
