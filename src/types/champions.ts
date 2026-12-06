export type BattleFormat = 'Doubles' | 'Singles';

export type PokemonType =
  | 'Normal'
  | 'Fire'
  | 'Water'
  | 'Electric'
  | 'Grass'
  | 'Ice'
  | 'Fighting'
  | 'Poison'
  | 'Ground'
  | 'Flying'
  | 'Psychic'
  | 'Bug'
  | 'Rock'
  | 'Ghost'
  | 'Dragon'
  | 'Dark'
  | 'Steel'
  | 'Fairy';

export type StatKey = 'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe';

export interface StatBlock {
  hp: number;
  atk: number;
  def: number;
  spa: number;
  spd: number;
  spe: number;
}

export interface SpreadEntry extends StatBlock {
  pct: number | null;
}

export interface UsageItem {
  name: string;
  pct: number | null;
}

export interface MetaSet {
  rank: number | null;
  moves: UsageItem[];
  items: UsageItem[];
  abilities: UsageItem[];
  natures: UsageItem[];
  spreads: SpreadEntry[];
  teammates: string[];
}

export interface PokemonForm {
  title: string;
  showdownName: string;
  slug: string;
  kind: string;
  types: PokemonType[];
  abilities: string[];
  sprite: string;
  lv50Stats: StatBlock;
  baseStats: StatBlock;
}

export interface PokemonEntry {
  id: string;
  name: string;
  showdownName: string;
  slug: string;
  types: PokemonType[];
  abilities: string[];
  sprite: string;
  lv50Stats: StatBlock;
  baseStats: StatBlock;
  forms: PokemonForm[];
  learnableMoves: string[];
  seasonRanks: Record<string, { Doubles: number | null; Singles: number | null }>;
}

export interface MetaBundle {
  meta: {
    fetchedAt: string;
    fetchedAtTaipei: string;
    sourceGeneratedAt: string;
    source: string;
    defaultSeason: string;
    seasons: string[];
    formats: BattleFormat[];
    regulationLabel: string;
    pokemonCount: number;
  };
  rankings: Record<string, Record<BattleFormat, string[]>>;
  pokemon: PokemonEntry[];
  sets: Record<BattleFormat, Record<string, MetaSet>>;
}

export interface ZhHantDict {
  pokemon: Record<string, string>;
  moves: Record<string, string>;
  abilities: Record<string, string>;
  items: Record<string, string>;
}

export type NatureName =
  | 'Hardy' | 'Lonely' | 'Adamant' | 'Naughty' | 'Brave'
  | 'Bold' | 'Docile' | 'Impish' | 'Lax' | 'Relaxed'
  | 'Modest' | 'Mild' | 'Bashful' | 'Rash' | 'Quiet'
  | 'Calm' | 'Gentle' | 'Careful' | 'Sassy' | 'Quirky'
  | 'Timid' | 'Hasty' | 'Jolly' | 'Naive' | 'Serious';

export type StatusCondition = '' | 'brn' | 'par' | 'psn' | 'tox' | 'slp';

export interface BuildConfig {
  pokemonId: string;
  formShowdownName: string;
  nature: NatureName;
  ability: string;
  item: string;
  sp: StatBlock;
  moves: [string, string, string, string];
  stages: {
    atk: number;
    def: number;
    spa: number;
    spd: number;
    spe: number;
  };
  status: StatusCondition;
  isCrit?: boolean;
  helpingHand?: boolean;
}

export type WeatherType = '' | 'Sun' | 'Rain' | 'Sand' | 'Snow';
export type TerrainType = '' | 'Electric' | 'Grassy' | 'Psychic' | 'Misty';

export interface SideConditions {
  reflect: boolean;
  lightScreen: boolean;
  auroraVeil: boolean;
  tailwind: boolean;
  stealthRock: boolean;
}

export interface FieldConfig {
  weather: WeatherType;
  terrain: TerrainType;
  isTrickRoom: boolean;
  isBeadsOfRuin?: boolean;
  isSwordOfRuin?: boolean;
  isTabletsOfRuin?: boolean;
  isVesselOfRuin?: boolean;
  attackerSide: SideConditions;
  defenderSide: SideConditions;
}

export interface CalcOutcome {
  moveName: string;
  moveType: PokemonType;
  moveCategory: 'Physical' | 'Special' | 'Status';
  movePower: number;
  minDmg: number;
  maxDmg: number;
  defenderMaxHp: number;
  minPct: number;
  maxPct: number;
  rolls: number[];
  ohkoChance: number;
  twoHkoChance: number;
  koTier: 'OHKO' | 'ROLL_OHKO' | '2HKO' | 'ROLL_2HKO' | '3HKO' | '4HKO+' | 'IMMUNE' | 'STATUS';
  koLabelZh: string;
  effectiveness: number;
  rawDesc: string;
}

export interface MultiCalcRow {
  target: PokemonEntry;
  targetRank: number;
  targetBuild: BuildConfig;
  bestOffense: CalcOutcome;
  bestDefense: CalcOutcome;
  mySpeed: number;
  targetSpeed: number;
  speedRelation: 'faster' | 'tie' | 'slower';
}

export interface SavedTeam {
  id: string;
  name: string;
  format: BattleFormat;
  updatedAt: string;
  slots: BuildConfig[];
}
