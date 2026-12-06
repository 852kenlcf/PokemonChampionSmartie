import { calculate, Field, Generations, Move, Pokemon } from '@smogon/calc';
import type {
  BattleFormat,
  BuildConfig,
  CalcOutcome,
  FieldConfig,
  MetaSet,
  MultiCalcRow,
  NatureName,
  PokemonEntry,
  PokemonForm,
  PokemonType,
  StatBlock,
  StatKey,
} from '../types/champions';
import { NATURE_META } from './i18n';
import { typeEffectiveness } from './typeChart';

export const CHAMPIONS_MAX_STAT_SP = 32;
export const CHAMPIONS_MAX_TOTAL_SP = 66;

const GEN9 = Generations.get(9);

export function createDefaultField(): FieldConfig {
  return {
    weather: '',
    terrain: '',
    isTrickRoom: false,
    isBeadsOfRuin: false,
    isSwordOfRuin: false,
    isTabletsOfRuin: false,
    isVesselOfRuin: false,
    attackerSide: {
      reflect: false,
      lightScreen: false,
      auroraVeil: false,
      tailwind: false,
      stealthRock: false,
    },
    defenderSide: {
      reflect: false,
      lightScreen: false,
      auroraVeil: false,
      tailwind: false,
      stealthRock: false,
    },
  };
}

/**
 * Exact 1-to-1 mapping from Pokémon Champions Stat Points (0..32)
 * to Level 50 Gen 9 EVs (IV = 31) so @smogon/calc produces identical stats.
 * 0 SP -> 0 EV (+0), 1 SP -> 4 EV (+1), 2 SP -> 12 EV (+2), ..., 32 SP -> 252 EV (+32).
 */
export function spToEv(sp: number): number {
  const clamped = Math.max(0, Math.min(CHAMPIONS_MAX_STAT_SP, Math.round(sp)));
  return clamped === 0 ? 0 : Math.min(252, clamped * 8 - 4);
}

/** Inverse mapping from Showdown EVs (0..252) to Champions Stat Points (0..32). */
export function evToSp(ev: number): number {
  const clamped = Math.max(0, Math.min(252, Math.round(ev)));
  if (clamped < 4) return 0;
  return Math.min(CHAMPIONS_MAX_STAT_SP, Math.floor((clamped - 4) / 8) + 1);
}

export function totalSp(sp: StatBlock): number {
  return sp.hp + sp.atk + sp.def + sp.spa + sp.spd + sp.spe;
}

export function getNatureMultiplier(nature: NatureName, stat: Exclude<StatKey, 'hp'>): number {
  const meta = NATURE_META[nature];
  if (!meta) return 1;
  if (meta.up === stat) return 1.1;
  if (meta.down === stat) return 0.9;
  return 1;
}

/**
 * Computes exact Pokémon Champions Level 50 stats from lv50 base (0-SP) stats,
 * allocated Stat Points (0..32), and Nature.
 */
export function computeChampionsStats(
  lv50Base: StatBlock,
  sp: StatBlock,
  nature: NatureName,
): StatBlock {
  return {
    hp: lv50Base.hp + Math.max(0, Math.min(CHAMPIONS_MAX_STAT_SP, sp.hp)),
    atk: Math.floor((lv50Base.atk + Math.max(0, Math.min(CHAMPIONS_MAX_STAT_SP, sp.atk))) * getNatureMultiplier(nature, 'atk')),
    def: Math.floor((lv50Base.def + Math.max(0, Math.min(CHAMPIONS_MAX_STAT_SP, sp.def))) * getNatureMultiplier(nature, 'def')),
    spa: Math.floor((lv50Base.spa + Math.max(0, Math.min(CHAMPIONS_MAX_STAT_SP, sp.spa))) * getNatureMultiplier(nature, 'spa')),
    spd: Math.floor((lv50Base.spd + Math.max(0, Math.min(CHAMPIONS_MAX_STAT_SP, sp.spd))) * getNatureMultiplier(nature, 'spd')),
    spe: Math.floor((lv50Base.spe + Math.max(0, Math.min(CHAMPIONS_MAX_STAT_SP, sp.spe))) * getNatureMultiplier(nature, 'spe')),
  };
}

export function getActiveForm(entry: PokemonEntry, formShowdownName?: string): PokemonForm {
  if (formShowdownName) {
    const found = entry.forms.find(
      (f) => f.showdownName.toLowerCase() === formShowdownName.toLowerCase() ||
             f.title.toLowerCase() === formShowdownName.toLowerCase(),
    );
    if (found) return found;
  }
  return entry.forms[0] || {
    title: entry.name,
    showdownName: entry.showdownName,
    slug: entry.slug,
    kind: 'Base',
    types: entry.types,
    abilities: entry.abilities,
    sprite: entry.sprite,
    lv50Stats: entry.lv50Stats,
    baseStats: entry.baseStats,
  };
}

export function computeEffectiveSpeed(
  entry: PokemonEntry,
  build: BuildConfig,
  field: FieldConfig,
  side: 'attacker' | 'defender',
): number {
  const form = getActiveForm(entry, build.formShowdownName);
  const stats = computeChampionsStats(form.lv50Stats, build.sp, build.nature);
  let spe = stats.spe;

  // Stat stage multiplier
  const stage = build.stages.spe || 0;
  if (stage > 0) spe = Math.floor((spe * (2 + stage)) / 2);
  else if (stage < 0) spe = Math.floor((spe * 2) / (2 - stage));

  const ab = build.ability.toLowerCase();
  const item = build.item.toLowerCase();
  const sideCond = side === 'attacker' ? field.attackerSide : field.defenderSide;

  if (item === 'choice scarf') spe = Math.floor(spe * 1.5);
  if (item === 'iron ball') spe = Math.floor(spe * 0.5);
  if (sideCond.tailwind) spe = Math.floor(spe * 2);
  if (build.status === 'par' && ab !== 'quick feet') spe = Math.floor(spe * 0.5);

  if (field.weather === 'Sun' && ab === 'chlorophyll') spe = Math.floor(spe * 2);
  if (field.weather === 'Rain' && ab === 'swift swim') spe = Math.floor(spe * 2);
  if (field.weather === 'Sand' && ab === 'sand rush') spe = Math.floor(spe * 2);
  if (field.weather === 'Snow' && ab === 'slush rush') spe = Math.floor(spe * 2);
  if (field.terrain === 'Electric' && ab === 'surge surfer') spe = Math.floor(spe * 2);

  return Math.max(1, spe);
}

/** Heuristic to auto-select a Mega form when a Pokémon's top item is a Mega Stone. */
function detectMegaFormForItem(entry: PokemonEntry, itemName: string): PokemonForm | null {
  const item = itemName.toLowerCase();
  const megaForms = entry.forms.filter((f) => f.kind === 'Mega' || f.showdownName.includes('-Mega'));
  if (megaForms.length === 0) return null;
  if (item.endsWith(' x')) {
    return megaForms.find((f) => f.showdownName.endsWith('-Mega-X')) || null;
  }
  if (item.endsWith(' y')) {
    return megaForms.find((f) => f.showdownName.endsWith('-Mega-Y')) || null;
  }
  if (item.endsWith(' z')) {
    return megaForms.find((f) => f.showdownName.endsWith('-Mega-Z')) || null;
  }
  // Mega stones typically end in "ite" (Heatranite, Abomasite, Garchompite, etc.)
  const basePrefix = entry.name.toLowerCase().replace(/[^a-z]/g, '').slice(0, 4);
  if (item.endsWith('ite') && item.startsWith(basePrefix)) {
    return megaForms[0];
  }
  return null;
}

/**
 * Builds a battle-ready BuildConfig from current meta usage data (Pikalytics-style #1 set).
 */
export function buildDefaultFromMeta(
  entry: PokemonEntry,
  metaSet?: MetaSet | null,
): BuildConfig {
  const topItem = metaSet?.items?.[0]?.name || '';
  const megaForm = detectMegaFormForItem(entry, topItem);
  const activeForm = megaForm || entry.forms[0];

  const topNatureRaw = metaSet?.natures?.[0]?.name || 'Hardy';
  const nature: NatureName = topNatureRaw in NATURE_META ? (topNatureRaw as NatureName) : 'Hardy';

  const topAbility =
    (megaForm && activeForm.abilities[0]) ||
    metaSet?.abilities?.[0]?.name ||
    activeForm?.abilities?.[0] ||
    entry.abilities[0] ||
    '';

  const topSpread = metaSet?.spreads?.[0];
  const sp: StatBlock = topSpread
    ? {
        hp: topSpread.hp,
        atk: topSpread.atk,
        def: topSpread.def,
        spa: topSpread.spa,
        spd: topSpread.spd,
        spe: topSpread.spe,
      }
    : { hp: 2, atk: 32, def: 0, spa: 0, spd: 0, spe: 32 };

  const metaMoves = (metaSet?.moves || []).map((m) => m.name);
  const fallbackMoves = entry.learnableMoves.slice(0, 4);
  const picked: [string, string, string, string] = [
    metaMoves[0] || fallbackMoves[0] || 'Protect',
    metaMoves[1] || fallbackMoves[1] || '',
    metaMoves[2] || fallbackMoves[2] || '',
    metaMoves[3] || fallbackMoves[3] || '',
  ];

  return {
    pokemonId: entry.id,
    formShowdownName: activeForm?.showdownName || entry.showdownName,
    nature,
    ability: topAbility,
    item: topItem,
    sp,
    moves: picked,
    stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    status: '',
    isCrit: false,
    helpingHand: false,
  };
}

/**
 * Creates a @smogon/calc Pokemon instance that safely handles BOTH standard Gen 9
 * species AND brand-new Pokémon Champions Mega Evolutions via `overrides`.
 */
function toSmogonPokemon(entry: PokemonEntry, build: BuildConfig): Pokemon {
  const form = getActiveForm(entry, build.formShowdownName);
  const evs = {
    hp: spToEv(build.sp.hp),
    atk: spToEv(build.sp.atk),
    def: spToEv(build.sp.def),
    spa: spToEv(build.sp.spa),
    spd: spToEv(build.sp.spd),
    spe: spToEv(build.sp.spe),
  };

  // Resolve a species name guaranteed to exist in @smogon/calc Gen 9 dex
  const candidateNames = [
    form.showdownName,
    entry.showdownName,
    entry.name,
    entry.name.split('-')[0],
    'Pikachu', // ultimate safe host for full overrides
  ];
  let resolvedName = 'Pikachu';
  for (const cand of candidateNames) {
    try {
      // Probe without throwing
      new Pokemon(GEN9, cand, { level: 50 });
      resolvedName = cand;
      break;
    } catch {
      // Try next candidate
    }
  }

  // Some Champions-exclusive Mega stones aren't in Gen 9 item list — pass only if recognized
  let safeItem: string | undefined = build.item || undefined;
  if (safeItem) {
    const itemId = safeItem.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!GEN9.items.get(itemId as never)) {
      safeItem = undefined;
    }
  }

  const overrides = {
    types: (form.types.length >= 2
      ? [form.types[0], form.types[1]]
      : [form.types[0] || 'Normal']) as [PokemonType] | [PokemonType, PokemonType],
    baseStats: {
      hp: form.baseStats.hp,
      atk: form.baseStats.atk,
      def: form.baseStats.def,
      spa: form.baseStats.spa,
      spd: form.baseStats.spd,
      spe: form.baseStats.spe,
    },
  };

  return new Pokemon(GEN9, resolvedName, {
    level: 50,
    nature: build.nature,
    ability: build.ability || undefined,
    item: safeItem,
    evs,
    ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
    boosts: {
      atk: build.stages.atk,
      def: build.stages.def,
      spa: build.stages.spa,
      spd: build.stages.spd,
      spe: build.stages.spe,
    },
    status: build.status || undefined,
    overrides,
  });
}

export function getMoveMetadata(moveName: string): {
  type: PokemonType;
  category: 'Physical' | 'Special' | 'Status';
  bp: number;
} {
  if (!moveName) return { type: 'Normal', category: 'Status', bp: 0 };
  try {
    const m = new Move(GEN9, moveName);
    return {
      type: (m.type as PokemonType) || 'Normal',
      category: m.category || 'Status',
      bp: m.bp || 0,
    };
  } catch {
    return { type: 'Normal', category: 'Status', bp: 0 };
  }
}

function summarizeKo(rolls: number[], maxHp: number, category: 'Physical' | 'Special' | 'Status', maxDmg: number): {
  ohkoChance: number;
  twoHkoChance: number;
  koTier: CalcOutcome['koTier'];
  koLabelZh: string;
} {
  if (category === 'Status') {
    return { ohkoChance: 0, twoHkoChance: 0, koTier: 'STATUS', koLabelZh: '變化招式' };
  }
  if (maxDmg <= 0 || rolls.length === 0) {
    return { ohkoChance: 0, twoHkoChance: 0, koTier: 'IMMUNE', koLabelZh: '無效 (0%)' };
  }

  const ohkoCount = rolls.filter((r) => r >= maxHp).length;
  const ohkoChance = Number(((ohkoCount / rolls.length) * 100).toFixed(1));
  if (ohkoCount === rolls.length) {
    return { ohkoChance: 100, twoHkoChance: 100, koTier: 'OHKO', koLabelZh: '確定 1 擊 (OHKO)' };
  }
  if (ohkoCount > 0) {
    return {
      ohkoChance,
      twoHkoChance: 100,
      koTier: 'ROLL_OHKO',
      koLabelZh: `亂數 1 擊 (${ohkoChance}%)`,
    };
  }

  // Exact 2HKO roll combination count across 16x16 = 256 pairs
  let twoHkoCount = 0;
  for (const r1 of rolls) {
    for (const r2 of rolls) {
      if (r1 + r2 >= maxHp) twoHkoCount++;
    }
  }
  const twoHkoChance = Number(((twoHkoCount / (rolls.length * rolls.length)) * 100).toFixed(1));
  if (twoHkoCount === rolls.length * rolls.length) {
    return { ohkoChance: 0, twoHkoChance: 100, koTier: '2HKO', koLabelZh: '確定 2 擊 (2HKO)' };
  }
  if (twoHkoCount > 0) {
    return {
      ohkoChance: 0,
      twoHkoChance,
      koTier: 'ROLL_2HKO',
      koLabelZh: `亂數 2 擊 (${twoHkoChance}%)`,
    };
  }

  const minHit = rolls[0];
  const maxHit = rolls[rolls.length - 1];
  const minHitsToKo = Math.ceil(maxHp / maxHit);
  const maxHitsToKo = Math.ceil(maxHp / Math.max(1, minHit));
  if (minHitsToKo <= 3 && maxHitsToKo <= 3) {
    return { ohkoChance: 0, twoHkoChance: 0, koTier: '3HKO', koLabelZh: '確定 3 擊 (3HKO)' };
  }
  if (minHitsToKo === 3) {
    return { ohkoChance: 0, twoHkoChance: 0, koTier: '3HKO', koLabelZh: '亂數 3 擊' };
  }
  return {
    ohkoChance: 0,
    twoHkoChance: 0,
    koTier: '4HKO+',
    koLabelZh: `${minHitsToKo} 擊以上`,
  };
}

/**
 * Primary Pokémon Champions damage calculator powered by @smogon/calc Gen 9
 * with exact Champions Stat Points and Champions Mega Form overrides.
 */
export function calculateMatchup(
  attackerEntry: PokemonEntry,
  attackerBuild: BuildConfig,
  defenderEntry: PokemonEntry,
  defenderBuild: BuildConfig,
  moveName: string,
  fieldConfig: FieldConfig,
  format: BattleFormat,
): CalcOutcome {
  const defForm = getActiveForm(defenderEntry, defenderBuild.formShowdownName);
  const defStats = computeChampionsStats(defForm.lv50Stats, defenderBuild.sp, defenderBuild.nature);

  if (!moveName) {
    return {
      moveName: '',
      moveType: 'Normal',
      moveCategory: 'Status',
      movePower: 0,
      minDmg: 0,
      maxDmg: 0,
      defenderMaxHp: defStats.hp,
      minPct: 0,
      maxPct: 0,
      rolls: [],
      ohkoChance: 0,
      twoHkoChance: 0,
      koTier: 'STATUS',
      koLabelZh: '未選擇招式',
      effectiveness: 1,
      rawDesc: '',
    };
  }

  try {
    const smogonAttacker = toSmogonPokemon(attackerEntry, attackerBuild);
    const smogonDefender = toSmogonPokemon(defenderEntry, defenderBuild);
    const smogonMove = new Move(GEN9, moveName, {
      isCrit: Boolean(attackerBuild.isCrit),
    });

    const field = new Field({
      gameType: format === 'Doubles' ? 'Doubles' : 'Singles',
      weather: fieldConfig.weather || undefined,
      terrain: fieldConfig.terrain || undefined,
      isBeadsOfRuin: fieldConfig.isBeadsOfRuin,
      isSwordOfRuin: fieldConfig.isSwordOfRuin,
      isTabletsOfRuin: fieldConfig.isTabletsOfRuin,
      isVesselOfRuin: fieldConfig.isVesselOfRuin,
      attackerSide: {
        isReflect: fieldConfig.attackerSide.reflect,
        isLightScreen: fieldConfig.attackerSide.lightScreen,
        isAuroraVeil: fieldConfig.attackerSide.auroraVeil,
        isTailwind: fieldConfig.attackerSide.tailwind,
        isSR: fieldConfig.attackerSide.stealthRock,
        isHelpingHand: Boolean(attackerBuild.helpingHand),
      },
      defenderSide: {
        isReflect: fieldConfig.defenderSide.reflect,
        isLightScreen: fieldConfig.defenderSide.lightScreen,
        isAuroraVeil: fieldConfig.defenderSide.auroraVeil,
        isTailwind: fieldConfig.defenderSide.tailwind,
        isSR: fieldConfig.defenderSide.stealthRock,
      },
    });

    const result = calculate(GEN9, smogonAttacker, smogonDefender, smogonMove, field);
    const [minDmg, maxDmg] = result.range();
    const defenderMaxHp = smogonDefender.maxHP();

    let rolls: number[] = [];
    if (Array.isArray(result.damage)) {
      if (Array.isArray(result.damage[0])) {
        // Multi-hit move (e.g. Surging Strikes / Population Bomb / Scale Shot)
        const hits = result.damage as number[][];
        const rollLen = hits[0]?.length || 16;
        rolls = Array.from({ length: rollLen }, (_, idx) =>
          hits.reduce((sum, hitArr) => sum + (hitArr[idx] || 0), 0),
        );
      } else {
        rolls = result.damage as number[];
      }
    } else if (typeof result.damage === 'number' && result.damage > 0) {
      rolls = [result.damage];
    }

    const minPct = Number(((minDmg / defenderMaxHp) * 100).toFixed(1));
    const maxPct = Number(((maxDmg / defenderMaxHp) * 100).toFixed(1));
    const moveType = (smogonMove.type as PokemonType) || 'Normal';
    const moveCategory = smogonMove.category || 'Status';
    const effectiveness =
      moveCategory === 'Status'
        ? 1
        : typeEffectiveness(moveType, defForm.types, defenderBuild.ability);

    const ko = summarizeKo(rolls, defenderMaxHp, moveCategory, maxDmg);
    let rawDesc = '';
    try {
      rawDesc = result.fullDesc();
    } catch {
      rawDesc = `${minPct}% - ${maxPct}%`;
    }

    return {
      moveName,
      moveType,
      moveCategory,
      movePower: smogonMove.bp || 0,
      minDmg,
      maxDmg,
      defenderMaxHp,
      minPct,
      maxPct,
      rolls,
      ...ko,
      effectiveness,
      rawDesc,
    };
  } catch {
    return {
      moveName,
      moveType: 'Normal',
      moveCategory: 'Status',
      movePower: 0,
      minDmg: 0,
      maxDmg: 0,
      defenderMaxHp: defStats.hp,
      minPct: 0,
      maxPct: 0,
      rolls: [],
      ohkoChance: 0,
      twoHkoChance: 0,
      koTier: 'STATUS',
      koLabelZh: '無法解析此招式',
      effectiveness: 1,
      rawDesc: '',
    };
  }
}

/**
 * Multi-Calc vs Top Meta (inspired by VGC Multi Calc + PokeDD):
 * Runs your Pokémon against the current season's Top N Meta threats in both directions:
 * - Best offensive move you have vs each threat
 * - Threat's strongest meta move vs you
 * - Effective Speed comparison
 */
export function runMultiCalcVsMeta(
  myEntry: PokemonEntry,
  myBuild: BuildConfig,
  topTargets: PokemonEntry[],
  setsByFormat: Record<string, MetaSet>,
  format: BattleFormat,
  fieldConfig: FieldConfig,
): MultiCalcRow[] {
  const mySpeed = computeEffectiveSpeed(myEntry, myBuild, fieldConfig, 'attacker');

  // Reverse field sides when computing incoming damage from the meta threat
  const reversedField: FieldConfig = {
    ...fieldConfig,
    attackerSide: fieldConfig.defenderSide,
    defenderSide: fieldConfig.attackerSide,
  };

  return topTargets.map((target, idx) => {
    const targetSet = setsByFormat[target.id];
    const targetBuild = buildDefaultFromMeta(target, targetSet);

    // Best offense from my 4 moves
    const myMoves = myBuild.moves.filter(Boolean);
    const offenseCalcs = (myMoves.length > 0 ? myMoves : ['Protect']).map((mv) =>
      calculateMatchup(myEntry, myBuild, target, targetBuild, mv, fieldConfig, format),
    );
    const bestOffense = offenseCalcs.reduce((best, cur) =>
      cur.maxPct > best.maxPct ? cur : best,
    );

    // Worst incoming threat from target's top 4 moves
    const targetMoves = targetBuild.moves.filter(Boolean);
    const defenseCalcs = (targetMoves.length > 0 ? targetMoves : ['Protect']).map((mv) =>
      calculateMatchup(target, targetBuild, myEntry, myBuild, mv, reversedField, format),
    );
    const bestDefense = defenseCalcs.reduce((best, cur) =>
      cur.maxPct > best.maxPct ? cur : best,
    );

    const targetSpeed = computeEffectiveSpeed(target, targetBuild, fieldConfig, 'defender');
    let speedRelation: MultiCalcRow['speedRelation'] = 'tie';
    if (fieldConfig.isTrickRoom) {
      if (mySpeed < targetSpeed) speedRelation = 'faster';
      else if (mySpeed > targetSpeed) speedRelation = 'slower';
    } else {
      if (mySpeed > targetSpeed) speedRelation = 'faster';
      else if (mySpeed < targetSpeed) speedRelation = 'slower';
    }

    return {
      target,
      targetRank: targetSet?.rank ?? idx + 1,
      targetBuild,
      bestOffense,
      bestDefense,
      mySpeed,
      targetSpeed,
      speedRelation,
    };
  });
}
