/* A realtime particle scene for the Christmas wish page. All positions are
   generated once; the GPU performs the formation, sparkle and slow turn. */
(() => {
  'use strict';

  const TAU = Math.PI * 2;
  const STRIDE = 14;
  const CAMERA = 7.5;
  const PITCH = 0.145;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const mix = (a, b, t) => a + (b - a) * t;

  function randomSource(seed) {
    let state = seed >>> 0;
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  const vertexSource = `
    precision highp float;
    attribute vec3 aFinal;
    attribute vec3 aStart;
    attribute vec4 aColor;
    attribute vec4 aMeta;
    uniform vec2 uViewport;
    uniform float uScale;
    uniform float uDpr;
    uniform float uTime;
    uniform float uRotation;
    uniform mediump float uPass;
    varying mediump vec4 vColor;
    varying mediump float vKind;
    varying mediump float vSpark;

    float rand(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
    float ease(float a, float b, float x) {
      float t = clamp((x-a)/(b-a), 0.0, 1.0);
      return t*t*(3.0-2.0*t);
    }

    void main() {
      float kind = aMeta.z;
      float seed = aMeta.w;
      float pulse = 0.83 + 0.17*sin(uTime*(1.4 + seed*2.0) + aMeta.y);
      float sparkle = pow(max(0.0, sin(uTime*(1.9 + seed*3.0) + aMeta.y*2.7)), 15.0);
      vec3 p = aFinal;
      float alpha = aColor.a;
      float pointSize = aMeta.x;

      if (kind < 0.5) {
        // Distant stars remain visible while the visitor writes a wish.
        float depth = 0.58 + seed*0.42;
        gl_Position = vec4(p.xy, 0.0, 1.0);
        gl_PointSize = pointSize*uDpr*(uPass > 0.5 ? 2.6 : 1.0);
        vColor = vec4(aColor.rgb, alpha*(0.55 + pulse*0.45)*depth);
        vKind = kind;
        vSpark = sparkle;
        return;
      }

      if (kind < 1.5) {
        // Branches grow upward in small waves, while scattered stars fly in.
        float reveal = ease(1.2 + (p.y+2.0)*0.75 + seed*1.25,
                            3.7 + (p.y+2.0)*0.95 + seed*1.25, uTime);
        float swirl = uTime*1.22 + seed*3.14159;
        vec3 flight = aStart;
        flight.xz = mat2(cos(swirl), sin(swirl), -sin(swirl), cos(swirl))*flight.xz;
        flight.y += uTime*0.37;
        p = mix(flight, p, reveal);
        alpha *= ease(0.05, 0.85, uTime)*(0.14 + reveal*0.86);
        p.x += sin(uTime*1.2 + aMeta.y)*0.014*(1.0-reveal);
        p.z += cos(uTime*1.4 + aMeta.y)*0.014*(1.0-reveal);
      } else if (kind < 2.5) {
        // A strand of pearl light winds up the tree after the branches form.
        float reveal = ease(4.0 + seed*0.48 + (p.y+2.0)*0.54,
                            5.4 + seed*0.48 + (p.y+2.0)*0.54, uTime);
        float swirl = uTime*1.42 + seed*6.28318;
        vec3 flight = aStart;
        flight.xz = mat2(cos(swirl), sin(swirl), -sin(swirl), cos(swirl))*flight.xz;
        flight.y += uTime*0.34;
        p = mix(flight, p, reveal);
        alpha *= reveal*(0.81 + sparkle*0.28);
        pointSize *= 1.0 + sparkle*0.35;
      } else if (kind < 3.5) {
        alpha *= ease(1.0, 4.6, uTime);
      } else if (kind < 4.5) {
        // The opening swirl starts wide and converges into the helix.
        float arrival = ease(0.1 + seed*1.4, 5.0 + seed*1.2, uTime);
        float swirl = uTime*1.75 + seed*4.0;
        vec3 flight = aStart;
        flight.xz = mat2(cos(swirl), sin(swirl), -sin(swirl), cos(swirl))*flight.xz;
        flight.y += uTime*0.48;
        p = mix(flight, p, arrival);
        float energy = ease(0.0, 0.8, uTime)*(1.0-ease(7.2, 10.5, uTime));
        alpha *= energy*(0.65 + sparkle*0.7);
        pointSize *= 1.0 + sparkle*0.2;
      } else if (kind < 5.5) {
        // The heart faces the viewer so its shape remains legible.
        alpha *= ease(7.1 + seed*0.6, 9.0 + seed*0.6, uTime);
        pointSize *= 1.0 + sparkle*0.32;
      } else {
        // Large, faint floating motes soften the inside of the tree.
        float reveal = ease(2.2 + seed*1.0, 8.8 + seed*0.65, uTime);
        p = mix(aStart, p, reveal);
        alpha *= reveal*(0.65 + pulse*0.35);
      }

      float cs = cos(uRotation);
      float sn = sin(uRotation);
      vec3 turned = vec3(p.x*cs-p.z*sn, p.y, p.x*sn+p.z*cs);
      if (kind > 4.5 && kind < 5.5) turned = p;
      float pitchC = cos(0.145);
      float pitchS = sin(0.145);
      float viewY = turned.y*pitchC-turned.z*pitchS;
      float viewZ = turned.y*pitchS+turned.z*pitchC;
      float perspective = 7.5 / max(1.5, 7.5-viewZ);
      vec2 pixel = vec2(uViewport.x*0.5 + turned.x*uScale*perspective,
                        uViewport.y*0.525 - viewY*uScale*perspective);
      gl_Position = vec4(pixel/uViewport*2.0-1.0, 0.0, 1.0);
      gl_Position.y = -gl_Position.y;
      gl_PointSize = clamp(pointSize*uDpr*perspective*(uPass > 0.5 ? 2.8 : 1.0), 1.0, 58.0);
      vColor = vec4(aColor.rgb, alpha*(0.75 + pulse*0.25));
      vKind = kind;
      vSpark = sparkle;
    }
  `;

  const fragmentSource = `
    precision mediump float;
    uniform float uPass;
    varying vec4 vColor;
    varying float vKind;
    varying float vSpark;
    void main() {
      vec2 q = gl_PointCoord*2.0-1.0;
      float radius = dot(q,q);
      if (radius > 1.0) discard;
      float core = exp(-radius*24.0);
      float bloom = exp(-radius*5.4);
      float rays = exp(-abs(q.x)*28.0)*exp(-abs(q.y)*1.65)
                 + exp(-abs(q.y)*28.0)*exp(-abs(q.x)*1.65);
      float flare = rays*vSpark*0.19;
      float strength = uPass > 0.5
        ? bloom*0.115 + flare*0.05
        : core*0.67 + bloom*0.19 + flare;
      if (vKind < 0.5) strength *= 0.78;
      gl_FragColor = vec4(vColor.rgb, min(1.0, vColor.a*strength));
    }
  `;

  function compile(gl, kind, source) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const detail = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error('Particle shader failed: ' + detail);
    }
    return shader;
  }

  function createProgram(gl) {
    const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const detail = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error('Particle program failed: ' + detail);
    }
    return program;
  }

  function createParticles(compact) {
    const random = randomSource(0xdec2505);
    const points = [];
    const rand = () => random();
    const between = (a, b) => a + (b-a)*rand();
    const add = (position, origin, color, size, type, seed = rand()) => {
      points.push(...position, ...origin, ...color, size, rand()*TAU, type, seed);
    };

    // A varied, saturated starfield keeps the tree distinct from the aurora.
    for (let i = 0, n = compact ? 1200 : 2400; i < n; i++) {
      const hue = rand();
      const brightness = between(0.16, 0.58);
      add([between(-1, 1), between(-1, 1), 0], [0, 0, 0],
        hue < 0.17 ? [0.45, 0.82, 1, brightness] :
          hue < 0.32 ? [1, 0.49, 0.82, brightness] :
            [1, 0.86, 0.96, brightness],
        rand() < 0.025 ? between(4.4, 8.0) : between(1.4, 3.5), 0);
    }

    // Lit evergreen boughs: particles are bundled along branches, not a flat cone.
    const tiers = 22;
    const branches = 13;
    const leavesPerBranch = compact ? 51 : 90;
    for (let tier = 0; tier < tiers; tier++) {
      const t = tier / (tiers-1);
      const y0 = -1.83 + 3.59*t;
      const radius = 1.48*Math.pow(1-t, 0.86) + 0.045;
      for (let branch = 0; branch < branches; branch++) {
        const angle = branch/branches*TAU + tier*2.399;
        for (let leaf = 0; leaf < leavesPerBranch; leaf++) {
          const along = Math.pow(rand(), 0.62);
          const branchAngle = angle + along*0.11 + between(-0.19, 0.19);
          const spread = radius*along*(1 + between(-0.07, 0.07));
          const x = Math.cos(branchAngle)*spread;
          const z = Math.sin(branchAngle)*spread;
          const y = y0 + 0.16 - 0.24*along + between(-0.055, 0.055);
          const tip = along > 0.82;
          const hue = rand();
          let color;
          if (tip && hue < 0.39) color = [1, 0.80, 0.94, between(0.43, 0.72)];
          else if (hue < 0.39) color = [1, 0.27, 0.64, between(0.34, 0.62)];
          else if (hue < 0.70) color = [1, 0.49, 0.78, between(0.33, 0.60)];
          else if (hue < 0.88) color = [0.68, 0.39, 1, between(0.30, 0.55)];
          else color = [0.42, 0.86, 1, between(0.26, 0.50)];
          const a = between(0, TAU);
          const outer = between(2.8, 6.0);
          const origin = [Math.cos(a)*outer, between(-3.1, -2.15), Math.sin(a)*outer];
          add([x, y, z], origin, color,
            tip && rand() < 0.18 ? between(4.5, 8.0) : between(2.0, 4.8), 1);
        }
      }
    }

    // Fine dusty light fills the gaps between layered boughs.
    for (let i = 0, n = compact ? 5700 : 12000; i < n; i++) {
      const t = rand();
      const r = (1.38*Math.pow(1-t, 0.84)+0.04)*Math.sqrt(rand());
      const a = rand()*TAU;
      const p = [r*Math.cos(a), -1.82 + t*3.55, r*Math.sin(a)];
      const start = [between(-5.0, 5.0), between(-3.0, -2.05), between(-3.2, 3.2)];
      const tint = rand();
      add(p, start, tint < 0.16
        ? [0.48, 0.86, 1, between(0.16, 0.32)]
        : tint < 0.42
          ? [0.82, 0.55, 1, between(0.15, 0.34)]
          : [1, 0.36, 0.70, between(0.15, 0.33)], between(1.8, 3.8), 1);
    }

    // A pink pearl helix with rose and icy-blue side filaments.
    for (let strand = 0; strand < 3; strand++) {
      const n = compact ? [3400, 1300, 500][strand] : [6000, 2600, 900][strand];
      for (let i = 0; i < n; i++) {
        const t = (i + rand()*0.86)/n;
        const angle = t*TAU*5.25 + [0, 0.105, -0.11][strand];
        const r = (1.57*Math.pow(1-t, 0.86)+0.065) *
          (1 + 0.025*Math.sin(t*TAU*11));
        const jitter = strand ? 0.10 : 0.047;
        const x = Math.cos(angle)*(r + between(-jitter, jitter));
        const z = Math.sin(angle)*(r + between(-jitter, jitter));
        const y = -1.89 + t*3.78 + between(-jitter, jitter);
        const start = [x*between(1.5, 2.7), -2.5 + t*2.4, z*between(1.5, 2.7)];
        const color = strand === 0
          ? [1, 0.78, 0.93, between(0.41, 0.70)]
          : strand === 1
            ? [1, 0.22, 0.64, between(0.24, 0.47)]
            : [0.40, 0.83, 1, between(0.18, 0.35)];
        add([x, y, z], start, color,
          strand ? between(2.2, 4.6) : between(3.2, 6.5), 2, t);
      }
    }

    // A low oval pool of reflected light and scattered snow at the base.
    for (let i = 0, n = compact ? 1500 : 3000; i < n; i++) {
      const a = rand()*TAU;
      const r = Math.sqrt(rand())*2.25;
      const p = [Math.cos(a)*r, -2.02 + between(-0.035, 0.035), Math.sin(a)*r*0.78];
      add(p, p, rand()<0.7
        ? [1, 0.27, 0.68, between(0.14, 0.45)]
        : [0.68, 0.65, 1, between(0.16, 0.46)],
        between(1.5, 4.5), 3);
    }

    // Fast incoming filaments establish the sense of upward particle flow.
    for (let i = 0, n = compact ? 1200 : 2400; i < n; i++) {
      const t = rand();
      const a = t*TAU*4.8 + between(-0.36, 0.36);
      const r = 1.58*Math.pow(1-t, 0.87)+0.07;
      const target = [Math.cos(a)*r, -1.92+t*3.8, Math.sin(a)*r];
      const start = [Math.cos(a)*between(2.8, 5.2), between(-3.2, -1.3), Math.sin(a)*between(2.8, 5.2)];
      add(target, start, rand()<0.30
        ? [0.44, 0.80, 1, between(0.29, 0.63)]
        : [1, 0.29, 0.71, between(0.30, 0.67)], between(2.5, 6.1), 4);
    }

    // Particle heart topper: dense outline plus a gently glowing interior.
    for (let i = 0, n = compact ? 390 : 700; i < n; i++) {
      const a = rand()*TAU;
      const edge = rand()<0.66;
      const fill = edge ? between(0.88, 1.06) : Math.sqrt(rand())*0.86;
      const hx = 16*Math.pow(Math.sin(a), 3)*0.025*fill;
      const hy = (13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))*0.025*fill;
      const p = [hx, 2.20 + hy, between(-0.055, 0.055)];
      add(p, p, edge
        ? [1, 0.55, 0.84, between(0.38, 0.73)]
        : [1, 0.21, 0.64, between(0.23, 0.48)],
        between(2.6, 6.0), 5);
    }

    // Large sparse motes add subtle depth without burying the branch structure.
    for (let i = 0, n = compact ? 430 : 850; i < n; i++) {
      const t = rand();
      const r = (1.3*Math.pow(1-t, 0.84)+0.06)*Math.sqrt(rand());
      const a = rand()*TAU;
      const p = [r*Math.cos(a), -1.8+t*3.55, r*Math.sin(a)];
      add(p, [p[0]*2.0, p[1]-1.0, p[2]*2.0],
        [0.88, 0.46, 0.93, between(0.08, 0.20)], between(7, 13), 6);
    }
    return new Float32Array(points);
  }

  class TreeParticleScene {
    constructor(canvas) {
      this.canvas = canvas;
      this.gl = canvas && canvas.getContext('webgl', {
        alpha: false, antialias: false, premultipliedAlpha: false,
        depth: false, stencil: false, powerPreference: 'high-performance'
      });
      this.available = Boolean(this.gl);
      this.started = false;
      this.reducedMotion = false;
      this.time = 0;
      this.rotation = 0;
      this.width = 1;
      this.height = 1;
      this.dpr = 1;
      this.scale = 1;
      this.startAt = 0;
      if (!this.gl) return;

      const gl = this.gl;
      this.program = createProgram(gl);
      this.data = createParticles(window.innerWidth < 650);
      this.count = this.data.length / STRIDE;
      this.buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, this.data, gl.STATIC_DRAW);
      gl.useProgram(this.program);
      const attribute = (name, size, offset) => {
        const location = gl.getAttribLocation(this.program, name);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, STRIDE*4, offset*4);
      };
      attribute('aFinal', 3, 0);
      attribute('aStart', 3, 3);
      attribute('aColor', 4, 6);
      attribute('aMeta', 4, 10);
      this.uniforms = {};
      for (const name of ['uViewport', 'uScale', 'uDpr', 'uTime', 'uRotation', 'uPass']) {
        this.uniforms[name] = gl.getUniformLocation(this.program, name);
      }
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.clearColor(0.003, 0.004, 0.014, 1);
      this.resize(canvas.clientWidth || window.innerWidth,
        canvas.clientHeight || window.innerHeight, window.devicePixelRatio || 1);
    }

    setReducedMotion(value) { this.reducedMotion = Boolean(value); }

    resize(width, height, dpr = 1) {
      this.width = Math.max(1, width);
      this.height = Math.max(1, height);
      this.dpr = clamp(dpr, 1, 2);
      this.scale = Math.min(this.height*0.183, this.width*0.225);
      if (!this.available) return;
      const pixelWidth = Math.max(1, Math.round(this.width*this.dpr));
      const pixelHeight = Math.max(1, Math.round(this.height*this.dpr));
      if (this.canvas.width !== pixelWidth) this.canvas.width = pixelWidth;
      if (this.canvas.height !== pixelHeight) this.canvas.height = pixelHeight;
      this.gl.viewport(0, 0, pixelWidth, pixelHeight);
    }

    start(nowMs) {
      this.started = true;
      this.startAt = Number.isFinite(nowMs) ? nowMs : performance.now();
      this.time = this.reducedMotion ? 12 : 0;
      this.rotation = 0;
    }

    getMetrics() {
      return {
        time: this.time,
        progress: this.started ? smooth(1.2, 9.2, this.time) : 0,
        rotation: this.rotation,
        centerX: this.width*0.5,
        centerY: this.height*0.525,
        scale: this.scale,
        started: this.started
      };
    }

    project(x, y, z) {
      const cs = Math.cos(this.rotation);
      const sn = Math.sin(this.rotation);
      const tx = x*cs-z*sn;
      const tz = x*sn+z*cs;
      const viewY = y*Math.cos(PITCH)-tz*Math.sin(PITCH);
      const viewZ = y*Math.sin(PITCH)+tz*Math.cos(PITCH);
      const perspective = CAMERA/Math.max(1.5, CAMERA-viewZ);
      const sx = this.width*0.5 + tx*this.scale*perspective;
      const sy = this.height*0.525 - viewY*this.scale*perspective;
      return {
        x: sx, y: sy, scale: this.scale*perspective,
        depth: viewZ, front: tz >= 0,
        visible: sx >= -80 && sx <= this.width+80 &&
          sy >= -80 && sy <= this.height+80 && viewZ < CAMERA-1.5
      };
    }

    render(nowMs = performance.now()) {
      if (!this.available) return;
      if (this.started) {
        this.time = this.reducedMotion ? 12 : Math.max(0, (nowMs-this.startAt)/1000);
        this.rotation = this.reducedMotion ? 0 : this.time*0.108;
      }
      const gl = this.gl;
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(this.program);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      gl.uniform2f(this.uniforms.uViewport, this.width, this.height);
      gl.uniform1f(this.uniforms.uScale, this.scale);
      gl.uniform1f(this.uniforms.uDpr, this.dpr);
      gl.uniform1f(this.uniforms.uTime, this.time);
      gl.uniform1f(this.uniforms.uRotation, this.rotation);
      // A soft broad pass followed by sharply focused points gives a bloom-like glow.
      gl.uniform1f(this.uniforms.uPass, 1);
      gl.drawArrays(gl.POINTS, 0, this.count);
      gl.uniform1f(this.uniforms.uPass, 0);
      gl.drawArrays(gl.POINTS, 0, this.count);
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
