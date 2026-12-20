/*
 * 《观天地》 · 缘起 · 天地 v2
 * 以天地为本，以万物为叶。
 *
 * 36 片叶。叶上只有名字浮起时才出现；平时它只是树的一部分。
 * 「from」是一句观想上的来处，不是严格的因果表：
 * 天地生它，也经由这些物养它。
 */
(function () {
  'use strict';

  const kinds = {
    sky: { name: '天', color: '#d2ad63' },
    earth: { name: '地', color: '#b58655' },
    life: { name: '生', color: '#7e9d7f' },
    time: { name: '时', color: '#9a8cad' },
    breath: { name: '息', color: '#7faeb7' }
  };

  const order = [
    'sun', 'moon', 'star', 'cloud', 'rain', 'wind',
    'snow', 'thunder', 'rainbow', 'dew', 'day', 'night',
    'spring', 'summer', 'autumn', 'winter', 'mountain', 'river',
    'sea', 'springwater', 'soil', 'stone', 'fire', 'valley',
    'field', 'tree', 'grass', 'flower', 'leaf', 'seed',
    'fruit', 'bird', 'fish', 'insect', 'human', 'breath'
  ];

  const leaves = {
    sun: { name: '日', kind: 'sky', note: '它只管照。', from: [] },
    moon: { name: '月', kind: 'sky', note: '借来的光，也照见夜海。', from: ['sun'] },
    star: { name: '星', kind: 'sky', note: '夜越深，它越亮。', from: ['night'] },
    cloud: { name: '云', kind: 'sky', note: '聚了又散，是雨的来处。', from: ['sea', 'river', 'sun'] },
    rain: { name: '雨', kind: 'sky', note: '从云里来，往土里去。', from: ['cloud', 'wind'] },
    wind: { name: '风', kind: 'sky', note: '看不见，却让万物动起来。', from: ['sun', 'sea', 'mountain'] },

    snow: { name: '雪', kind: 'sky', note: '天冷到极处，水学会了静。', from: ['cloud', 'winter'] },
    thunder: { name: '雷', kind: 'sky', note: '云里的火，喊了一声。', from: ['cloud', 'summer'] },
    rainbow: { name: '虹', kind: 'sky', note: '雨刚停，光把自己的颜色借给水汽。', from: ['rain', 'sun'] },
    dew: { name: '露', kind: 'sky', note: '夜给清晨留的一滴。', from: ['night', 'grass'] },
    day: { name: '昼', kind: 'time', note: '日光照到的地方。', from: ['sun'] },
    night: { name: '夜', kind: 'time', note: '星月之下，万物休息。', from: ['sun'] },

    spring: { name: '春', kind: 'time', note: '一切又愿意开始。', from: ['sun', 'rain'] },
    summer: { name: '夏', kind: 'time', note: '光和雨都长到极盛。', from: ['sun', 'rain'] },
    autumn: { name: '秋', kind: 'time', note: '万物把多余的颜色交还给天地。', from: ['sun', 'wind'] },
    winter: { name: '冬', kind: 'time', note: '天地藏起声音，等下一次生。', from: ['sun', 'wind'] },
    mountain: { name: '山', kind: 'earth', note: '石与土的慢功夫。', from: ['stone', 'soil'] },
    river: { name: '河', kind: 'earth', note: '山的低处，海的上游。', from: ['mountain', 'rain'] },

    sea: { name: '海', kind: 'earth', note: '百川所归，也是雨的来处。', from: ['river', 'rain'] },
    springwater: { name: '泉', kind: 'earth', note: '山把雨藏了很久，忽然还给你。', from: ['mountain', 'rain'] },
    soil: { name: '土', kind: 'earth', note: '碎了的石，落下的叶，住着的虫。', from: ['stone', 'leaf'] },
    stone: { name: '石', kind: 'earth', note: '沉默，却记得千百年的雨。', from: ['mountain', 'fire'] },
    fire: { name: '火', kind: 'earth', note: '热与光的另一张脸。', from: ['sun', 'tree', 'wind'] },
    valley: { name: '谷', kind: 'earth', note: '两座山之间，风和水都慢下来。', from: ['mountain', 'wind'] },

    field: { name: '田', kind: 'earth', note: '人把土排成行，等天时来。', from: ['soil', 'human'] },
    tree: { name: '树', kind: 'life', note: '把雨、土、光、风，长成了自己。', from: ['rain', 'soil', 'sun'] },
    grass: { name: '草', kind: 'life', note: '低处，也有自己的一生。', from: ['rain', 'soil', 'sun'] },
    flower: { name: '花', kind: 'life', note: '不为谁开，只是时节到了。', from: ['rain', 'sun', 'soil', 'spring'] },
    leaf: { name: '叶', kind: 'life', note: '树的手掌，翻开是光，合上是脉。', from: ['tree', 'sun'] },
    seed: { name: '种子', kind: 'life', note: '一粒种子里，藏着树的一生。', from: ['flower', 'tree'] },

    fruit: { name: '果', kind: 'life', note: '花谢以后，留给世界的甜。', from: ['flower', 'rain', 'sun'] },
    bird: { name: '鸟', kind: 'life', note: '在树与风之间。', from: ['tree', 'insect', 'seed'] },
    fish: { name: '鱼', kind: 'life', note: '水里的居民。', from: ['river', 'sea', 'insect'] },
    insect: { name: '虫', kind: 'life', note: '在花与土之间，把世界缝起来。', from: ['grass', 'flower', 'soil'] },
    human: { name: '人', kind: 'life', note: '身里有土与火，也有一口气。', from: ['field', 'valley', 'sun', 'breath'] },
    breath: { name: '呼吸', kind: 'breath', note: '一进一出，人与天地的交换。', from: ['wind', 'tree'] }
  };

  window.TIANDI_V2_DATA = {
    ids: order,
    leaves: leaves,
    kinds: kinds,
    kindOrder: ['sky', 'earth', 'life', 'time', 'breath']
  };
})();
