/*
 * 观天地 · 缘起 · 天地 v6 · 沸
 * 天地是一锅正开的水。地球是其中一颗烧透的墨色水珠。
 * 万物从表面鼓起，像泡；泡破，水珠落回，汽升上天。
 */
(function () {
  'use strict';

  window.TIANDI_V6_DATA = {
    title: '观天地 · 缘起 · 天地 v6 · 沸',

    quotes: {
      main: '万物并作，吾以观复。',
      source: '《道德经 · 第十六章》',
      next: '夫物芸芸，各复归其根。'
    },

    defaultNote: {
      label: '天地 v6 · 沸',
      text: '生是鼓起，灭是落回。轻点水面，鼓一息。'
    },

    reducedNote: '动效已减：这一锅静住；按「移一息」逐次看它鼓起、破开、落回。',

    /*
     * size 是满泡时相对地球半径的大小。
     * weight 是这口锅里出现这种泡的倾向。
     * 它们不是十种固定的角色，只是沸腾时偶尔鼓成的十个形。
     */
    species: {
      moss:     { name: '苔', weight: 0.8, size: 0.09 },
      grass:    { name: '草', weight: 1.2, size: 0.10 },
      flower:   { name: '花', weight: 1.25, size: 0.13 },
      tree:     { name: '树', weight: 0.9, size: 0.235 },
      mushroom: { name: '菌', weight: 0.9, size: 0.105 },
      fish:     { name: '鱼', weight: 1.0, size: 0.13 },
      butterfly:{ name: '蝶', weight: 1.15, size: 0.11 },
      bird:     { name: '鸟', weight: 1.05, size: 0.155 },
      deer:     { name: '鹿', weight: 0.7, size: 0.18 },
      human:    { name: '人', weight: 0.45, size: 0.13 }
    },

    /* 开场先把十种形各露一面；其余的水泡随机。 */
    firstOrder: ['tree', 'flower', 'bird', 'fish', 'human', 'deer', 'butterfly', 'mushroom', 'grass', 'moss']
  };
})();
