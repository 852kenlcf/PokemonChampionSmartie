import { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, Crosshair, Info, Users } from 'lucide-react';
import type {
  BattleFormat,
  BuildConfig,
  FieldConfig,
  MetaBundle,
  SavedTeam,
  ZhHantDict,
} from './types/champions';
import { buildDefaultFromMeta, createDefaultField } from './lib/championsCalc';
import { localizePokemonName } from './lib/i18n';
import { DamageCalcView } from './components/DamageCalcView';
import { MetaExplorerView } from './components/MetaExplorerView';
import { TeamBuilderView } from './components/TeamBuilderView';
import { SyncInfoView } from './components/SyncInfoView';

type TabKey = 'calc' | 'meta' | 'team' | 'info';

const STORAGE_TEAMS_KEY = 'smartie_teams_v1';
const STORAGE_FORMAT_KEY = 'smartie_format_v1';

function loadSavedFormat(): BattleFormat {
  try {
    const raw = localStorage.getItem(STORAGE_FORMAT_KEY);
    if (raw === 'Singles' || raw === 'Doubles') return raw;
  } catch {
    // ignore storage error
  }
  return 'Doubles';
}

function loadSavedTeams(): SavedTeam[] | null {
  try {
    const raw = localStorage.getItem(STORAGE_TEAMS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedTeam[];
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // ignore
  }
  return null;
}

function createStarterTeam(bundle: MetaBundle, format: BattleFormat): SavedTeam {
  const byId = new Map(bundle.pokemon.map((p) => [p.id, p]));
  const topIds = (bundle.rankings.Current?.[format] || []).slice(0, 6);
  const slots = topIds
    .map((id) => {
      const entry = byId.get(id);
      if (!entry) return null;
      return buildDefaultFromMeta(entry, bundle.sets[format][id]);
    })
    .filter((x): x is BuildConfig => Boolean(x));

  return {
    id: 'starter-meta-team',
    name: `${bundle.meta.regulationLabel} 熱門範例隊`,
    format,
    updatedAt: new Date().toISOString(),
    slots,
  };
}

export default function App() {
  const [bundle, setBundle] = useState<MetaBundle | null>(null);
  const [dict, setDict] = useState<ZhHantDict | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [tab, setTab] = useState<TabKey>('calc');
  const [format, setFormat] = useState<BattleFormat>(loadSavedFormat);
  const [season, setSeason] = useState<string>('Current');

  const [attacker, setAttacker] = useState<BuildConfig | null>(null);
  const [defender, setDefender] = useState<BuildConfig | null>(null);
  const [field, setField] = useState<FieldConfig>(createDefaultField);

  const [teams, setTeams] = useState<SavedTeam[]>([]);
  const [activeTeamId, setActiveTeamId] = useState<string>('');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 2200);
  }, []);

  const applyBundle = useCallback(
    (metaJson: MetaBundle, zhJson: ZhHantDict | null, activeFmt: BattleFormat) => {
      setBundle(metaJson);
      setDict(zhJson);

      const byId = new Map(metaJson.pokemon.map((p) => [p.id, p]));
      const topIds = metaJson.rankings.Current?.[activeFmt] || [];

      setAttacker((prev) => {
        if (prev) return prev;
        const first = byId.get(topIds[0]) || metaJson.pokemon[0];
        const firstBuild = buildDefaultFromMeta(first, metaJson.sets[activeFmt][first.id]);
        if (firstBuild.ability === 'Grassy Surge') {
          setField((f) => ({ ...f, terrain: 'Grassy' }));
        }
        return firstBuild;
      });
      setDefender((prev) => {
        if (prev) return prev;
        const second = byId.get(topIds[1]) || metaJson.pokemon[1] || metaJson.pokemon[0];
        return buildDefaultFromMeta(second, metaJson.sets[activeFmt][second.id]);
      });

      setTeams((prev) => {
        if (prev.length > 0) return prev;
        const stored = loadSavedTeams();
        if (stored) {
          setActiveTeamId(stored[0].id);
          return stored;
        }
        const starter = createStarterTeam(metaJson, activeFmt);
        setActiveTeamId(starter.id);
        return [starter];
      });
    },
    [],
  );

  const loadData = useCallback(async (bustCache = false) => {
    setIsRefreshing(true);
    setLoadError(null);
    try {
      const base = import.meta.env.BASE_URL;
      const q = bustCache ? `?t=${Date.now()}` : '';
      const [metaRes, zhRes] = await Promise.all([
        fetch(`${base}data/meta-bundle.json${q}`),
        fetch(`${base}data/zh-hant.json${q}`),
      ]);
      if (!metaRes.ok) throw new Error(`無法載入環境資料 (HTTP ${metaRes.status})`);
      const metaJson = (await metaRes.json()) as MetaBundle;
      const zhJson = zhRes.ok ? ((await zhRes.json()) as ZhHantDict) : null;
      applyBundle(metaJson, zhJson, format);
      if (bustCache) showToast('已檢查並載入最新環境快照');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : '資料載入失敗');
    } finally {
      setIsRefreshing(false);
    }
  }, [applyBundle, format, showToast]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const base = import.meta.env.BASE_URL;
        const [metaRes, zhRes] = await Promise.all([
          fetch(`${base}data/meta-bundle.json`),
          fetch(`${base}data/zh-hant.json`),
        ]);
        if (cancelled) return;
        if (!metaRes.ok) throw new Error(`無法載入環境資料 (HTTP ${metaRes.status})`);
        const metaJson = (await metaRes.json()) as MetaBundle;
        const zhJson = zhRes.ok ? ((await zhRes.json()) as ZhHantDict) : null;
        if (!cancelled) applyBundle(metaJson, zhJson, loadSavedFormat());
      } catch (err) {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : '資料載入失敗');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyBundle]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FORMAT_KEY, format);
    } catch {
      // ignore
    }
  }, [format]);

  useEffect(() => {
    if (teams.length === 0) return;
    try {
      localStorage.setItem(STORAGE_TEAMS_KEY, JSON.stringify(teams));
    } catch {
      // ignore
    }
  }, [teams]);

  const activeTeam = useMemo(
    () => teams.find((t) => t.id === activeTeamId) || teams[0],
    [teams, activeTeamId],
  );

  const handleUpdateTeam = (updated: SavedTeam) => {
    setTeams((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  };

  const handleCreateTeam = () => {
    const newTeam: SavedTeam = {
      id: `team-${Date.now()}`,
      name: `我的隊伍 #${teams.length + 1}`,
      format,
      updatedAt: new Date().toISOString(),
      slots: [],
    };
    setTeams((prev) => [...prev, newTeam]);
    setActiveTeamId(newTeam.id);
    showToast(`已建立「${newTeam.name}」`);
  };

  const handleDeleteTeam = (id: string) => {
    if (teams.length <= 1) return;
    const remaining = teams.filter((t) => t.id !== id);
    setTeams(remaining);
    if (activeTeamId === id) setActiveTeamId(remaining[0].id);
    showToast('已刪除隊伍');
  };

  const handleAddToTeam = (build: BuildConfig) => {
    if (!activeTeam) return;
    if (activeTeam.slots.length >= 6) {
      showToast('目前隊伍已滿 6 隻，請先在「組隊分析」移除或開新隊伍');
      return;
    }
    const nextTeam: SavedTeam = {
      ...activeTeam,
      slots: [...activeTeam.slots, build],
      updatedAt: new Date().toISOString(),
    };
    handleUpdateTeam(nextTeam);
    showToast(`已將 ${localizePokemonName(build.formShowdownName, dict)} 加入「${activeTeam.name}」`);
  };

  const handleSendToCalc = (build: BuildConfig, side: 'attacker' | 'defender') => {
    if (side === 'attacker') setAttacker({ ...build });
    else setDefender({ ...build });
    setTab('calc');
    showToast(
      `已將 ${localizePokemonName(build.formShowdownName, dict)} 設為${side === 'attacker' ? '攻方' : '守方'}`,
    );
  };

  if (loadError) {
    return (
      <div className="app-shell" style={{ alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <div className="panel" style={{ maxWidth: 420, textAlign: 'center' }}>
          <h2 style={{ marginTop: 0 }}>資料載入異常</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{loadError}</p>
          <button className="btn btn-primary" onClick={() => loadData(true)}>
            重新嘗試
          </button>
        </div>
      </div>
    );
  }

  if (!bundle || !attacker || !defender) {
    return (
      <div className="app-shell" style={{ alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <img
          src={`${import.meta.env.BASE_URL}icons/icon-192.png`}
          alt="Pokemon Champion"
          style={{ width: 64, height: 64, borderRadius: 16 }}
        />
        <div style={{ fontSize: 15, fontWeight: 700 }}>正在載入 Pokemon Champion 最新環境資料...</div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Regulation Set M-D · 雙打 & 單打</div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      {/* Sticky iPhone-optimized Header */}
      <header className="top-header">
        <div className="top-header-inner">
          <div className="header-row">
            <div className="brand-lockup">
              <img
                src={`${import.meta.env.BASE_URL}icons/icon-192.png`}
                alt="Pokemon Champion"
                className="brand-icon"
              />
              <h1 className="brand-title">
                Pokemon Champion
                <span className="reg-tag">M-D</span>
              </h1>
            </div>

            <div className="header-controls">
              <div className="segmented" role="group" aria-label="對戰模式">
                <button
                  className={`segmented-btn ${format === 'Doubles' ? 'active' : ''}`}
                  onClick={() => setFormat('Doubles')}
                >
                  雙打
                </button>
                <button
                  className={`segmented-btn ${format === 'Singles' ? 'active' : ''}`}
                  onClick={() => setFormat('Singles')}
                >
                  單打
                </button>
              </div>

              <select
                className="season-select mono"
                aria-label="選擇賽季"
                value={season}
                onChange={(e) => setSeason(e.target.value)}
              >
                {bundle.meta.seasons.map((s) => (
                  <option key={s} value={s}>
                    {s === 'Current' ? '最新' : s}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </header>

      {/* Active Tab View */}
      <main className="main-content">
        {tab === 'calc' && (
          <DamageCalcView
            bundle={bundle}
            dict={dict}
            format={format}
            season={season}
            attacker={attacker}
            defender={defender}
            field={field}
            teamSlots={activeTeam?.slots || []}
            onChangeAttacker={setAttacker}
            onChangeDefender={setDefender}
            onChangeField={setField}
          />
        )}

        {tab === 'meta' && (
          <MetaExplorerView
            bundle={bundle}
            dict={dict}
            format={format}
            season={season}
            onSendToCalc={handleSendToCalc}
            onAddToTeam={handleAddToTeam}
          />
        )}

        {tab === 'team' && activeTeam && (
          <TeamBuilderView
            bundle={bundle}
            dict={dict}
            format={format}
            season={season}
            teams={teams}
            activeTeamId={activeTeam.id}
            onSelectTeam={setActiveTeamId}
            onUpdateTeam={handleUpdateTeam}
            onCreateTeam={handleCreateTeam}
            onDeleteTeam={handleDeleteTeam}
            onSendToCalc={(slot) => handleSendToCalc(slot, 'attacker')}
          />
        )}

        {tab === 'info' && (
          <SyncInfoView
            bundle={bundle}
            isRefreshing={isRefreshing}
            onRefreshData={() => loadData(true)}
          />
        )}
      </main>

      {/* Toast Feedback */}
      {toast && <div className="toast-banner">{toast}</div>}

      {/* Frosted iPhone Bottom Tab Bar */}
      <nav className="bottom-tabbar" aria-label="主導覽列">
        <div className="bottom-tabbar-inner">
          <button
            className={`tab-btn ${tab === 'calc' ? 'active' : ''}`}
            onClick={() => setTab('calc')}
          >
            <Crosshair size={20} />
            <span>傷害對算</span>
          </button>
          <button
            className={`tab-btn ${tab === 'meta' ? 'active' : ''}`}
            onClick={() => setTab('meta')}
          >
            <BarChart3 size={20} />
            <span>環境排行</span>
          </button>
          <button
            className={`tab-btn ${tab === 'team' ? 'active' : ''}`}
            onClick={() => setTab('team')}
          >
            <Users size={20} />
            <span>組隊分析</span>
          </button>
          <button
            className={`tab-btn ${tab === 'info' ? 'active' : ''}`}
            onClick={() => setTab('info')}
          >
            <Info size={20} />
            <span>同步 & 安裝</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
