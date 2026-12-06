import type {
  BuildConfig,
  NatureName,
  PokemonEntry,
  PokemonType,
  StatBlock,
} from '../types/champions';
import {
  buildDefaultFromMeta,
  CHAMPIONS_MAX_STAT_SP,
  CHAMPIONS_MAX_TOTAL_SP,
  evToSp,
  getActiveForm,
  getMoveMetadata,
  spToEv,
} from './championsCalc';
import { NATURE_META } from './i18n';
import { ALL_TYPES, typeEffectiveness } from './typeChart';

/**
 * Exports a team of Champions BuildConfigs to standard Pokémon Showdown Pokepaste format
 * (converting Stat Points to exact Lv.50 equivalent EVs).
 */
export function exportToShowdown(
  slots: BuildConfig[],
  pokemonById: Map<string, PokemonEntry>,
): string {
  return slots
    .map((slot) => {
      const entry = pokemonById.get(slot.pokemonId);
      if (!entry) return '';
      const form = getActiveForm(entry, slot.formShowdownName);
      const header = slot.item ? `${form.showdownName} @ ${slot.item}` : form.showdownName;
      const lines: string[] = [header];
      if (slot.ability) lines.push(`Ability: ${slot.ability}`);
      lines.push('Level: 50');

      const evParts: string[] = [];
      const order: Array<[keyof StatBlock, string]> = [
        ['hp', 'HP'],
        ['atk', 'Atk'],
        ['def', 'Def'],
        ['spa', 'SpA'],
        ['spd', 'SpD'],
        ['spe', 'Spe'],
      ];
      for (const [k, label] of order) {
        const ev = spToEv(slot.sp[k]);
        if (ev > 0) evParts.push(`${ev} ${label}`);
      }
      if (evParts.length > 0) lines.push(`EVs: ${evParts.join(' / ')}`);
      lines.push(`${slot.nature} Nature`);
      for (const mv of slot.moves) {
        if (mv) lines.push(`- ${mv}`);
      }
      return lines.join('\n');
    })
    .filter(Boolean)
    .join('\n\n');
}

function normalizeLookup(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Imports a Showdown Pokepaste (or Champions SP paste) into BuildConfig slots.
 * Automatically converts EVs (0..252) to Champions Stat Points (max 32/stat, 66 total).
 */
export function parseShowdownPaste(
  paste: string,
  allPokemon: PokemonEntry[],
): BuildConfig[] {
  const byFormKey = new Map<string, { entry: PokemonEntry; formName: string }>();
  for (const p of allPokemon) {
    byFormKey.set(normalizeLookup(p.id), { entry: p, formName: p.showdownName });
    byFormKey.set(normalizeLookup(p.name), { entry: p, formName: p.showdownName });
    byFormKey.set(normalizeLookup(p.showdownName), { entry: p, formName: p.showdownName });
    for (const f of p.forms) {
      byFormKey.set(normalizeLookup(f.showdownName), { entry: p, formName: f.showdownName });
      byFormKey.set(normalizeLookup(f.title), { entry: p, formName: f.showdownName });
    }
  }

  const blocks = paste
    .replace(/\r\n/g, '\n')
    .trim()
    .split(/\n\s*\n+/)
    .slice(0, 6);

  const results: BuildConfig[] = [];

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;

    // Header: "Nickname (Species) (M) @ Item" or "Species @ Item"
    const [leftRaw, itemRaw] = lines[0].split('@').map((s) => s.trim());
    let speciesRaw = leftRaw.replace(/\s*\([MF]\)\s*$/i, '').trim();
    const parenMatch = speciesRaw.match(/\(([^()]+)\)\s*$/);
    if (parenMatch) speciesRaw = parenMatch[1].trim();

    const matched = byFormKey.get(normalizeLookup(speciesRaw));
    if (!matched) continue;

    const base = buildDefaultFromMeta(matched.entry, null);
    base.formShowdownName = matched.formName;
    if (itemRaw) base.item = itemRaw;

    const sp: StatBlock = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    let hasSpread = false;
    const moves: string[] = [];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (/^Ability:/i.test(line)) {
        base.ability = line.replace(/^Ability:\s*/i, '').trim();
      } else if (/^(EVs|SPs?):/i.test(line)) {
        hasSpread = true;
        const isSp = /^SPs?:/i.test(line);
        const body = line.replace(/^(EVs|SPs?):\s*/i, '');
        const parts = body.split('/');
        const keyMap: Record<string, keyof StatBlock> = {
          hp: 'hp',
          atk: 'atk',
          def: 'def',
          spa: 'spa',
          spd: 'spd',
          spe: 'spe',
        };
        for (const part of parts) {
          const m = part.trim().match(/^(\d+)\s*(HP|Atk|Def|SpA|SpD|Spe)$/i);
          if (m) {
            const val = Number(m[1]);
            const k = keyMap[m[2].toLowerCase()];
            if (k) {
              sp[k] = isSp ? Math.min(CHAMPIONS_MAX_STAT_SP, val) : evToSp(val);
            }
          }
        }
      } else if (/Nature$/i.test(line)) {
        const nat = line.replace(/\s*Nature$/i, '').trim();
        if (nat in NATURE_META) base.nature = nat as NatureName;
      } else if (line.startsWith('-')) {
        const mv = line.replace(/^-\s*/, '').trim();
        if (mv && moves.length < 4) moves.push(mv);
      }
    }

    if (hasSpread) {
      // Enforce Champions 66 SP budget cleanly if Showdown EV paste exceeded 66
      let sum = sp.hp + sp.atk + sp.def + sp.spa + sp.spd + sp.spe;
      const keys: (keyof StatBlock)[] = ['spe', 'spd', 'def', 'spa', 'atk', 'hp'];
      for (const k of keys) {
        if (sum <= CHAMPIONS_MAX_TOTAL_SP) break;
        const cut = Math.min(sp[k], sum - CHAMPIONS_MAX_TOTAL_SP);
        sp[k] -= cut;
        sum -= cut;
      }
      base.sp = sp;
    }

    if (moves.length > 0) {
      base.moves = [
        moves[0] || '',
        moves[1] || '',
        moves[2] || '',
        moves[3] || '',
      ];
    }
    results.push(base);
  }

  return results;
}

export interface DefenseRow {
  type: PokemonType;
  multipliers: number[];
  weakCount: number;
  quadWeakCount: number;
  resistCount: number;
  immuneCount: number;
  netScore: number; // positive = good resistance, negative = exposed weakness
}

export interface OffenseRow {
  type: PokemonType;
  superEffectiveMoves: Array<{ slotIdx: number; moveName: string }>;
  neutralMovesCount: number;
}

export interface ThreatWarning {
  pokemon: PokemonEntry;
  rank: number;
  score: number;
  reasons: string[];
}

export function analyzeTeamCoverage(
  slots: BuildConfig[],
  pokemonById: Map<string, PokemonEntry>,
  topMetaEntries: PokemonEntry[],
): {
  defense: DefenseRow[];
  offense: OffenseRow[];
  threats: ThreatWarning[];
} {
  const slotForms = slots.map((s) => {
    const entry = pokemonById.get(s.pokemonId);
    return entry ? { entry, form: getActiveForm(entry, s.formShowdownName), build: s } : null;
  });

  // 1. Defensive matrix across 18 types
  const defense: DefenseRow[] = ALL_TYPES.map((atkType) => {
    const multipliers = slotForms.map((sf) =>
      sf ? typeEffectiveness(atkType, sf.form.types, sf.build.ability) : 1,
    );
    let weakCount = 0;
    let quadWeakCount = 0;
    let resistCount = 0;
    let immuneCount = 0;

    for (let i = 0; i < multipliers.length; i++) {
      if (!slotForms[i]) continue;
      const m = multipliers[i];
      if (m === 0) immuneCount++;
      else if (m < 1) resistCount++;
      else if (m >= 4) {
        weakCount++;
        quadWeakCount++;
      } else if (m > 1) weakCount++;
    }

    const netScore = immuneCount * 1.5 + resistCount - weakCount - quadWeakCount * 0.5;
    return { type: atkType, multipliers, weakCount, quadWeakCount, resistCount, immuneCount, netScore };
  });

  // 2. Offensive coverage from all team attacking moves
  const moveMetaBySlot = slotForms.map((sf, slotIdx) => {
    if (!sf) return [];
    return sf.build.moves
      .filter(Boolean)
      .map((mv) => ({ slotIdx, moveName: mv, meta: getMoveMetadata(mv) }))
      .filter((x) => x.meta.category !== 'Status' && x.meta.bp > 0);
  });

  const offense: OffenseRow[] = ALL_TYPES.map((defType) => {
    const superEffectiveMoves: Array<{ slotIdx: number; moveName: string }> = [];
    let neutralMovesCount = 0;

    for (const list of moveMetaBySlot) {
      for (const item of list) {
        const eff = typeEffectiveness(item.meta.type, [defType]);
        if (eff >= 2) {
          superEffectiveMoves.push({ slotIdx: item.slotIdx, moveName: item.moveName });
        } else if (eff >= 1) {
          neutralMovesCount++;
        }
      }
    }
    return { type: defType, superEffectiveMoves, neutralMovesCount };
  });

  // 3. Top Meta Threat Detector: finds Top 25 Meta threats whose STABs hit >=2 team members SE
  const threats: ThreatWarning[] = [];
  const activeSlots = slotForms.filter(Boolean) as NonNullable<(typeof slotForms)[number]>[];

  if (activeSlots.length > 0) {
    topMetaEntries.slice(0, 25).forEach((metaMon, idx) => {
      let stabHits = 0;
      const hitTypes = new Set<PokemonType>();
      for (const t of metaMon.types) {
        for (const sf of activeSlots) {
          const eff = typeEffectiveness(t, sf.form.types, sf.build.ability);
          if (eff >= 2) {
            stabHits++;
            hitTypes.add(t);
          }
        }
      }

      // Check if team has at least one SE answer to this meta threat
      let seAnswers = 0;
      for (const list of moveMetaBySlot) {
        for (const mv of list) {
          if (typeEffectiveness(mv.meta.type, metaMon.types, metaMon.abilities[0]) >= 2) {
            seAnswers++;
            break;
          }
        }
      }

      const rankWeight = Math.max(0.4, 1.5 - idx * 0.04);
      const rawScore = stabHits * 1.4 * rankWeight + (seAnswers === 0 ? 3 : seAnswers === 1 ? 1 : 0);

      if (stabHits >= 2 || seAnswers === 0) {
        const reasons: string[] = [];
        if (stabHits >= 2) reasons.push(`本系屬性壓制我方 ${stabHits} 處弱點`);
        if (seAnswers === 0) reasons.push('隊伍缺乏對其效果絕佳的打點');
        threats.push({
          pokemon: metaMon,
          rank: idx + 1,
          score: Number(rawScore.toFixed(1)),
          reasons,
        });
      }
    });
  }

  threats.sort((a, b) => b.score - a.score);

  return { defense, offense, threats: threats.slice(0, 8) };
}
