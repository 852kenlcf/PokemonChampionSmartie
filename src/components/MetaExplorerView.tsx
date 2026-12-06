import { useMemo, useState } from 'react';
import { Crosshair, Plus, Search, Shield, Sparkles, X } from 'lucide-react';
import type {
  BattleFormat,
  BuildConfig,
  MetaBundle,
  PokemonEntry,
  PokemonType,
  ZhHantDict,
} from '../types/champions';
import { buildDefaultFromMeta } from '../lib/championsCalc';
import {
  formatNatureLabel,
  localizeAbilityName,
  localizeItemName,
  localizeMoveName,
  localizePokemonName,
  matchesBilingualQuery,
} from '../lib/i18n';
import { ALL_TYPES, TYPE_COLOR, TYPE_ZH } from '../lib/typeChart';

interface MetaExplorerViewProps {
  bundle: MetaBundle;
  dict: ZhHantDict | null;
  format: BattleFormat;
  season: string;
  onSendToCalc: (build: BuildConfig, side: 'attacker' | 'defender') => void;
  onAddToTeam: (build: BuildConfig) => void;
}

export function MetaExplorerView({
  bundle,
  dict,
  format,
  season,
  onSendToCalc,
  onAddToTeam,
}: MetaExplorerViewProps) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<PokemonType | ''>('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const byId = useMemo(() => new Map(bundle.pokemon.map((p) => [p.id, p])), [bundle.pokemon]);
  const byName = useMemo(() => {
    const m = new Map<string, PokemonEntry>();
    for (const p of bundle.pokemon) {
      m.set(p.name.toLowerCase(), p);
      m.set(p.showdownName.toLowerCase(), p);
      m.set(p.id.toLowerCase(), p);
    }
    return m;
  }, [bundle.pokemon]);

  const rankedIds = useMemo(
    () => bundle.rankings[season]?.[format] || bundle.rankings.Current?.[format] || [],
    [bundle.rankings, season, format],
  );

  const rankMap = useMemo(() => {
    const m = new Map<string, number>();
    rankedIds.forEach((id, i) => m.set(id, i + 1));
    return m;
  }, [rankedIds]);

  const formatSets = bundle.sets[format];

  const filteredList = useMemo(() => {
    const arr = bundle.pokemon.filter((p) => {
      if (typeFilter && !p.types.includes(typeFilter)) return false;
      const zh = localizePokemonName(p.name, dict);
      return matchesBilingualQuery(query, p.name, zh, [p.showdownName, p.id]);
    });
    arr.sort((a, b) => {
      const ra = rankMap.get(a.id) ?? 9999;
      const rb = rankMap.get(b.id) ?? 9999;
      if (ra !== rb) return ra - rb;
      return a.name.localeCompare(b.name);
    });
    return arr.slice(0, 120);
  }, [bundle.pokemon, query, typeFilter, dict, rankMap]);

  const selectedEntry = selectedId ? byId.get(selectedId) || null : null;
  const selectedSet = selectedEntry ? formatSets[selectedEntry.id] : null;
  const selectedRank = selectedEntry ? rankMap.get(selectedEntry.id) : null;

  return (
    <div className="section-stack">
      {/* Search & Filter */}
      <div className="search-wrap">
        <Search size={16} />
        <input
          type="text"
          className="input-field"
          placeholder={`搜尋 ${season === 'Current' ? '本賽季' : season} ${format === 'Doubles' ? '雙打' : '單打'} 環境排行（中/英）`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="chip-row scroll-chips">
        <button
          className={`chip ${typeFilter === '' ? 'active' : ''}`}
          onClick={() => setTypeFilter('')}
        >
          全部 ({rankedIds.length || bundle.pokemon.length})
        </button>
        {ALL_TYPES.map((t) => (
          <button
            key={t}
            className={`chip ${typeFilter === t ? 'active' : ''}`}
            onClick={() => setTypeFilter(typeFilter === t ? '' : t)}
          >
            {TYPE_ZH[t]}
          </button>
        ))}
      </div>

      {/* Ranked Meta List */}
      <div className="meta-list">
        {filteredList.map((p) => {
          const rank = rankMap.get(p.id);
          const set = formatSets[p.id];
          const zh = localizePokemonName(p.name, dict);
          const topMove = set?.moves[0];
          const topItem = set?.items[0];
          const hasMega = p.forms.some((f) => f.kind === 'Mega');

          return (
            <button
              key={p.id}
              className="meta-row-card"
              onClick={() => setSelectedId(p.id)}
            >
              <span className={`rank-badge mono ${rank && rank <= 3 ? 'top3' : rank && rank <= 10 ? 'top10' : ''}`}>
                {rank ? `#${rank}` : '—'}
              </span>
              <img src={p.sprite} alt={p.name} className="sprite-md" loading="lazy" />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ fontWeight: 700, fontSize: 15 }}>{zh}</span>
                  {hasMega && (
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        padding: '1px 5px',
                        borderRadius: 4,
                        background: 'var(--accent-amber-soft)',
                        color: '#fbbf24',
                      }}
                    >
                      MEGA
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {topItem ? localizeItemName(topItem.name, dict) : p.name}
                  {topMove ? ` · ${localizeMoveName(topMove.name, dict)}` : ''}
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                <div style={{ display: 'flex', gap: 3 }}>
                  {p.types.map((t) => (
                    <span key={t} className="type-badge sm" style={{ backgroundColor: TYPE_COLOR[t] }}>
                      {TYPE_ZH[t]}
                    </span>
                  ))}
                </div>
                <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  速 {p.lv50Stats.spe}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Pikalytics-style Detail Bottom Sheet */}
      {selectedEntry && (
        <div className="sheet-backdrop" onClick={() => setSelectedId(null)}>
          <div
            className="sheet-body"
            role="dialog"
            aria-modal="true"
            aria-label={localizePokemonName(selectedEntry.name, dict)}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-handle" />
            <div className="sheet-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <img src={selectedEntry.sprite} alt={selectedEntry.name} className="sprite-md" />
                <div>
                  <div style={{ fontSize: 17, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}>
                    {localizePokemonName(selectedEntry.name, dict)}
                    {selectedRank && (
                      <span className="reg-tag mono">
                        {format === 'Doubles' ? '雙打' : '單打'} #{selectedRank}
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 3 }}>
                    {selectedEntry.types.map((t) => (
                      <span key={t} className="type-badge sm" style={{ backgroundColor: TYPE_COLOR[t] }}>
                        {TYPE_ZH[t]}
                      </span>
                    ))}
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{selectedEntry.name}</span>
                  </div>
                </div>
              </div>
              <button className="btn btn-secondary btn-xs" onClick={() => setSelectedId(null)} aria-label="關閉">
                <X size={16} />
              </button>
            </div>

            <div className="sheet-scroll">
              <div className="section-stack">
                {/* Action Buttons */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 7 }}>
                  <button
                    className="btn btn-primary btn-xs"
                    onClick={() => {
                      onSendToCalc(buildDefaultFromMeta(selectedEntry, selectedSet), 'attacker');
                      setSelectedId(null);
                    }}
                  >
                    <Crosshair size={13} /> 設為攻方
                  </button>
                  <button
                    className="btn btn-secondary btn-xs"
                    onClick={() => {
                      onSendToCalc(buildDefaultFromMeta(selectedEntry, selectedSet), 'defender');
                      setSelectedId(null);
                    }}
                  >
                    <Shield size={13} /> 設為守方
                  </button>
                  <button
                    className="btn btn-secondary btn-xs"
                    onClick={() => {
                      onAddToTeam(buildDefaultFromMeta(selectedEntry, selectedSet));
                      setSelectedId(null);
                    }}
                  >
                    <Plus size={13} /> 加入隊伍
                  </button>
                </div>

                {/* Forms & Lv.50 0-SP Stats */}
                <div className="panel" style={{ padding: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>
                    形態 & Lv.50 基礎數值（0 SP）
                  </div>
                  <div className="section-stack" style={{ gap: 8 }}>
                    {selectedEntry.forms.map((f) => (
                      <div key={f.showdownName} style={{ background: 'var(--bg-elevated)', padding: 9, borderRadius: 10 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                          <span style={{ fontWeight: 700, fontSize: 13 }}>
                            {f.kind === 'Mega' ? '⚡ ' : ''}
                            {localizePokemonName(f.showdownName, dict)}
                          </span>
                          <div style={{ display: 'flex', gap: 3 }}>
                            {f.types.map((t) => (
                              <span key={t} className="type-badge sm" style={{ backgroundColor: TYPE_COLOR[t] }}>
                                {TYPE_ZH[t]}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="mono" style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 4, fontSize: 11, textAlign: 'center' }}>
                          <div><div style={{ color: 'var(--text-muted)' }}>HP</div><b>{f.lv50Stats.hp}</b></div>
                          <div><div style={{ color: 'var(--text-muted)' }}>攻</div><b>{f.lv50Stats.atk}</b></div>
                          <div><div style={{ color: 'var(--text-muted)' }}>防</div><b>{f.lv50Stats.def}</b></div>
                          <div><div style={{ color: 'var(--text-muted)' }}>特攻</div><b>{f.lv50Stats.spa}</b></div>
                          <div><div style={{ color: 'var(--text-muted)' }}>特防</div><b>{f.lv50Stats.spd}</b></div>
                          <div><div style={{ color: 'var(--text-muted)' }}>速</div><b>{f.lv50Stats.spe}</b></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {selectedSet ? (
                  <>
                    {/* Top Moves */}
                    {selectedSet.moves.length > 0 && (
                      <div className="panel" style={{ padding: 12 }}>
                        <div className="panel-title" style={{ marginBottom: 8 }}>常用招式 Moves</div>
                        <div className="section-stack" style={{ gap: 8 }}>
                          {selectedSet.moves.slice(0, 8).map((m) => (
                            <div key={m.name} className="usage-bar-row">
                              <div className="usage-bar-head">
                                <span>
                                  <b>{localizeMoveName(m.name, dict)}</b>{' '}
                                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{m.name}</span>
                                </span>
                                <span className="mono" style={{ fontWeight: 700, color: 'var(--accent-cyan)' }}>
                                  {m.pct !== null ? `${m.pct}%` : '熱門'}
                                </span>
                              </div>
                              {m.pct !== null && (
                                <div className="usage-track">
                                  <div className="usage-fill" style={{ width: `${Math.min(100, m.pct)}%` }} />
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Top Items & Abilities */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      <div className="panel" style={{ padding: 12 }}>
                        <div className="panel-title" style={{ marginBottom: 8 }}>常用道具</div>
                        <div className="section-stack" style={{ gap: 7 }}>
                          {selectedSet.items.slice(0, 5).map((it) => (
                            <div key={it.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, gap: 6 }}>
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {localizeItemName(it.name, dict)}
                              </span>
                              <span className="mono" style={{ color: 'var(--accent-cyan)', fontWeight: 700 }}>
                                {it.pct !== null ? `${it.pct}%` : '—'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="panel" style={{ padding: 12 }}>
                        <div className="panel-title" style={{ marginBottom: 8 }}>特性 & 性格</div>
                        <div className="section-stack" style={{ gap: 7 }}>
                          {selectedSet.abilities.slice(0, 2).map((ab) => (
                            <div key={ab.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                              <span>{localizeAbilityName(ab.name, dict)}</span>
                              <span className="mono" style={{ color: 'var(--accent-green)', fontWeight: 700 }}>
                                {ab.pct !== null ? `${ab.pct}%` : '—'}
                              </span>
                            </div>
                          ))}
                          <div style={{ borderTop: '1px solid var(--border-hairline)', paddingTop: 6 }} />
                          {selectedSet.natures.slice(0, 3).map((n) => (
                            <div key={n.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                              <span>{formatNatureLabel(n.name as never).split(' ')[0]}</span>
                              <span className="mono" style={{ color: 'var(--accent-amber)', fontWeight: 700 }}>
                                {n.pct !== null ? `${n.pct}%` : '—'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Top Stat Point Spreads */}
                    {selectedSet.spreads.length > 0 && (
                      <div className="panel" style={{ padding: 12 }}>
                        <div className="panel-title" style={{ marginBottom: 8 }}>
                          <Sparkles size={14} color="var(--accent-cyan)" />
                          熱門能力點數 (SP) 配點
                        </div>
                        <div className="section-stack" style={{ gap: 6 }}>
                          {selectedSet.spreads.slice(0, 5).map((sp, i) => (
                            <div
                              key={i}
                              className="mono"
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                fontSize: 12,
                                background: 'var(--bg-elevated)',
                                padding: '7px 10px',
                                borderRadius: 8,
                              }}
                            >
                              <span>
                                HP {sp.hp} / 攻 {sp.atk} / 防 {sp.def} / 特攻 {sp.spa} / 特防 {sp.spd} / 速 {sp.spe}
                              </span>
                              {sp.pct !== null && (
                                <b style={{ color: 'var(--accent-cyan)', marginLeft: 8 }}>{sp.pct}%</b>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Common Teammates */}
                    {selectedSet.teammates.length > 0 && (
                      <div className="panel" style={{ padding: 12 }}>
                        <div className="panel-title" style={{ marginBottom: 8 }}>常見隊友 Teammates</div>
                        <div className="chip-row">
                          {selectedSet.teammates.slice(0, 10).map((tm) => {
                            const match = byName.get(tm.toLowerCase());
                            return (
                              <button
                                key={tm}
                                className="btn btn-secondary btn-xs"
                                onClick={() => match && setSelectedId(match.id)}
                              >
                                {match && (
                                  <img
                                    src={match.sprite}
                                    alt={tm}
                                    style={{ width: 20, height: 20, objectFit: 'contain' }}
                                  />
                                )}
                                {localizePokemonName(tm, dict)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="panel" style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 20 }}>
                    此寶可夢目前在 {format === 'Doubles' ? '雙打' : '單打'} 環境中尚無足夠天梯樣本資料
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
