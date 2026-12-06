import { Clock, Cloud, Database, RefreshCw, Smartphone } from 'lucide-react';
import type { MetaBundle } from '../types/champions';

interface SyncInfoViewProps {
  bundle: MetaBundle;
  isRefreshing: boolean;
  onRefreshData: () => void;
}

export function SyncInfoView({ bundle, isRefreshing, onRefreshData }: SyncInfoViewProps) {
  return (
    <div className="section-stack">
      {/* Live Data Telemetry Card */}
      <div className="panel section-stack">
        <div className="panel-header" style={{ marginBottom: 0 }}>
          <h2 className="panel-title">
            <Database size={16} color="var(--accent-cyan)" /> 環境資料同步狀態
          </h2>
          <button
            className="btn btn-primary btn-xs"
            onClick={onRefreshData}
            disabled={isRefreshing}
          >
            <RefreshCw size={13} className={isRefreshing ? 'spin' : ''} />
            {isRefreshing ? '更新中...' : '重新檢查'}
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <div style={{ background: 'var(--bg-elevated)', padding: 10, borderRadius: 10 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>當前對戰規則</div>
            <div style={{ fontSize: 14, fontWeight: 700, marginTop: 2 }}>
              {bundle.meta.regulationLabel}
            </div>
          </div>
          <div style={{ background: 'var(--bg-elevated)', padding: 10, borderRadius: 10 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>收錄 Champions 寶可夢</div>
            <div className="mono" style={{ fontSize: 14, fontWeight: 700, marginTop: 2 }}>
              {bundle.meta.pokemonCount} 隻（含 Mega）
            </div>
          </div>
          <div style={{ background: 'var(--bg-elevated)', padding: 10, borderRadius: 10 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>最後更新時間 (UTC+8)</div>
            <div className="mono" style={{ fontSize: 12, fontWeight: 700, marginTop: 2, color: 'var(--accent-cyan)' }}>
              {bundle.meta.fetchedAtTaipei}
            </div>
          </div>
          <div style={{ background: 'var(--bg-elevated)', padding: 10, borderRadius: 10 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>自動更新排程</div>
            <div style={{ fontSize: 12, fontWeight: 700, marginTop: 2, display: 'flex', alignItems: 'center', gap: 4 }}>
              <Clock size={12} color="var(--accent-green)" /> 每日 04:30 (UTC+8)
            </div>
          </div>
        </div>

        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
          資料參考自 <b>{bundle.meta.source}</b>（涵蓋賽季：{bundle.meta.seasons.join(' / ')}，雙打 & 單打同步收錄）與 <b>PokeAPI</b> 官方繁體中文字典；計算核心採用 <b>@smogon/calc</b> 並針對 Pokémon Champions 的 <b>Stat Points (單項 32 / 總計 66 SP)</b> 與 Champions 原創 Mega 形態進行精準適配。
        </div>
      </div>

      {/* iPhone 17 Pro PWA Install Guide */}
      <div className="panel section-stack">
        <h2 className="panel-title">
          <Smartphone size={16} color="var(--accent-cyan)" /> iPhone 17 Pro 安裝成原生感 App
        </h2>
        <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          <li>使用 iPhone 上的 <b>Safari</b> 開啟你的 Netlify 網址。</li>
          <li>點擊底部工具列的 <b>「分享」按鈕（方框加向上箭頭）</b>。</li>
          <li>往下滑選擇 <b>「加入主畫面」</b>，名稱保留「Pokemon Champion」後點擊「新增」。</li>
          <li>之後從主畫面開啟即享有全螢幕、適配動態島、支援離線快取與每日 04:30 自動同步最新環境的對戰體驗。</li>
        </ol>
      </div>

      {/* Netlify Free Deployment & Auto-Refresh Architecture */}
      <div className="panel section-stack">
        <h2 className="panel-title">
          <Cloud size={16} color="var(--accent-cyan)" /> Netlify 免費發布與每日自動更新設定
        </h2>
        <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          <li>登入 <b>Netlify</b> → 點擊 <b>Add new site → Import an existing project → GitHub</b>，選擇 <code className="mono">852kenlcf/PokemonChampionSmartie</code>。</li>
          <li>專案已內建 <code className="mono">netlify.toml</code>，Netlify 會自動帶入建置指令 <code className="mono">npm run build</code> 與發布目錄 <code className="mono">dist</code>，直接點擊 <b>Deploy site</b> 即可免費上線。</li>
          <li>專案內的 <b>GitHub Actions</b>（<code className="mono">.github/workflows/refresh-meta.yml</code>）已設好每天台灣/香港時間 <b>04:30</b>（UTC 20:30）自動抓最新資料並提交回 GitHub，Netlify 偵測到新提交就會自動重新部署最新版！</li>
        </ol>
      </div>
    </div>
  );
}
