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
          <li>使用 iPhone 上的 <b>Safari</b> 開啟本站網址。</li>
          <li>點擊底部工具列的 <b>「分享」按鈕（方框加向上箭頭）</b>。</li>
          <li>往下滑選擇 <b>「加入主畫面」</b>，名稱保留「Pokemon Champion」後點擊「新增」。</li>
          <li>之後從主畫面開啟即享有全螢幕、適配動態島、支援離線快取與每日 04:30 自動同步最新環境的對戰體驗。</li>
        </ol>
      </div>

      {/* GitHub Pages & Daily Auto-Refresh Architecture */}
      <div className="panel section-stack">
        <h2 className="panel-title">
          <Cloud size={16} color="var(--accent-cyan)" /> GitHub Pages 免費發布與每日自動更新機制
        </h2>
        <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          <li>排程直接內建在專案的 <b>GitHub Actions</b>（<code className="mono">.github/workflows/refresh-meta.yml</code>），每天台灣/香港時間 <b>04:30</b>（UTC 20:30）自動執行。</li>
          <li>每次排程會先抓取最新的 Pokémon Champions 環境排行與配點快照，若有變動自動提交回 <code className="mono">main</code>，並緊接著重新建置發布到 <b>GitHub Pages</b>。</li>
          <li>想手動立刻更新時，到 GitHub Repo 的 <b>Actions</b> 分頁點 <b>Run workflow</b> 即可。</li>
        </ol>
      </div>
    </div>
  );
}
