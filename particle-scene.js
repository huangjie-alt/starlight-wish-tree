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
        // Pinpoint stars stay neutral white outside the northern lights.
        float depth = 0.62 + seed*0.38;
        gl_Position = vec4(p.xy, 0.0, 1.0);
        gl_PointSize = pointSize*uDpr*(uPass > 0.5 ? 2.3 : 1.0);
        vColor = vec4(aColor.rgb, alpha*(0.68 + pulse*0.32)*depth);
        vKind = kind;
        vSpark = sparkle;
        return;
      }

      if (kind < 1.5) {
        // Seven skirts of branches grow from the galaxy, bottom to top.
        float height = clamp((p.y+1.88)/3.94, 0.0, 1.0);
        float begin = 4.0 + height*3.55 + seed*0.28;
        float reveal = ease(begin, begin+1.16, uTime);
        vec3 sprout = vec3(p.x*0.15, -2.01+height*2.0, p.z*0.15);
        p = mix(sprout, p, reveal);
        alpha *= reveal*(0.76 + sparkle*0.30);
        pointSize *= 1.0 + sparkle*0.24;
      } else if (kind < 2.5) {
        // Bright scalloped rims and pearl spirals follow the growing boughs.
        float height = clamp((p.y+1.88)/3.94, 0.0, 1.0);
        float begin = 4.32 + height*3.65 + seed*0.22;
        float reveal = ease(begin, begin+1.22, uTime);
        vec3 sprout = vec3(p.x*0.24, -2.02+height*2.15, p.z*0.24);
        p = mix(sprout, p, reveal);
        alpha *= reveal*(0.82 + sparkle*0.30);
        pointSize *= 1.0 + sparkle*0.43;
      } else if (kind < 3.5) {
        // A little rose galaxy erupts from the gift after the fountain gathers.
        float launch = 0.55 + seed*0.9;
        float rise = ease(launch, launch+1.85, uTime);
        float burst = ease(2.8+seed*0.32, 4.35+seed*0.32, uTime);
        float angle = aMeta.y + rise*13.5 + uTime*2.6;
        vec3 fountain = vec3(cos(angle)*(0.035+rise*0.18),
                             -2.04+rise*2.86,
                             sin(angle)*(0.035+rise*0.18));
        p = mix(fountain, p, burst);
        float discTurn = uTime*0.16*burst;
        p.xz = mat2(cos(discTurn), sin(discTurn),
                    -sin(discTurn), cos(discTurn))*p.xz;
        alpha *= ease(launch, launch+0.25, uTime)*(0.64+burst*0.36);
        pointSize *= 1.0 + sparkle*0.24;
      } else if (kind < 4.5) {
        // The fast pink fountain spirals upward from the opened gift.
        float launch = 0.58 + seed*1.10;
        float rise = ease(launch, launch+1.62, uTime);
        float angle = aMeta.y + rise*17.0 + uTime*7.8;
        float radius = 0.035 + rise*0.30;
        p = vec3(cos(angle)*radius,
                 -2.04+rise*3.30,
                 sin(angle)*radius);
        alpha *= ease(launch, launch+0.18, uTime)
                 *(1.0-ease(2.85+seed*0.45, 3.95+seed*0.45, uTime));
        pointSize *= 1.0 + sparkle*0.28;
      } else if (kind < 5.5) {
        // A compact star-like glint replaces the former heart topper.
        alpha *= ease(7.5 + seed*0.25, 9.1 + seed*0.25, uTime);
        pointSize *= 1.0 + sparkle*0.48;
      } else {
        // Fine flecks rise between the layered skirts.
        float height = clamp((p.y+1.88)/3.94, 0.0, 1.0);
        float reveal = ease(4.2+height*3.6+seed*0.3,
                            5.4+height*3.6+seed*0.3, uTime);
        p = mix(vec3(p.x*0.14, -2.0+height*1.9, p.z*0.14), p, reveal);
        alpha *= reveal*(0.70 + pulse*0.30);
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

    // Polar-night stars: small white points, with a few icy glints.
    for (let i = 0, n = compact ? 1050 : 1900; i < n; i++) {
      const icy = rand() < 0.15;
      const brightness = between(0.18, 0.65);
      add([between(-1, 1), between(-1, 1), 0], [0, 0, 0],
        icy ? [0.80, 0.91, 1, brightness] : [1, 0.97, 1, brightness],
        rand() < 0.018 ? between(3.8, 6.2) : between(1.1, 2.9), 0);
    }

    // Seven overlapping skirts, with loose fringes like the photographed tree.
    const tiers = 7;
    const branches = compact ? 14 : 18;
    const leavesPerBranch = compact ? 110 : 180;
    for (let tier = 0; tier < tiers; tier++) {
      const y0 = -1.83 + tier*0.54;
      const radius = 1.68*Math.pow(1-tier/7.35, 0.84);
      const skirtHeight = 0.68 - tier*0.022;
      for (let branch = 0; branch < branches; branch++) {
        const angle = branch/branches*TAU + tier*0.34;
        for (let leaf = 0; leaf < leavesPerBranch; leaf++) {
          const along = Math.pow(rand(), 0.71);
          const branchAngle = angle + along*0.18 + between(-0.14, 0.14);
          const spread = radius*(0.045+0.955*along) *
            (1 + 0.035*Math.sin(branchAngle*branches + tier));
          const x = Math.cos(branchAngle)*spread;
          const z = Math.sin(branchAngle)*spread;
          const y = y0 + skirtHeight*Math.pow(1-along, 0.83) +
            between(-0.078, 0.078);
          const rim = along > 0.80;
          const hue = rand();
          let color;
          if (rim && hue < 0.55) color = [1, 0.85, 0.96, between(0.47, 0.80)];
          else if (hue < 0.40) color = [1, 0.66, 0.86, between(0.36, 0.70)];
          else if (hue < 0.76) color = [1, 0.47, 0.75, between(0.32, 0.65)];
          else if (hue < 0.94) color = [0.92, 0.72, 1, between(0.30, 0.58)];
          else color = [0.77, 0.88, 1, between(0.27, 0.50)];
          const origin = [0, -2.04, 0];
          add([x, y, z], origin, color,
            rim && rand() < 0.17 ? between(4.1, 7.7) : between(1.9, 4.1), 1);
        }
      }
    }

    // A bright soft core gives the skirts their full, snowy silhouette.
    for (let i = 0, n = compact ? 4400 : 9200; i < n; i++) {
      const tier = Math.floor(rand()*tiers);
      const along = rand();
      const radius = 1.61*Math.pow(1-tier/7.35, 0.84);
      const r = radius*Math.sqrt(rand())*(0.12+0.88*along);
      const a = rand()*TAU;
      const p = [r*Math.cos(a), -1.83+tier*0.54+
        (0.67-tier*0.022)*(1-along)+between(-0.06, 0.06), r*Math.sin(a)];
      const start = [0, -2.04, 0];
      const tint = rand();
      add(p, start, tint < 0.23
        ? [1, 0.84, 0.96, between(0.20, 0.44)]
        : tint < 0.68
          ? [1, 0.56, 0.81, between(0.18, 0.42)]
          : [0.91, 0.72, 1, between(0.17, 0.38)], between(1.7, 3.3), 1);
    }

    // Bright scalloped edges describe each of the seven tiers.
    for (let tier = 0; tier < tiers; tier++) {
      const n = compact ? 360 : 760;
      const radius = 1.68*Math.pow(1-tier/7.35, 0.84);
      const y0 = -1.83+tier*0.54;
      for (let i = 0; i < n; i++) {
        const a = (i+rand()*0.9)/n*TAU;
        const lobe = 1+0.05*Math.cos(a*branches-tier*1.8);
        const r = radius*between(0.88, 1.04)*lobe;
        const y = y0+0.08*Math.cos(a*branches-tier*1.8)+between(-0.045, 0.065);
        add([r*Math.cos(a), y, r*Math.sin(a)], [0, -2.04, 0],
          rand()<0.42 ? [1, 0.94, 1, between(0.43, 0.76)] :
            [1, 0.68, 0.88, between(0.38, 0.70)],
          between(2.2, 5.2), 2);
      }
    }

    // Pearl light spirals up the skirts and finishes at the star core.
    for (let strand = 0; strand < 3; strand++) {
      const n = compact ? [2300, 750, 300][strand] : [4300, 1450, 550][strand];
      for (let i = 0; i < n; i++) {
        const t = (i + rand()*0.86)/n;
        const angle = t*TAU*5.4 + [0, 0.095, -0.11][strand];
        const r = (1.63*Math.pow(1-t, 0.84)+0.045) *
          (1 + 0.038*Math.sin(t*TAU*7));
        const jitter = strand ? 0.09 : 0.045;
        const x = Math.cos(angle)*(r + between(-jitter, jitter));
        const z = Math.sin(angle)*(r + between(-jitter, jitter));
        const y = -1.84 + t*3.86 + between(-jitter, jitter);
        const start = [0, -2.04, 0];
        const color = strand === 0
          ? [1, 0.91, 0.98, between(0.46, 0.78)]
          : strand === 1
            ? [1, 0.54, 0.79, between(0.27, 0.52)]
            : [0.76, 0.88, 1, between(0.20, 0.39)];
        add([x, y, z], start, color,
          strand ? between(2.1, 4.4) : between(3.0, 6.4), 2, t);
      }
    }

    // Four curved arms blossom from the gathered fountain into a rose galaxy.
    for (let i = 0, n = compact ? 3600 : 7200; i < n; i++) {
      const arm = Math.floor(rand()*4);
      const r = Math.pow(rand(), 0.72)*2.78;
      const angle = arm*TAU/4 + r*2.12 +
        (rand()+rand()+rand()-1.5)*(0.18+0.075*r);
      const p = [Math.cos(angle)*r, -2.055+between(-0.055, 0.055), Math.sin(angle)*r];
      const hue = rand();
      add(p, [0, -2.04, 0], hue < 0.27
        ? [1, 0.90, 0.98, between(0.28, 0.57)]
        : hue < 0.77
          ? [1, 0.46, 0.76, between(0.23, 0.49)]
          : [0.80, 0.78, 1, between(0.20, 0.43)],
        between(1.6, 4.4), 3);
    }

    // Star dust and fine concentric orbits give the base a galactic halo.
    for (let i = 0, n = compact ? 1450 : 3000; i < n; i++) {
      const a = rand()*TAU;
      const r = Math.pow(rand(), 0.56)*2.95;
      add([Math.cos(a)*r, -2.065+between(-0.035, 0.035), Math.sin(a)*r],
        [0, -2.04, 0], rand()<0.68
          ? [1, 0.61, 0.84, between(0.10, 0.29)]
          : [0.80, 0.85, 1, between(0.10, 0.25)],
        between(1.2, 3.1), 3);
    }
    for (let ring = 0; ring < 10; ring++) {
      const n = compact ? 90+ring*10 : 190+ring*20;
      const r = 0.48+ring*0.27;
      for (let i = 0; i < n; i++) {
        const a = (i+rand()*0.8)/n*TAU+ring*0.23;
        const rad = r+between(-0.028, 0.028);
        add([Math.cos(a)*rad, -2.075+between(-0.02, 0.02), Math.sin(a)*rad],
          [0, -2.04, 0], [1, 0.72, 0.92, between(0.13, 0.34)],
          between(1.3, 3.2), 3);
      }
    }

    // A dense bright stream launches from the gift before the galaxy opens.
    for (let i = 0, n = compact ? 1850 : 3500; i < n; i++) {
      add([0, 0, 0], [0, -2.04, 0], rand()<0.28
        ? [1, 0.94, 1, between(0.36, 0.71)]
        : [1, 0.44, 0.79, between(0.34, 0.69)],
        between(2.3, 5.9), 4);
    }

    // A compact, soft eight-ray glint at the tree tip.
    for (let i = 0, n = compact ? 260 : 470; i < n; i++) {
      const spoke = Math.floor(rand()*8);
      const a = spoke*TAU/8+between(-0.13, 0.13);
      const r = Math.pow(rand(), 1.65)*0.26;
      const x = Math.cos(a)*r;
      const y = 2.05+Math.sin(a)*r;
      const z = between(-0.035, 0.035);
      add([x, y, z], [x, y, z], rand()<0.58
        ? [1, 0.96, 1, between(0.43, 0.85)]
        : [1, 0.62, 0.86, between(0.39, 0.75)],
        between(2.4, 6.3), 5);
    }

    // Sparse bright flecks give the white-pink tree some depth.
    for (let i = 0, n = compact ? 350 : 690; i < n; i++) {
      const t = rand();
      const r = (1.43*Math.pow(1-t, 0.84)+0.04)*Math.sqrt(rand());
      const a = rand()*TAU;
      const p = [r*Math.cos(a), -1.8+t*3.55, r*Math.sin(a)];
      add(p, [0, -2.04, 0],
        [1, 0.79, 0.93, between(0.09, 0.23)], between(6, 11), 6);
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
      this.data = createParticles(Math.min(window.innerWidth, window.innerHeight) < 650);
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
      gl.clearColor(0.001, 0.003, 0.010, 1);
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
        progress: this.started ? smooth(0.6, 9.3, this.time) : 0,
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
