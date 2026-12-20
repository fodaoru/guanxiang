/*
 * 《观天地》 · 缘起 · 天地 v3 · 一息
 * 天地不画出来。它是一口空着的风箱，是聚散本身。
 *
 * 一次只聚一物。它的「众缘」在四周同时亮起、同时散尽。
 */
(function () {
  'use strict';

  const beings = {
    sun: { name: '日', color: '#f2cc7d' },
    rain: { name: '雨', color: '#8fb7c8' },
    soil: { name: '土', color: '#b48d60' },
    spring: { name: '春', color: '#b9a4d2' },
    flower: { name: '花', color: '#dfb0aa' },
    fruit: { name: '果', color: '#d4a16c' },
    seed: { name: '种子', color: '#d3be91' },
    self: { name: '我', color: '#e8d9b9' }
  };

  /* 一息四物：花 → 果 → 种子 → 我。然后回到虚。 */
  const mainOrder = ['flower', 'fruit', 'seed', 'self'];

  const forms = {
    flower: { id: 'flower', name: '花', sources: ['sun', 'rain', 'soil', 'spring'] },
    fruit: { id: 'fruit', name: '果', sources: ['flower', 'rain', 'sun'] },
    seed: { id: 'seed', name: '种子', sources: ['fruit', 'rain', 'soil'] },
    self: { id: 'self', name: '我', sources: ['sun', 'rain', 'soil', 'spring'] }
  };

  const quotes = {
    void: ['天地之间，其犹橐龠乎？', '虚而不屈，动而愈出。'],
    gather: ['万物有乎生而未见其根，', '有乎出而未见其门。'],
    dependent: ['万物都是依他而起。'],
    form: ['天地者，万物之父母也。', '合则成体，散则成始。'],
    release: ['此生故彼生，此灭故彼灭。'],
    self: ['身非吾有，是天地之委形也；', '生非汝有，是天地之委和也；', '性命非汝有，是天地之委顺也。'],
    final: ['天地与我并生，而万物与我为一。']
  };

  window.TIANDI_V3_DATA = {
    beings: beings,
    mainOrder: mainOrder,
    forms: forms,
    quotes: quotes
  };
})();
