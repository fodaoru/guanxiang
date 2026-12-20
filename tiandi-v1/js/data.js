/*
 * 《观天地》 · 缘起 · 天地 v1
 * ------------------------------------------------------------
 * 24 个物，三种关系：
 *   相依（dep）     A 依 B  —— A 靠 B 才成立
 *   相含（contain） A 含 B  —— B 在 A 里
 *   相应（resonate）A 应 B  —— 不必互为因果，却彼此应答
 *
 * 没有固定的根。任何一物都可以成为中心：
 * 从它出发，按关系的远近，整个天地重新排一次。
 */
(function () {
  'use strict';

  const kinds = {
    sky: { name: '天', color: '#eccf96', hex: 0xeccf96 },
    earth: { name: '地', color: '#c69a6b', hex: 0xc69a6b },
    life: { name: '生', color: '#a9c59a', hex: 0xa9c59a },
    time: { name: '时', color: '#b7abcc', hex: 0xb7abcc },
    breath: { name: '息', color: '#9fc8d1', hex: 0x9fc8d1 }
  };

  const relationMeta = {
    dep: { name: '相依', color: '#e4b869', hex: 0xe4b869 },
    contain: { name: '相含', color: '#9dbfa8', hex: 0x9dbfa8 },
    resonate: { name: '相应', color: '#d09a9a', hex: 0xd09a9a }
  };

  const order = [
    'sun', 'moon', 'star', 'cloud', 'rain', 'wind',
    'day', 'night', 'seasons',
    'mountain', 'river', 'sea', 'soil', 'stone', 'fire',
    'tree', 'grass', 'flower', 'seed', 'bird', 'fish', 'insect', 'human',
    'breath'
  ];

  const nodes = {
    sun: { name: '日', kind: 'sky', note: '它只管照。' },
    moon: { name: '月', kind: 'sky', note: '借来的光，也照见夜海。' },
    star: { name: '星', kind: 'sky', note: '夜越深，它越亮。' },
    cloud: { name: '云', kind: 'sky', note: '聚了又散，是雨的来处。' },
    rain: { name: '雨', kind: 'sky', note: '从云里来，往土里去。' },
    wind: { name: '风', kind: 'sky', note: '看不见，却让万物动起来。' },

    day: { name: '昼', kind: 'time', note: '日光照到的地方。' },
    night: { name: '夜', kind: 'time', note: '星月之下，万物休息。' },
    seasons: { name: '四时', kind: 'time', note: '风雨日月，轮转不息。' },

    mountain: { name: '山', kind: 'earth', note: '石与土的慢功夫。' },
    river: { name: '河', kind: 'earth', note: '山的低处，海的上游。' },
    sea: { name: '海', kind: 'earth', note: '百川所归，也是雨的来处。' },
    soil: { name: '土', kind: 'earth', note: '碎了的石，落下的叶，住着的虫。' },
    stone: { name: '石', kind: 'earth', note: '沉默，却记得千百年的雨。' },
    fire: { name: '火', kind: 'earth', note: '热与光的另一张脸。' },

    tree: { name: '树', kind: 'life', note: '把雨、土、光、风，长成了自己。' },
    grass: { name: '草', kind: 'life', note: '低处，也有自己的一生。' },
    flower: { name: '花', kind: 'life', note: '不为谁开，只是时节到了。' },
    seed: { name: '种子', kind: 'life', note: '一粒种子里，藏着树的一生。' },
    bird: { name: '鸟', kind: 'life', note: '在树与风之间。' },
    fish: { name: '鱼', kind: 'life', note: '水里的居民。' },
    insect: { name: '虫', kind: 'life', note: '在花与土之间，把世界缝起来。' },
    human: { name: '人', kind: 'life', note: '身里有土与火，也有一口气。' },

    breath: { name: '呼吸', kind: 'breath', note: '一进一出，人与天地的交换。' }
  };

  // A 依 B
  const dep = {
    sun: [],
    moon: ['sun'],
    star: [],
    cloud: ['sea', 'river', 'sun', 'wind'],
    rain: ['wind'],
    wind: ['sun', 'sea', 'mountain'],
    day: ['sun'],
    night: [],
    seasons: ['sun', 'moon'],
    mountain: ['fire'],
    river: ['rain', 'soil'],
    sea: ['rain'],
    soil: ['stone', 'rain', 'wind', 'seasons'],
    stone: ['fire', 'rain', 'wind', 'seasons'],
    fire: ['tree', 'grass', 'sun', 'wind'],
    tree: ['rain', 'sun', 'wind', 'seasons'],
    grass: ['rain', 'sun', 'seasons'],
    flower: ['rain', 'sun'],
    seed: ['rain', 'sun'],
    bird: ['insect', 'seed', 'seasons'],
    fish: ['insect'],
    insect: ['rain', 'seasons'],
    human: ['sun', 'rain', 'tree', 'grass', 'fish', 'seasons'],
    breath: ['tree']
  };

  // A 含 B
  const contain = {
    cloud: ['rain'],
    mountain: ['soil', 'stone', 'river', 'tree', 'grass', 'flower', 'bird', 'insect', 'cloud'],
    river: ['fish', 'bird', 'grass'],
    sea: ['river', 'fish', 'bird'],
    soil: ['seed', 'grass', 'tree', 'insect'],
    tree: ['flower', 'seed', 'bird', 'insect'],
    grass: ['flower', 'seed', 'insect'],
    flower: ['seed'],
    seed: ['tree', 'grass', 'flower'],
    human: ['breath', 'soil', 'fire', 'wind'],
    night: ['moon', 'star'],
    seasons: ['wind', 'rain']
  };

  // 相应：两两相应，无方向
  const resonate = [
    ['day', 'night'],
    ['moon', 'sea'],
    ['moon', 'river'],
    ['wind', 'breath'],
    ['wind', 'seed'],
    ['wind', 'grass'],
    ['flower', 'seasons'],
    ['seed', 'seasons'],
    ['bird', 'day'],
    ['insect', 'flower']
  ];

  /* 下面的图结构由上面三张表算出来，页面和场景共用。 */
  const neighbours = {};
  order.forEach(function (id) { neighbours[id] = new Set(); });

  const pairs = [];
  const pairIndex = {};

  function addPair(a, b, kind) {
    if (!nodes[a] || !nodes[b] || a === b) return;
    if (neighbours[a].has(b)) {
      // 同一对物只画一根线。方向会由「它依 / 依它」「它含 / 它在」区分；
      // 如果一对物被写成两种关系，说明数据需要检查。
      return;
    }
    neighbours[a].add(b);
    neighbours[b].add(a);
    pairIndex[a + '|' + b] = kind;
    pairIndex[b + '|' + a] = kind;
    pairs.push({ a: a, b: b, kind: kind });
  }

  order.forEach(function (id) {
    (dep[id] || []).forEach(function (other) { addPair(id, other, 'dep'); });
    (contain[id] || []).forEach(function (other) { addPair(id, other, 'contain'); });
  });
  resonate.forEach(function (pair) { addPair(pair[0], pair[1], 'resonate'); });

  window.TIANDI_V1_DATA = {
    ids: order,
    nodes: nodes,
    kinds: kinds,
    kindOrder: ['sky', 'earth', 'life', 'time', 'breath'],
    relationMeta: relationMeta,
    dep: dep,
    contain: contain,
    resonate: resonate,
    neighbours: neighbours,
    pairs: pairs,
    pairKind: pairIndex
  };
})();
