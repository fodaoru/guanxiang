# 地球贴图来源

`tiandi-v4` 的地球本体由 WebGL 实时绘制，贴图取自 three.js 的示例资源目录：

<https://github.com/mrdoob/three.js/tree/dev/examples/textures/planets>

| 文件 | 原文件 | 用途 |
| --- | --- | --- |
| `earth_day_4096.jpg` | `earth_day_4096.jpg` | 地球陆地、海洋与冰盖 |
| `earth_clouds_1024.png` | `earth_clouds_1024.png` | 云层（用 alpha 混合） |
| `earth_lights_2048.png` | `earth_lights_2048.png` | 夜面灯火 |
| `earth_specular_2048.jpg` | `earth_specular_2048.jpg` | 海面反光遮罩 |

这些影像是 NASA 的公开地球观测影像（Blue Marble / Earth at Night 一类），经 three.js 示例目录转存；本项目仅把它们作为免费观想页面的贴图使用。 NASA 的影像使用请遵循 NASA 的公开使用指引；three.js 的代码与示例以 MIT 许可发布（<https://github.com/mrdoob/three.js/blob/dev/LICENSE>）。

`earth-fallback.jpg` 是本项目自己的 WebGL 地球在 1600×923 下的一帧裁切，用于没有 WebGL（或 `file://` 下贴图被浏览器按跨源阻止）时显示一颗静止的地球。它不来自 NASA。

本页的星、太阳、大气外晕、地表一隅（海、山、树、花、果、雨、云、气、土）则由 [`../js/life.js`](../js/life.js) 的 Canvas 2D 代码实时绘制，不依赖这些图片。
