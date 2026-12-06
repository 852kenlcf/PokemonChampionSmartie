# 冠軍智算 — Pokémon Champions 對戰輔助器 (PokemonChampionSmartie)

專為 **Pokémon Champions** 打造、針對 **iPhone 17 Pro** 單手操控最佳化的 PWA 對戰輔助工具，融合以下三個開源專案的核心優點：

- **[smogon/damage-calc](https://github.com/smogon/damage-calc)** (`@smogon/calc`)：業界標準傷害公式核心，完整支援招式、道具、特性、天氣、場地、雙牆、幫手、雙打範圍傷害修正與 16 亂數明細，並精準適配 Pokémon Champions 的 **Stat Points (單項上限 32 SP、總計 66 SP、Lv.50)** 與 **Champions 原創 Mega 形態**。
- **[robsonbittencourt/vgc-multicalc](https://github.com/robsonbittencourt/vgc-multicalc)**：整合 **環境 Top 20 多體對算掃描 (Multi-Calc)** 與 **Showdown Pokepaste 雙向匯入/匯出**（自動完成 EV ↔ Champions SP 轉換）。
- **[Seancheey/PokeDD](https://github.com/Seancheey/PokeDD)**：內建完整繁體中文 + 英文雙語搜尋、6 隻隊伍建構器、18 屬性防禦聯防矩陣、攻擊打點覆蓋分析、速度線對照與環境威脅預警，以及 **雙打 (VGC Doubles) / 單打 (BSS Singles)** 一鍵切換。

---

## 每日凌晨 04:30 (UTC+8) 自動更新最新環境資料

- **資料來源**：[Champions Battle Data API](https://championsbattledata.com/api_guide)（最新賽季 `Current` 與歷史賽季 `M9`–`M1`，雙打/單打使用率排行、招式、道具、特性、性格、Stat Points 配點、常見隊友與 Mega 數值）+ [PokeAPI](https://github.com/PokeAPI/pokeapi) 官方繁體中文對照表。
- **排程自動化**：`.github/workflows/refresh-meta.yml` 設為 `cron: '30 20 * * *'`（UTC 20:30 = **台灣 / 香港 UTC+8 凌晨 04:30**），每天自動執行 `npm run refresh-data`，偵測到最新環境快照有更新時自動 commit & push 回 GitHub，並可自動觸發 Netlify 重新部署。

---

## Netlify 免費發布方式

1. 前往 [Netlify](https://app.netlify.com/) → 點擊 **Add new site → Import an existing project → GitHub**。
2. 選擇 `852kenlcf/PokemonChampionSmartie`。
3. 專案根目錄已附帶 `netlify.toml`，會自動套用：
   - Build command: `npm run build`
   - Publish directory: `dist`
   - SPA redirects 與 `/data/*` 最新快照快取策略
4. 點擊 **Deploy site** 即可免費上線，之後每次 GitHub Actions 凌晨 04:30 更新資料都會自動重新發布。

---

## iPhone 17 Pro 安裝成 App（PWA）

1. 在 iPhone 上用 **Safari** 開啟你的 Netlify 網址。
2. 點擊底部 **分享** → **加入主畫面** → **新增**。
3. 從主畫面啟動即享全螢幕、動態島安全區適配與離線快取體驗。

---

## 本地開發指令

```bash
npm install
npm run refresh-data   # 手動拉取最新 Champions 環境資料與繁中字典
npm run dev            # 啟動本地開發伺服器
npm test               # 執行 Champions 能力點與傷害公式單元測試
npm run build          # 建置正式版（Netlify 發布用）
```
