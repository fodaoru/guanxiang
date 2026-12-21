/*
 * 天地 v4 · 生生
 * 地球：WebGL 球面 + 四张 NASA / three.js 行星纹理。
 * 太阳的光从右上照来，球面一边是昼，一边是夜；夜面有很淡的灯火。
 * 这张画布只负责地球本体，其余在 life.js 的 Canvas 2D 层。
 */
(function () {
  'use strict';

  const TEX = {
    day: 'assets/earth_day_4096.jpg',
    clouds: 'assets/earth_clouds_1024.png',
    lights: 'assets/earth_lights_2048.png',
    spec: 'assets/earth_specular_2048.jpg'
  };

  const VERT = [
    'attribute vec2 aPos;',
    'void main() { gl_Position = vec4(aPos, 0.0, 1.0); }'
  ].join('\n');

  const FRAG = [
    'precision highp float;',
    'uniform float uDpr;',
    'uniform vec2 uCenter;',
    'uniform float uRadius;',
    'uniform mat3 uInv;',
    'uniform vec3 uSun;',
    'uniform float uCloudShift;',
    'uniform sampler2D uDay;',
    'uniform sampler2D uClouds;',
    'uniform sampler2D uLights;',
    'uniform sampler2D uSpec;',
    'const float PI = 3.141592653589793;',
    'void main() {',
    '  vec2 p = (gl_FragCoord.xy / uDpr - uCenter) / uRadius;',
    '  float rr = dot(p, p);',
    '  if (rr > 1.0) discard;',
    '  float z = sqrt(max(0.0, 1.0 - rr));',
    '  vec3 n = vec3(p.x, p.y, z);',
    '  vec3 o = uInv * n;',
    '  float lon = atan(o.z, o.x);',
    '  float lat = asin(clamp(o.y, -1.0, 1.0));',
    '  vec2 uv = vec2(lon / (2.0 * PI) + 0.5, lat / PI + 0.5);',
    '  vec3 day = texture2D(uDay, uv).rgb;',
    '  vec3 lights = texture2D(uLights, uv).rgb;',
    '  float smoothMask = texture2D(uSpec, uv).r;',
    '  float cl = texture2D(uClouds, vec2(uv.x + uCloudShift, uv.y)).a;',
    '  float ndl = dot(n, uSun);',
    '  float diff = max(ndl, 0.0);',
    '  float term = smoothstep(-0.14, 0.32, ndl);',
    '  // 日照的一面：大气把颜色稍微压柔，不直接拿贴图当照片。',
    '  vec3 col = day * (0.035 + 0.92 * pow(term, 0.86));',
    '  col = pow(col, vec3(0.94));',
    '  // 海面被太阳照出的一点暖光',
    '  vec3 halfv = normalize(uSun + vec3(0.0, 0.0, 1.0));',
    '  float spec = pow(max(dot(n, halfv), 0.0), 52.0) * smoothMask;',
    '  col += vec3(1.0, 0.90, 0.72) * spec * 0.56;',
    '  // 云：只照有光的一面。厚云底下还会暗一点。',
    '  vec3 cloudCol = vec3(0.89, 0.94, 0.98) * (0.055 + diff * 1.04);',
    '  col = mix(col, cloudCol, cl * 0.87);',
    '  // 夜里的灯火；不是霓虹，只有一点点。',
    '  float night = 1.0 - smoothstep(-0.24, 0.10, ndl);',
    '  col += lights * night * vec3(1.0, 0.76, 0.43) * 0.86;',
    '  // 大气边：明亮的蓝边多半在受光的一侧',
    '  float rim = pow(1.0 - z, 3.1);',
    '  col += vec3(0.075, 0.25, 0.58) * rim * (0.48 + 0.92 * term);',
    '  // 球体边缘自然的暗',
    '  col *= 0.86 + 0.14 * z;',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  function compile(gl, type, source) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, source);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error('shader compile: ' + log);
    }
    return sh;
  }

  function multiply(a, b) {
    // column-major 3x3 (same convention as WebGL)
    const out = new Float32Array(9);
    for (let c = 0; c < 3; c++) {
      for (let r = 0; r < 3; r++) {
        out[c * 3 + r] =
          a[0 * 3 + r] * b[c * 3 + 0] +
          a[1 * 3 + r] * b[c * 3 + 1] +
          a[2 * 3 + r] * b[c * 3 + 2];
      }
    }
    return out;
  }

  function rotX(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([1, 0, 0, 0, c, s, 0, -s, c]);
  }
  function rotY(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([c, 0, -s, 0, 1, 0, s, 0, c]);
  }
  function rotZ(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([c, s, 0, -s, c, 0, 0, 0, 1]);
  }

  class EarthGlobe {
    constructor(canvas) {
      this.canvas = canvas;
      this.gl = null;
      this.ready = false;
      this.error = null;
      this.textures = {};
      this.program = null;
      this.uniforms = {};
      this.w = 0; this.h = 0; this.dpr = 1;
      this.initialSpin = 2.05; // 转动到东亚与太平洋这一侧
      this.tilt = -0.24;
      this.northTilt = 0.30;
      this.initPromise = this._init();
    }

    async _init() {
      let gl = null;
      try {
        gl = this.canvas.getContext('webgl', {
          alpha: true,
          premultipliedAlpha: false,
          antialias: true,
          preserveDrawingBuffer: false
        });
      } catch (e) { gl = null; }
      if (!gl) { this.error = 'webgl-unavailable'; return; }
      this.gl = gl;

      try {
        const vs = compile(gl, gl.VERTEX_SHADER, VERT);
        const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
        const prog = gl.createProgram();
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          throw new Error('link: ' + gl.getProgramInfoLog(prog));
        }
        gl.deleteShader(vs); gl.deleteShader(fs);
        this.program = prog;
        gl.useProgram(prog);

        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(prog, 'aPos');
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

        ['uDpr', 'uCenter', 'uRadius', 'uInv', 'uSun', 'uCloudShift', 'uDay', 'uClouds', 'uLights', 'uSpec'].forEach((n) => {
          this.uniforms[n] = gl.getUniformLocation(prog, n);
        });

        const entries = Object.keys(TEX);
        const imgs = await Promise.all(entries.map((k) => this._loadImage(TEX[k])));
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        for (let i = 0; i < entries.length; i++) {
          this.textures[entries[i]] = this._makeTexture(imgs[i]);
        }
        gl.useProgram(prog);
        gl.uniform1i(this.uniforms.uDay, 0);
        gl.uniform1i(this.uniforms.uClouds, 1);
        gl.uniform1i(this.uniforms.uLights, 2);
        gl.uniform1i(this.uniforms.uSpec, 3);

        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.CULL_FACE);
        gl.disable(gl.BLEND);
        this.ready = true;
        this.render(0, this.view || { cx: 200, cy: 200, radius: 100, sunX: 260, sunY: 80, cloudShift: 0 });
      } catch (e) {
        this.error = String(e && e.message || e);
        // 某些 webview 会在这里报错，但不该把整页打死；app 会处理 fallback。
      }
    }

    _loadImage(url) {
      return new Promise((resolve, reject) => {
        let tries = 0;
        const load = () => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => {
            tries++;
            if (tries < 3) {
              window.setTimeout(load, 300 * tries);
            } else {
              reject(new Error('texture load: ' + url));
            }
          };
          // 网络偶尔抖一下时就再试两张；换一个查询串，避开失败的缓存项。
          img.src = tries ? url + '?retry=' + tries : url;
        };
        load();
      });
    }

    _makeTexture(img) {
      const gl = this.gl;
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      // 不用 mipmap：球面经纬在 ±π 处有接缝，自动 LOD 会在接缝拉出一条虚线的亮痕。
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    }

    resize(w, h, dpr) {
      this.w = w; this.h = h; this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      if (this.gl) this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }

    _matrix(time) {
      // object → view：先绕地轴转，再让北极偏向观者，再让整颗星稍微侧过来。
      const spin = this.initialSpin + time * 0.0125;
      const R = multiply(rotZ(this.tilt), multiply(rotX(this.northTilt), rotY(spin)));
      // 取转置（旋转矩阵的逆）给片元里把观察法线还原到贴图坐标。
      const inv = new Float32Array([R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]]);
      return inv;
    }

    render(time, view) {
      if (!this.ready || !this.gl) return;
      const gl = this.gl;
      const v = view || this.view;
      if (!v) return;
      this.view = v;

      gl.useProgram(this.program);
      gl.uniform1f(this.uniforms.uDpr, this.dpr || 1);
      gl.uniform2f(this.uniforms.uCenter, v.cx, this.h - v.cy);
      gl.uniform1f(this.uniforms.uRadius, v.radius);
      gl.uniform1f(this.uniforms.uCloudShift, v.cloudShift || 0);

      const dx = v.sunX - v.cx;
      const dy = v.cy - v.sunY;
      const dz = Math.max(v.radius * 0.2, Math.hypot(dx, dy) * 0.16);
      const len = Math.hypot(dx, dy, dz) || 1;
      gl.uniform3f(this.uniforms.uSun, dx / len, dy / len, dz / len);
      gl.uniformMatrix3fv(this.uniforms.uInv, false, this._matrix(time));

      const tex = this.textures;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.day);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.clouds);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex.lights);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tex.spec);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  window.TiandiV4Earth = EarthGlobe;
})();
