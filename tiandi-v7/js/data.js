/*
 * 观天地 · 缘起 · 天地 v7 · 生生
 * ------------------------------------------------------------
 * 只取大地的三分之一个圆（120°）。天在上，日在上头；土在下。
 * 物从弧线上生起，散回土里；有时，就在原处，收成另一物。
 *
 * w / h 是满地时相对单位 U 的宽高；grow / hold 是秒；
 * next 是它最容易化成的另一种物（不是规定，只是倾向上的一种缘）。
 */
(function () {
  'use strict';

  window.TIANDI_V7_DATA = {
    title: '观天地 · 缘起 · 天地 v7 · 生生',

    quotes: {
      main: '生生之谓易',
      source: '《周易 · 系辞上》'
    },

    defaultNote: {
      label: '天地 v7 · 生生',
      text: '土里生，光里长；散了，或化成另一物。点地，生一息。'
    },

    reducedNote: '动效已减：这一息停住了；按「移一息」看它生、散、化。',

    order: [
      'tree', 'grass', 'flower', 'deer', 'bird', 'mushroom', 'fern', 'rabbit',
      'butterfly', 'crane', 'fish', 'human', 'bamboo', 'fox', 'frog', 'snake',
      'turtle', 'vine', 'lotus', 'firefly', 'moss'
    ],

    species: {
      moss: {
        name: '苔', group: 'plant', w: 0.7, h: 0.34, weight: 0.9,
        grow: [0.6, 1.1], hold: [2.4, 6.0], sway: 0.5,
        next: ['fern', 'grass', 'mushroom']
      },
      grass: {
        name: '草', group: 'plant', w: 0.72, h: 0.72, weight: 1.2,
        grow: [0.5, 1.1], hold: [2.6, 6.5], sway: 1,
        next: ['flower', 'rabbit', 'fern']
      },
      fern: {
        name: '蕨', group: 'plant', w: 1.15, h: 0.85, weight: 0.95,
        grow: [0.8, 1.5], hold: [3.0, 7.0], sway: 0.8,
        next: ['snake', 'vine', 'grass']
      },
      bamboo: {
        name: '竹', group: 'plant', w: 1.0, h: 1.75, weight: 0.7,
        grow: [1.2, 2.3], hold: [4.0, 9.0], sway: 0.7,
        next: ['human', 'crane', 'vine']
      },
      flower: {
        name: '花', group: 'plant', w: 0.68, h: 0.8, weight: 1.25,
        grow: [0.5, 1.1], hold: [2.5, 6.0], sway: 1,
        next: ['butterfly', 'firefly', 'tree']
      },
      tree: {
        name: '树', group: 'plant', w: 1.45, h: 1.95, weight: 0.8,
        grow: [1.5, 2.8], hold: [4.5, 10.0], sway: 0.6,
        next: ['deer', 'bird', 'fern']
      },
      mushroom: {
        name: '菌', group: 'plant', w: 0.78, h: 0.6, weight: 1.0,
        grow: [0.6, 1.2], hold: [2.8, 6.5], sway: 0.5,
        next: ['moss', 'turtle', 'firefly']
      },
      vine: {
        name: '藤', group: 'plant', w: 1.15, h: 0.8, weight: 0.85,
        grow: [0.8, 1.6], hold: [3.5, 7.5], sway: 0.8,
        next: ['snake', 'bamboo', 'butterfly']
      },
      lotus: {
        name: '莲', group: 'water', w: 0.85, h: 0.95, weight: 0.75,
        grow: [0.9, 1.7], hold: [3.5, 7.5], sway: 0.8,
        next: ['fish', 'frog', 'crane']
      },
      firefly: {
        name: '萤', group: 'small', w: 0.8, h: 0.85, weight: 0.7,
        grow: [0.6, 1.3], hold: [2.5, 6.0], sway: 0.8,
        next: ['flower', 'butterfly', 'moss']
      },
      butterfly: {
        name: '蝶', group: 'small', w: 0.6, h: 0.62, weight: 1.05,
        grow: [0.6, 1.2], hold: [2.2, 5.5], sway: 0.7,
        next: ['flower', 'bird', 'firefly']
      },
      bird: {
        name: '鸟', group: 'animal', w: 0.8, h: 0.8, weight: 0.9,
        grow: [0.9, 1.6], hold: [3.2, 7.5], sway: 0.3,
        next: ['tree', 'butterfly', 'crane']
      },
      crane: {
        name: '鹤', group: 'bird', w: 0.8, h: 1.65, weight: 0.7,
        grow: [1.2, 2.1], hold: [4.0, 8.5], sway: 0.4,
        next: ['lotus', 'fish', 'human']
      },
      fish: {
        name: '鱼', group: 'water', w: 0.8, h: 0.6, weight: 0.75,
        grow: [0.7, 1.4], hold: [2.8, 6.5], sway: 0.1,
        next: ['lotus', 'crane', 'frog']
      },
      frog: {
        name: '蛙', group: 'water', w: 0.8, h: 0.45, weight: 0.85,
        grow: [0.6, 1.2], hold: [3.0, 7.0], sway: 0.3,
        next: ['lotus', 'snake', 'grass']
      },
      snake: {
        name: '蛇', group: 'animal', w: 0.95, h: 0.55, weight: 0.8,
        grow: [0.8, 1.5], hold: [3.0, 7.0], sway: 0.4,
        next: ['fern', 'vine', 'fox']
      },
      turtle: {
        name: '龟', group: 'animal', w: 0.8, h: 0.48, weight: 0.7,
        grow: [0.8, 1.5], hold: [3.5, 8.0], sway: 0.2,
        next: ['moss', 'rabbit', 'deer']
      },
      rabbit: {
        name: '兔', group: 'animal', w: 0.6, h: 0.72, weight: 0.9,
        grow: [0.7, 1.3], hold: [2.6, 6.5], sway: 0.4,
        next: ['fox', 'grass', 'deer']
      },
      deer: {
        name: '鹿', group: 'animal', w: 1.0, h: 1.45, weight: 0.8,
        grow: [1.1, 2.0], hold: [4.0, 8.5], sway: 0.3,
        next: ['tree', 'fox', 'human']
      },
      fox: {
        name: '狐', group: 'animal', w: 1.05, h: 0.8, weight: 0.65,
        grow: [0.8, 1.5], hold: [3.2, 7.5], sway: 0.4,
        next: ['rabbit', 'deer', 'human']
      },
      human: {
        name: '人', group: 'human', w: 0.8, h: 1.5, weight: 0.42,
        grow: [1.2, 2.2], hold: [4.5, 9.0], sway: 0.2,
        next: ['tree', 'crane', 'fox']
      }
    }
  };
})();
