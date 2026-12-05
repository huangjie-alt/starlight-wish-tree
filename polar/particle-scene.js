/* Browser rendering of 凌霄's Pygame particle scene:
   https://www.douyin.com/article/7712465091505306746 */
(() => {
  'use strict';

  const { HEIGHT, RADIUS, METEOR, IMPACT, CURRENT_STRIDE: STRIDE, CURRENT_VARIANTS, BOUGH_VARIANTS } = window.WishPostModel;
  const PITCH = -0.12;
  const CAMERA = 2.6 * HEIGHT;
  const layers = { sky: 0, world: 1, meteor: 2, wave: 3, star: 4, halo: 5, currents: 6, boughs: 7 };
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  const vertexSource = `
    precision highp float;
    attribute vec4 aPoint;
    attribute vec3 aColor;
    attribute vec2 aTiming;

    uniform vec2 uViewport, uCurrentRotation;
    // radial scale, height offset, onset delay and optional radial wisp amplitude
    uniform vec4 uVariation;
    uniform float uDpr, uScale, uSprite, uTime, uYaw, uLayer;
    uniform bool uBloom;
    varying mediump vec4 vColor;
    varying mediump float vShape; // -1 for a round needle sample, 0 for a square star, 1 for a halo

    const float HEIGHT = ${HEIGHT.toFixed(1)};
    const float RADIUS = ${RADIUS.toFixed(1)};
    const float METEOR = ${METEOR.toFixed(2)};
    const float IMPACT = ${IMPACT.toFixed(2)};
    const float PITCH = ${PITCH.toFixed(2)};
    const float CAMERA = ${CAMERA.toFixed(1)};

    // xy is in CSS pixels relative to canvas center, y increasing upwards.
    vec4 project(vec3 p) {
      float viewY = p.y * cos(PITCH) - p.z * sin(PITCH);
      float viewZ = p.y * sin(PITCH) + p.z * cos(PITCH);
      float perspective = CAMERA / max(40.0, CAMERA + viewZ);
      return vec4(vec2(p.x, viewY - HEIGHT * 0.42) * perspective * uScale,
                  perspective, clamp(0.5 - viewZ / (2.7 * RADIUS), 0.0, 1.0));
    }

    void main() {
      vec2 pos = vec2(0.0);
      float depth = 0.5;
      float size = aPoint.w * uSprite;
      vec3 color = aColor;
      float alpha = 1.0;
      vShape = 0.0;
      vec2 tip = project(vec3(0.0, HEIGHT + 24.0, 0.0)).xy;

      if (uLayer == 0.0) {
        pos = (aPoint.xy - 0.5) * vec2(uViewport.x, -uViewport.y);
        alpha = aTiming.x * clamp(uTime / 0.9, 0.0, 1.0);
        depth = 0.0;
      } else if (uLayer == 1.0 || uLayer >= 6.0) {
        bool current = uLayer >= 6.0;
        float age = uTime - aTiming.x;
        float targetY = aPoint.z;
        if (current) {
          float heightFraction = targetY / HEIGHT;
          targetY += uVariation.y * 4.0 * heightFraction * (1.0 - heightFraction);
          age -= uVariation.z;
        }
        float remaining = 0.0;
        if (uTime < IMPACT) {
          remaining = pow(1.0 - clamp(age / aTiming.y, 0.0, 1.0), 2.4);
        }
        vec2 plane;
        if (current) {
          plane = aPoint.xy;
          float radialScale = uVariation.x;
          if (uVariation.w > 0.0) {
            float breath = .5 + .5 * sin((uTime - IMPACT) * 1.45 - targetY * .065);
            radialScale *= 1.0 + uVariation.w * breath * breath;
          }
          if (remaining > 0.0) {
            float radius = max(length(plane), 0.0001);
            float offset = -2.0 * remaining;
            radialScale = mix(radialScale, 20.0 / radius, remaining);
            plane = mat2(cos(offset), sin(offset), -sin(offset), cos(offset)) * plane;
          }
          plane = radialScale * mat2(uCurrentRotation.x, uCurrentRotation.y,
                       -uCurrentRotation.y, uCurrentRotation.x) * plane;
        } else {
          float radius = mix(aPoint.x, 20.0, remaining);
          float angle = aPoint.y - remaining * 2.0 - uYaw;
          plane = radius * vec2(cos(angle), sin(angle));
        }
        float y = mix(targetY, -4.0, remaining);
        vec4 p = project(vec3(plane.x, y, plane.y));
        pos = p.xy;
        depth = p.w;
        size *= (0.6 + 0.8 * depth) * p.z;
        float fresh = 1.0 - clamp((age - aTiming.y) / 0.35, 0.0, 1.0);
        float pulse = 0.0;
        if (uTime > IMPACT && uTime < IMPACT + 1.5) {
          float phase = ((uTime - IMPACT) * 620.0 - (HEIGHT - aPoint.z)) / 68.0;
          pulse = 1.3 * exp(-0.5 * phase * phase);
        }
        color = min(vec3(1.0), (color + 0.6 * fresh) * (0.42 + 0.85 * depth) * (1.0 + pulse));
        alpha = step(0.0, age);
        if (current) {
          float crest = 1.0 - abs(fract(aPoint.z * 0.009 + aPoint.x * 0.002 - uTime * 0.28) * 2.0 - 1.0);
          alpha *= 0.20 + 0.45 * smoothstep(0.18, 0.92, crest);
          if (uLayer == 7.0) {
            // A needle thinner than WebGL's one-pixel minimum covers only
            // part of that pixel. Leave a little light at distant needle tips.
            float extent = max(5.0, RADIUS * (1.0 - targetY / HEIGHT));
            float facing = clamp((-plane.x - 0.45 * plane.y) / extent, -1.0, 1.0);
            color *= 0.98 + 0.16 * facing;
            alpha *= 0.88 * mix(0.72, 1.0, min(1.0, size * uDpr));
            vShape = -1.0;
          }
        } else if (aPoint.z < 0.0) {
          alpha *= 0.75;
        }
      } else if (uLayer == 2.0 || (uLayer == 5.0 && uTime < IMPACT)) {
        float progress = clamp((uTime - METEOR) / (IMPACT - METEOR), 0.0, 1.0);
        float path = max(0.0, pow(progress, 1.35) - aPoint.x * 0.011);
        pos = mix(vec2(-0.58 * uViewport.x, tip.y + 0.10 * uViewport.y), tip, path);
        float tail = 1.0 - aPoint.x / 48.0;
        size *= tail * (0.6 + 0.4 * progress);
        alpha = tail * step(METEOR, uTime) * (1.0 - step(IMPACT, uTime));
        depth = 1.0;
        if (uLayer == 5.0) {
          size = 150.0 * (0.4 + 0.6 * progress) * uSprite;
          alpha *= 0.48;
          vShape = 1.0;
        }
      } else if (uLayer == 3.0) {
        float progress = clamp((uTime - IMPACT) / 1.25, 0.0, 1.0);
        float radius = 60.0 + progress * RADIUS * 6.2;
        vec4 p = project(vec3(cos(aPoint.x) * radius, -2.0, sin(aPoint.x) * radius));
        pos = p.xy;
        depth = p.w;
        alpha = step(IMPACT, uTime) * pow(1.0 - progress, 1.8);
        size = (2.6 - 1.4 * progress) * p.z * uSprite;
      } else {
        float expand = 1.0 - pow(1.0 - clamp((uTime - IMPACT) / 0.45, 0.0, 1.0), 3.0);
        float starRadius = 40.0 * uSprite * (0.65 + 0.35 * expand) * (1.0 + 0.05 * sin(uTime * 1.8));
        pos = tip + aPoint.xy * starRadius;
        alpha = step(IMPACT, uTime);
        depth = 1.0;
        if (uLayer == 5.0) {
          size = starRadius * 4.4;
          vShape = 1.0;
          alpha *= 0.48;
        }
      }

      if (uBloom) {
        size *= 4.0;
        alpha *= 0.19;
      }
      gl_Position = vec4(2.0 * pos / uViewport, 0.9 - 1.8 * depth, 1.0);
      if (alpha <= 0.0) gl_Position.x = 8.0;
      gl_PointSize = max(1.0, size * uDpr);
      vColor = vec4(color, alpha);
    }
  `;

  const fragmentSource = `
    precision mediump float;
    uniform bool uBloom;
    varying mediump vec4 vColor;
    varying mediump float vShape;
    void main() {
      vec2 p = gl_PointCoord * 2.0 - 1.0;
      float strength;
      if (uBloom || vShape > 0.5) {
        strength = pow(max(0.0, 1.0 - length(p)), 2.2);
      } else if (vShape < -0.5) {
        strength = 1.0 - smoothstep(0.35, 1.06, dot(p, p));
      } else {
        strength = 1.0 - smoothstep(0.67, 1.02, max(abs(p.x), abs(p.y)));
      }
      if (strength < 0.012) discard;
      gl_FragColor = vec4(vColor.rgb, vColor.a * strength);
    }
  `;

  function makeProgram(gl) {
    const program = gl.createProgram();
    const shaders = [];
    try {
      for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
        const shader = gl.createShader(type);
        shaders.push(shader);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
      return program;
    } catch (error) {
      gl.deleteProgram(program);
      throw error;
    } finally {
      shaders.forEach(shader => gl.deleteShader(shader));
    }
  }

  function vertexData(model) {
    const data = [];
    const ranges = {};
    const add = (x, y, z, size, color, appear = 0, duration = 1) => {
      data.push(x, y, z, size, color[0] / 255, color[1] / 255, color[2] / 255, appear, duration);
    };
    function group(name, assemble) {
      const first = data.length / STRIDE;
      assemble();
      ranges[name] = { first, count: data.length / STRIDE - first };
    }
    group('sky', () => model.sky.forEach(p => add(p.x, p.y, 0, p.size, [219, 236, 255], p.alpha)));
    const addPoint = p => add(p.radius, p.angle, p.y, p.size, p.color, p.appear, p.duration);
    group('world', () => model.points.forEach(addPoint));
    group('meteor', () => {
      for (let j = 47; j >= 0; j--) add(j, 0, 0, j ? 4.2 : 6, j ? [141, 206, 255] : [236, 249, 255]);
    });
    group('wave', () => {
      for (let n = 0; n < 200; n++) add(n * Math.PI / 100, 0, 0, 1, [165, 217, 255]);
    });
    group('star', () => model.star.forEach(p => add(p.x, p.y, 0, 2, [246, 253, 255])));
    group('halo', () => add(0, 0, 0, 1, [139, 207, 255]));
    const currents = model.currents;
    for (let i = 0; i < currents.length; i += STRIDE) {
      const radius = currents[i], angle = currents[i + 1];
      currents[i] = radius * Math.cos(angle);
      currents[i + 1] = radius * Math.sin(angle);
    }
    const firstCurrent = data.length / STRIDE;
    ranges.currents = { first: firstCurrent, count: model.leakSeedStart };
    ranges.wisps = { first: firstCurrent + model.leakSeedStart, count: currents.length / STRIDE - model.leakSeedStart };
    return { data: new Float32Array(data), currents, ranges };
  }

  class TreeParticleScene {
    constructor(canvas) {
      this.canvas = canvas;
      this.gl = canvas.getContext('webgl', {
        alpha: true, premultipliedAlpha: true, depth: true, antialias: false, powerPreference: 'high-performance'
      });
      this.available = Boolean(this.gl);
      this.started = false;
      this.reducedMotion = false;
      this.rotation = 0;
      this.time = 0;
      if (!this.available) return;

      const gl = this.gl;
      this.program = makeProgram(gl);
      const { data, currents, ranges } = vertexData(window.WishPostModel.build());
      this.ranges = ranges;
      this.buffer = gl.createBuffer();
      gl.useProgram(this.program);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data.byteLength + currents.byteLength, gl.STATIC_DRAW);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
      gl.bufferSubData(gl.ARRAY_BUFFER, data.byteLength, currents);
      for (const [name, size, offset] of [['aPoint', 4, 0], ['aColor', 3, 4], ['aTiming', 2, 7]]) {
        const location = gl.getAttribLocation(this.program, name);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, STRIDE * 4, offset * 4);
      }
      this.uniforms = Object.fromEntries(['uViewport', 'uDpr', 'uScale', 'uSprite', 'uTime',
        'uYaw', 'uCurrentRotation', 'uVariation', 'uLayer', 'uBloom'].map(name => [name, gl.getUniformLocation(this.program, name)]));
      gl.enable(gl.BLEND);
      gl.depthFunc(gl.LEQUAL);
      this.resize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, window.devicePixelRatio);
    }

    resize(width, height, dpr = 1) {
      this.width = Math.max(1, width);
      this.height = Math.max(1, height);
      this.scale = this.height * 0.60 / HEIGHT;
      this.dpr = clamp(dpr || 1, 1, 2);
      const w = Math.round(this.width * this.dpr), h = Math.round(this.height * this.dpr);
      if (this.canvas.width !== w) this.canvas.width = w;
      if (this.canvas.height !== h) this.canvas.height = h;
      if (this.available) this.gl.viewport(0, 0, w, h);
      this.stillPainted = false;
    }

    setReducedMotion(value) { this.reducedMotion = Boolean(value); this.stillPainted = false; }
    start(nowMs = performance.now()) {
      this.started = true;
      this.startAt = nowMs;
      this.stillPainted = false;
    }
    getMetrics() {
      return {
        time: this.time, progress: clamp(this.time / IMPACT, 0, 1), rotation: this.rotation,
        centerX: this.width / 2, centerY: this.height / 2, scale: this.scale, started: this.started
      };
    }
    project(x, y, z) {
      const yaw = this.rotation;
      const side = x * Math.cos(yaw) + z * Math.sin(yaw);
      const forward = z * Math.cos(yaw) - x * Math.sin(yaw);
      const vertical = y * Math.cos(PITCH) - forward * Math.sin(PITCH);
      const depth = y * Math.sin(PITCH) + forward * Math.cos(PITCH);
      const perspective = CAMERA / Math.max(40, CAMERA + depth);
      const scale = this.scale * perspective;
      return { x: this.width / 2 + side * scale, y: this.height / 2 - (vertical - HEIGHT * 0.42) * scale,
        depth, scale, front: depth <= 0, visible: CAMERA + depth >= 40 };
    }

    render(nowMs = performance.now()) {
      if (!this.available || !this.started || (this.reducedMotion && this.stillPainted)) return;
      const gl = this.gl;
      const elapsed = this.started ? Math.max(0, (nowMs - this.startAt) / 1000) : 0;
      this.time = this.started && this.reducedMotion ? 20 : elapsed;
      this.rotation = this.time < 2 ? this.time ** 2 / 4 : this.time - 1;
      const flashAge = this.time - IMPACT;
      const flash = flashAge < 0 ? 0 : 42 / 255 * Math.pow(Math.max(0, 1 - flashAge / 0.32), 2.6);
      gl.clearColor(flash * .84, flash * .94, flash, flash);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      this.stillPainted = this.reducedMotion;

      const uniforms = this.uniforms;
      gl.useProgram(this.program);
      gl.uniform2f(uniforms.uViewport, this.width, this.height);
      gl.uniform1f(uniforms.uDpr, this.dpr);
      gl.uniform1f(uniforms.uScale, this.scale);
      gl.uniform1f(uniforms.uSprite, clamp(this.height / 760, 0.45, 1.6));
      gl.uniform1f(uniforms.uTime, this.time);
      gl.uniform1f(uniforms.uYaw, this.rotation % (2 * Math.PI));
      const currentYaw = -this.rotation + Math.max(0, this.time - IMPACT) * .10;

      const draw = name => {
        const { first, count } = this.ranges[name];
        gl.uniform1f(uniforms.uLayer, layers[name]);
        gl.drawArrays(gl.POINTS, first, count);
      };
      gl.disable(gl.DEPTH_TEST);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE);
      gl.uniform1i(uniforms.uBloom, 0);
      draw('sky');
      draw('halo');
      gl.uniform1i(uniforms.uBloom, 1);
      draw('world');
      draw('star');
      draw('meteor');

      gl.enable(gl.DEPTH_TEST);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1i(uniforms.uBloom, 0);
      if (this.time >= window.WishPostModel.VORTEX) {
        gl.uniform1f(uniforms.uLayer, layers.currents);
        this.drawCurrents(this.ranges.currents, CURRENT_VARIANTS, currentYaw, 0);
        // The fans of needles keep their bearings relative to the ribbon.
        const progress = clamp((this.time - IMPACT) / 1.1, 0, 1);
        const amplitude = 0.12 * progress * progress * (3 - 2 * progress);
        gl.uniform1f(uniforms.uLayer, layers.boughs);
        this.drawCurrents(this.ranges.wisps, BOUGH_VARIANTS, -this.rotation, amplitude);
      }
      draw('world');
      draw('meteor');
      draw('wave');
      draw('star');
    }

    drawCurrents(range, variants, yaw, wispAmplitude) {
      const gl = this.gl;
      // Ten distinct trajectories share each seed's immutable attributes.
      for (const variant of variants) {
        const angle = yaw + variant.angle;
        gl.uniform2f(this.uniforms.uCurrentRotation, Math.cos(angle), Math.sin(angle));
        gl.uniform4f(this.uniforms.uVariation, variant.radial, variant.lift, variant.delay, wispAmplitude);
        gl.drawArrays(gl.POINTS, range.first, range.count);
      }
    }

    destroy() {
      if (!this.available) return;
      this.gl.deleteBuffer(this.buffer);
      this.gl.deleteProgram(this.program);
      this.available = false;
    }
  }

  window.TreeParticleScene = TreeParticleScene;
})();
