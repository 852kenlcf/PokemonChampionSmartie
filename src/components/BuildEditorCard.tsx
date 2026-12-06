import { useMemo } from 'react';
import { ChevronDown, Sparkles } from 'lucide-react';
import type {
  BuildConfig,
  MetaSet,
  NatureName,
  PokemonEntry,
  StatKey,
  StatusCondition,
  ZhHantDict,
} from '../types/champions';
import {
  CHAMPIONS_MAX_STAT_SP,
  CHAMPIONS_MAX_TOTAL_SP,
  computeChampionsStats,
  getActiveForm,
  totalSp,
} from '../lib/championsCalc';
import {
  ALL_NATURES,
  formatNatureLabel,
  localizeAbilityName,
  localizeItemName,
  localizeMoveName,
  localizePokemonName,
  NATURE_META,
  STAT_LABEL_ZH,
} from '../lib/i18n';
import { TYPE_COLOR, TYPE_ZH } from '../lib/typeChart';

const COMMON_ITEMS = [
  'Assault Vest',
  'Focus Sash',
  'Life Orb',
  'Choice Specs',
  'Choice Band',
  'Choice Scarf',
  'Leftovers',
  'Sitrus Berry',
  'Clear Amulet',
  'Covert Cloak',
  'Safety Goggles',
  'Rocky Helmet',
  'Booster Energy',
  'Eviolite',
  'Shuca Berry',
  'Occa Berry',
  'Yache Berry',
  'Miracle Seed',
  'Charcoal',
  'Mystic Water',
  'Expert Belt',
  'Loaded Dice',
  'Light Clay',
  'White Herb',
  'Mental Herb',
  'Weakness Policy',
];

const STAT_KEYS: StatKey[] = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
const STAGE_KEYS: Array<Exclude<StatKey, 'hp'>> = ['atk', 'def', 'spa', 'spd', 'spe'];

interface BuildEditorCardProps {
  roleLabel?: string;
  entry: PokemonEntry;
  build: BuildConfig;
  metaSet?: MetaSet | null;
  dict: ZhHantDict | null;
  showBattleModifiers?: boolean;
  onChange: (next: BuildConfig) => void;
  onOpenPicker?: () => void;
}

export function BuildEditorCard({
  roleLabel,
  entry,
  build,
  metaSet,
  dict,
  showBattleModifiers = false,
  onChange,
  onOpenPicker,
}: BuildEditorCardProps) {
  const form = useMemo(() => getActiveForm(entry, build.formShowdownName), [entry, build.formShowdownName]);
  const stats = useMemo(
    () => computeChampionsStats(form.lv50Stats, build.sp, build.nature),
    [form, build.sp, build.nature],
  );
  const usedSp = totalSp(build.sp);
  const remainSp = CHAMPIONS_MAX_TOTAL_SP - usedSp;
  const natureInfo = NATURE_META[build.nature];

  const abilityOptions = useMemo(() => {
    const set = new Set<string>([...form.abilities, ...entry.abilities]);
    if (build.ability) set.add(build.ability);
    metaSet?.abilities.forEach((a) => set.add(a.name));
    return Array.from(set).filter(Boolean);
  }, [form, entry, build.ability, metaSet]);

  const itemOptions = useMemo(() => {
    const ordered: string[] = [];
    const seen = new Set<string>();
    const push = (name: string) => {
      if (name && !seen.has(name)) {
        seen.add(name);
        ordered.push(name);
      }
    };
    metaSet?.items.forEach((it) => push(it.name));
    if (build.item) push(build.item);
    COMMON_ITEMS.forEach(push);
    return ordered;
  }, [metaSet, build.item]);

  const moveOptions = useMemo(() => {
    const ordered: Array<{ name: string; pct: number | null }> = [];
    const seen = new Set<string>();
    metaSet?.moves.forEach((m) => {
      if (m.name && !seen.has(m.name)) {
        seen.add(m.name);
        ordered.push({ name: m.name, pct: m.pct });
      }
    });
    build.moves.forEach((mv) => {
      if (mv && !seen.has(mv)) {
        seen.add(mv);
        ordered.push({ name: mv, pct: null });
      }
    });
    entry.learnableMoves.forEach((mv) => {
      if (mv && !seen.has(mv)) {
        seen.add(mv);
        ordered.push({ name: mv, pct: null });
      }
    });
    return ordered;
  }, [metaSet, build.moves, entry.learnableMoves]);

  const handleSpChange = (stat: StatKey, rawValue: number) => {
    const target = Math.max(0, Math.min(CHAMPIONS_MAX_STAT_SP, rawValue));
    const otherSum = usedSp - build.sp[stat];
    const maxAllowed = Math.min(CHAMPIONS_MAX_STAT_SP, CHAMPIONS_MAX_TOTAL_SP - otherSum);
    const clamped = Math.min(target, maxAllowed);
    onChange({
      ...build,
      sp: { ...build.sp, [stat]: clamped },
    });
  };

  const applyMetaSpread = (idx: number) => {
    const spread = metaSet?.spreads[idx];
    if (!spread) return;
    onChange({
      ...build,
      sp: {
        hp: spread.hp,
        atk: spread.atk,
        def: spread.def,
        spa: spread.spa,
        spd: spread.spd,
        spe: spread.spe,
      },
    });
  };

  return (
    <div className="panel section-stack">
      {/* Species Header & Picker Trigger */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <img src={form.sprite || entry.sprite} alt={form.title} className="sprite-md" />
        <div style={{ flex: 1, minWidth: 0 }}>
          {roleLabel && (
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-cyan)', marginBottom: 2 }}>
              {roleLabel}
            </div>
          )}
          {onOpenPicker ? (
            <button
              onClick={onOpenPicker}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 16,
                fontWeight: 800,
                color: 'var(--text-primary)',
                textAlign: 'left',
              }}
            >
              {localizePokemonName(form.showdownName, dict)}
              <ChevronDown size={16} color="var(--text-secondary)" />
            </button>
          ) : (
            <div style={{ fontSize: 16, fontWeight: 800 }}>
              {localizePokemonName(form.showdownName, dict)}
            </div>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 3, flexWrap: 'wrap' }}>
            {form.types.map((t) => (
              <span key={t} className="type-badge sm" style={{ backgroundColor: TYPE_COLOR[t] }}>
                {TYPE_ZH[t]}
              </span>
            ))}
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {form.showdownName}
            </span>
          </div>
        </div>
      </div>

      {/* Mega / Form Switcher if multiple forms exist */}
      {entry.forms.length > 1 && (
        <div className="chip-row">
          {entry.forms.map((f) => {
            const active = f.showdownName === form.showdownName;
            return (
              <button
                key={f.showdownName}
                className={`chip ${active ? 'active' : ''}`}
                onClick={() =>
                  onChange({
                    ...build,
                    formShowdownName: f.showdownName,
                    ability: f.abilities[0] || build.ability,
                  })
                }
              >
                {f.kind === 'Mega' ? '⚡ ' : ''}
                {localizePokemonName(f.showdownName, dict)}
              </button>
            );
          })}
        </div>
      )}

      {/* Nature, Ability, Item */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <div>
          <label style={{ display: 'block', fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4 }}>
            特性 Ability
          </label>
          <select
            className="select-field"
            value={build.ability}
            onChange={(e) => onChange({ ...build, ability: e.target.value })}
          >
            {abilityOptions.map((ab) => (
              <option key={ab} value={ab}>
                {localizeAbilityName(ab, dict)} ({ab})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label style={{ display: 'block', fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4 }}>
            道具 Item
          </label>
          <select
            className="select-field"
            value={build.item}
            onChange={(e) => onChange({ ...build, item: e.target.value })}
          >
            <option value="">（無道具）</option>
            {itemOptions.map((it) => {
              const pct = metaSet?.items.find((x) => x.name === it)?.pct;
              return (
                <option key={it} value={it}>
                  {localizeItemName(it, dict)}
                  {pct ? ` · ${pct}%` : ''}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      <div>
        <label style={{ display: 'block', fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4 }}>
          性格 Nature
        </label>
        <select
          className="select-field"
          value={build.nature}
          onChange={(e) => onChange({ ...build, nature: e.target.value as NatureName })}
        >
          {ALL_NATURES.map((n) => {
            const pct = metaSet?.natures.find((x) => x.name === n)?.pct;
            return (
              <option key={n} value={n}>
                {formatNatureLabel(n)}
                {pct ? ` · ${pct}%` : ''}
              </option>
            );
          })}
        </select>
      </div>

      {/* Meta Popular Spreads One-Tap Bar */}
      {metaSet && metaSet.spreads.length > 0 && (
        <div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 5, display: 'flex', alignItems: 'center', gap: 4 }}>
            <Sparkles size={12} color="var(--accent-cyan)" />
            一鍵套用環境熱門 SP 配點
          </div>
          <div className="chip-row">
            {metaSet.spreads.slice(0, 3).map((sp, idx) => (
              <button
                key={idx}
                className="chip mono"
                onClick={() => applyMetaSpread(idx)}
              >
                #{idx + 1} ({sp.hp}/{sp.atk}/{sp.def}/{sp.spa}/{sp.spd}/{sp.spe})
                {sp.pct ? ` ${sp.pct}%` : ''}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Champions Stat Points (SP) Allocator */}
      <div>
        <div className="sp-budget-bar">
          <span style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>
            Champions 能力點數 (SP)
          </span>
          <span className="mono" style={{ fontWeight: 700, color: remainSp === 0 ? 'var(--accent-cyan)' : 'var(--accent-amber)' }}>
            已分配 {usedSp} / {CHAMPIONS_MAX_TOTAL_SP} (剩 {remainSp})
          </span>
        </div>

        <div>
          {STAT_KEYS.map((stat) => {
            const isUp = natureInfo?.up === stat;
            const isDown = natureInfo?.down === stat;
            const val = build.sp[stat];
            return (
              <div key={stat} className="sp-row">
                <span className={`sp-stat-name ${isUp ? 'up' : isDown ? 'down' : ''}`}>
                  {STAT_LABEL_ZH[stat]}
                  {isUp ? '+' : isDown ? '-' : ''}
                </span>
                <input
                  type="range"
                  className="sp-slider"
                  min={0}
                  max={CHAMPIONS_MAX_STAT_SP}
                  value={val}
                  onChange={(e) => handleSpChange(stat, Number(e.target.value))}
                />
                <button
                  className="sp-val-btn mono"
                  title="點擊快速切換 0 / 最大"
                  onClick={() => handleSpChange(stat, val > 0 ? 0 : CHAMPIONS_MAX_STAT_SP)}
                >
                  {val} SP
                </button>
                <span className="sp-final-stat mono">{stats[stat]}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4 Moves */}
      <div>
        <label style={{ display: 'block', fontSize: 11, color: 'var(--text-secondary)', marginBottom: 5 }}>
          配招 Moves（熱門招式優先排序）
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {[0, 1, 2, 3].map((idx) => (
            <select
              key={idx}
              className="select-field"
              style={{ fontSize: 13, padding: '8px 9px' }}
              value={build.moves[idx]}
              onChange={(e) => {
                const nextMoves: [string, string, string, string] = [...build.moves];
                nextMoves[idx] = e.target.value;
                onChange({ ...build, moves: nextMoves });
              }}
            >
              <option value="">（招式 {idx + 1}）</option>
              {moveOptions.map((m) => (
                <option key={m.name} value={m.name}>
                  {localizeMoveName(m.name, dict)}
                  {m.pct ? ` · ${m.pct}%` : ''}
                </option>
              ))}
            </select>
          ))}
        </div>
      </div>

      {/* Optional In-Battle Stages & Status */}
      {showBattleModifiers && (
        <div style={{ borderTop: '1px solid var(--border-hairline)', paddingTop: 10 }}>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 6 }}>
            對戰中能力階級 & 狀態
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 5, marginBottom: 8 }}>
            {STAGE_KEYS.map((st) => (
              <div key={st} style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 2 }}>
                  {STAT_LABEL_ZH[st]}
                </div>
                <select
                  className="select-field mono"
                  style={{ padding: '5px 2px', fontSize: 12, textAlign: 'center' }}
                  value={build.stages[st]}
                  onChange={(e) =>
                    onChange({
                      ...build,
                      stages: { ...build.stages, [st]: Number(e.target.value) },
                    })
                  }
                >
                  {[6, 5, 4, 3, 2, 1, 0, -1, -2, -3, -4, -5, -6].map((n) => (
                    <option key={n} value={n}>
                      {n > 0 ? `+${n}` : n}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <div className="chip-row">
            {([
              ['', '正常'],
              ['brn', '🔥 灼傷'],
              ['par', '⚡ 麻痺'],
            ] as Array<[StatusCondition, string]>).map(([code, label]) => (
              <button
                key={code || 'none'}
                className={`chip ${build.status === code ? 'active' : ''}`}
                onClick={() => onChange({ ...build, status: code })}
              >
                {label}
              </button>
            ))}
            <button
              className={`chip danger ${build.isCrit ? 'active' : ''}`}
              onClick={() => onChange({ ...build, isCrit: !build.isCrit })}
            >
              💥 要害 (Crit)
            </button>
            <button
              className={`chip ${build.helpingHand ? 'active' : ''}`}
              onClick={() => onChange({ ...build, helpingHand: !build.helpingHand })}
            >
              🤝 幫手 (1.5×)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
