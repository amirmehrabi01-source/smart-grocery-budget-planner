import { ALLERGENS, type Allergen } from '../data/products';

export const MAX_MEMBERS = 12;
export const MIN_AGE = 0;
export const MAX_AGE = 120;
export const MIN_MEALS_PER_DAY = 1;
export const MAX_MEALS_PER_DAY = 6;
export const MAX_PACKED_LUNCHES = 7;
export const MIN_MINUTES = 5;
export const MAX_MINUTES = 480;
export const MAX_TAGS = 10;
export const MAX_TAG_LENGTH = 24;
export const MAX_NAME_LENGTH = 30;

export const RESTRICTIONS = ['Vegetarian', 'Vegan', 'Pescatarian', 'Gluten-free', 'Dairy-free'] as const;
export type Restriction = (typeof RESTRICTIONS)[number];

export const APPLIANCES = ['Stovetop', 'Oven', 'Microwave', 'Air fryer', 'Slow cooker', 'Blender'] as const;
export type Appliance = (typeof APPLIANCES)[number];

export const DIFFICULTIES = ['Easy', 'Intermediate', 'Advanced'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export type DifficultyPreference = Difficulty | 'Any';

export const FOOD_GROUPS = ['Vegetables', 'Fruit', 'Grains', 'Protein', 'Dairy'] as const;
export type FoodGroup = (typeof FOOD_GROUPS)[number];

export interface Member {
  id: string;
  name: string;
  /** null until the user enters it. */
  age: number | null;
  allergies: Allergen[];
  restrictions: Restriction[];
  likes: string[];
  dislikes: string[];
  mealsPerDay: number;
  packedLunchesPerWeek: number;
}

export interface Household {
  members: Member[];
  appliances: Appliance[];
  maxDifficulty: DifficultyPreference;
  /** Maximum prep + cook time in minutes; null means "no limit". */
  maxMinutes: number | null;
  foodGroups: FoodGroup[];
}

export function newMember(index: number): Member {
  return {
    id: `member-${index + 1}`,
    name: '',
    age: null,
    allergies: [],
    restrictions: [],
    likes: [],
    dislikes: [],
    mealsPerDay: 3,
    packedLunchesPerWeek: 0,
  };
}

export const defaultHousehold: Household = {
  members: [newMember(0)],
  appliances: [],
  maxDifficulty: 'Any',
  maxMinutes: null,
  foodGroups: [],
};

/** Fictional demo household for demos and tests. No real people or data. */
export const sampleHousehold: Household = {
  members: [
    { ...newMember(0), name: 'Alex (fictional)', age: 38, mealsPerDay: 3, packedLunchesPerWeek: 5, likes: ['chicken'], dislikes: [] },
    { ...newMember(1), name: 'Sam (fictional)', age: 36, restrictions: ['Pescatarian'], mealsPerDay: 3, packedLunchesPerWeek: 5, likes: ['salmon'], dislikes: ['beef'] },
    { ...newMember(2), name: 'Jordan (fictional)', age: 9, allergies: ['Peanuts'], mealsPerDay: 3, packedLunchesPerWeek: 5, likes: ['pasta'], dislikes: ['spinach'] },
  ],
  appliances: ['Stovetop', 'Oven', 'Microwave'],
  maxDifficulty: 'Intermediate',
  maxMinutes: 60,
  foodGroups: [],
};

export type IntResult = { ok: true; value: number } | { ok: false; error: string };

/** Parse a whole number typed by the user. Rejects empty, negative, decimals, text and out-of-range values. */
export function parseWholeNumber(raw: string, label: string, min: number, max: number): IntResult {
  const text = raw.trim();
  if (text === '') return { ok: false, error: `Enter a whole number for ${label}.` };
  if (text.startsWith('-')) return { ok: false, error: `${label} cannot be negative.` };
  if (!/^\d+$/.test(text)) return { ok: false, error: `${label} must be a whole number.` };
  const value = Number(text);
  if (value < min || value > max) return { ok: false, error: `${label} must be between ${min} and ${max}.` };
  return { ok: true, value };
}

/** Like parseWholeNumber, but an empty value is valid and means "no limit" (null). */
export function parseOptionalWholeNumber(
  raw: string,
  label: string,
  min: number,
  max: number,
): { ok: true; value: number | null } | { ok: false; error: string } {
  if (raw.trim() === '') return { ok: true, value: null };
  return parseWholeNumber(raw, label, min, max);
}

/** Normalise a free-text like/dislike. Returns null when empty. */
export function normaliseTag(raw: string): string | null {
  const t = raw.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, MAX_TAG_LENGTH);
  return t === '' ? null : t;
}

const isOneOf = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === 'string' && (list as readonly string[]).includes(v);
const pickAll = <T extends string>(list: readonly T[], v: unknown): T[] =>
  Array.isArray(v) ? list.filter((item) => v.includes(item)) : [];
const intIn = (v: unknown, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null;
const tags = (v: unknown): string[] =>
  Array.isArray(v)
    ? [...new Set(v.filter((x): x is string => typeof x === 'string').map(normaliseTag).filter((x): x is string => x !== null))].slice(0, MAX_TAGS)
    : [];

/** Coerce unknown data (e.g. from localStorage) into a valid household. Invalid pieces fall back to defaults. */
export function sanitizeHousehold(raw: unknown): Household {
  if (!raw || typeof raw !== 'object') return defaultHousehold;
  const h = raw as Record<string, unknown>;

  const rawMembers = Array.isArray(h.members) ? h.members.slice(0, MAX_MEMBERS) : [];
  const members: Member[] = rawMembers.map((m, index) => {
    const r = (m && typeof m === 'object' ? m : {}) as Record<string, unknown>;
    return {
      id: `member-${index + 1}`,
      name: typeof r.name === 'string' ? r.name.slice(0, MAX_NAME_LENGTH) : '',
      age: intIn(r.age, MIN_AGE, MAX_AGE),
      allergies: pickAll(ALLERGENS, r.allergies),
      restrictions: pickAll(RESTRICTIONS, r.restrictions),
      likes: tags(r.likes),
      dislikes: tags(r.dislikes),
      mealsPerDay: intIn(r.mealsPerDay, MIN_MEALS_PER_DAY, MAX_MEALS_PER_DAY) ?? 3,
      packedLunchesPerWeek: intIn(r.packedLunchesPerWeek, 0, MAX_PACKED_LUNCHES) ?? 0,
    };
  });

  return {
    members: members.length > 0 ? members : defaultHousehold.members,
    appliances: pickAll(APPLIANCES, h.appliances),
    maxDifficulty: h.maxDifficulty === 'Any' || isOneOf(DIFFICULTIES, h.maxDifficulty) ? (h.maxDifficulty as DifficultyPreference) : 'Any',
    maxMinutes: intIn(h.maxMinutes, MIN_MINUTES, MAX_MINUTES),
    foodGroups: pickAll(FOOD_GROUPS, h.foodGroups),
  };
}

export function resizeMembers(members: Member[], count: number): Member[] {
  const n = Math.min(MAX_MEMBERS, Math.max(1, Math.trunc(count)));
  if (n <= members.length) return members.slice(0, n);
  return [...members, ...Array.from({ length: n - members.length }, (_, i) => newMember(members.length + i))];
}

export function memberLabel(m: Member, index: number): string {
  return m.name.trim() === '' ? `Member ${index + 1}` : m.name.trim();
}

export interface HouseholdTotals {
  weeklyMeals: number;
  packedLunches: number;
}

export function getHouseholdTotals(h: Household): HouseholdTotals {
  return {
    weeklyMeals: h.members.reduce((sum, m) => sum + m.mealsPerDay * 7, 0),
    packedLunches: h.members.reduce((sum, m) => sum + m.packedLunchesPerWeek, 0),
  };
}
