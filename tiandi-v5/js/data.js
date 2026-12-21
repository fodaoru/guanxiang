/*
 * 观天地 · 缘起 · 天地 v5 · 群生
 * 光、水、风、土在地表聚散；缘聚则形生，缘散则形灭。
 * 这里只写“物的来缘”和几句念白，画由 scene.js 当场生成。
 */
(function () {
  'use strict';

  window.TIANDI_V5_DATA = {
    title: '观天地 · 缘起 · 天地 v5 · 群生',

    quotes: {
      epigraph: '天地感而万物化生。',
      epigraphSource: '《周易 · 咸 · 彖》',
      dependent: '此有故彼有，此生故彼生；此无故彼无，此灭故彼灭。',
      dependentSource: '《杂阿含经》'
    },

    /* 每一种缘的颜色。用于悬停时的“一物之缘”。 */
    conditions: {
      light:  { name: '光', color: '#e7c27b' },
      water:  { name: '水', color: '#86b8c7' },
      wind:   { name: '风', color: '#d5dccf' },
      soil:   { name: '土', color: '#c09a6c' },
      time:   { name: '时', color: '#b7a9c0' },
      shade:  { name: '阴', color: '#8e9fa0' },
      flower: { name: '花', color: '#e2a6a0' },
      tree:   { name: '树', color: '#93b789' },
      grass:  { name: '草', color: '#94ad7b' },
      grain:  { name: '谷', color: '#d4b577' },
      parents:{ name: '父母', color: '#dbc4a2' }
    },

    /*
     * needs：此刻系住它的缘（不是严格的生物分类，只是这一瞬的提法）。
     * note ：点住它之后浮现的一句念白。
     */
    species: {
      moss: {
        name: '苔',
        needs: ['water', 'soil', 'shade'],
        note: '水气一到，石上就有了绿；日头一烈，绿又退回石里去。'
      },
      grass: {
        name: '草',
        needs: ['light', 'water', 'soil'],
        note: '草是光、水、土一起时向上抽出的一根线；风来，它就把种子交给风。'
      },
      flower: {
        name: '花',
        needs: ['light', 'water', 'soil', 'time'],
        note: '花是缘聚得最恰好的一刻；缘一散，颜色先落，香也散了。'
      },
      tree: {
        name: '树',
        needs: ['light', 'water', 'soil', 'time'],
        note: '树借了光、水、土和许多年，站成这么大的形；时候到了，也一寸寸还给天地。'
      },
      mushroom: {
        name: '菌',
        needs: ['water', 'soil', 'shade'],
        note: '别物散下的地方，菌聚起来。它替天地，把旧形拆回新缘。'
      },
      fish: {
        name: '鱼',
        needs: ['water', 'wind', 'soil'],
        note: '水在，鱼就在；水浅一分，它便少一分。鱼游过的地方，水纹又散回无。'
      },
      butterfly: {
        name: '蝶',
        needs: ['light', 'wind', 'flower'],
        note: '花开了，蝶来；风一变，花谢了，蝶也留不住。'
      },
      bird: {
        name: '鸟',
        needs: ['wind', 'light', 'tree'],
        note: '鸟借风飞，借树歇；树枯了，天再宽，也不是它的归处。'
      },
      deer: {
        name: '鹿',
        needs: ['light', 'water', 'grass'],
        note: '鹿吃草，把草的形续成自己的形；它走后，又成草、成树、成尘。'
      },
      human: {
        name: '人',
        needs: ['light', 'water', 'soil', 'grain', 'parents', 'time'],
        note: '人也一样：光、水、土、谷、父母、时。聚起来成了一个人；散了，还回天地。'
      }
    },

    defaultNote: {
      label: '群生',
      text: '缘聚则生，缘散则灭。轻点一物，看它此刻的缘。'
    },

    reducedNote: '动效已减：画面静住；可按「移一息」逐次看它聚散。'
  };
})();
