/** The five gear slots, with the main stat good UR gear usually has there. ATK stands for M.ATK on magic characters. */
export const GEAR_SLOTS = [
  { id: 'weapon', name: 'Weapon', usual: { physical: 'ATK 37', magic: 'M.ATK 37' } },
  { id: 'armor', name: 'Armor', usual: { physical: 'DEF 9% or M.RES 9%', magic: 'DEF 9% or M.RES 9%' } },
  { id: 'helmet', name: 'Helmet', usual: { physical: 'DEF 9% or M.RES 9%', magic: 'DEF 9% or M.RES 9%' } },
  { id: 'accessory', name: 'Accessory', usual: { physical: 'Crit DMG 50%', magic: 'Crit DMG 50%' } },
  { id: 'gloves', name: 'Gloves', usual: { physical: 'ATK 25%', magic: 'M.ATK 25%' } },
] as const;

export const GEAR_GRADES = ['Exclusive', 'UR', 'SR', 'R', 'N'] as const;
/** From worst to best. */
export const REFINE_RANKS = ['C', 'B', 'A', 'S'] as const;
export const GEAR_STATS = [
  'HP',
  'HP%',
  'ATK',
  'ATK%',
  'M.ATK',
  'M.ATK%',
  'DEF',
  'M.RES',
  'Crit rate',
  'Crit DMG',
] as const;
/** Every piece has three refined stats. */
export const SUBS_PER_PIECE = 3;
export const MAX_GEAR_LEVEL = 9;
