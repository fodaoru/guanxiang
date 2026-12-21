/*
 * 观人 · 缘起 · 人 v1 · 天地之子
 * 一个人的缘起链：天地 → 日月 → 风雨 → 水土 → 五谷 → 父母 → 人
 * 一老一小，两条链，同一个天地。
 */
(function () {
  'use strict';

  window.HUMAN_V1_DATA = {
    chain: [
      {
        id: 'root', label: '天地', sub: '万物之父母',
        note: '天地者，万物之父母也。'
      },
      {
        id: 'sunmoon', label: '日月', sub: '光 · 时',
        note: '日给光与暖，月记时。光落进叶里，暖留在水里。'
      },
      {
        id: 'windrain', label: '风雨', sub: '气 · 水',
        note: '风是天的呼吸，雨是云还给大地的水。'
      },
      {
        id: 'waterearth', label: '水土', sub: '山 · 河',
        note: '土石与流水，进了根，也进了血。骨中有石，血里有河。'
      },
      {
        id: 'grain', label: '五谷', sub: '一饭一蔬',
        note: '稻、麦、黍、稷、菽，把日月风雨土写成可以吃的东西。'
      },
      {
        id: 'parents', label: '父母', sub: '生我 · 养我',
        note: '父母吃着五谷，呼吸着风；他们的父母，也这样来。'
      }
    ],

    defaultNote: {
      label: '天地之子',
      text: '一老，一小；往上追，是同一个天地。两个人，都是天地的儿子。'
    },

    traceOrder: [5, 4, 3, 2, 1, 0],

    quotes: {
      epigraph: '乾，天也，故称乎父；坤，地也，故称乎母。',
      epigraphSource: '《周易 · 说卦》',
      intro: ['乾，天也，故称乎父；', '坤，地也，故称乎母。']
    }
  };
})();
