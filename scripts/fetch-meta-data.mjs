#!/usr/bin/env node
/**
 * PokemonChampionSmartie — Daily Meta Data & Localization Fetcher
 *
 * Pulls live Pokémon Champions ranked battle data from Champions Battle Data API
 * (Doubles & Singles, Current + all available seasons) and merges Traditional
 * Chinese (zh-Hant) localization tables from PokeAPI CSVs.
 *
 * Scheduled via GitHub Actions every day at 04:30 UTC+8 (20:30 UTC).
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'public', 'data');

const API_BASE = 'https://championsbattledata.com';
const POKEAPI_CSV = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv';

const TOP_DETAILED_LIMIT = 65; // Top N Pokémon per format to fetch full percentage breakdowns
const CONCURRENCY = 6;

async function fetchJson(url, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'PokemonChampionSmartie/1.0 (+https://github.com/852kenlcf/PokemonChampionSmartie)' },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.json();
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 600 * attempt));
    }
  }
}

async function fetchText(url, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'PokemonChampionSmartie/1.0' },
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.text();
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 600 * attempt));
    }
  }
}

/** Simple RFC-4180 CSV parser handling quoted fields */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n') {
      row.push(field.replace(/\r$/, ''));
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
      field = '';
    } else {
      field += c;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.replace(/\r$/, ''));
    rows.push(row);
  }
  const headers = rows.shift() || [];
  return rows.map((cols) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] ?? '';
    });
    return obj;
  });
}

async function mapConcurrent(items, limit, worker) {
  const results = new Array(items.length);
  let nextIdx = 0;
  async function run() {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await worker(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()));
  return results;
}

function parseSpreadString(str) {
  if (!str) return null;
  const m = str.match(
    /HP\s*(\d+)\s*\/\s*Atk\s*(\d+)\s*\/\s*Def\s*(\d+)\s*\/\s*SpA\s*(\d+)\s*\/\s*SpD\s*(\d+)\s*\/\s*Spe\s*(\d+)/i,
  );
  if (!m) return null;
  return {
    hp: Number(m[1]),
    atk: Number(m[2]),
    def: Number(m[3]),
    spa: Number(m[4]),
    spd: Number(m[5]),
    spe: Number(m[6]),
  };
}

function normalizeForm(f) {
  const hp0 = Number(f.hp ?? 100);
  const atk0 = Number(f.attack ?? 100);
  const def0 = Number(f.defense ?? 100);
  const spa0 = Number(f.sp_attack ?? 100);
  const spd0 = Number(f.sp_defense ?? 100);
  const spe0 = Number(f.speed ?? 100);
  // Champions Lv.50 0-SP stats -> traditional base stats (hp0 = base + 75, other0 = base + 20)
  const baseStats = {
    hp: Math.max(1, hp0 - 75),
    atk: Math.max(1, atk0 - 20),
    def: Math.max(1, def0 - 20),
    spa: Math.max(1, spa0 - 20),
    spd: Math.max(1, spd0 - 20),
    spe: Math.max(1, spe0 - 20),
  };
  const abilities = String(f.abilities || '')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);
  if (f.hidden_ability && !abilities.includes(f.hidden_ability)) {
    abilities.push(f.hidden_ability);
  }
  return {
    title: f.title || f.form_name || f.pokemon_name,
    showdownName: f.showdown_name || f.pokemon_name,
    slug: f.slug || '',
    kind: f.form_kind || 'Base',
    types: Array.isArray(f.types) ? f.types : String(f.types_raw || '').split('/').filter(Boolean),
    abilities,
    sprite: f.image_path ? `${API_BASE}/${f.image_path.split('/').map(encodeURIComponent).join('/')}` : '',
    lv50Stats: { hp: hp0, atk: atk0, def: def0, spa: spa0, spd: spd0, spe: spe0 },
    baseStats,
  };
}

function summarizeFromBattleSummary(summaryNode) {
  if (!summaryNode) return null;
  const top = summaryNode.top || {};
  const vals = summaryNode.values || {};
  const moves = (vals.move || []).slice(0, 10).map((name, i) => ({
    name,
    pct: i === 0 && top.move?.name === name ? (top.move.percentage_value ?? null) : null,
  }));
  const items = (vals.held_item || []).slice(0, 8).map((name, i) => ({
    name,
    pct: i === 0 && top.held_item?.name === name ? (top.held_item.percentage_value ?? null) : null,
  }));
  const abilities = (vals.ability || []).slice(0, 4).map((name, i) => ({
    name,
    pct: i === 0 && top.ability?.name === name ? (top.ability.percentage_value ?? null) : null,
  }));
  const natures = (vals.stat_alignment || []).slice(0, 6).map((name, i) => ({
    name,
    pct: i === 0 && top.stat_alignment?.name === name ? (top.stat_alignment.percentage_value ?? null) : null,
  }));
  const teammates = (vals.teammate || []).slice(0, 8);
  const spreads = (vals.stat_points || [])
    .slice(0, 6)
    .map((s, i) => {
      const sp = parseSpreadString(s);
      if (!sp) return null;
      return {
        ...sp,
        pct: i === 0 ? (top.stat_points?.percentage_value ?? null) : null,
      };
    })
    .filter(Boolean);

  if (spreads.length === 0 && top.stat_points && typeof top.stat_points.hp_points === 'number') {
    spreads.push({
      hp: Number(top.stat_points.hp_points || 0),
      atk: Number(top.stat_points.attack_points || 0),
      def: Number(top.stat_points.defense_points || 0),
      spa: Number(top.stat_points.sp_atk_points || 0),
      spd: Number(top.stat_points.sp_def_points || 0),
      spe: Number(top.stat_points.speed_points || 0),
      pct: top.stat_points.percentage_value ?? null,
    });
  }

  return {
    rank: summaryNode.position ?? null,
    moves,
    items,
    abilities,
    natures,
    spreads,
    teammates,
  };
}

function parseDetailedBattleRows(rows) {
  const moves = [];
  const items = [];
  const abilities = [];
  const natures = [];
  const spreads = [];
  const teammates = [];

  for (const r of rows || []) {
    const pct = typeof r.percentage_value === 'number' ? Number(r.percentage_value.toFixed(1)) : null;
    switch (r.category) {
      case 'move':
        if (moves.length < 10 && r.name) moves.push({ name: r.name, pct });
        break;
      case 'held_item':
        if (items.length < 8 && r.name) items.push({ name: r.name, pct });
        break;
      case 'ability':
        if (abilities.length < 4 && r.name) abilities.push({ name: r.name, pct });
        break;
      case 'stat_alignment':
        if (natures.length < 6 && r.name) natures.push({ name: r.name, pct });
        break;
      case 'teammate':
        if (teammates.length < 10 && r.name) teammates.push(r.name);
        break;
      case 'stat_points':
        if (spreads.length < 6) {
          spreads.push({
            hp: Number(r.hp_points || 0),
            atk: Number(r.attack_points || 0),
            def: Number(r.defense_points || 0),
            spa: Number(r.sp_atk_points || 0),
            spd: Number(r.sp_def_points || 0),
            spe: Number(r.speed_points || 0),
            pct,
          });
        }
        break;
      default:
        break;
    }
  }
  return { moves, items, abilities, natures, spreads, teammates };
}

async function fetchZhHantMaps() {
  console.log('→ Fetching Traditional Chinese (zh-Hant) localization tables from PokeAPI...');
  const [
    speciesNamesCsv,
    moveNamesCsv,
    abilityNamesCsv,
    itemNamesCsv,
  ] = await Promise.all([
    fetchText(`${POKEAPI_CSV}/pokemon_species_names.csv`),
    fetchText(`${POKEAPI_CSV}/move_names.csv`),
    fetchText(`${POKEAPI_CSV}/ability_names.csv`),
    fetchText(`${POKEAPI_CSV}/item_names.csv`),
  ]);

  function buildEnToZh(csvText, idCol) {
    const rows = parseCsv(csvText);
    const enById = new Map();
    const zhById = new Map();
    for (const r of rows) {
      const id = r[idCol];
      const lang = r.local_language_id;
      if (lang === '9') enById.set(id, r.name);
      else if (lang === '4') zhById.set(id, r.name);
    }
    const out = {};
    for (const [id, en] of enById.entries()) {
      const zh = zhById.get(id);
      if (en && zh) out[en] = zh;
    }
    return out;
  }

  return {
    pokemon: buildEnToZh(speciesNamesCsv, 'pokemon_species_id'),
    moves: buildEnToZh(moveNamesCsv, 'move_id'),
    abilities: buildEnToZh(abilityNamesCsv, 'ability_id'),
    items: buildEnToZh(itemNamesCsv, 'item_id'),
  };
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const startedAt = new Date();
  console.log(`→ Fetching Pokémon Champions master index from ${API_BASE}/api ...`);
  const index = await fetchJson(`${API_BASE}/api`);
  const seasons = Array.isArray(index.seasons) ? index.seasons : ['Current'];
  const formats = ['Doubles', 'Singles'];

  console.log(`  Found ${index.pokemon.length} Pokémon across seasons: ${seasons.join(', ')}`);

  // 1. Fetch official rankings for each season & format
  const rankings = {};
  const rankingJobs = [];
  for (const season of seasons) {
    rankings[season] = {};
    for (const format of formats) {
      rankingJobs.push({ season, format });
    }
  }

  await mapConcurrent(rankingJobs, CONCURRENCY, async ({ season, format }) => {
    try {
      const res = await fetchJson(`${API_BASE}/api/rankings?season=${encodeURIComponent(season)}&format=${format}`);
      rankings[season][format] = (res.rankings || []).map((r) => r.showdownId);
    } catch (err) {
      console.warn(`  ! Ranking fetch failed for ${season}/${format}: ${err.message}`);
      rankings[season][format] = [];
    }
  });

  // 2. Build normalized Pokémon catalog & fallback sets from index
  const pokemon = [];
  const sets = { Doubles: {}, Singles: {} };

  for (const p of index.pokemon) {
    const primary = p.summary?.primary ? normalizeForm(p.summary.primary) : null;
    const forms = (p.summary?.forms || []).map(normalizeForm);
    const mainForm = primary || forms[0];
    if (!mainForm) continue;

    // Deduplicate forms by showdownName
    const seenForms = new Set();
    const uniqueForms = [];
    for (const f of forms) {
      if (!seenForms.has(f.showdownName)) {
        seenForms.add(f.showdownName);
        uniqueForms.push(f);
      }
    }

    pokemon.push({
      id: p.showdownId,
      name: p.name,
      showdownName: p.showdownName || p.name,
      slug: p.slug,
      types: mainForm.types,
      abilities: mainForm.abilities,
      sprite: mainForm.sprite,
      lv50Stats: mainForm.lv50Stats,
      baseStats: mainForm.baseStats,
      forms: uniqueForms,
      learnableMoves: Array.isArray(p.learnableMoveNames) ? p.learnableMoveNames : [],
      seasonRanks: Object.fromEntries(
        seasons.map((s) => [
          s,
          {
            Doubles: p.summary?.battleSummary?.[s]?.Doubles?.position ?? null,
            Singles: p.summary?.battleSummary?.[s]?.Singles?.position ?? null,
          },
        ]),
      ),
    });

    // Seed baseline sets from Current battleSummary
    for (const format of formats) {
      const node = p.summary?.battleSummary?.Current?.[format];
      const summarized = summarizeFromBattleSummary(node);
      if (summarized) {
        sets[format][p.showdownId] = summarized;
      }
    }
  }

  // 3. Enrich Top N Pokémon per format with full percentage breakdowns from /api/battle/:format/:id
  for (const format of formats) {
    const topIds = (rankings.Current?.[format] || []).slice(0, TOP_DETAILED_LIMIT);
    console.log(`→ Enriching top ${topIds.length} ${format} Pokémon with exact percentages...`);
    await mapConcurrent(topIds, CONCURRENCY, async (id, i) => {
      try {
        const detail = await fetchJson(`${API_BASE}/api/battle/${format}/${encodeURIComponent(id)}`);
        const parsed = parseDetailedBattleRows(detail.rows);
        sets[format][id] = {
          rank: i + 1,
          ...parsed,
        };
      } catch (err) {
        console.warn(`  ! Detailed fetch skipped for ${format}/${id}: ${err.message}`);
      }
    });
  }

  // 4. Fetch zh-Hant localization maps and filter to Champions-relevant + common entries
  let zhHant = { pokemon: {}, moves: {}, abilities: {}, items: {} };
  try {
    const fullZh = await fetchZhHantMaps();

    // Collect relevant keys so zh-hant.json stays lightweight and fast
    const moveKeys = new Set();
    const abilityKeys = new Set();
    const itemKeys = new Set();

    for (const p of pokemon) {
      p.learnableMoves.forEach((m) => moveKeys.add(m));
      p.abilities.forEach((a) => abilityKeys.add(a));
      p.forms.forEach((f) => f.abilities.forEach((a) => abilityKeys.add(a)));
    }
    for (const format of formats) {
      for (const s of Object.values(sets[format])) {
        s.moves?.forEach((m) => moveKeys.add(m.name));
        s.items?.forEach((it) => itemKeys.add(it.name));
        s.abilities?.forEach((a) => abilityKeys.add(a.name));
      }
    }

    // Keep all species (small ~1025 entries) so teammates/search always resolve cleanly
    zhHant.pokemon = fullZh.pokemon;
    for (const m of moveKeys) {
      if (fullZh.moves[m]) zhHant.moves[m] = fullZh.moves[m];
    }
    // Also keep all PokeAPI moves/abilities/items as fallback? Let's check size: full is tiny (~120KB raw, ~30KB gz)
    zhHant.moves = fullZh.moves;
    zhHant.abilities = fullZh.abilities;
    zhHant.items = fullZh.items;
  } catch (err) {
    console.warn(`  ! zh-Hant fetch failed (keeping existing if any): ${err.message}`);
  }

  const nowIso = new Date().toISOString();
  const taipeiTime = new Intl.DateTimeFormat('zh-TW', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());

  const bundle = {
    meta: {
      fetchedAt: nowIso,
      fetchedAtTaipei: `${taipeiTime} (UTC+8)`,
      sourceGeneratedAt: index.generatedAt || nowIso,
      source: 'championsbattledata.com',
      defaultSeason: index.defaultSeason || 'Current',
      seasons,
      formats,
      regulationLabel: 'Regulation Set M-D',
      pokemonCount: pokemon.length,
    },
    rankings,
    pokemon,
    sets,
  };

  await fs.writeFile(path.join(OUT_DIR, 'meta-bundle.json'), JSON.stringify(bundle));
  await fs.writeFile(path.join(OUT_DIR, 'zh-hant.json'), JSON.stringify(zhHant));

  const bundleSize = (await fs.stat(path.join(OUT_DIR, 'meta-bundle.json'))).size;
  const zhSize = (await fs.stat(path.join(OUT_DIR, 'zh-hant.json'))).size;
  const elapsed = ((Date.now() - startedAt.getTime()) / 1000).toFixed(1);
  console.log(
    `✓ Done in ${elapsed}s! meta-bundle.json (${(bundleSize / 1024).toFixed(1)} KB), zh-hant.json (${(zhSize / 1024).toFixed(1)} KB)`,
  );
}

main().catch((err) => {
  console.error('Fatal error fetching Champions meta data:', err);
  process.exit(1);
});
