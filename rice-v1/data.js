/*
 * 《照见一粒米》 · 因缘谱
 * ------------------------------------------------------------
 * 十二个存在，三十一条缘。
 * 每一条"缘"都是双向的：从任何一个存在出发，都可以沿着缘走到任何别处。
 * links 里的 rel，是"从当前这一方看过去"的一句话。
 */
(function () {
  'use strict';

  const order = [
    'rice', 'stalk', 'seed', 'soil', 'water', 'cloud',
    'rain', 'sun', 'wind', 'farmer', 'time', 'you'
  ];

  const nodes = {
    rice: {
      char: '米',
      line: '一粒米，躺在你的掌心。它在这里，却不止因为它自己。',
      insight: '它不是自己在这里的。是很多很多的缘，暂时聚成了这一粒。',
      links: [
        { to: 'stalk', rel: '结出它' },
        { to: 'water', rel: '养过它' },
        { to: 'farmer', rel: '种下它' },
        { to: 'sun', rel: '晒熟它' },
        { to: 'wind', rel: '吹过它' },
        { to: 'you', rel: '正看它' }
      ]
    },

    stalk: {
      char: '稻',
      line: '一株稻，要站过一百多个日夜，才肯低下头来。',
      insight: '阳光、雨、土、风、一双手——它们一起，把它举成了穗。',
      links: [
        { to: 'rice', rel: '它结的果' },
        { to: 'seed', rel: '从种来' },
        { to: 'soil', rel: '扎根其中' },
        { to: 'water', rel: '喝饱了水' },
        { to: 'sun', rel: '照它抽穗' },
        { to: 'farmer', rel: '被手插下' }
      ]
    },

    seed: {
      char: '种',
      line: '今年的稻，是去年的稻留下的一粒。',
      insight: '一粒米里，藏着上一季，也藏着下一季。',
      links: [
        { to: 'stalk', rel: '上一季的稻' },
        { to: 'soil', rel: '在土里醒' },
        { to: 'time', rel: '睡过冬天' },
        { to: 'farmer', rel: '被留下' }
      ]
    },

    soil: {
      char: '土',
      line: '土不是本来就有的。是石头碎成沙，是落叶与稻秆烂了又烂，才攒成的。',
      insight: '每一寸土，都是时间攒出来的。',
      links: [
        { to: 'stalk', rel: '稻秆归田' },
        { to: 'seed', rel: '种子发芽' },
        { to: 'water', rel: '渗进土里' },
        { to: 'rain', rel: '雨落下来' },
        { to: 'time', rel: '攒了很多秋' },
        { to: 'wind', rel: '风带尘土' }
      ]
    },

    water: {
      char: '水',
      line: '这一滴水，曾经是云；落下来，住进稻的根，也住进你的身体。',
      insight: '没有哪一滴水，只做过一滴水。',
      links: [
        { to: 'rice', rel: '也在米里' },
        { to: 'stalk', rel: '养着稻' },
        { to: 'soil', rel: '渗进土里' },
        { to: 'cloud', rel: '从云里来' },
        { to: 'rain', rel: '落成雨' },
        { to: 'you', rel: '你也是水' }
      ]
    },

    cloud: {
      char: '云',
      line: '云不是别的东西，是天上的水。',
      insight: '在天上，它还是水。',
      links: [
        { to: 'water', rel: '水升上来' },
        { to: 'rain', rel: '落成雨' },
        { to: 'sun', rel: '太阳晒起' },
        { to: 'wind', rel: '被风搬走' }
      ]
    },

    rain: {
      char: '雨',
      line: '雨落下来，并不是从天上掉下来的。它本来就是地上的水。',
      insight: '落下来的，有一天还会再上去。',
      links: [
        { to: 'water', rel: '回到大地' },
        { to: 'soil', rel: '落进土里' },
        { to: 'cloud', rel: '从云里落' },
        { to: 'wind', rel: '被风送来' }
      ]
    },

    sun: {
      char: '阳',
      line: '太阳是一团烧了很久的火。它的光走到这里要八分钟；稻要用一百多天，把这光变成米。',
      insight: '你身上的暖，田里的绿，天上的云，都是同一团火。',
      links: [
        { to: 'rice', rel: '晒熟米' },
        { to: 'stalk', rel: '照它抽穗' },
        { to: 'cloud', rel: '晒起云' },
        { to: 'wind', rel: '造出风' },
        { to: 'time', rel: '分出昼夜' },
        { to: 'you', rel: '暖着你' }
      ]
    },

    wind: {
      char: '风',
      line: '风没有形状。太阳晒热了这里，没晒热那里，空气一走，它就来了。',
      insight: '风走过的地方，都留下一点它自己。',
      links: [
        { to: 'rice', rel: '吹过稻田' },
        { to: 'soil', rel: '带来尘土' },
        { to: 'cloud', rel: '推着云走' },
        { to: 'rain', rel: '送雨到田' },
        { to: 'sun', rel: '因它而起' },
        { to: 'you', rel: '你每口气' }
      ]
    },

    farmer: {
      char: '农',
      line: '这粒米经过一双手：插秧、薅草、灌水、收割、晒谷……',
      insight: '他把一季的力气，放进了你的碗里。',
      links: [
        { to: 'rice', rel: '他靠米活' },
        { to: 'stalk', rel: '他插下秧' },
        { to: 'seed', rel: '他留下种' },
        { to: 'time', rel: '跟着节气' },
        { to: 'you', rel: '喂大了你' }
      ]
    },

    time: {
      char: '时',
      line: '稻要一百多天。时间不说话，它只是让该熟的，慢慢熟。',
      insight: '此刻这一粒米里，有一百多天的日日夜夜。',
      links: [
        { to: 'seed', rel: '等它醒来' },
        { to: 'soil', rel: '攒了很久' },
        { to: 'sun', rel: '日出日落' },
        { to: 'farmer', rel: '农人跟它' }
      ]
    },

    you: {
      char: '你',
      line: '你在看它。你的身体、你的气力、你坐在这里的这一刻，也由它来。',
      insight: '看米的人，也在米里。',
      links: [
        { to: 'rice', rel: '它养着你' },
        { to: 'farmer', rel: '吃他种的米' },
        { to: 'water', rel: '七成是水' },
        { to: 'wind', rel: '每口气' },
        { to: 'sun', rel: '身上的暖' }
      ]
    }
  };

  /* 每个存在的一声音：五声音阶，散在三个八度里。 */
  const tones = {
    rice: 261.63,   // C4
    stalk: 293.66,  // D4
    seed: 329.63,   // E4
    soil: 392.0,    // G4
    water: 440.0,   // A4
    cloud: 523.25,  // C5
    rain: 587.33,   // D5
    sun: 659.25,    // E5
    wind: 783.99,   // G5
    farmer: 880.0,  // A5
    time: 1046.5,   // C6
    you: 1174.66    // D6
  };

  window.RICE_DATA = { order, nodes, tones, start: 'rice' };
})();
