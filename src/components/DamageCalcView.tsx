import { useMemo, useState } from 'react';
import { ArrowLeftRight, ChevronDown, ChevronUp, Crosshair, Radar, Shield, Zap } from 'lucide-react';
import type {
  BattleFormat,
  BuildConfig,
  FieldConfig,
  MetaBundle,
  PokemonEntry,
  TerrainType,
  WeatherType,
  ZhHantDict,
} from '../types/champions';
import {
  buildDefaultFromMeta,
  calculateMatchup,
  computeEffectiveSpeed,
  getActiveForm,
  runMultiCalcVsMeta,
} from '../lib/championsCalc';
import { localizeMoveName, localizePokemonName } from '../lib/i18n';
import { TYPE_COLOR, TYPE_ZH } from '../lib/typeChart';
import { BuildEditorCard } from './BuildEditorCard';
import { PokemonPickerSheet } from './PokemonPickerSheet';

interface DamageCalcViewProps {
  bundle: MetaBundle;
  dict: ZhHantDict | null;
  format: BattleFormat;
  season: string;
  attacker: BuildConfig;
  defender: BuildConfig;
  field: FieldConfig;
  teamSlots: BuildConfig[];
  onChangeAttacker: (b: BuildConfig) => void;
  onChangeDefender: (b: BuildConfig) => void;
  onChangeField: (f: FieldConfig) => void;
}

const WEATHERS: Array<[WeatherType, string]> = [
  ['', '無天氣'],
  ['Sun', '☀ 晴天'],
  ['Rain', '🌧 雨天'],
  ['Sand', '🌪 沙暴'],
  ['Snow', '❄ 下雪'],
];

const TERRAINS: Array<[TerrainType, string]> = [
  ['', '無場地'],
  ['Grassy', '🌿 青草'],
  ['Electric', '⚡ 電氣'],
  ['Psychic', '🔮 精神'],
  ['Misty', '🌸 薄霧'],
];

export function DamageCalcView({
  bundle,
  dict,
  format,
  season,
  attacker,
  defender,
  field,
  teamSlots,
  onChangeAttacker,
  onChangeDefender,
  onChangeField,
}: DamageCalcViewProps) {
  const [subMode, setSubMode] = useState<'1v1' | 'multicalc'>('1v1');
  const [activeMoveIdx, setActiveMoveIdx] = useState(0);
  const [mobileEditSide, setMobileEditSide] = useState<'attacker' | 'defender'>('attacker');
  const [showRolls, setShowRolls] = useState(false);
  const [showFieldPanel, setShowFieldPanel] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<'attacker' | 'defender' | null>(null);
  const [multiFilter, setMultiFilter] = useState<'all' | 'ohko' | 'danger' | 'slower'>('all');

  const byId = useMemo(() => new Map(bundle.pokemon.map((p) => [p.id, p])), [bundle.pokemon]);
  const rankedIds = useMemo(
    () => bundle.rankings[season]?.[format] || bundle.rankings.Current?.[format] || [],
    [bundle.rankings, season, format],
  );
  const formatSets = bundle.sets[format];

  const atkEntry = byId.get(attacker.pokemonId) || bundle.pokemon[0];
  const defEntry = byId.get(defender.pokemonId) || bundle.pokemon[1] || bundle.pokemon[0];
  const atkForm = getActiveForm(atkEntry, attacker.formShowdownName);
  const defForm = getActiveForm(defEntry, defender.formShowdownName);

  // Calculate all 4 moves instantaneously for quick selection chips
  const moveOutcomes = useMemo(
    () =>
      attacker.moves.map((mv) =>
        calculateMatchup(atkEntry, attacker, defEntry, defender, mv, field, format),
      ),
    [atkEntry, attacker, defEntry, defender, field, format],
  );

  const safeMoveIdx = attacker.moves[activeMoveIdx] ? activeMoveIdx : 0;
  const activeOutcome = moveOutcomes[safeMoveIdx];

  const atkSpeed = useMemo(
    () => computeEffectiveSpeed(atkEntry, attacker, field, 'attacker'),
    [atkEntry, attacker, field],
  );
  const defSpeed = useMemo(
    () => computeEffectiveSpeed(defEntry, defender, field, 'defender'),
    [defEntry, defender, field],
  );

  const atkGoesFirst = field.isTrickRoom ? atkSpeed < defSpeed : atkSpeed > defSpeed;
  const isSpeedTie = atkSpeed === defSpeed;

  // Multi-Calc against Current Season Top 20 Meta (computed only when in multicalc mode)
  const top20Targets = useMemo(() => {
    return rankedIds
      .slice(0, 20)
      .map((id) => byId.get(id))
      .filter((x): x is PokemonEntry => Boolean(x));
  }, [rankedIds, byId]);

  const multiRows = useMemo(() => {
    if (subMode !== 'multicalc') return [];
    return runMultiCalcVsMeta(atkEntry, attacker, top20Targets, formatSets, format, field);
  }, [subMode, atkEntry, attacker, top20Targets, formatSets, format, field]);

  const filteredMultiRows = useMemo(() => {
    if (multiFilter === 'ohko') return multiRows.filter((r) => r.bestOffense.ohkoChance > 0);
    if (multiFilter === 'danger') return multiRows.filter((r) => r.bestDefense.ohkoChance > 0);
    if (multiFilter === 'slower') return multiRows.filter((r) => r.speedRelation === 'slower');
    return multiRows;
  }, [multiRows, multiFilter]);

  const handleSwap = () => {
    const prevAtk = attacker;
    const prevDef = defender;
    onChangeAttacker(prevDef);
    onChangeDefender(prevAtk);
    onChangeField({
      ...field,
      attackerSide: field.defenderSide,
      defenderSide: field.attackerSide,
    });
    setActiveMoveIdx(0);
  };

  // Remaining HP visual bar percentages
  const remainMaxPct = Math.max(0, 100 - activeOutcome.minPct);
  const remainMinPct = Math.max(0, 100 - activeOutcome.maxPct);
  const hpColor =
    remainMinPct <= 20 ? '#f43f5e' : remainMinPct <= 50 ? '#f59e0b' : '#10b981';

  const activeFieldTagsCount =
    (field.weather ? 1 : 0) +
    (field.terrain ? 1 : 0) +
    (field.isTrickRoom ? 1 : 0) +
    (field.attackerSide.tailwind ? 1 : 0) +
    (field.defenderSide.tailwind ? 1 : 0) +
    (field.defenderSide.reflect ? 1 : 0) +
    (field.defenderSide.lightScreen ? 1 : 0) +
    (field.defenderSide.auroraVeil ? 1 : 0);

  return (
    <div className="section-stack">
      {/* Sub-mode switcher: 1v1 vs Multi-Calc Top 20 */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div className="segmented" style={{ flex: 1 }}>
          <button
            className={`segmented-btn ${subMode === '1v1' ? 'active' : ''}`}
            style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
            onClick={() => setSubMode('1v1')}
          >
            <Crosshair size={14} /> 1v1 精準對算
          </button>
          <button
            className={`segmented-btn ${subMode === 'multicalc' ? 'active' : ''}`}
            style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
            onClick={() => setSubMode('multicalc')}
          >
            <Radar size={14} /> 環境 Top 20 掃描
          </button>
        </div>

        <button
          className={`btn btn-secondary btn-xs ${activeFieldTagsCount > 0 ? 'active' : ''}`}
          style={{
            borderColor: activeFieldTagsCount > 0 ? 'var(--accent-cyan)' : undefined,
            color: activeFieldTagsCount > 0 ? 'var(--accent-cyan)' : undefined,
          }}
          onClick={() => setShowFieldPanel((v) => !v)}
        >
          場地{activeFieldTagsCount > 0 ? ` (${activeFieldTagsCount})` : ''}
          {showFieldPanel ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {/* Collapsible Field Conditions Panel */}
      {showFieldPanel && (
        <div className="panel section-stack" style={{ padding: 12 }}>
          <div>
            <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 5 }}>天氣 Weather</div>
            <div className="chip-row">
              {WEATHERS.map(([w, label]) => (
                <button
                  key={w || 'none'}
                  className={`chip ${field.weather === w ? 'active' : ''}`}
                  onClick={() => onChangeField({ ...field, weather: w })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 5 }}>場地 Terrain</div>
            <div className="chip-row">
              {TERRAINS.map(([t, label]) => (
                <button
                  key={t || 'none'}
                  className={`chip ${field.terrain === t ? 'active' : ''}`}
                  onClick={() => onChangeField({ ...field, terrain: t })}
                >
                  {label}
                </button>
              ))}
              <button
                className={`chip danger ${field.isTrickRoom ? 'active' : ''}`}
                onClick={() => onChangeField({ ...field, isTrickRoom: !field.isTrickRoom })}
              >
                🌀 戲法空間
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 5 }}>攻方場地</div>
              <div className="chip-row">
                <button
                  className={`chip ${field.attackerSide.tailwind ? 'active' : ''}`}
                  onClick={() =>
                    onChangeField({
                      ...field,
                      attackerSide: { ...field.attackerSide, tailwind: !field.attackerSide.tailwind },
                    })
                  }
                >
                  順風
                </button>
              </div>
            </div>

            <div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 5 }}>守方場地</div>
              <div className="chip-row">
                <button
                  className={`chip ${field.defenderSide.reflect ? 'active' : ''}`}
                  onClick={() =>
                    onChangeField({
                      ...field,
                      defenderSide: { ...field.defenderSide, reflect: !field.defenderSide.reflect },
                    })
                  }
                >
                  反射壁
                </button>
                <button
                  className={`chip ${field.defenderSide.lightScreen ? 'active' : ''}`}
                  onClick={() =>
                    onChangeField({
                      ...field,
                      defenderSide: {
                        ...field.defenderSide,
                        lightScreen: !field.defenderSide.lightScreen,
                      },
                    })
                  }
                >
                  光牆
                </button>
                <button
                  className={`chip ${field.defenderSide.auroraVeil ? 'active' : ''}`}
                  onClick={() =>
                    onChangeField({
                      ...field,
                      defenderSide: {
                        ...field.defenderSide,
                        auroraVeil: !field.defenderSide.auroraVeil,
                      },
                    })
                  }
                >
                  極光幕
                </button>
                <button
                  className={`chip ${field.defenderSide.tailwind ? 'active' : ''}`}
                  onClick={() =>
                    onChangeField({
                      ...field,
                      defenderSide: { ...field.defenderSide, tailwind: !field.defenderSide.tailwind },
                    })
                  }
                >
                  順風
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {subMode === '1v1' ? (
        <>
          {/* Live Telemetry Damage Result Hero */}
          <div className="calc-hero">
            <div className="calc-matchup-bar">
              <button
                className="calc-mon-mini"
                onClick={() => setPickerTarget('attacker')}
                title="點擊更換攻方寶可夢"
              >
                <img src={atkForm.sprite || atkEntry.sprite} alt={atkForm.title} />
                <div style={{ minWidth: 0 }}>
                  <div className="calc-mon-name">{localizePokemonName(atkForm.showdownName, dict)}</div>
                  <div className="calc-mon-sub mono">
                    攻方 · 速 {atkSpeed}
                  </div>
                </div>
              </button>

              <button className="swap-circle" onClick={handleSwap} title="攻守互換" aria-label="攻守互換">
                <ArrowLeftRight size={16} />
              </button>

              <button
                className="calc-mon-mini right"
                onClick={() => setPickerTarget('defender')}
                title="點擊更換守方寶可夢"
              >
                <div style={{ minWidth: 0 }}>
                  <div className="calc-mon-name">{localizePokemonName(defForm.showdownName, dict)}</div>
                  <div className="calc-mon-sub mono">
                    守方 · 速 {defSpeed}
                  </div>
                </div>
                <img src={defForm.sprite || defEntry.sprite} alt={defForm.title} />
              </button>
            </div>

            {/* Active Move Damage Readout */}
            <div className="damage-headline">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="damage-pct mono">
                  {activeOutcome.minPct}% – {activeOutcome.maxPct}%
                </span>
                {activeOutcome.effectiveness !== 1 && activeOutcome.moveCategory !== 'Status' && (
                  <span
                    className="mono"
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: activeOutcome.effectiveness > 1 ? '#fb7185' : '#34d399',
                    }}
                  >
                    {activeOutcome.effectiveness}×
                  </span>
                )}
              </div>
              <span className={`ko-pill ko-${activeOutcome.koTier}`}>{activeOutcome.koLabelZh}</span>
            </div>

            {/* Visual Defender HP Drain Bar */}
            <div>
              <div className="hp-track">
                <div
                  className="hp-remain-max"
                  style={{ width: `${remainMaxPct}%`, backgroundColor: hpColor }}
                />
                <div
                  className="hp-remain-min"
                  style={{ width: `${remainMinPct}%`, backgroundColor: hpColor }}
                />
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: 5,
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                <span className="mono">
                  傷害 {activeOutcome.minDmg} – {activeOutcome.maxDmg} / {activeOutcome.defenderMaxHp} HP
                </span>
                <span
                  className="mono"
                  style={{
                    fontWeight: 700,
                    color: isSpeedTie
                      ? 'var(--accent-amber)'
                      : atkGoesFirst
                        ? 'var(--accent-green)'
                        : 'var(--accent-red)',
                  }}
                >
                  {isSpeedTie ? '同速拚速' : atkGoesFirst ? '攻方先手' : '攻方後手'}
                  {field.isTrickRoom ? ' (空間)' : ''}
                </span>
              </div>
            </div>

            {/* 4-Move Instant Quick Chips */}
            <div className="moves-quick-grid">
              {moveOutcomes.map((out, idx) => {
                if (!attacker.moves[idx]) return null;
                const active = idx === safeMoveIdx;
                return (
                  <button
                    key={`${attacker.moves[idx]}-${idx}`}
                    className={`move-chip ${active ? 'active' : ''}`}
                    onClick={() => setActiveMoveIdx(idx)}
                  >
                    <div className="move-chip-top">
                      <span className="move-chip-name">{localizeMoveName(out.moveName, dict)}</span>
                      <span
                        className="type-badge sm"
                        style={{ backgroundColor: TYPE_COLOR[out.moveType] }}
                      >
                        {TYPE_ZH[out.moveType]}
                      </span>
                    </div>
                    <div className="move-chip-dmg mono">
                      {out.moveCategory === 'Status'
                        ? '變化技'
                        : `${out.minPct}%–${out.maxPct}%`}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* 16 Damage Rolls Toggle */}
            {activeOutcome.rolls.length > 0 && (
              <div>
                <button
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: 'var(--accent-cyan)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                  onClick={() => setShowRolls((v) => !v)}
                >
                  {showRolls ? '隱藏 16 亂數明細' : '展開 16 亂數明細'}
                  {showRolls ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                </button>
                {showRolls && (
                  <div style={{ marginTop: 8 }}>
                    <div className="rolls-strip mono">
                      {activeOutcome.rolls.map((r, i) => (
                        <div
                          key={i}
                          className={`roll-cell ${r >= activeOutcome.defenderMaxHp ? 'lethal' : ''}`}
                        >
                          {r}
                        </div>
                      ))}
                    </div>
                    {activeOutcome.rawDesc && (
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6, lineHeight: 1.4 }}>
                        {activeOutcome.rawDesc}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Mobile Side Selector (hidden on desktop where two-col shows both) */}
          <div className="mobile-side-tabs">
            <div className="segmented" style={{ width: '100%' }}>
              <button
                className={`segmented-btn ${mobileEditSide === 'attacker' ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setMobileEditSide('attacker')}
              >
                編輯攻方：{localizePokemonName(atkForm.showdownName, dict)}
              </button>
              <button
                className={`segmented-btn ${mobileEditSide === 'defender' ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setMobileEditSide('defender')}
              >
                編輯守方：{localizePokemonName(defForm.showdownName, dict)}
              </button>
            </div>
          </div>

          {/* Build Editors */}
          <div className="calc-two-col">
            <div className={mobileEditSide === 'attacker' ? '' : 'hide-on-mobile'}>
              <BuildEditorCard
                roleLabel="攻方 ATTACKER"
                entry={atkEntry}
                build={attacker}
                metaSet={formatSets[atkEntry.id]}
                dict={dict}
                showBattleModifiers
                onChange={onChangeAttacker}
                onOpenPicker={() => setPickerTarget('attacker')}
              />
            </div>
            <div className={mobileEditSide === 'defender' ? '' : 'hide-on-mobile'}>
              <BuildEditorCard
                roleLabel="守方 DEFENDER"
                entry={defEntry}
                build={defender}
                metaSet={formatSets[defEntry.id]}
                dict={dict}
                showBattleModifiers
                onChange={onChangeDefender}
                onOpenPicker={() => setPickerTarget('defender')}
              />
            </div>
          </div>
        </>
      ) : (
        /* Multi-Calc Top 20 Meta Scanner */
        <div className="section-stack">
          <div className="panel" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <img src={atkForm.sprite || atkEntry.sprite} alt={atkForm.title} className="sprite-md" />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 800 }}>
                  {localizePokemonName(atkForm.showdownName, dict)} vs Top 20 環境
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  實戰速度 <span className="mono" style={{ color: 'var(--accent-cyan)', fontWeight: 700 }}>{atkSpeed}</span> · 自動套用各熱門角 #1 配點
                </div>
              </div>
            </div>
            <button className="btn btn-secondary btn-xs" onClick={() => setPickerTarget('attacker')}>
              更換我方
            </button>
          </div>

          <div className="chip-row">
            {([
              ['all', `全部 (${multiRows.length})`],
              ['ohko', `可確一/亂一 (${multiRows.filter((r) => r.bestOffense.ohkoChance > 0).length})`],
              ['danger', `被確一風險 (${multiRows.filter((r) => r.bestDefense.ohkoChance > 0).length})`],
              ['slower', `我方後手 (${multiRows.filter((r) => r.speedRelation === 'slower').length})`],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                className={`chip ${multiFilter === key ? 'active' : ''}`}
                onClick={() => setMultiFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="meta-list">
            {filteredMultiRows.map((row) => (
              <button
                key={row.target.id}
                className="meta-row-card"
                style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}
                onClick={() => {
                  onChangeDefender(row.targetBuild);
                  setSubMode('1v1');
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className={`rank-badge mono ${row.targetRank <= 3 ? 'top3' : row.targetRank <= 10 ? 'top10' : ''}`}>
                    #{row.targetRank}
                  </span>
                  <img src={row.target.sprite} alt={row.target.name} className="sprite-sm" loading="lazy" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>
                      {localizePokemonName(row.targetBuild.formShowdownName || row.target.name, dict)}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      點擊跳轉 1v1 細調
                    </div>
                  </div>
                  <span
                    className="mono"
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '3px 7px',
                      borderRadius: 6,
                      background:
                        row.speedRelation === 'faster'
                          ? 'var(--accent-green-soft)'
                          : row.speedRelation === 'tie'
                            ? 'var(--accent-amber-soft)'
                            : 'var(--accent-red-soft)',
                      color:
                        row.speedRelation === 'faster'
                          ? '#34d399'
                          : row.speedRelation === 'tie'
                            ? '#fbbf24'
                            : '#fb7185',
                    }}
                  >
                    <Zap size={10} style={{ verticalAlign: 'middle', marginRight: 2 }} />
                    {row.speedRelation === 'faster' ? '先手' : row.speedRelation === 'tie' ? '同速' : '後手'} ({row.targetSpeed})
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div style={{ background: 'var(--bg-elevated)', padding: '7px 9px', borderRadius: 9 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 2 }}>
                      我方進攻：{localizeMoveName(row.bestOffense.moveName, dict)}
                    </div>
                    <div className="mono" style={{ fontSize: 13, fontWeight: 700, color: row.bestOffense.ohkoChance > 0 ? '#34d399' : 'var(--text-primary)' }}>
                      {row.bestOffense.minPct}% – {row.bestOffense.maxPct}%
                    </div>
                  </div>

                  <div style={{ background: 'var(--bg-elevated)', padding: '7px 9px', borderRadius: 9 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 2, display: 'flex', alignItems: 'center', gap: 3 }}>
                      <Shield size={10} /> 敵方威脅：{localizeMoveName(row.bestDefense.moveName, dict)}
                    </div>
                    <div className="mono" style={{ fontSize: 13, fontWeight: 700, color: row.bestDefense.ohkoChance > 0 ? '#fb7185' : 'var(--text-primary)' }}>
                      {row.bestDefense.minPct}% – {row.bestDefense.maxPct}%
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Pokémon Picker Sheet */}
      <PokemonPickerSheet
        title={pickerTarget === 'attacker' ? '選擇攻方寶可夢' : '選擇守方寶可夢'}
        open={pickerTarget !== null}
        onClose={() => setPickerTarget(null)}
        pokemon={bundle.pokemon}
        rankedIds={rankedIds}
        format={format}
        dict={dict}
        teamSlots={teamSlots}
        onSelectPokemon={(entry) => {
          const nextBuild = buildDefaultFromMeta(entry, formatSets[entry.id]);
          if (pickerTarget === 'attacker') {
            onChangeAttacker(nextBuild);
            setActiveMoveIdx(0);
          } else {
            onChangeDefender(nextBuild);
          }
        }}
        onSelectTeamSlot={(slot) => {
          if (pickerTarget === 'attacker') {
            onChangeAttacker({ ...slot });
            setActiveMoveIdx(0);
          } else {
            onChangeDefender({ ...slot });
          }
        }}
      />
    </div>
  );
}
