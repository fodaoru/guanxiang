/*
 * 《照见一粒米》 · 水墨小图
 * 十二幅线描，共用一套"墨线 + 淡赭"的画法。
 */
(function () {
  'use strict';

  const icons = {};

  /* —— 米 —— */
  icons.rice = `
    <g transform="rotate(-24 100 100)">
      <path class="ink warm" d="M100 24 C127 47 141 82 136 117 C131 148 116 169 100 181 C84 169 69 148 64 117 C59 82 73 47 100 24 Z"/>
      <path class="ink hair" d="M99 48 C96 78 103 116 100 152"/>
      <path class="ink thin" d="M85 148 C93 139 104 138 113 147 C105 144 94 144 85 148 Z"/>
      <circle class="dot soft" cx="116" cy="92" r="2.2"/>
    </g>`;

  /* —— 稻 —— */
  icons.stalk = `
    <path class="ink hair" d="M20 178 C44 171 68 182 95 176 C120 170 148 182 180 172"/>
    <path class="ink" d="M68 175 C76 142 86 112 100 84 C112 60 130 43 150 38"/>
    <path class="ink thin" d="M150 38 C170 42 185 58 184 80 C183 98 174 111 159 117"/>
    <g class="ink warm" stroke-width="2.8">
      <ellipse cx="155" cy="43" rx="4.7" ry="8.2" transform="rotate(22 155 43)"/>
      <ellipse cx="166" cy="50" rx="4.7" ry="8.2" transform="rotate(42 166 50)"/>
      <ellipse cx="176" cy="60" rx="4.7" ry="8.2" transform="rotate(62 176 60)"/>
      <ellipse cx="183" cy="73" rx="4.7" ry="8.2" transform="rotate(78 183 73)"/>
      <ellipse cx="184" cy="88" rx="4.7" ry="8.2" transform="rotate(92 184 88)"/>
      <ellipse cx="179" cy="102" rx="4.7" ry="8.2" transform="rotate(112 179 102)"/>
      <ellipse cx="168" cy="113" rx="4.7" ry="8.2" transform="rotate(128 168 113)"/>
    </g>
    <path class="ink thin" d="M148 39 C136 50 124 54 110 56"/>
    <g class="ink warm" stroke-width="2.4">
      <ellipse cx="109" cy="63" rx="4" ry="7" transform="rotate(-18 109 63)"/>
      <ellipse cx="118" cy="68" rx="4" ry="7" transform="rotate(-8 118 68)"/>
    </g>
    <path class="ink warm" d="M92 130 C70 121 50 102 40 76 C62 82 84 99 96 119 Z"/>
    <path class="ink hair" d="M53 90 C66 99 81 111 92 127"/>
    <path class="ink warm" d="M108 102 C124 86 143 75 164 71 C151 92 131 105 110 109 Z"/>
    <path class="ink hair" d="M121 97 C134 87 148 80 157 77"/>
    <path class="ink warm" d="M82 152 C66 144 52 130 46 112 C64 122 80 134 88 148 Z"/>
  `;

  /* —— 种 —— */
  icons.seed = `
    <path class="ink hair" d="M26 158 C52 153 76 160 100 157 C126 153 152 160 176 156"/>
    <path class="ink" d="M100 128 C99 112 99 98 102 84"/>
    <path class="ink warm" d="M102 116 C88 110 78 98 76 82 C92 88 102 100 102 116 Z"/>
    <path class="ink warm" d="M103 106 C116 94 132 90 148 92 C140 105 124 113 103 110 Z"/>
    <g transform="rotate(-18 100 153)">
      <path class="ink warm" d="M100 124 C116 137 124 150 121 162 C119 174 110 182 100 185 C90 182 81 174 79 162 C76 150 84 137 100 124 Z"/>
      <path class="ink hair" d="M100 143 C98 154 100 168 100 176"/>
    </g>
    <path class="ink thin" d="M100 167 C96 177 89 184 81 189"/>
    <path class="ink thin" d="M102 167 C105 178 112 185 121 189"/>
    <circle class="dot soft" cx="63" cy="96" r="2.4"/>
    <circle class="dot soft" cx="152" cy="132" r="2"/>
  `;

  /* —— 土 —— */
  icons.soil = `
    <path class="ink warm" d="M22 164 C28 134 54 112 100 108 C140 105 172 128 178 164 Z"/>
    <path class="ink hair" d="M32 146 C62 133 108 140 168 148"/>
    <path class="ink hair" d="M46 130 C74 119 118 122 156 132"/>
    <path class="ink thin" d="M64 151 C68 146 75 146 78 152 C74 157 67 157 64 151 Z"/>
    <path class="ink thin" d="M124 156 C129 152 136 154 137 160 C132 164 126 162 124 156 Z"/>
    <circle class="dot soft" cx="100" cy="155" r="2.2"/>
    <circle class="dot soft" cx="53" cy="140" r="1.8"/>
    <circle class="dot soft" cx="150" cy="144" r="2"/>
    <circle class="dot soft" cx="92" cy="122" r="1.6"/>
    <circle class="dot soft" cx="120" cy="127" r="1.6"/>
    <path class="ink" d="M100 108 C100 98 100 90 100 82"/>
    <path class="ink warm" d="M100 98 C87 92 80 80 79 68 C93 73 100 84 100 98 Z"/>
    <path class="ink warm" d="M101 92 C111 82 123 77 136 77 C130 90 118 97 101 96 Z"/>
  `;

  /* —— 水 —— */
  icons.water = `
    <path class="ink warm" d="M100 18 C83 50 60 84 60 116 C60 146 78 168 100 168 C122 168 140 146 140 116 C140 84 117 50 100 18 Z"/>
    <path class="ink hair" d="M81 120 C81 136 88 149 102 155"/>
    <path class="ink hair" d="M120 110 C124 118 125 128 122 138"/>
    <path class="ink thin" d="M34 178 C55 170 78 184 100 178 C122 172 145 184 168 177"/>
    <path class="ink hair" d="M81 188 C90 184 102 190 112 187"/>
    <path class="ink thin" d="M152 44 C147 52 142 58 141 65 C140 73 146 78 153 77 C160 76 164 71 163 64 C162 56 157 50 152 44 Z"/>
    <path class="ink thin" d="M171 80 C168 85 165 88 165 92 C165 97 169 100 173 99 C178 98 180 95 179 91 C178 87 174 83 171 80 Z"/>
  `;

  /* —— 云 —— */
  const cloudPath = 'M43 121 C27 121 19 103 30 90 C25 71 45 59 61 67 C69 43 99 37 115 57 C133 43 159 53 159 73 C179 71 189 91 177 105 C185 119 171 131 157 127 C147 139 123 137 113 127 C99 137 73 135 63 123 C55 127 47 125 43 121 Z';
  icons.cloud = `
    <path class="ink warm" d="${cloudPath}"/>
    <path class="ink hair" d="M79 99 C90 87 110 87 122 97 C131 105 125 117 114 114 C106 112 107 102 116 102"/>
    <path class="ink hair" d="M43 140 C55 148 47 157 58 167"/>
    <path class="ink hair" d="M70 146 C78 152 74 159 82 165"/>
  `;

  /* —— 雨 —— */
  icons.rain = `
    <g transform="translate(20 -20) scale(0.8)">
      <path class="ink warm" d="${cloudPath}"/>
      <path class="ink hair" d="M79 99 C90 87 110 87 122 97"/>
    </g>
    <g class="ink">
      <path d="M55 111 C52 119 48 128 44 138"/>
      <path d="M80 120 C77 130 73 141 69 151"/>
      <path d="M105 115 C102 127 98 140 94 154"/>
      <path d="M130 122 C127 132 123 141 120 150"/>
      <path d="M154 111 C151 118 149 124 146 131"/>
      <path d="M79 164 C76 171 73 176 70 181"/>
    </g>
    <g class="ink thin">
      <path d="M41 155 C38 162 35 166 32 171"/>
      <path d="M123 163 C120 170 117 174 114 179"/>
      <path d="M152 143 C150 148 148 152 146 156"/>
    </g>
  `;

  /* —— 阳 —— */
  (function () {
    let rays = '';
    const n = 12;
    for (let i = 0; i < n; i++) {
      const a = ((i * 360 / n) - 90) * Math.PI / 180;
      const wob = (i % 2 ? 2.5 : 0) + (i % 3 === 0 ? 4 : 0);
      const r1 = 53;
      const r2 = 69 + wob;
      const x1 = 100 + Math.cos(a) * r1, y1 = 100 + Math.sin(a) * r1;
      const x2 = 100 + Math.cos(a + 0.05) * r2, y2 = 100 + Math.sin(a + 0.05) * r2;
      rays += `<path class="ink gold-line" d="M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}"/>`;
    }
    icons.sun = `
      <circle class="ink sun-fill" cx="100" cy="100" r="38"/>
      ${rays}
      <path class="ink gold-line hair" d="M83 89 C93 78 111 77 121 88 C131 100 123 116 109 116 C101 116 96 110 99 103"/>
      <circle class="dot gold-dot" cx="100" cy="100" r="3"/>
    `;
  })();

  /* —— 风 —— */
  icons.wind = `
    <path class="ink" d="M19 74 C54 62 84 87 118 79 C142 73 156 54 142 42 C131 32 113 42 119 56 C123 66 137 70 150 64"/>
    <path class="ink" d="M32 111 C61 103 92 117 124 110 C149 104 165 112 163 126 C161 140 141 145 131 133 C125 125 129 114 140 112"/>
    <path class="ink thin" d="M46 146 C74 138 100 151 130 143 C146 139 159 141 168 149"/>
    <path class="ink thin warm" d="M154 86 C162 74 174 68 187 69 C183 82 170 91 154 86 Z"/>
    <path class="ink hair" d="M160 84 C167 80 173 77 179 74"/>
    <circle class="dot soft" cx="46" cy="92" r="2.2"/>
    <circle class="dot soft" cx="64" cy="59" r="1.8"/>
    <circle class="dot soft" cx="92" cy="162" r="2"/>
  `;

  /* —— 农 —— */
  icons.farmer = `
    <path class="ink hair" d="M14 178 C36 172 58 181 82 176 M116 180 C140 172 160 181 186 174"/>
    <path class="ink hair" d="M32 170 C48 166 60 170 72 168 M30 186 C46 182 60 186 74 184"/>
    <path class="ink" d="M112 137 C108 148 104 159 102 171"/>
    <path class="ink" d="M130 136 C134 147 138 158 141 171"/>
    <path class="ink thin" d="M91 172 C101 168 111 170 119 172 M134 173 L155 172"/>
    <path class="ink warm" d="M109 86 C127 96 137 114 134 135 C131 146 121 144 116 133 C108 118 104 103 101 92 Z"/>
    <path class="ink" d="M113 103 C99 111 86 124 72 140"/>
    <path class="ink thin" d="M121 109 C109 119 97 130 88 139"/>
    <path class="ink" d="M74 140 C74 130 74 119 77 106"/>
    <path class="ink thin warm" d="M75 122 C64 118 58 110 56 99 C68 102 74 110 75 122 Z"/>
    <path class="ink thin warm" d="M77 116 C87 106 98 102 108 102 C102 114 91 120 77 116 Z"/>
    <path class="ink warm" d="M46 81 C62 61 83 48 101 42 C122 50 142 64 155 83 C122 94 77 93 46 81 Z"/>
    <path class="ink hair" d="M72 77 C87 64 103 55 119 51"/>
    <circle class="dot" cx="101" cy="41" r="2.6"/>
    <circle class="dot soft" cx="165" cy="90" r="1.8"/>
    <circle class="dot soft" cx="174" cy="100" r="1.4"/>
  `;

  /* —— 时 —— */
  icons.time = `
    <path class="ink" d="M141 51 A64 64 0 1 1 59 51"/>
    <path class="ink gold-line thin" d="M148 56 A70 70 0 0 1 169 112" opacity=".55"/>
    <circle class="ink gold-line warm" cx="80" cy="96" r="15"/>
    <g class="ink gold-line thin">
      <path d="M80 73 L80 67"/>
      <path d="M96 80 L101 76"/>
      <path d="M103 96 L109 96"/>
      <path d="M96 112 L101 116"/>
      <path d="M64 112 L59 116"/>
      <path d="M57 96 L51 96"/>
      <path d="M64 80 L59 76"/>
    </g>
    <path class="ink warm" d="M128 106 C140 112 142 128 129 138 C119 145 108 141 104 132 C115 138 128 132 127 121 C126 114 124 110 128 106 Z"/>
    <circle class="dot soft" cx="107" cy="103" r="1.8"/>
    <circle class="dot soft" cx="148" cy="126" r="1.8"/>
    <circle class="dot soft" cx="100" cy="155" r="1.8"/>
  `;

  /* —— 你 · 一只眼睛，瞳孔是一粒米 —— */
  icons.you = `
    <path class="ink" d="M18 102 C54 62 136 57 182 98"/>
    <path class="ink" d="M18 102 C58 140 142 143 182 98"/>
    <circle class="ink wash" cx="100" cy="101" r="34"/>
    <g transform="translate(100 101) rotate(-18) scale(0.45) translate(-100 -100)">
      <path class="ink warm" d="M100 24 C127 47 141 82 136 117 C131 148 116 169 100 181 C84 169 69 148 64 117 C59 82 73 47 100 24 Z"/>
      <path class="ink hair" d="M99 48 C96 78 103 116 100 152"/>
    </g>
    <path class="ink thin hair" d="M42 92 C50 87 58 83 66 82"/>
    <path class="ink thin hair" d="M140 82 C151 85 161 90 171 96"/>
    <path class="ink thin" d="M100 148 C100 156 100 163 100 170"/>
    <path class="ink thin" d="M88 156 C84 161 80 166 75 170"/>
    <path class="ink thin" d="M112 156 C116 161 120 166 125 170"/>
  `;

  window.RICE_ART = function (id) {
    const inner = icons[id] || icons.rice;
    return '<svg class="icon" viewBox="0 0 200 200" aria-hidden="true" focusable="false">' + inner + '</svg>';
  };

  window.RICE_ART_IDS = Object.keys(icons);
})();
