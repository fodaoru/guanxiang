/*
 * 《照见一张桌》 · 因缘谱
 * ------------------------------------------------------------
 * 十二个存在，三十三条缘。
 * links 里的 rel，是"从当前这一方看过去"的一句话；每一条缘都是双向的。
 */
(function () {
  'use strict';

  const order = [
    'table', 'tree', 'soil', 'water', 'cloud', 'sun',
    'wind', 'time', 'artisan', 'tools', 'home', 'you'
  ];

  const nodes = {
    table: {
      char: '桌',
      line: '一张方桌，四条腿，站在晨光里。桌面上什么也没有。',
      insight: '少哪一样，这张桌子都不在。',
      links: [
        { to: 'tree', rel: '曾是一棵树' },
        { to: 'artisan', rel: '被一双手做成' },
        { to: 'tools', rel: '被工具修出' },
        { to: 'time', rel: '被岁月用旧' },
        { to: 'home', rel: '在这个家里' },
        { to: 'you', rel: '正等你坐下' }
      ]
    },

    tree: {
      char: '树',
      line: '桌面上的木纹，是它一年一年长出来的。它曾经站在风里，比这张桌子高得多。',
      insight: '它倒下了，却以另一种样子，继续站着。',
      links: [
        { to: 'table', rel: '成了这张桌' },
        { to: 'soil', rel: '根扎在土里' },
        { to: 'water', rel: '喝过雨水' },
        { to: 'sun', rel: '晒过太阳' },
        { to: 'wind', rel: '在风里长大' },
        { to: 'time', rel: '一年一圈年轮' }
      ]
    },

    soil: {
      char: '土',
      line: '树根下的土，是石头风化了很久，落叶和雨水一层层攒出来的。',
      insight: '没有哪一寸土，是突然就有的。',
      links: [
        { to: 'tree', rel: '托着树根' },
        { to: 'water', rel: '渗进土里' },
        { to: 'wind', rel: '风化成土' },
        { to: 'time', rel: '攒了很久' }
      ]
    },

    water: {
      char: '水',
      line: '树喝过的水，曾经是云；落进土里，顺着根，一直走到每一圈年轮里。',
      insight: '没有哪一滴水，只做过一滴水。',
      links: [
        { to: 'tree', rel: '顺着根上去' },
        { to: 'soil', rel: '渗进土里' },
        { to: 'cloud', rel: '从云里来' },
        { to: 'sun', rel: '被太阳晒起' },
        { to: 'wind', rel: '风送它来' },
        { to: 'you', rel: '你也是水' }
      ]
    },

    cloud: {
      char: '云',
      line: '云是天上的水。它把远方江河的水，带到了这片山上。',
      insight: '落下来的那一天，这棵树又多了一圈年轮。',
      links: [
        { to: 'water', rel: '水升上去' },
        { to: 'sun', rel: '太阳晒起' },
        { to: 'wind', rel: '被风搬走' },
        { to: 'you', rel: '你呼出的气' }
      ]
    },

    sun: {
      char: '阳',
      line: '太阳把光按在山上。树把光变成木头，一年一年，存进年轮里。',
      insight: '你身上的暖，桌上的光，都是同一团火。',
      links: [
        { to: 'tree', rel: '照它长大' },
        { to: 'water', rel: '把水晒成云' },
        { to: 'cloud', rel: '晒起云' },
        { to: 'wind', rel: '造出风' },
        { to: 'time', rel: '日出日落' },
        { to: 'you', rel: '暖着你' }
      ]
    },

    wind: {
      char: '风',
      line: '风穿过林子，把云推过来，把种子带走。它自己没有形状。',
      insight: '树站了几十年，它就吹了几十年。',
      links: [
        { to: 'tree', rel: '吹过枝叶' },
        { to: 'soil', rel: '带来尘土' },
        { to: 'water', rel: '推着云雨' },
        { to: 'cloud', rel: '推着云走' },
        { to: 'sun', rel: '因它而起' },
        { to: 'you', rel: '你每口气' }
      ]
    },

    time: {
      char: '时',
      line: '树长了几十年，桌子用了很多年。时间不说话，只让年轮和划痕一圈一圈长出来。',
      insight: '这张桌子，是几十年的光阴叠成的。',
      links: [
        { to: 'table', rel: '把桌用旧' },
        { to: 'tree', rel: '一年一圈' },
        { to: 'soil', rel: '攒了很久' },
        { to: 'sun', rel: '日出日落' },
        { to: 'artisan', rel: '学了半辈子' },
        { to: 'tools', rel: '传了几代' }
      ]
    },

    artisan: {
      char: '匠',
      line: '他选木、开料、刨平、凿榫、打磨。木头的脾气，他用手就摸得出来。',
      insight: '他把自己的一截生涯，安进了这张桌子的四条腿里。',
      links: [
        { to: 'table', rel: '把它做成' },
        { to: 'tools', rel: '握在手里' },
        { to: 'time', rel: '学了半辈子' },
        { to: 'home', rel: '为这个家' }
      ]
    },

    tools: {
      char: '器',
      line: '锯、刨、凿、墨斗、曲尺……每一样，都是手和木头之间的一座桥。',
      insight: '工具不会做桌子。可手没有工具，也做不成。',
      links: [
        { to: 'table', rel: '修出模样' },
        { to: 'artisan', rel: '握在手中' },
        { to: 'time', rel: '传了几代' }
      ]
    },

    home: {
      char: '家',
      line: '它被搬进这个家，放在每天吃饭的地方。桌沿被胳膊磨圆了，面上还留着一道旧划痕。',
      insight: '桌子不说话，可一家人的日子，都在它上面。',
      links: [
        { to: 'table', rel: '这里的饭桌' },
        { to: 'artisan', rel: '匠人做的' },
        { to: 'you', rel: '你在这吃饭' }
      ]
    },

    you: {
      char: '你',
      line: '你每天都坐在这张桌边。它的高度，是照着你坐下时的膝盖和手肘做的。',
      insight: '你坐下，它才真正成了饭桌。',
      links: [
        { to: 'table', rel: '每天坐下' },
        { to: 'water', rel: '你也是水' },
        { to: 'cloud', rel: '你的呼吸' },
        { to: 'sun', rel: '身上的暖' },
        { to: 'wind', rel: '你每口气' },
        { to: 'home', rel: '在这里吃饭' }
      ]
    }
  };

  /* 每个存在的一声音：G 宫五声，散在几个八度里。 */
  const tones = {
    table: 196.0,    // G3
    tree: 220.0,     // A3
    soil: 246.94,    // B3
    water: 293.66,   // D4
    cloud: 329.63,   // E4
    sun: 392.0,      // G4
    wind: 440.0,     // A4
    time: 493.88,    // B4
    artisan: 587.33, // D5
    tools: 659.25,   // E5
    home: 783.99,    // G5
    you: 880.0       // A5
  };

  window.TABLE_DATA = { order, nodes, tones, start: 'table' };
})();
