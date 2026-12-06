import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Crosshair,
  Download,
  Plus,
  Shield,
  Swords,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import type {
  BattleFormat,
  BuildConfig,
  MetaBundle,
  PokemonEntry,
  SavedTeam,
  ZhHantDict,
} from '../types/champions';
import {
  buildDefaultFromMeta,
  computeEffectiveSpeed,
  createDefaultField,
  getActiveForm,
} from '../lib/championsCalc';
import {
  localizeItemName,
  localizeMoveName,
  localizePokemonName,
} from '../lib/i18n';
import {
  analyzeTeamCoverage,
  exportToShowdown,
  parseShowdownPaste,
} from '../lib/showdown';
import { TYPE_COLOR, TYPE_ZH } from '../lib/typeChart';
import { BuildEditorCard } from './BuildEditorCard';
import { PokemonPickerSheet } from './PokemonPickerSheet';

interface TeamBuilderViewProps {
  bundle: MetaBundle;
  dict: ZhHantDict | null;
  format: BattleFormat;
  season: string;
  teams: SavedTeam[];
  activeTeamId: string;
  onSelectTeam: (id: string) => void;
  onUpdateTeam: (team: SavedTeam) => void;
  onCreateTeam: () => void;
  onDeleteTeam: (id: string) => void;
  onSendToCalc: (slot: BuildConfig) => void;
}

export function TeamBuilderView({
  bundle,
  dict,
  format,
  season,
  teams,
  activeTeamId,
  onSelectTeam,
  onUpdateTeam,
  onCreateTeam,
  onDeleteTeam,
  onSendToCalc,
}: TeamBuilderViewProps) {
  const [analysisTab, setAnalysisTab] = useState<'defense' | 'offense' | 'speed'>('defense');
  const [editingSlotIdx, setEditingSlotIdx] = useState<number | null>(null);
  const [pickerSlotIdx, setPickerSlotIdx] = useState<number | null>(null);
  const [pasteModal, setPasteModal] = useState<'import' | 'export' | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [pasteMsg, setPasteMsg] = useState('');
  const [previewTailwind, setPreviewTailwind] = useState(false);
  const [previewTrickRoom, setPreviewTrickRoom] = useState(false);

  const byId = useMemo(() => new Map(bundle.pokemon.map((p) => [p.id, p])), [bundle.pokemon]);
  const rankedIds = useMemo(
    () => bundle.rankings[season]?.[format] || bundle.rankings.Current?.[format] || [],
    [bundle.rankings, season, format],
  );
  const formatSets = bundle.sets[format];

  const activeTeam = teams.find((t) => t.id === activeTeamId) || teams[0];
  const slots = useMemo(() => activeTeam?.slots ?? [], [activeTeam]);

  const topMetaEntries = useMemo(
    () =>
      rankedIds
        .slice(0, 25)
        .map((id) => byId.get(id))
        .filter((x): x is PokemonEntry => Boolean(x)),
    [rankedIds, byId],
  );

  const coverage = useMemo(
    () => analyzeTeamCoverage(slots, byId, topMetaEntries),
    [slots, byId, topMetaEntries],
  );

  // Combined Speed Tiers: Team slots vs Top 20 Meta
  const speedTiers = useMemo(() => {
    const field = createDefaultField();
    field.isTrickRoom = previewTrickRoom;
    field.attackerSide.tailwind = previewTailwind;

    const rows: Array<{
      key: string;
      isMine: boolean;
      nameZh: string;
      sub: string;
      sprite: string;
      speed: number;
    }> = [];

    slots.forEach((slot, idx) => {
      const entry = byId.get(slot.pokemonId);
      if (!entry) return;
      const form = getActiveForm(entry, slot.formShowdownName);
      const speed = computeEffectiveSpeed(entry, slot, field, 'attacker');
      rows.push({
        key: `mine-${idx}-${slot.pokemonId}`,
        isMine: true,
        nameZh: localizePokemonName(form.showdownName, dict),
        sub: `我方 #${idx + 1}${previewTailwind ? ' (順風)' : ''}${slot.item === 'Choice Scarf' ? ' · 圍巾' : ''}`,
        sprite: form.sprite || entry.sprite,
        speed,
      });
    });

    topMetaEntries.slice(0, 20).forEach((metaMon, idx) => {
      const metaBuild = buildDefaultFromMeta(metaMon, formatSets[metaMon.id]);
      const form = getActiveForm(metaMon, metaBuild.formShowdownName);
      const speed = computeEffectiveSpeed(metaMon, metaBuild, field, 'defender');
      rows.push({
        key: `meta-${metaMon.id}`,
        isMine: false,
        nameZh: localizePokemonName(form.showdownName, dict),
        sub: `環境 #${idx + 1} · ${metaBuild.sp.spe} SP${metaBuild.item === 'Choice Scarf' ? ' · 圍巾' : ''}`,
        sprite: form.sprite || metaMon.sprite,
        speed,
      });
    });

    rows.sort((a, b) => (previewTrickRoom ? a.speed - b.speed : b.speed - a.speed));
    return rows;
  }, [slots, byId, topMetaEntries, formatSets, dict, previewTailwind, previewTrickRoom]);

  const updateSlot = (idx: number, next: BuildConfig) => {
    const nextSlots = [...slots];
    nextSlots[idx] = next;
    onUpdateTeam({ ...activeTeam, slots: nextSlots, updatedAt: new Date().toISOString() });
  };

  const removeSlot = (idx: number) => {
    const nextSlots = slots.filter((_, i) => i !== idx);
    onUpdateTeam({ ...activeTeam, slots: nextSlots, updatedAt: new Date().toISOString() });
    if (editingSlotIdx === idx) setEditingSlotIdx(null);
  };

  const handleOpenExport = () => {
    setPasteText(exportToShowdown(slots, byId));
    setPasteMsg('');
    setPasteModal('export');
  };

  const handleImportSubmit = () => {
    const imported = parseShowdownPaste(pasteText, bundle.pokemon);
    if (imported.length === 0) {
      setPasteMsg('無法解析隊伍，請確認貼上的是標準 Showdown Pokepaste（英文寶可夢名稱）。');
      return;
    }
    onUpdateTeam({
      ...activeTeam,
      slots: imported,
      updatedAt: new Date().toISOString(),
    });
    setPasteModal(null);
    setPasteText('');
    setPasteMsg('');
  };

  const handleCopyPaste = async () => {
    try {
      await navigator.clipboard.writeText(pasteText);
      setPasteMsg('已複製到剪貼簿！');
    } catch {
      setPasteMsg('請長按上方文字框手動複製');
    }
  };

  const renderMultBadge = (m: number) => {
    if (m === 0) return <span className="mult-pill mult-zero mono">0</span>;
    if (m === 0.25) return <span className="mult-pill mult-quarter mono">¼</span>;
    if (m === 0.5) return <span className="mult-pill mult-half mono">½</span>;
    if (m === 2) return <span className="mult-pill mult-2 mono">2×</span>;
    if (m >= 4) return <span className="mult-pill mult-4 mono">4×</span>;
    return <span style={{ color: 'var(--text-muted)' }}>·</span>;
  };

  const editingSlot = editingSlotIdx !== null ? slots[editingSlotIdx] : null;
  const editingEntry = editingSlot ? byId.get(editingSlot.pokemonId) || null : null;

  return (
    <div className="section-stack">
      {/* Team Selector & Showdown Import/Export */}
      <div className="panel" style={{ padding: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
          <select
            className="select-field"
            style={{ flex: 1, fontWeight: 700 }}
            value={activeTeam.id}
            onChange={(e) => onSelectTeam(e.target.value)}
          >
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.slots.length}/6)
              </option>
            ))}
          </select>
          <button className="btn btn-secondary btn-xs" onClick={onCreateTeam} title="新增隊伍">
            <Plus size={14} /> 新隊伍
          </button>
          {teams.length > 1 && (
            <button
              className="btn btn-danger btn-xs"
              onClick={() => onDeleteTeam(activeTeam.id)}
              title="刪除目前隊伍"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button
            className="btn btn-secondary btn-xs"
            style={{ flex: 1 }}
            onClick={() => {
              setPasteText('');
              setPasteMsg('');
              setPasteModal('import');
            }}
          >
            <Upload size={13} /> 匯入 Showdown
          </button>
          <button className="btn btn-secondary btn-xs" style={{ flex: 1 }} onClick={handleOpenExport}>
            <Download size={13} /> 匯出 Pokepaste
          </button>
        </div>
      </div>

      {/* 6-Slot Team Grid */}
      <div className="team-grid">
        {Array.from({ length: 6 }).map((_, idx) => {
          const slot = slots[idx];
          const entry = slot ? byId.get(slot.pokemonId) : null;
          if (!slot || !entry) {
            return (
              <button
                key={idx}
                className="team-slot-empty"
                onClick={() => setPickerSlotIdx(idx)}
              >
                <Plus size={20} />
                <span>加入成員 #{idx + 1}</span>
              </button>
            );
          }
          const form = getActiveForm(entry, slot.formShowdownName);
          return (
            <div key={`${slot.pokemonId}-${idx}`} className="team-slot-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <img src={form.sprite || entry.sprite} alt={form.title} className="sprite-sm" />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {localizePokemonName(form.showdownName, dict)}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {slot.item ? localizeItemName(slot.item, dict) : '無道具'}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 3 }}>
                {form.types.map((t) => (
                  <span key={t} className="type-badge sm" style={{ backgroundColor: TYPE_COLOR[t] }}>
                    {TYPE_ZH[t]}
                  </span>
                ))}
              </div>

              <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.35 }}>
                {slot.moves
                  .filter(Boolean)
                  .slice(0, 4)
                  .map((m) => localizeMoveName(m, dict))
                  .join(' · ')}
              </div>

              <div style={{ display: 'flex', gap: 5, marginTop: 'auto', paddingTop: 4 }}>
                <button
                  className="btn btn-secondary btn-xs"
                  style={{ flex: 1, fontSize: 11, padding: '5px 6px' }}
                  onClick={() => setEditingSlotIdx(idx)}
                >
                  編輯配點
                </button>
                <button
                  className="btn btn-secondary btn-xs"
                  style={{ padding: '5px 7px' }}
                  title="送入傷害計算機"
                  onClick={() => onSendToCalc(slot)}
                >
                  <Crosshair size={13} color="var(--accent-cyan)" />
                </button>
                <button
                  className="btn btn-danger btn-xs"
                  style={{ padding: '5px 7px' }}
                  title="移除"
                  onClick={() => removeSlot(idx)}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Coverage & Speed Analysis Tabs */}
      {slots.length > 0 && (
        <div className="panel section-stack">
          <div className="segmented" style={{ width: '100%' }}>
            <button
              className={`segmented-btn ${analysisTab === 'defense' ? 'active' : ''}`}
              style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
              onClick={() => setAnalysisTab('defense')}
            >
              <Shield size={13} /> 防禦聯防
            </button>
            <button
              className={`segmented-btn ${analysisTab === 'offense' ? 'active' : ''}`}
              style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
              onClick={() => setAnalysisTab('offense')}
            >
              <Swords size={13} /> 攻擊打點
            </button>
            <button
              className={`segmented-btn ${analysisTab === 'speed' ? 'active' : ''}`}
              style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
              onClick={() => setAnalysisTab('speed')}
            >
              <Zap size={13} /> 速度線 & 威脅
            </button>
          </div>

          {analysisTab === 'defense' && (
            <div className="section-stack">
              {/* Highlighted Shared Weaknesses */}
              {(() => {
                const dangerTypes = coverage.defense.filter((d) => d.weakCount >= 3 || d.netScore <= -2);
                if (dangerTypes.length === 0) {
                  return (
                    <div style={{ fontSize: 12, color: '#34d399', background: 'var(--accent-green-soft)', padding: '8px 10px', borderRadius: 9 }}>
                      ✓ 防禦屬性均衡，沒有 3 隻以上共怕的嚴重弱點！
                    </div>
                  );
                }
                return (
                  <div style={{ fontSize: 12, color: '#fda4af', background: 'var(--accent-red-soft)', padding: '8px 10px', borderRadius: 9 }}>
                    <AlertTriangle size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                    聯防破口警報：
                    {dangerTypes.map((d) => `${TYPE_ZH[d.type]} (${d.weakCount}弱)`).join('、')}
                  </div>
                );
              })()}

              <div className="coverage-table-wrap">
                <table className="coverage-table">
                  <thead>
                    <tr>
                      <th>攻擊屬性</th>
                      {slots.map((s, i) => {
                        const e = byId.get(s.pokemonId);
                        return (
                          <th key={i}>
                            {e && (
                              <img
                                src={e.sprite}
                                alt={e.name}
                                style={{ width: 26, height: 26, objectFit: 'contain' }}
                              />
                            )}
                          </th>
                        );
                      })}
                      <th className="mono">弱</th>
                      <th className="mono">抗</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coverage.defense.map((row) => (
                      <tr key={row.type}>
                        <td>
                          <span className="type-badge sm" style={{ backgroundColor: TYPE_COLOR[row.type] }}>
                            {TYPE_ZH[row.type]}
                          </span>
                        </td>
                        {row.multipliers.map((m, i) => (
                          <td key={i}>{renderMultBadge(m)}</td>
                        ))}
                        <td
                          className="mono"
                          style={{
                            fontWeight: 700,
                            color: row.weakCount >= 3 ? '#fb7185' : row.weakCount >= 2 ? '#fbbf24' : 'var(--text-muted)',
                          }}
                        >
                          {row.weakCount}
                        </td>
                        <td
                          className="mono"
                          style={{
                            fontWeight: 700,
                            color: row.resistCount + row.immuneCount >= 2 ? '#34d399' : 'var(--text-muted)',
                          }}
                        >
                          {row.resistCount + row.immuneCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {analysisTab === 'offense' && (
            <div className="section-stack">
              {(() => {
                const uncovered = coverage.offense.filter((o) => o.superEffectiveMoves.length === 0);
                return uncovered.length > 0 ? (
                  <div style={{ fontSize: 12, color: '#fbbf24', background: 'var(--accent-amber-soft)', padding: '8px 10px', borderRadius: 9 }}>
                    缺少 2× 克制打點的屬性：{uncovered.map((u) => TYPE_ZH[u.type]).join('、')}
                  </div>
                ) : (
                  <div style={{ fontSize: 12, color: '#34d399', background: 'var(--accent-green-soft)', padding: '8px 10px', borderRadius: 9 }}>
                    ✓ 全 18 屬性皆具備效果絕佳（2×）打點覆蓋！
                  </div>
                );
              })()}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 7 }}>
                {coverage.offense.map((row) => {
                  const count = row.superEffectiveMoves.length;
                  return (
                    <div
                      key={row.type}
                      style={{
                        background: 'var(--bg-elevated)',
                        borderRadius: 10,
                        padding: '8px 10px',
                        border: count === 0 ? '1px solid rgba(245, 158, 11, 0.35)' : '1px solid var(--border-hairline)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <span className="type-badge sm" style={{ backgroundColor: TYPE_COLOR[row.type] }}>
                          打 {TYPE_ZH[row.type]}
                        </span>
                        <span
                          className="mono"
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            color: count === 0 ? '#fbbf24' : '#34d399',
                          }}
                        >
                          {count} 招克制
                        </span>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {count > 0
                          ? row.superEffectiveMoves
                              .slice(0, 3)
                              .map((m) => localizeMoveName(m.moveName, dict))
                              .join('、')
                          : '僅靠等倍輸出'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {analysisTab === 'speed' && (
            <div className="section-stack">
              {/* Top Meta Threat Warnings */}
              {coverage.threats.length > 0 && (
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#fb7185', marginBottom: 6 }}>
                    ⚠ 當前賽季熱門威脅預警（Top 25 環境分析）
                  </div>
                  <div className="meta-list">
                    {coverage.threats.slice(0, 5).map((th) => (
                      <div
                        key={th.pokemon.id}
                        style={{
                          background: 'var(--bg-elevated)',
                          borderRadius: 10,
                          padding: '8px 10px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 9,
                        }}
                      >
                        <span className="rank-badge mono top10">#{th.rank}</span>
                        <img src={th.pokemon.sprite} alt={th.pokemon.name} className="sprite-sm" />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: 13 }}>
                            {localizePokemonName(th.pokemon.name, dict)}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                            {th.reasons.join(' · ')}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Speed Tiers Controls */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    速度線對照（我方 vs 環境 Top 20）
                  </span>
                  <div className="chip-row">
                    <button
                      className={`chip ${previewTailwind ? 'active' : ''}`}
                      onClick={() => setPreviewTailwind((v) => !v)}
                    >
                      我方順風
                    </button>
                    <button
                      className={`chip danger ${previewTrickRoom ? 'active' : ''}`}
                      onClick={() => setPreviewTrickRoom((v) => !v)}
                    >
                      戲法空間
                    </button>
                  </div>
                </div>

                <div className="section-stack" style={{ gap: 5 }}>
                  {speedTiers.map((row) => (
                    <div key={row.key} className={`speed-row ${row.isMine ? 'mine' : ''}`}>
                      <img src={row.sprite} alt={row.nameZh} className="sprite-sm" loading="lazy" />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: row.isMine ? 800 : 600 }}>
                          {row.nameZh}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{row.sub}</div>
                      </div>
                      <div
                        className="mono"
                        style={{
                          textAlign: 'right',
                          fontWeight: 800,
                          fontSize: 14,
                          color: row.isMine ? 'var(--accent-cyan)' : 'var(--text-primary)',
                        }}
                      >
                        {row.speed}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Slot Build Editor Sheet */}
      {editingSlot && editingEntry && editingSlotIdx !== null && (
        <div className="sheet-backdrop" onClick={() => setEditingSlotIdx(null)}>
          <div className="sheet-body" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-header">
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
                編輯隊伍成員 #{editingSlotIdx + 1}
              </h3>
              <button className="btn btn-primary btn-xs" onClick={() => setEditingSlotIdx(null)}>
                完成
              </button>
            </div>
            <div className="sheet-scroll">
              <BuildEditorCard
                entry={editingEntry}
                build={editingSlot}
                metaSet={formatSets[editingEntry.id]}
                dict={dict}
                onChange={(next) => updateSlot(editingSlotIdx, next)}
                onOpenPicker={() => setPickerSlotIdx(editingSlotIdx)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Pokémon Picker Sheet for adding/replacing team slot */}
      <PokemonPickerSheet
        title={pickerSlotIdx !== null ? `選擇隊伍成員 #${pickerSlotIdx + 1}` : '選擇寶可夢'}
        open={pickerSlotIdx !== null}
        onClose={() => setPickerSlotIdx(null)}
        pokemon={bundle.pokemon}
        rankedIds={rankedIds}
        format={format}
        dict={dict}
        onSelectPokemon={(entry) => {
          if (pickerSlotIdx === null) return;
          const nextBuild = buildDefaultFromMeta(entry, formatSets[entry.id]);
          const nextSlots = [...slots];
          if (pickerSlotIdx < nextSlots.length) {
            nextSlots[pickerSlotIdx] = nextBuild;
          } else {
            nextSlots.push(nextBuild);
          }
          onUpdateTeam({ ...activeTeam, slots: nextSlots, updatedAt: new Date().toISOString() });
        }}
      />

      {/* Showdown Import / Export Sheet */}
      {pasteModal && (
        <div className="sheet-backdrop" onClick={() => setPasteModal(null)}>
          <div className="sheet-body" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-header">
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
                {pasteModal === 'import' ? '匯入 Showdown Pokepaste' : '匯出 Showdown Pokepaste'}
              </h3>
              <button className="btn btn-secondary btn-xs" onClick={() => setPasteModal(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="sheet-scroll">
              <div className="section-stack">
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  {pasteModal === 'import'
                    ? '貼上 Pokémon Showdown / PokePaste 隊伍文字，系統會自動把 EVs 轉換成 Pokémon Champions 的 Stat Points（上限 66 SP）。'
                    : '已自動將 Champions Stat Points 轉換為等效 Lv.50 Showdown EV 格式，可直接貼回 Showdown 模擬對戰。'}
                </div>
                <textarea
                  className="input-field mono"
                  rows={12}
                  style={{ fontSize: 12, lineHeight: 1.5, resize: 'vertical' }}
                  placeholder="Rillaboom @ Assault Vest&#10;Ability: Grassy Surge&#10;EVs: 252 HP / 116 Atk / 44 SpD / 100 Spe&#10;Adamant Nature&#10;- Grassy Glide&#10;- Fake Out&#10;- Wood Hammer&#10;- High Horsepower"
                  value={pasteText}
                  readOnly={pasteModal === 'export'}
                  onChange={(e) => setPasteText(e.target.value)}
                />
                {pasteMsg && (
                  <div style={{ fontSize: 12, color: 'var(--accent-cyan)', fontWeight: 600 }}>
                    {pasteMsg}
                  </div>
                )}
                {pasteModal === 'import' ? (
                  <button className="btn btn-primary" onClick={handleImportSubmit}>
                    匯入並覆寫目前隊伍
                  </button>
                ) : (
                  <button className="btn btn-primary" onClick={handleCopyPaste}>
                    <Copy size={15} /> 複製 Pokepaste
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
