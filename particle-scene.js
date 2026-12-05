/* A realtime cosmic Christmas tree. The GPU animates drifting dust, light
   rivers, layered branches, pearls, star ignition and a soft water mirror. */
(() => {
  'use strict';

  const TAU = Math.PI * 2;
  const STRIDE = 14;
  const CAMERA = 7.5;
  const PITCH = 0.095;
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

    float ease(float a, float b, float x) {
      float t = clamp((x-a)/(b-a), 0.0, 1.0);
      return t*t*(3.0-2.0*t);
    }

    void main() {
      float kind = aMeta.z;
      float seed = aMeta.w;
      float phase = aMeta.y;
      float time = uTime;
      float pulse = 0.84 + 0.16*sin(time*(1.35+seed*1.9)+phase);
      float sparkle = pow(max(0.0, sin(time*(1.8+seed*2.4)+phase*2.2)), 15.0);
      vec3 p = aFinal;
      float alpha = aColor.a;
      float size = aMeta.x;
      const float PI = 3.14159265;

      if (kind < 0.5) {
        // Distant pinpoints drift almost imperceptibly behind the scene.
        vec2 star = p.xy + vec2(sin(time*0.11+phase), cos(time*0.09+phase))*0.002;
        gl_Position = vec4(star, 0.0, 1.0);
        gl_PointSize = max(1.0, size*uDpr*(uPass > 0.5 ? 2.2 : 1.0));
        vColor = vec4(aColor.rgb, alpha*(0.74+pulse*0.26));
        vKind = kind;
        vSpark = sparkle;
        return;
      }

      if (kind < 1.5) {
        // The same dust first swims in a vortex, then settles in seven skirts.
        float height = clamp((aFinal.y+1.85)/3.93, 0.0, 1.0);
        float gather = ease(1.18+seed*0.55, 4.12+seed*0.64, time);
        float grow = ease(3.76+height*2.73+seed*0.23,
                          5.67+height*2.73+seed*0.23, time);
        vec3 wander = aStart + vec3(sin(time*0.48+phase)*0.10,
                                      cos(time*0.36+phase)*0.07,
                                      sin(time*0.39+phase)*0.10);
        float riverAngle = phase + height*21.0 + time*1.4;
        float riverRadius = mix(length(aStart.xz), 0.56+height*0.39, gather);
        vec3 river = vec3(cos(riverAngle)*riverRadius,
                          mix(wander.y, -1.8+height*3.87, gather),
                          sin(riverAngle)*riverRadius);
        p = mix(wander, river, gather);
        p = mix(p, aFinal, grow);
        float swell = ease(5.45+height*2.7, 5.9+height*2.7, time)
                    *(1.0-ease(6.15+height*2.7, 7.0+height*2.7, time));
        p.xz *= 1.0 + swell*0.085;
        alpha *= (0.055+0.36*gather+0.59*grow)*(0.77+pulse*0.23);
        size *= 1.0 + sparkle*0.30;
      } else if (kind < 2.5) {
        // Many fine cyan and gold light rivers climb the conical path.
        float appearing = ease(1.25+seed*0.28, 1.8+seed*0.30, time);
        float fading = 1.0-ease(6.15+seed*0.34, 7.75+seed*0.34, time);
        float travel = fract(aFinal.x + max(0.0, time-1.2)*(0.28+seed*0.12));
        float angle = phase + travel*25.5 + time*0.65;
        float radius = mix(3.62, 0.17, travel) + aFinal.y;
        p = vec3(cos(angle)*radius,
                 mix(-1.58, 2.08, travel)+aFinal.z,
                 sin(angle)*radius);
        alpha *= appearing*fading*(0.62+0.38*sin(travel*PI));
        size *= 1.0 + sparkle*0.32;
      } else if (kind < 3.5) {
        // Pearl ornaments and broken gold chains condense on the branches.
        float arrive = ease(7.75+seed*0.40, 9.05+seed*0.40, time);
        p = mix(aStart, aFinal, arrive);
        alpha *= arrive*(0.79+pulse*0.21);
        size *= 1.0 + sparkle*0.55;
      } else if (kind < 4.5) {
        // The five-point topper ignites when the beam strikes.
        float ignite = ease(9.28+seed*0.12, 9.72+seed*0.10, time);
        float flash = 1.0-ease(9.72, 10.55, time);
        alpha *= ignite*(1.0+flash*0.50);
        size *= 1.0+sparkle*0.62+flash*0.30;
      } else if (kind < 5.5) {
        // A falling soft shaft of light is brief; its glow lingers faintly.
        float beam = ease(8.97+seed*0.20, 9.32+seed*0.20, time)
                   *(1.0-0.88*ease(9.78, 10.85, time));
        p.y += (1.0-ease(9.05, 9.60, time))*0.85;
        alpha *= beam;
      } else if (kind < 6.5) {
        // Expanding shock ring and tiny radial sparks.
        float burst = ease(9.55, 10.35+seed*0.20, time);
        float angle = phase;
        float radius = (0.10+burst*(0.72+seed*0.75));
        p = vec3(cos(angle)*radius,
                 2.12+sin(angle)*radius,
                 aFinal.z);
        alpha *= sin(burst*PI)*(1.0-burst*0.35);
        size *= 1.0+sparkle*0.25;
      } else if (kind < 7.5) {
        // Delayed, softer mirror particles below the 79% waterline.
        float height = clamp((aFinal.y+1.85)/3.93, 0.0, 1.0);
        float reveal = ease(4.15+height*2.77+seed*0.25,
                            6.45+height*2.77+seed*0.25, time);
        p = aFinal;
        alpha *= reveal*(0.42+pulse*0.18);
        size *= 1.65;
      } else if (kind < 8.5) {
        // Free dust never settles; it keeps the void breathing.
        p += vec3(sin(time*0.25+phase)*0.07,
                  cos(time*0.19+phase)*0.055,
                  sin(time*0.21+phase)*0.065);
        alpha *= 0.5+0.5*ease(0.1, 1.1, time);
      } else {
        // Minute glints close to the water plane.
        p.x += sin(time*0.7+phase)*0.025;
        alpha *= ease(6.1, 8.8, time)*(0.60+sparkle*0.40);
      }

      float cs = cos(uRotation);
      float sn = sin(uRotation);
      vec3 turned = vec3(p.x*cs-p.z*sn, p.y, p.x*sn+p.z*cs);
      if (kind > 3.5 && kind < 6.5) turned = p;
      float pitchC = cos(0.095);
      float pitchS = sin(0.095);
      float viewY = turned.y*pitchC-turned.z*pitchS;
      float viewZ = turned.y*pitchS+turned.z*pitchC;
      float perspective = 7.5/max(1.5, 7.5-viewZ);
      float push = mix(0.79, 1.0, ease(0.0, 10.0, time));
      vec2 pixel = vec2(uViewport.x*0.5+turned.x*uScale*perspective*push,
                        uViewport.y*0.56-viewY*uScale*perspective*push);
      if (kind > 6.5 && kind < 7.5) {
        float waterline = uViewport.y*0.79;
        pixel.y = waterline+(waterline-pixel.y)*0.40;
        pixel.x += sin(pixel.y*0.09+time*0.90+phase)*2.2;
        alpha *= 1.0-0.52*clamp((pixel.y-waterline)/(uViewport.y*0.22), 0.0, 1.0);
      }
      gl_Position = vec4(pixel/uViewport*2.0-1.0, 0.0, 1.0);
      gl_Position.y = -gl_Position.y;
      gl_PointSize = clamp(size*uDpr*perspective*(uPass > 0.5 ? 2.85 : 1.0), 1.0, 52.0);
      vColor = vec4(aColor.rgb, alpha*(0.78+pulse*0.22));
      vKind = kind;
      vSpark = sparkle;
    }
  `;

  const fragmentSource = `
    precision mediump float;
    uniform mediump float uPass;
    varying mediump vec4 vColor;
    varying mediump float vKind;
    varying mediump float vSpark;
    void main() {
      vec2 q = gl_PointCoord*2.0-1.0;
      float radius = dot(q,q);
      if (radius > 1.0) discard;
      float core = exp(-radius*25.0);
      float bloom = exp(-radius*5.0);
      float rays = exp(-abs(q.x)*25.0)*exp(-abs(q.y)*1.6)
                 + exp(-abs(q.y)*25.0)*exp(-abs(q.x)*1.6);
      float flare = rays*vSpark*0.20;
      float strength = uPass > 0.5
        ? bloom*0.105+flare*0.055
        : core*0.69+bloom*0.18+flare;
      if (vKind < 0.5) strength *= 0.82;
      // Tens of thousands of tree points share pixels. Keep their cyan/gold
      // channels below additive clipping while the ornaments stay luminous.
      if (vKind > 0.5 && vKind < 1.5) strength *= uPass > 0.5 ? 0.42 : 0.50;
      if (vKind > 3.5 && vKind < 4.5) strength *= 1.65;
      if (vKind > 4.5 && vKind < 5.5) strength = uPass > 0.5 ? bloom*0.17 : bloom*0.22;
      if (vKind > 6.5 && vKind < 7.5) strength = uPass > 0.5 ? bloom*0.075 : core*0.09+bloom*0.075;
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
    const add = (position, start, color, size, kind, phase = rand()*TAU, seed = rand()) => {
      points.push(...position, ...start, ...color, size, phase, kind, seed);
    };
    const scatter = () => {
      const a = rand()*TAU;
      const r = between(2.2, 5.2);
      return [Math.cos(a)*r, between(-2.3, 2.45), Math.sin(a)*r];
    };
    const addTree = (position, color, size, phase = rand()*TAU) => {
      add(position, scatter(), color, size, 1, phase);
      if (rand() < (compact ? 0.18 : 0.17)) {
        add(position, position,
          [color[0]*0.70, color[1]*0.82, color[2]*0.94, color[3]*0.52],
          size*1.28, 7, phase);
      }
    };

    // White pinpoints and a few slightly blue distant stars.
    for (let i = 0, n = compact ? 700 : 1250; i < n; i++) {
      const icy = rand() < 0.16;
      add([between(-1, 1), between(-1, 1), 0], [0, 0, 0],
        icy ? [0.76, 0.91, 1, between(0.18, 0.45)]
            : [1, 1, 1, between(0.18, 0.56)],
        rand() < 0.02 ? between(3.2, 5.3) : between(1.0, 2.3), 0);
    }

    // Loose dust survives the entire sequence and drifts in the black void.
    for (let i = 0, n = compact ? 650 : 1300; i < n; i++) {
      const p = scatter();
      const gold = rand() < 0.22;
      add(p, p, gold
        ? [1, 0.70, 0.27, between(0.04, 0.14)]
        : [0.23, 0.76, 1, between(0.04, 0.13)],
        between(1.1, 2.8), 8);
    }

    // The seven overlapping skirts form a luminous cone with scalloped tips.
    const tiers = 7;
    const branches = compact ? 12 : 20;
    const leavesPerBranch = compact ? 100 : 180;
    for (let tier = 0; tier < tiers; tier++) {
      const y0 = -1.82+tier*0.54;
      const radius = 1.70*Math.pow(1-tier/7.36, 0.84);
      const skirtHeight = 0.71-tier*0.023;
      for (let branch = 0; branch < branches; branch++) {
        const bearing = branch/branches*TAU+tier*0.39;
        for (let leaf = 0; leaf < leavesPerBranch; leaf++) {
          const along = Math.pow(rand(), 0.68);
          const angle = bearing+along*0.21+between(-0.12, 0.12);
          const spread = radius*(0.045+0.955*along) *
            (1+0.036*Math.sin(angle*branches+tier*1.7));
          const y = y0+skirtHeight*Math.pow(1-along, 0.78)+between(-0.076, 0.076);
          const p = [Math.cos(angle)*spread, y, Math.sin(angle)*spread];
          const rim = along > 0.79;
          const hue = rand();
          const color = rim && hue < 0.48
            ? [0.44, 0.93, 1, between(0.43, 0.70)]
            : hue < 0.40
              ? [0.11, 0.68, 1, between(0.31, 0.58)]
              : hue < 0.74
                ? [0.24, 0.81, 1, between(0.29, 0.56)]
                : hue < 0.93
                  ? [1, 0.68, 0.20, between(0.24, 0.47)]
                  : [0.59, 0.91, 1, between(0.27, 0.49)];
          addTree(p, color,
            rim && rand() < 0.16 ? between(3.6, 7.5) : between(1.8, 3.8));
        }
      }
    }

    // Dense inner snow provides depth without turning the tree into a solid mesh.
    for (let i = 0, n = compact ? 4500 : 12000; i < n; i++) {
      const tier = Math.floor(rand()*tiers);
      const radius = 1.63*Math.pow(1-tier/7.36, 0.84);
      const radial = Math.sqrt(rand())*radius;
      const a = rand()*TAU;
      const y = -1.82+tier*0.54+
        (0.70-tier*0.023)*(1-radial/radius)+between(-0.08, 0.08);
      const color = rand() < 0.15
        ? [1, 0.63, 0.18, between(0.19, 0.39)]
        : rand() < 0.45
          ? [0.16, 0.71, 1, between(0.20, 0.44)]
          : [0.36, 0.84, 1, between(0.17, 0.39)];
      addTree([Math.cos(a)*radial, y, Math.sin(a)*radial],
        color, between(1.5, 3.2));
    }

    // A lit fringe on every tier makes the branches pause and bloom outward.
    for (let tier = 0; tier < tiers; tier++) {
      const n = compact ? 380 : 900;
      const radius = 1.70*Math.pow(1-tier/7.36, 0.84);
      const y0 = -1.82+tier*0.54;
      for (let i = 0; i < n; i++) {
        const a = (i+rand()*0.8)/n*TAU;
        const scallop = 1+0.055*Math.cos(a*branches-tier*1.7);
        const r = radius*between(0.86, 1.05)*scallop;
        const y = y0+0.075*Math.cos(a*branches-tier*1.7)+between(-0.05, 0.06);
        addTree([Math.cos(a)*r, y, Math.sin(a)*r],
          rand() < 0.28
            ? [1, 0.72, 0.28, between(0.36, 0.65)]
            : [0.41, 0.88, 1, between(0.36, 0.65)],
          between(2.3, 5.6), a);
      }
    }

    // Eight interlaced spiral filaments carry the eye up the tree.
    for (let strand = 0; strand < 8; strand++) {
      const n = compact ? 420 : 1150;
      const offset = strand/8*TAU;
      for (let i = 0; i < n; i++) {
        const t = (i+rand()*0.70)/n;
        const angle = t*TAU*5.4+offset;
        const r = (1.68*Math.pow(1-t, 0.86)+0.028) *
          (1+0.042*Math.sin(t*TAU*7));
        const jitter = strand < 2 ? 0.045 : 0.082;
        const p = [
          Math.cos(angle)*(r+between(-jitter, jitter)),
          -1.82+t*3.86+between(-jitter, jitter),
          Math.sin(angle)*(r+between(-jitter, jitter))
        ];
        const gold = strand === 1 || strand === 4 || strand === 6;
        addTree(p, gold
          ? [1, 0.72, 0.28, between(0.34, 0.65)]
          : [0.34, 0.87, 1, between(0.34, 0.65)],
          strand < 2 ? between(2.9, 6.0) : between(2.0, 4.5), angle);
      }
    }

    // Twenty-eight slim rivers sweep in from every compass direction.
    const rivers = compact ? 18 : 28;
    const riverDots = compact ? 175 : 320;
    for (let river = 0; river < rivers; river++) {
      const phase = river/rivers*TAU;
      const gold = river % 5 === 0 || river % 7 === 2;
      for (let i = 0; i < riverDots; i++) {
        const progress = (i+rand()*0.45)/riverDots;
        add([progress, between(-0.055, 0.055), between(-0.055, 0.055)],
          [0, 0, 0], gold
            ? [1, 0.68, 0.20, between(0.28, 0.60)]
            : [0.18, 0.76, 1, between(0.28, 0.64)],
          rand() < 0.065 ? between(4.8, 8.8) : between(1.9, 3.8),
          2, phase+between(-0.018, 0.018));
      }
    }

    // Golden pearls condense on each skirt, then broken chains join them.
    for (let tier = 0; tier < tiers; tier++) {
      const radius = 1.70*Math.pow(1-tier/7.36, 0.84);
      const y = -1.82+tier*0.54+0.13;
      const pearls = compact ? 10 : 15;
      for (let j = 0; j < pearls; j++) {
        const a = (j+0.25+tier*0.17)/pearls*TAU;
        const cx = Math.cos(a)*radius*0.92;
        const cz = Math.sin(a)*radius*0.92;
        const n = compact ? 11 : 19;
        for (let k = 0; k < n; k++) {
          const orbit = rand()*TAU;
          const rad = Math.sqrt(rand())*0.047;
          const p = [cx+rad*Math.cos(orbit),
            y+rad*Math.sin(orbit), cz+between(-0.032, 0.032)];
          add(p, [p[0]*0.73, p[1]-0.16, p[2]*0.73],
            [1, 0.65+rand()*0.13, 0.18+rand()*0.15, between(0.42, 0.79)],
            k === 0 ? between(7.0, 10.0) : between(2.1, 5.0), 3);
        }
      }
      const chainCount = compact ? 270 : 560;
      for (let i = 0; i < chainCount; i++) {
        if ((i % 71) > 53 || rand() < 0.10) continue;
        const a = i/chainCount*TAU+tier*0.17;
        const r = radius*(0.88+0.035*Math.sin(a*6+tier));
        const p = [Math.cos(a)*r, y+0.04*Math.sin(a*6), Math.sin(a)*r];
        add(p, [p[0]*0.80, p[1]-0.13, p[2]*0.80],
          [1, 0.66, 0.22, between(0.19, 0.45)], between(1.5, 3.6), 3);
      }
    }

    // Five-point star: outline, sparse inner dust and little rays.
    const starVerts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI/2+i*Math.PI/5;
      const r = i % 2 ? 0.105 : 0.245;
      starVerts.push([Math.cos(a)*r, Math.sin(a)*r]);
    }
    for (let edge = 0; edge < 10; edge++) {
      const a = starVerts[edge];
      const b = starVerts[(edge+1)%10];
      const n = compact ? 25 : 46;
      for (let i = 0; i < n; i++) {
        const f = (i+rand()*0.35)/n;
        const p = [a[0]+(b[0]-a[0])*f, 2.10+a[1]+(b[1]-a[1])*f,
          between(-0.016, 0.016)];
        add(p, p, [1, 0.94, 0.70, between(0.53, 0.95)],
          between(2.8, 6.2), 4);
      }
    }
    for (let i = 0, n = compact ? 120 : 245; i < n; i++) {
      const a = rand()*TAU;
      const r = Math.sqrt(rand())*0.12;
      const p = [Math.cos(a)*r, 2.10+Math.sin(a)*r, between(-0.02, 0.02)];
      add(p, p, [1, 0.86, 0.54, between(0.24, 0.61)],
        between(2.1, 5.5), 4);
    }

    // A descending luminous shaft ends at the star.
    for (let i = 0, n = compact ? 220 : 430; i < n; i++) {
      const height = rand();
      const p = [between(-0.14, 0.14)*(1-height*0.5),
        2.12+height*1.8, between(-0.07, 0.07)];
      add(p, p, [0.78+rand()*0.22, 0.86+rand()*0.14, 1,
        between(0.03, 0.12)],
        between(8.0, 25.0), 5);
    }

    // Shock ring and flyaway sparks at the ignition point.
    for (let i = 0, n = compact ? 330 : 670; i < n; i++) {
      const a = rand()*TAU;
      const p = [0, 0, between(-0.015, 0.015)];
      add(p, p, rand() < 0.55
        ? [1, 0.87, 0.58, between(0.29, 0.70)]
        : [0.73, 0.92, 1, between(0.27, 0.63)],
        between(1.8, 5.6), 6, a);
    }

    // Fine glints skim a shallow mirror surface.
    for (let i = 0, n = compact ? 220 : 560; i < n; i++) {
      const a = rand()*TAU;
      const r = Math.sqrt(rand())*2.7;
      const p = [Math.cos(a)*r, -1.90+between(-0.018, 0.018), Math.sin(a)*r];
      add(p, p, rand() < 0.22
        ? [1, 0.76, 0.43, between(0.09, 0.25)]
        : [0.53, 0.84, 1, between(0.08, 0.23)],
        between(1.1, 3.4), 9);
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
      gl.clearColor(0.0005, 0.0015, 0.006, 1);
      this.resize(canvas.clientWidth || window.innerWidth,
        canvas.clientHeight || window.innerHeight, window.devicePixelRatio || 1);
    }

    setReducedMotion(value) { this.reducedMotion = Boolean(value); }

    resize(width, height, dpr = 1) {
      this.width = Math.max(1, width);
      this.height = Math.max(1, height);
      this.dpr = clamp(dpr, 1, 2);
      this.scale = Math.min(this.height*0.124, this.width*0.19);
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
        progress: this.started ? smooth(1.2, 10.3, this.time) : 0,
        rotation: this.rotation,
        centerX: this.width*0.5,
        centerY: this.height*0.56,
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
      const push = mix(0.79, 1, smooth(0, 10, this.time));
      const sx = this.width*0.5 + tx*this.scale*perspective*push;
      const sy = this.height*0.56 - viewY*this.scale*perspective*push;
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
        this.rotation = this.reducedMotion ? 0 : this.time*0.062 + Math.sin(this.time*0.26)*0.065;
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
