/*
 * 天地 v4 · 生生
 * 一颗地球，一颗太阳；地表一隅，水、云、雨、木、花、果、土，循环相化。
 */
(function () {
  'use strict';

  const stages = [
    {
      key: 'vapor', at: 0,
      numeral: '一', name: '蒸',
      line: '日蒸海水，水化为汽。',
      pair: '水 → 气'
    },
    {
      key: 'cloud', at: 0.1667,
      numeral: '二', name: '云',
      line: '汽升为云，云聚而重。',
      pair: '气 → 云'
    },
    {
      key: 'rain', at: 0.3333,
      numeral: '三', name: '雨',
      line: '雨落为水，润土归海。',
      pair: '云 → 雨'
    },
    {
      key: 'grow', at: 0.5,
      numeral: '四', name: '生',
      line: '水入土中，芽成草木。',
      pair: '雨 → 木'
    },
    {
      key: 'bloom', at: 0.6667,
      numeral: '五', name: '化',
      line: '木开花果，鸟虫来食。',
      pair: '木 → 花 → 果'
    },
    {
      key: 'return', at: 0.8333,
      numeral: '六', name: '归',
      line: '叶落果熟，形化为土。',
      pair: '果 → 土 → 水'
    }
  ];

  window.TIANDI_V4_DATA = {
    cycleMs: 48000,
    stages: stages,
    epigraph: '天地絪缊，万物化醇。',
    epigraphSmall: '天地之大德曰生',
    introQuote: ['天地絪缊，万物化醇。', '天地之大德曰生。'],
    description: '一颗地球，一颗太阳。日光照，地气升；在地表一隅，水化为汽，汽聚为云，云落为雨，雨润土而生草木；木开花果，果落叶枯，又复归为土。',
    stageAt: function (key) {
      for (let i = 0; i < stages.length; i++) if (stages[i].key === key) return stages[i].at;
      return 0;
    }
  };
})();
