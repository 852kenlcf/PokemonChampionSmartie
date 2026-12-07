import { Clock, Database, RefreshCw, Smartphone } from 'lucide-react';
import type { MetaBundle } from '../types/champions';

interface SyncInfoViewProps {
  bundle: MetaBundle;
  isRefreshing: boolean;
  onRefreshData: () => void;
}

export function SyncInfoView({ bundle, isRefreshing, onRefreshData }: SyncInfoViewProps) {
  return (
    <div className="section-stack">
      {/* General Data Status Card */}
      <div className="panel section-stack">
        <div className="panel-header" style={{ marginBottom: 0 }}>
          <h2 className="panel-title">
            <Database size={16} color="var(--accent-cyan)" /> 環境資料狀態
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
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>收錄寶可夢</div>
            <div className="mono" style={{ fontSize: 14, fontWeight: 700, marginTop: 2 }}>
              {bundle.meta.pokemonCount} 隻（含 Mega）
            </div>
          </div>
          <div style={{ background: 'var(--bg-elevated)', padding: 10, borderRadius: 10 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>最後更新時間</div>
            <div className="mono" style={{ fontSize: 12, fontWeight: 700, marginTop: 2, color: 'var(--accent-cyan)' }}>
              {bundle.meta.fetchedAtTaipei}
            </div>
          </div>
          <div style={{ background: 'var(--bg-elevated)', padding: 10, borderRadius: 10 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>更新頻率</div>
            <div style={{ fontSize: 12, fontWeight: 700, marginTop: 2, display: 'flex', alignItems: 'center', gap: 4 }}>
              <Clock size={12} color="var(--accent-green)" /> 每日自動更新
            </div>
          </div>
        </div>

        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
          同步收錄雙打與單打賽季環境資料，完整支援 Pokémon Champions 的 <b>Stat Points（單項上限 32 / 總上限 66 SP）</b> 與 Mega 形態傷害計算。
        </div>
      </div>

      {/* Universal Mobile PWA Install Guide (iOS & Android) */}
      <div className="panel section-stack">
        <h2 className="panel-title">
          <Smartphone size={16} color="var(--accent-cyan)" /> 加入手機主畫面（支援 iOS & Android）
        </h2>

        <div style={{ background: 'var(--bg-elevated)', padding: 12, borderRadius: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>
            iOS（iPhone / iPad · Safari）
          </div>
          <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
            <li>使用 <b>Safari</b> 開啟本網站。</li>
            <li>點擊底部工具列的 <b>「分享」</b> 按鈕（方框加向上箭頭）。</li>
            <li>選擇 <b>「加入主畫面」</b>，確認名稱後點擊 <b>「新增」</b>。</li>
          </ol>
        </div>

        <div style={{ background: 'var(--bg-elevated)', padding: 12, borderRadius: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>
            Android（Chrome / Edge）
          </div>
          <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
            <li>使用 <b>Chrome</b> 開啟本網站。</li>
            <li>點擊右上角 <b>「⋮」選單</b>。</li>
            <li>選擇 <b>「安裝應用程式」</b> 或 <b>「加到主畫面」</b> 即可完成。</li>
          </ol>
        </div>

        <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>
          加入主畫面後即可如原生 App 般全螢幕開啟，並於每日自動取得最新賽季環境資料。
        </div>
      </div>
    </div>
  );
}
