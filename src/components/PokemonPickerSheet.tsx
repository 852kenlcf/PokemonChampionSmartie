import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type {
  BattleFormat,
  BuildConfig,
  PokemonEntry,
  PokemonType,
  ZhHantDict,
} from '../types/champions';
import { localizePokemonName, matchesBilingualQuery } from '../lib/i18n';
import { ALL_TYPES, TYPE_COLOR, TYPE_ZH } from '../lib/typeChart';

interface PokemonPickerSheetProps {
  title: string;
  open: boolean;
  onClose: () => void;
  pokemon: PokemonEntry[];
  rankedIds: string[];
  format: BattleFormat;
  dict: ZhHantDict | null;
  teamSlots?: BuildConfig[];
  onSelectPokemon: (entry: PokemonEntry) => void;
  onSelectTeamSlot?: (slot: BuildConfig) => void;
}

export function PokemonPickerSheet({
  title,
  open,
  onClose,
  pokemon,
  rankedIds,
  dict,
  teamSlots,
  onSelectPokemon,
  onSelectTeamSlot,
}: PokemonPickerSheetProps) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<PokemonType | ''>('');

  const byId = useMemo(() => new Map(pokemon.map((p) => [p.id, p])), [pokemon]);

  const rankIndex = useMemo(() => {
    const map = new Map<string, number>();
    rankedIds.forEach((id, i) => map.set(id, i + 1));
    return map;
  }, [rankedIds]);

  const filtered = useMemo(() => {
    const list = pokemon.filter((p) => {
      if (typeFilter && !p.types.includes(typeFilter)) return false;
      const zh = localizePokemonName(p.name, dict);
      return matchesBilingualQuery(query, p.name, zh, [p.showdownName, p.id]);
    });
    list.sort((a, b) => {
      const ra = rankIndex.get(a.id) ?? 9999;
      const rb = rankIndex.get(b.id) ?? 9999;
      if (ra !== rb) return ra - rb;
      return a.name.localeCompare(b.name);
    });
    return list.slice(0, 80);
  }, [pokemon, query, typeFilter, dict, rankIndex]);

  if (!open) return null;

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet-body" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{title}</h3>
          <button className="btn btn-secondary btn-xs" onClick={onClose} aria-label="關閉">
            <X size={16} />
          </button>
        </div>

        <div className="sheet-scroll">
          <div className="section-stack">
            {teamSlots && teamSlots.length > 0 && onSelectTeamSlot && (
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  從目前隊伍快速載入
                </div>
                <div className="chip-row">
                  {teamSlots.map((slot, idx) => {
                    const entry = byId.get(slot.pokemonId);
                    if (!entry) return null;
                    return (
                      <button
                        key={`${slot.pokemonId}-${idx}`}
                        className="btn btn-secondary btn-xs"
                        onClick={() => {
                          onSelectTeamSlot(slot);
                          onClose();
                        }}
                      >
                        <img
                          src={entry.sprite}
                          alt={entry.name}
                          style={{ width: 22, height: 22, objectFit: 'contain' }}
                          loading="lazy"
                        />
                        {localizePokemonName(slot.formShowdownName || entry.name, dict)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="search-wrap">
              <Search size={16} />
              <input
                type="text"
                className="input-field"
                placeholder="輸入中文或英文搜尋（例如：轟擂金剛猩 / Heatran）"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoFocus
              />
            </div>

            <div className="chip-row scroll-chips">
              <button
                className={`chip ${typeFilter === '' ? 'active' : ''}`}
                onClick={() => setTypeFilter('')}
              >
                全部屬性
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

            <div className="meta-list">
              {filtered.map((p) => {
                const rank = rankIndex.get(p.id);
                const zh = localizePokemonName(p.name, dict);
                return (
                  <button
                    key={p.id}
                    className="meta-row-card"
                    onClick={() => {
                      onSelectPokemon(p);
                      onClose();
                    }}
                  >
                    <span className={`rank-badge mono ${rank && rank <= 3 ? 'top3' : rank && rank <= 10 ? 'top10' : ''}`}>
                      {rank ? `#${rank}` : '—'}
                    </span>
                    <img src={p.sprite} alt={p.name} className="sprite-sm" loading="lazy" />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{zh}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {p.name} · 速 {p.lv50Stats.spe}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      {p.types.map((t) => (
                        <span key={t} className="type-badge sm" style={{ backgroundColor: TYPE_COLOR[t] }}>
                          {TYPE_ZH[t]}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
              {filtered.length === 0 && (
                <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px 0' }}>
                  找不到符合「{query}」的寶可夢
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
