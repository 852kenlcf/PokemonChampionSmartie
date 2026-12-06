import type { NatureName, StatKey, ZhHantDict } from '../types/champions';

export const NATURE_META: Record<
  NatureName,
  { zh: string; up: Exclude<StatKey, 'hp'> | null; down: Exclude<StatKey, 'hp'> | null }
> = {
  Hardy: { zh: '勤奮', up: null, down: null },
  Lonely: { zh: '怕寂寞', up: 'atk', down: 'def' },
  Adamant: { zh: '固執', up: 'atk', down: 'spa' },
  Naughty: { zh: '頑皮', up: 'atk', down: 'spd' },
  Brave: { zh: '勇敢', up: 'atk', down: 'spe' },
  Bold: { zh: '大膽', up: 'def', down: 'atk' },
  Docile: { zh: '坦率', up: null, down: null },
  Impish: { zh: '淘氣', up: 'def', down: 'spa' },
  Lax: { zh: '樂天', up: 'def', down: 'spd' },
  Relaxed: { zh: '悠閒', up: 'def', down: 'spe' },
  Modest: { zh: '內斂', up: 'spa', down: 'atk' },
  Mild: { zh: '慢吞吞', up: 'spa', down: 'def' },
  Bashful: { zh: '害羞', up: null, down: null },
  Rash: { zh: '馬虎', up: 'spa', down: 'spd' },
  Quiet: { zh: '冷靜', up: 'spa', down: 'spe' },
  Calm: { zh: '溫和', up: 'spd', down: 'atk' },
  Gentle: { zh: '溫順', up: 'spd', down: 'def' },
  Careful: { zh: '慎重', up: 'spd', down: 'spa' },
  Sassy: { zh: '自大', up: 'spd', down: 'spe' },
  Quirky: { zh: '浮躁', up: null, down: null },
  Timid: { zh: '膽小', up: 'spe', down: 'atk' },
  Hasty: { zh: '急躁', up: 'spe', down: 'def' },
  Jolly: { zh: '爽朗', up: 'spe', down: 'spa' },
  Naive: { zh: '天真', up: 'spe', down: 'spd' },
  Serious: { zh: '認真', up: null, down: null },
};

export const ALL_NATURES: NatureName[] = Object.keys(NATURE_META) as NatureName[];

export const STAT_LABEL_ZH: Record<StatKey, string> = {
  hp: 'HP',
  atk: '攻擊',
  def: '防禦',
  spa: '特攻',
  spd: '特防',
  spe: '速度',
};

export const STAT_SHORT_ZH: Record<StatKey, string> = {
  hp: 'HP',
  atk: '攻',
  def: '防',
  spa: '特攻',
  spd: '特防',
  spe: '速',
};

const FORM_SUFFIX_ZH: Array<[RegExp, (base: string) => string]> = [
  [/^Mega (.+) X$/i, (b) => `超級${b} X`],
  [/^Mega (.+) Y$/i, (b) => `超級${b} Y`],
  [/^Mega (.+) Z$/i, (b) => `超級${b} Z`],
  [/^Mega (.+)$/i, (b) => `超級${b}`],
  [/^(.+)-Mega-X$/i, (b) => `超級${b} X`],
  [/^(.+)-Mega-Y$/i, (b) => `超級${b} Y`],
  [/^(.+)-Mega-Z$/i, (b) => `超級${b} Z`],
  [/^(.+)-Mega$/i, (b) => `超級${b}`],
  [/^(.+)-Alola$/i, (b) => `阿羅拉${b}`],
  [/^(.+)-Galar$/i, (b) => `伽勒爾${b}`],
  [/^(.+)-Hisui$/i, (b) => `洗翠${b}`],
  [/^(.+)-Paldea-Aqua$/i, (b) => `帕底亞${b}(水瀾)`],
  [/^(.+)-Paldea-Blaze$/i, (b) => `帕底亞${b}(火熾)`],
  [/^(.+)-Paldea-Combat$/i, (b) => `帕底亞${b}(鬥戰)`],
  [/^(.+)-Paldea$/i, (b) => `帕底亞${b}`],
  [/^(.+)-Wash$/i, (b) => `清洗${b}`],
  [/^(.+)-Heat$/i, (b) => `加熱${b}`],
  [/^(.+)-Mow$/i, (b) => `切割${b}`],
  [/^(.+)-Frost$/i, (b) => `結冰${b}`],
  [/^(.+)-Fan$/i, (b) => `旋轉${b}`],
  [/^(.+)-Therian$/i, (b) => `${b}(靈獸)`],
  [/^(.+)-Incarnate$/i, (b) => `${b}(化身)`],
  [/^(.+)-Bloodmoon$/i, (b) => `${b}(赫月)`],
  [/^(.+)-Cornerstone$/i, (b) => `${b}(礎石)`],
  [/^(.+)-Hearthflame$/i, (b) => `${b}(火灶)`],
  [/^(.+)-Wellspring$/i, (b) => `${b}(水井)`],
  [/^(.+)-Unbound$/i, (b) => `${b}(解放)`],
  [/^(.+)-F$/i, (b) => `${b}(雌)`],
  [/^(.+)-M$/i, (b) => `${b}(雄)`],
];

// Supplemental zh-Hant names for Champions-exclusive items/abilities not yet in PokeAPI CSV
const EXTRA_ZH_ITEMS: Record<string, string> = {
  Heatranite: '席多藍恩進化石',
  Tatsugirite: '米立龍進化石',
  Dragoniteite: '快龍進化石',
  Dragonitite: '快龍進化石',
  Pyroarite: '火炎獅進化石',
  Eelektrossite: '麻麻鰻魚王進化石',
  Staraptorite: '姆克鷹進化石',
  Golisopodite: '具甲武者進化石',
  Froslassite: '雪妖女進化石',
  Meganiumite: '大竺葵進化石',
  Feraligatrite: '大力鱷進化石',
  Emboarite: '炎武王進化石',
  Clefablite: '皮可西進化石',
  Chandelurite: '水晶燈火靈進化石',
  Dragalgite: '毒藻龍進化石',
  Skarmorite: '盔甲鳥進化石',
  Excadrillite: '龍頭地鼠進化石',
  Hawluchanite: '摔角鷹人進化石',
  Malamarite: '烏賊王進化石',
  Scolipedite: '蜈蚣王進化石',
  Barbaracite: '龜足巨鎧進化石',
  Zygardite: '基格爾德進化石',
  Floettite: '花葉蒂進化石',
  Victreebelite: '大食花進化石',
  Starmite: '寶石海星進化石',
  'Clear Amulet': '清淨墜飾',
  'Covert Cloak': '密探斗篷',
  'Booster Energy': '驅勁能量',
  'Loaded Dice': '機變骰子',
  'Mirror Herb': '模仿香草',
  'Punching Glove': '拳擊手套',
  'Ability Shield': '特性護具',
  'Fairy Feather': '妖精之羽',
};

const EXTRA_ZH_ABILITIES: Record<string, string> = {
  'Fire Mane': '火焰鬃毛',
  Eelevate: '電鰻飄浮',
  'Armor Tail': '尾甲',
  'Good as Gold': '黃金之軀',
  'Sword of Ruin': '災禍之劍',
  'Beads of Ruin': '災禍之玉',
  'Tablets of Ruin': '災禍之簡',
  'Vessel of Ruin': '災禍之鼎',
  'Thermal Exchange': '熱交換',
  'Purifying Salt': '潔淨之鹽',
  'Well-Baked Body': '焦香之軀',
  'Earth Eater': '食土',
  'Wind Rider': '乘風',
  'Electromorphosis': '電力轉換',
  'Supreme Overlord': '大將',
  'Sharpness': '鋒銳',
  'Mind\'s Eye': '心眼',
  'Embody Aspect': '面影輝映',
  'Toxic Chain': '毒鎖鏈',
  'Supersweet Syrup': '甘露之蜜',
  'Hospitality': '款待',
  'Zero to Hero': '全能變身',
  'Commander': '發號施令',
  'Rocky Payload': '搬岩',
  'Orichalcum Pulse': '緋紅脈動',
  'Hadron Engine': '強子引擎',
  'Protosynthesis': '古代活性',
  'Quark Drive': '夸克充能',
  'Poison Puppeteer': '毒傀儡',
};

export function localizePokemonName(enName: string, dict: ZhHantDict | null): string {
  if (!enName) return '';
  if (dict?.pokemon[enName]) return dict.pokemon[enName];

  for (const [regex, formatter] of FORM_SUFFIX_ZH) {
    const match = enName.match(regex);
    if (match) {
      const baseEn = match[1].trim();
      const baseZh = dict?.pokemon[baseEn] || localizePokemonName(baseEn, dict);
      return formatter(baseZh);
    }
  }

  // Fallback for hyphenated forms like "Ogerpon-Hearthflame" or "Meowstic-F"
  const dashIdx = enName.indexOf('-');
  if (dashIdx > 0) {
    const baseEn = enName.slice(0, dashIdx);
    const suffix = enName.slice(dashIdx + 1);
    const baseZh = dict?.pokemon[baseEn];
    if (baseZh) return `${baseZh} (${suffix})`;
  }
  return enName;
}

export function localizeMoveName(enName: string, dict: ZhHantDict | null): string {
  if (!enName) return '';
  return dict?.moves[enName] || enName;
}

export function localizeAbilityName(enName: string, dict: ZhHantDict | null): string {
  if (!enName) return '';
  return dict?.abilities[enName] || EXTRA_ZH_ABILITIES[enName] || enName;
}

export function localizeItemName(enName: string, dict: ZhHantDict | null): string {
  if (!enName) return '';
  return dict?.items[enName] || EXTRA_ZH_ITEMS[enName] || enName;
}

export function formatNatureLabel(nature: NatureName): string {
  const info = NATURE_META[nature];
  if (!info) return nature;
  if (!info.up || !info.down) return `${info.zh} ${nature} (無修正)`;
  return `${info.zh} ${nature} (+${STAT_SHORT_ZH[info.up]} -${STAT_SHORT_ZH[info.down]})`;
}

export function matchesBilingualQuery(
  query: string,
  enName: string,
  zhName: string,
  extraTokens: string[] = [],
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (enName.toLowerCase().includes(q)) return true;
  if (zhName.toLowerCase().includes(q)) return true;
  for (const t of extraTokens) {
    if (t.toLowerCase().includes(q)) return true;
  }
  return false;
}
