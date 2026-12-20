/*
 * 《照见一张桌》 · 缘起 · 桌 v2
 * ------------------------------------------------------------
 * 只列「这张桌子之所以成为这张桌子」的依赖条件。
 * 每个节点的 deps = 它直接依赖的条件（从果指向因）。
 * 同名条件只有一个节点；它可以同时是很多节点的条件（网状）。
 *
 * 这个表还在继续长：点击一个节点，会把它的条件「长」出来。
 */
(function () {
  'use strict';

  const nodes = {
    /* —— 离桌最近 —— */
    table: { name: '桌', deps: ['tree', 'artisan', 'tools'] },

    tree: { name: '树', deps: ['land', 'water', 'sunlight', 'wind', 'time', 'seedling'] },
    artisan: { name: '匠', deps: ['parents', 'food', 'clothes', 'master', 'time'] },
    tools: { name: '器', deps: ['iron', 'fire', 'tree', 'artisan'] },

    /* —— 第二圈：自然、人身、手边之物 —— */
    land: { name: '土地', deps: ['rock', 'leaves', 'fungi', 'worm', 'water', 'wind', 'time'] },
    water: { name: '水', deps: ['cloud', 'rain', 'sunlight', 'wind'] },
    sunlight: { name: '阳光', deps: ['sun'] },
    wind: { name: '风', deps: ['air', 'land', 'sunlight'] },
    time: { name: '时间', deps: ['daynight', 'seasons'] },
    seedling: { name: '树苗', deps: ['seed', 'land', 'water', 'sunlight', 'time'] },

    parents: { name: '父母', deps: ['grandparents', 'food', 'clothes', 'water', 'land', 'time'] },
    food: { name: '饭食', deps: ['rice', 'veg', 'water', 'fire', 'salt', 'bowl'] },
    clothes: { name: '衣物', deps: ['fiber', 'weaver', 'water', 'land', 'sunlight'] },
    master: { name: '师父', deps: ['grandmaster', 'food', 'clothes', 'time', 'tools'] },

    iron: { name: '铁', deps: ['ore', 'fire', 'miner'] },
    fire: { name: '火', deps: ['firewood', 'air', 'tinder'] },

    /* —— 第三圈：万物各自的来处 —— */
    rock: { name: '岩石', deps: ['earthHeat', 'time', 'wind', 'water'] },
    leaves: { name: '落叶', deps: ['tree', 'wind', 'time'] },
    fungi: { name: '菌', deps: ['leaves', 'water', 'land', 'time'] },
    worm: { name: '蚯蚓', deps: ['land', 'water', 'leaves', 'time'] },

    cloud: { name: '云', deps: ['water', 'sunlight', 'wind'] },
    rain: { name: '雨', deps: ['cloud', 'wind', 'land'] },
    sun: { name: '太阳', deps: ['stardust'] },
    air: { name: '空气', deps: ['tree', 'water', 'wind'] },
    daynight: { name: '昼夜', deps: ['earth', 'sun'] },
    seasons: { name: '四季', deps: ['earth', 'sun', 'time'] },

    seed: { name: '种子', deps: ['water', 'sunlight', 'land', 'time'] },
    grandparents: { name: '祖父母', deps: ['ancestors', 'food', 'clothes', 'water', 'land', 'time'] },

    rice: { name: '稻子', deps: ['water', 'sunlight', 'land', 'seed', 'farmer', 'time'] },
    veg: { name: '蔬菜', deps: ['water', 'sunlight', 'land', 'seed', 'farmer', 'fertilizer', 'time'] },
    salt: { name: '盐', deps: ['sea', 'sunlight', 'wind', 'saltworker', 'time'] },
    bowl: { name: '碗', deps: ['land', 'water', 'fire', 'potter', 'time'] },
    fiber: { name: '棉麻', deps: ['land', 'water', 'sunlight', 'farmer', 'seed', 'time'] },
    weaver: { name: '织工', deps: ['loom', 'parents', 'food', 'clothes', 'time'] },

    grandmaster: { name: '师祖', deps: ['food', 'clothes', 'time', 'tools'] },
    ore: { name: '矿石', deps: ['earthHeat', 'time', 'water'] },
    miner: { name: '矿工', deps: ['parents', 'food', 'clothes', 'time', 'tools', 'water'] },
    firewood: { name: '柴', deps: ['tree', 'wind', 'time', 'tools'] },
    tinder: { name: '火种', deps: ['sunlight', 'firewood', 'air'] },

    /* —— 第四、五圈：再往后退一步 —— */
    earthHeat: { name: '地热', deps: ['earth', 'time'] },
    stardust: { name: '星尘', deps: ['star', 'time'] },
    earth: { name: '地球', deps: ['stardust', 'sunlight', 'time'] },
    ancestors: { name: '先人', deps: ['food', 'clothes', 'water', 'land', 'time'] },
    farmer: { name: '农人', deps: ['parents', 'food', 'clothes', 'tools', 'time', 'land', 'water', 'farmTools'] },
    fertilizer: { name: '肥料', deps: ['leaves', 'water', 'fungi', 'worm', 'time'] },
    sea: { name: '海', deps: ['water', 'sunlight', 'wind', 'time'] },
    saltworker: { name: '盐工', deps: ['parents', 'food', 'clothes', 'time', 'tools'] },
    potter: { name: '陶工', deps: ['parents', 'food', 'clothes', 'time', 'fire', 'tools', 'land', 'water'] },
    loom: { name: '织机', deps: ['tree', 'tools', 'time'] },

    star: { name: '古星', deps: ['stardust', 'time'] },
    farmTools: { name: '农具', deps: ['iron', 'tree', 'fire'] }
  };

  window.TABLE_V2_DATA = {
    start: 'table',
    nodes: nodes
  };
})();
