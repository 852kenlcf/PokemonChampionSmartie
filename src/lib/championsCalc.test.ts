import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { MetaBundle } from '../types/champions';
import {
  buildDefaultFromMeta,
  calculateMatchup,
  computeChampionsStats,
  createDefaultField,
  evToSp,
  runMultiCalcVsMeta,
  spToEv,
} from './championsCalc';
import { exportToShowdown, parseShowdownPaste } from './showdown';

const bundlePath = path.resolve(process.cwd(), 'public/data/meta-bundle.json');
const bundle = JSON.parse(fs.readFileSync(bundlePath, 'utf-8')) as MetaBundle;
const byId = new Map(bundle.pokemon.map((p) => [p.id, p]));

describe('Pokémon Champions Stat Points & Damage Engine', () => {
  it('maps Champions Stat Points (0..32) 1-to-1 with Lv.50 EVs', () => {
    expect(spToEv(0)).toBe(0);
    expect(spToEv(1)).toBe(4);
    expect(spToEv(2)).toBe(12);
    expect(spToEv(32)).toBe(252);
    expect(evToSp(0)).toBe(0);
    expect(evToSp(4)).toBe(1);
    expect(evToSp(252)).toBe(32);
  });

  it('computes exact Lv.50 Champions stats including Mega Heatran', () => {
    const heatran = byId.get('heatran')!;
    const megaHeatran = heatran.forms.find((f) => f.showdownName === 'Heatran-Mega')!;
    expect(megaHeatran).toBeDefined();
    expect(megaHeatran.baseStats.spa).toBe(175);

    // Modest 32 SpA SP -> floor((175 + 20 + 32) * 1.1) = floor(227 * 1.1) = 249
    const stats = computeChampionsStats(
      megaHeatran.lv50Stats,
      { hp: 32, atk: 0, def: 0, spa: 32, spd: 2, spe: 0 },
      'Modest',
    );
    expect(stats.hp).toBe(91 + 75 + 32); // 198
    expect(stats.spa).toBe(249);
  });

  it('calculates real damage matchups with @smogon/calc including Champions Mega overrides', () => {
    const rillaboom = byId.get('rillaboom')!;
    const heatran = byId.get('heatran')!;
    const rillaBuild = buildDefaultFromMeta(rillaboom, bundle.sets.Doubles.rillaboom);
    const heatranBuild = buildDefaultFromMeta(heatran, bundle.sets.Doubles.heatran);

    const field = createDefaultField();
    field.terrain = 'Grassy';

    const highHorsepower = calculateMatchup(
      rillaboom,
      rillaBuild,
      heatran,
      heatranBuild,
      'High Horsepower',
      field,
      'Doubles',
    );
    // Heatran's #1 Doubles item is Shuca Berry (40.8%), which halves 4x Ground damage (~60%)
    expect(highHorsepower.effectiveness).toBe(4);
    expect(highHorsepower.maxPct).toBeGreaterThan(50);
    expect(highHorsepower.rolls.length).toBe(16);

    // Without Shuca Berry, High Horsepower is a clean OHKO (>100%)
    const noBerryHeatran = { ...heatranBuild, item: '' };
    const highHorsepowerNoBerry = calculateMatchup(
      rillaboom,
      rillaBuild,
      heatran,
      noBerryHeatran,
      'High Horsepower',
      field,
      'Doubles',
    );
    expect(highHorsepowerNoBerry.maxPct).toBeGreaterThan(100);

    // Mega Heatran Heat Wave in Doubles vs Rillaboom
    heatranBuild.formShowdownName = 'Heatran-Mega';
    const heatWave = calculateMatchup(
      heatran,
      heatranBuild,
      rillaboom,
      rillaBuild,
      'Heat Wave',
      field,
      'Doubles',
    );
    expect(heatWave.effectiveness).toBe(2);
    expect(heatWave.minDmg).toBeGreaterThan(0);
    expect(heatWave.maxPct).toBeGreaterThan(50);
  });

  it('runs Multi-Calc against Top 10 Doubles Meta cleanly', () => {
    const rillaboom = byId.get('rillaboom')!;
    const rillaBuild = buildDefaultFromMeta(rillaboom, bundle.sets.Doubles.rillaboom);
    const top10 = bundle.rankings.Current.Doubles.slice(0, 10)
      .map((id) => byId.get(id))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const rows = runMultiCalcVsMeta(
      rillaboom,
      rillaBuild,
      top10,
      bundle.sets.Doubles,
      'Doubles',
      createDefaultField(),
    );
    expect(rows.length).toBe(10);
    expect(rows[0].bestOffense.rolls.length).toBeGreaterThan(0);
  });

  it('round-trips Showdown Pokepaste export and import', () => {
    const rillaboom = byId.get('rillaboom')!;
    const sneasler = byId.get('sneasler')!;
    const slots = [
      buildDefaultFromMeta(rillaboom, bundle.sets.Doubles.rillaboom),
      buildDefaultFromMeta(sneasler, bundle.sets.Doubles.sneasler),
    ];
    const paste = exportToShowdown(slots, byId);
    const parsed = parseShowdownPaste(paste, bundle.pokemon);
    expect(parsed.length).toBe(2);
    expect(parsed[0].pokemonId).toBe('rillaboom');
    expect(parsed[0].sp).toEqual(slots[0].sp);
    expect(parsed[1].pokemonId).toBe('sneasler');
  });
});
