# 缘起 · 三个互动小品

三件可以「照见」的小品：把目光停在一件寻常之物上，看它由多少因缘暂时聚成。

> **线上地址**：<https://fodaoru.github.io/guanxiang/>　·　桌 v2：<https://fodaoru.github.io/guanxiang/table-v2/>

| 版本 | 照见什么 | 怎么做的 | 入口 |
| --- | --- | --- | --- |
| **缘起 · 米粒 v1** | 一粒米：稻、种、土、水、云、雨、阳、风、农、时、你 | 原生 HTML / CSS / JS + 手绘 SVG，无依赖；按住慢慢照见 | [`rice-v1/index.html`](rice-v1/index.html) · [`rice-v1/README.md`](rice-v1/README.md) |
| **缘起 · 桌 v1** | 一张空方桌：树、土、水、云、阳、风、时、匠、器、家、你 | Phaser 4.3.0 固定机位 2D 场景 + 暖木色插画；按住慢慢照见 | [`table-v1/index.html`](table-v1/index.html) · [`table-v1/README.md`](table-v1/README.md) |
| **缘起 · 桌 v2** | 一张桌的因缘条件网：桌、树、匠、器、水、阳光、土地、父母、饭食、衣物、稻子、蔬菜、农人、星尘、古星……共 51 个条件、212 条缘 | Phaser 4.3.0；全景径向树，点击后镜头推近并点亮它依赖的条件（窄屏用局部星图）；点一个缘，继续展开它的条件 | [`table-v2/index.html`](table-v2/index.html) · [`table-v2/README.md`](table-v2/README.md) · [`条件表`](table-v2/CONDITIONS.md) |

## 打开方式

- 推荐在仓库根目录运行 `python3 -m http.server 4173`，然后访问：
  - 总入口（选择版本）：<http://127.0.0.1:4173/>
  - 米粒 v1：<http://127.0.0.1:4173/rice-v1/>
  - 桌 v1：<http://127.0.0.1:4173/table-v1/>
  - 桌 v2：<http://127.0.0.1:4173/table-v2/>
- 三个版本也都可以直接双击各自的 `index.html` 打开（无构建、无需联网）。

## 目录

```
.
├── index.html            # 三个版本的总入口
├── README.md             # 你正在看的这一页
├── rice-v1/              # 缘起 · 米粒 v1
│   ├── index.html  style.css  app.js  art.js  data.js
│   ├── README.md
│   └── screenshots/
├── table-v1/             # 缘起 · 桌 v1
│   ├── index.html  style.css
│   ├── js/               # data.js · scene.js · app.js
│   ├── assets/icons/     # 12 幅 SVG 插画
│   ├── vendor/           # Phaser 4.3.0（MIT）
│   ├── README.md
│   └── screenshots/
└── table-v2/             # 缘起 · 桌 v2
    ├── index.html  style.css
    ├── js/               # data.js · scene.js · app.js
    ├── assets/table.svg
    ├── vendor/           # Phaser 4.3.0（MIT）
    ├── CONDITIONS.md     # 51 个条件的完整条件表
    ├── README.md
    └── screenshots/
```

## 三种看法

- **米粒 v1** 轻、纯 DOM/SVG、没有任何第三方依赖。
- **桌 v1** 是一次 Phaser 的固定机位场景练习，暖光、浮尘、木牌和连线都在 Canvas 里；它把『家』和『你』也连在桌上。
- **桌 v2** 换了个问法：只列这张桌子之所以成立的条件，去掉『家』和『你』。同一因缘只有一个节点，被很多处同时需要；点击一个条件，镜头推近、它直接依赖的条件被提亮，其余退后变淡，再点则继续长出更远的一层。宽屏初始铺开 39 个节点，一般桌面 16 个，窄屏 4 个；其余由点击带出。完整条件表在 [`table-v2/CONDITIONS.md`](table-v2/CONDITIONS.md)。

三个版本共享同一种观看方式：**顺着一条缘，看进去。**
