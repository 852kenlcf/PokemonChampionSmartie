import type { PokemonType } from '../types/champions';

export const ALL_TYPES: readonly PokemonType[] = [
  'Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice',
  'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug',
  'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy',
] as const;

export const TYPE_ZH: Record<PokemonType, string> = {
  Normal: '一般',
  Fire: '火',
  Water: '水',
  Electric: '電',
  Grass: '草',
  Ice: '冰',
  Fighting: '格鬥',
  Poison: '毒',
  Ground: '地面',
  Flying: '飛行',
  Psychic: '超能力',
  Bug: '蟲',
  Rock: '岩石',
  Ghost: '幽靈',
  Dragon: '龍',
  Dark: '惡',
  Steel: '鋼',
  Fairy: '妖精',
};

export const TYPE_COLOR: Record<PokemonType, string> = {
  Normal: '#9ca3af',
  Fire: '#f05a32',
  Water: '#3694f5',
  Electric: '#e8b923',
  Grass: '#43b664',
  Ice: '#52c8d8',
  Fighting: '#d64545',
  Poison: '#a655c7',
  Ground: '#c9934b',
  Flying: '#7da8f0',
  Psychic: '#eb548c',
  Bug: '#8fb42e',
  Rock: '#b6a15c',
  Ghost: '#6d62b5',
  Dragon: '#4f74e8',
  Dark: '#5b5663',
  Steel: '#7d92a6',
  Fairy: '#e07cb5',
};

// Attacking type -> Defending type -> multiplier (missing entries are 1)
const CHART: Record<PokemonType, Partial<Record<PokemonType, number>>> = {
  Normal: { Rock: 0.5, Ghost: 0, Steel: 0.5 },
  Fire: { Fire: 0.5, Water: 0.5, Grass: 2, Ice: 2, Bug: 2, Rock: 0.5, Dragon: 0.5, Steel: 2 },
  Water: { Fire: 2, Water: 0.5, Grass: 0.5, Ground: 2, Rock: 2, Dragon: 0.5 },
  Electric: { Water: 2, Electric: 0.5, Grass: 0.5, Ground: 0, Flying: 2, Dragon: 0.5 },
  Grass: { Fire: 0.5, Water: 2, Grass: 0.5, Poison: 0.5, Ground: 2, Flying: 0.5, Bug: 0.5, Rock: 2, Dragon: 0.5, Steel: 0.5 },
  Ice: { Fire: 0.5, Water: 0.5, Grass: 2, Ice: 0.5, Ground: 2, Flying: 2, Dragon: 2, Steel: 0.5 },
  Fighting: { Normal: 2, Ice: 2, Poison: 0.5, Flying: 0.5, Psychic: 0.5, Bug: 0.5, Rock: 2, Ghost: 0, Dark: 2, Steel: 2, Fairy: 0.5 },
  Poison: { Grass: 2, Poison: 0.5, Ground: 0.5, Rock: 0.5, Ghost: 0.5, Steel: 0, Fairy: 2 },
  Ground: { Fire: 2, Electric: 2, Grass: 0.5, Poison: 2, Flying: 0, Bug: 0.5, Rock: 2, Steel: 2 },
  Flying: { Electric: 0.5, Grass: 2, Fighting: 2, Bug: 2, Rock: 0.5, Steel: 0.5 },
  Psychic: { Fighting: 2, Poison: 2, Psychic: 0.5, Dark: 0, Steel: 0.5 },
  Bug: { Fire: 0.5, Grass: 2, Fighting: 0.5, Poison: 0.5, Flying: 0.5, Psychic: 2, Ghost: 0.5, Dark: 2, Steel: 0.5, Fairy: 0.5 },
  Rock: { Fire: 2, Ice: 2, Fighting: 0.5, Ground: 0.5, Flying: 2, Bug: 2, Steel: 0.5 },
  Ghost: { Normal: 0, Psychic: 2, Ghost: 2, Dark: 0.5 },
  Dragon: { Dragon: 2, Steel: 0.5, Fairy: 0 },
  Dark: { Fighting: 0.5, Psychic: 2, Ghost: 2, Dark: 0.5, Fairy: 0.5 },
  Steel: { Fire: 0.5, Water: 0.5, Electric: 0.5, Ice: 2, Rock: 2, Steel: 0.5, Fairy: 2 },
  Fairy: { Fire: 0.5, Fighting: 2, Poison: 0.5, Dragon: 2, Dark: 2, Steel: 0.5 },
};

export function singleTypeMultiplier(attackType: PokemonType, defendType: PokemonType): number {
  return CHART[attackType]?.[defendType] ?? 1;
}

/**
 * Calculates defensive type effectiveness against an incoming move type,
 * factoring in common defensive abilities in Pokémon Champions.
 */
export function typeEffectiveness(
  attackType: PokemonType,
  defenderTypes: readonly PokemonType[],
  defenderAbility?: string,
): number {
  const ab = (defenderAbility || '').toLowerCase();

  // Ability-granted immunities
  if (attackType === 'Ground' && (ab === 'levitate' || ab === 'earth eater' || ab === 'eelevate')) return 0;
  if (attackType === 'Fire' && (ab === 'flash fire' || ab === 'well-baked body')) return 0;
  if (attackType === 'Water' && (ab === 'water absorb' || ab === 'storm drain' || ab === 'dry skin')) return 0;
  if (attackType === 'Electric' && (ab === 'volt absorb' || ab === 'lightning rod' || ab === 'motor drive')) return 0;
  if (attackType === 'Grass' && ab === 'sap sipper') return 0;

  let mult = 1;
  for (const dt of defenderTypes) {
    mult *= singleTypeMultiplier(attackType, dt);
  }

  // Ability-granted resistances / weaknesses
  if (ab === 'thick fat' && (attackType === 'Fire' || attackType === 'Ice')) mult *= 0.5;
  if (ab === 'heatproof' && attackType === 'Fire') mult *= 0.5;
  if (ab === 'purifying salt' && attackType === 'Ghost') mult *= 0.5;
  if (ab === 'dry skin' && attackType === 'Fire') mult *= 1.25;
  if (ab === 'wonder guard' && mult <= 1) mult = 0;

  return mult;
}
