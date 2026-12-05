/* A fixed-camera, monochrome particle Christmas tree. Particle positions are
   generated once; WebGL animates the opening trace, dust disc and tree. */
(() => {
  'use strict';

  const TAU = Math.PI * 2;
  const STRIDE = 14;
  const CAMERA = 8;
  const PITCH = 0.16;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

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

    vec3 tracePath(float f) {
      float taper = 1.0-f;
      float turn = f*22.0;
      return vec3(
        mix(-5.25, 0.0, f) + sin(turn)*(.28*taper+.015),
        mix(-.34, 2.03, f) + sin(f*6.28)*.065,
        cos(turn)*(.38*taper+.014)
      );
    }

    void main() {
      float kind = aMeta.z;
      float seed = aMeta.w;
      float phase = aMeta.y;
      float time = uTime;
      float pulse = .88 + .12*sin(time*(1.2+seed*1.1)+phase);
      float sparkle = pow(max(0.0, sin(time*(1.45+seed*2.5)+phase*2.4)), 17.0);
      vec3 p = aFinal;
      float alpha = aColor.a;
      float size = aMeta.x;

      if (kind < .5) {
        // Sparse white-pink snow moves independently of the scene.
        float y = 1.15 - mod((1.15-p.y)+time*(.030+seed*.055), 2.30);
        vec2 snow = vec2(p.x+sin(time*.13+phase)*.003, y);
        gl_Position = vec4(snow, 0.0, 1.0);
        gl_PointSize = max(1.0, size*uDpr*(uPass > .5 ? 2.2 : 1.0));
        vColor = vec4(aColor.rgb, alpha*(.70+pulse*.30));
        vKind = kind;
        vSpark = sparkle;
        return;
      }

      if (kind < 1.5) {
        // A fine magenta helix is revealed by the traveling lead point.
        float lead = clamp((time-.18)/2.58, 0.0, 1.0);
        p = tracePath(aFinal.x) + aStart*.035;
        alpha *= ease(0.02, .34, time)
              * (1.0-ease(2.77, 3.43, time))
              * (1.0-ease(lead-.018, lead+.010, aFinal.x));
      } else if (kind < 2.5) {
        // Bright dot traveling at a constant rate along the line.
        float lead = clamp((time-.18)/2.58, 0.0, 1.0);
        p = tracePath(lead) + aFinal;
        alpha *= ease(.16, .32, time)*(1.0-ease(2.76, 3.06, time));
        size *= 1.0+sparkle*.55;
      } else if (kind < 3.5) {
        // Short-lived cross-shaped sparks released behind the lead dot.
        float born = .18+phase*2.58;
        float age = max(0.0, time-born);
        p = tracePath(phase) + aStart*age*.54;
        alpha *= ease(born, born+.035, time)
              * (1.0-ease(born+.09, born+.58, time));
        size *= 1.0+sparkle*.70;
      } else if (kind < 4.5) {
        // Dust is drawn to a flat rotating nebula, then spirals up into tiers.
        float height = clamp((aFinal.y+1.75)/3.56, 0.0, 1.0);
        float gather = ease(2.72+seed*.12, 4.30+seed*.20, time);
        float grow = ease(4.45+height*2.90+seed*.15,
                          5.20+height*2.90+seed*.15, time);
        vec3 wander = aStart + vec3(
          sin(time*.35+phase)*.08,
          cos(time*.30+phase)*.05,
          sin(time*.27+phase)*.08
        );
        float discAngle = phase+time*.21;
        float discRadius = .13+sqrt(seed)*2.55;
        vec3 disc = vec3(cos(discAngle)*discRadius,
          -1.80+sin(phase*8.0)*.013,
          sin(discAngle)*discRadius*.64);
        p = mix(wander, disc, gather);
        vec3 rising = mix(disc, aFinal, grow);
        float spiral = (1.0-grow)*grow*14.0;
        float cs = cos(spiral);
        float sn = sin(spiral);
        rising.xz = mat2(cs, -sn, sn, cs)*rising.xz;
        p = mix(p, rising, grow);
        // The branch edges briefly exhale, then settle into a hollow cone.
        float swell = ease(5.15+height*2.9, 5.48+height*2.9, time)
          *(1.0-ease(5.60+height*2.9, 6.37+height*2.9, time));
        p.xz *= 1.0+swell*.075;
        p.xz *= 1.0+.008*sin(time*.72+phase);
        alpha *= (.04+.28*gather+.68*grow)*(.78+pulse*.22);
        size *= 1.0+sparkle*.26;
      } else if (kind < 5.5) {
        // The luminous ribbon winds upward after the tree is fully formed.
        float height = clamp((aFinal.y+1.70)/3.52, 0.0, 1.0);
        float reveal = ease(8.52+height*1.67, 8.80+height*1.67, time);
        p = aFinal;
        p.xz *= 1.0+.012*sin(time*.84+phase);
        alpha *= reveal*(.77+pulse*.23);
        size *= 1.0+sparkle*.46;
      } else if (kind < 6.5) {
        // Small heart of particles at the tip.
        alpha *= ease(10.33+seed*.18, 11.32+seed*.18, time);
        p.y += .011*sin(time*.91+phase);
        size *= 1.0+sparkle*.30;
      } else if (kind < 7.5) {
        // A tiny gift, built from particles rather than a textured prop.
        alpha *= ease(5.8+seed*.18, 7.25+seed*.18, time);
        size *= 1.0+sparkle*.24;
      } else {
        // A low nebula disc persists under the tree and slowly turns.
        float cs = cos(time*.13);
        float sn = sin(time*.13);
        p.xz = mat2(cs, -sn, sn, cs)*p.xz;
        alpha *= ease(2.77+seed*.16, 4.28+seed*.16, time)
          *(.78+pulse*.22);
        size *= 1.0+sparkle*.19;
      }

      // Camera stays fixed. Only the dust and light evolve.
      float cs = cos(uRotation);
      float sn = sin(uRotation);
      vec3 turned = vec3(p.x*cs-p.z*sn, p.y, p.x*sn+p.z*cs);
      float pitchC = cos(.16);
      float pitchS = sin(.16);
      float viewY = turned.y*pitchC-turned.z*pitchS;
      float viewZ = turned.y*pitchS+turned.z*pitchC;
      float perspective = 8.0/max(1.5, 8.0-viewZ);
      vec2 pixel = vec2(
        uViewport.x*.5 + turned.x*uScale*perspective,
        uViewport.y*.56 - viewY*uScale*perspective
      );
      gl_Position = vec4(pixel/uViewport*2.0-1.0, 0.0, 1.0);
      gl_Position.y = -gl_Position.y;
      float pixelSize = size*uDpr*perspective;
      if (kind > 3.5 && kind < 4.5) {
        pixelSize = max(2.25*uDpr, pixelSize*1.18);
      }
      gl_PointSize = clamp(
        pixelSize*(uPass > .5 ? 2.75 : 1.0),
        1.0, 52.0
      );
      vColor = vec4(aColor.rgb, alpha*(.77+pulse*.23));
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
      float tree = step(3.5, vKind)*(1.0-step(4.5, vKind));
      float core = exp(-radius*mix(26.0, 6.0, tree));
      float bloom = exp(-radius*mix(5.8, 3.0, tree));
      float rays = exp(-abs(q.x)*29.0)*exp(-abs(q.y)*1.55)
                 + exp(-abs(q.y)*29.0)*exp(-abs(q.x)*1.55);
      float flare = rays*vSpark*.19;
      float strength = uPass > .5
        ? bloom*.095 + flare*.045
        : core*.63 + bloom*.16 + flare;
      if (vKind < .5) strength *= .75;
      if (vKind > .5 && vKind < 1.5) strength *= uPass > .5 ? .76 : .82;
      if (vKind > 1.5 && vKind < 2.5) strength *= 1.55;
      if (vKind > 2.5 && vKind < 3.5) strength += rays*.22;
      if (vKind > 3.5 && vKind < 4.5)
        strength *= uPass > .5 ? .58 : .66;
      if (vKind > 4.5 && vKind < 5.5)
        strength *= uPass > .5 ? .72 : .79;
      if (vKind > 5.5 && vKind < 6.5)
        strength *= uPass > .5 ? .87 : 1.05;
      if (vKind > 7.5)
        strength *= uPass > .5 ? .52 : .66;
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
    const random = randomSource(0xdec2507);
    const points = [];
    const rand = () => random();
    const between = (a, b) => a + (b-a)*rand();
    const add = (position, start, color, size, kind,
      phase = rand()*TAU, seed = rand()) => {
      points.push(...position, ...start, ...color,
        size, phase, kind, seed);
    };
    const scatter = () => {
      const a = rand()*TAU;
      const r = between(1.6, 5.0);
      return [
        Math.cos(a)*r,
        between(-2.15, 2.1),
        Math.sin(a)*r
      ];
    };
    const addTree = (position, color, size, phase = rand()*TAU) => {
      add(position, scatter(), color, size, 4, phase);
    };
    const pink = (alpha) => [1, between(.43, .72), between(.68, .87), alpha];
    const pearl = (alpha) => [1, between(.78, .96), between(.87, .99), alpha];

    // A handful of soft falling lights against pure black.
    for (let i = 0, n = compact ? 440 : 900; i < n; i++) {
      const p = [between(-1, 1), between(-1, 1), 0];
      add(p, p,
        rand() < .16 ? pearl(between(.06, .20))
                     : pink(between(.04, .16)),
        between(1.0, 2.3), 0);
    }

    // The opening trace is a thin multi-filament stroke.
    for (let strand = 0; strand < 3; strand++) {
      const n = compact ? 540 : 1040;
      for (let i = 0; i < n; i++) {
        const u = (i+rand()*.50)/n;
        add([u, 0, 0],
          [between(-.04,.04), between(-.04,.04),
           between(-.04,.04)],
          strand === 1
            ? pearl(between(.16, .42))
            : pink(between(.20, .55)),
          strand === 1 ? between(1.1, 2.1) : between(1.0, 2.8),
          1);
      }
    }

    // Compact glowing lead point and cross-flare.
    for (let i = 0, n = compact ? 55 : 95; i < n; i++) {
      add([between(-.034,.034), between(-.034,.034),
           between(-.020,.020)],
        [0,0,0],
        i < 12 ? pearl(between(.48, .85))
               : pink(between(.17, .52)),
        i < 12 ? between(4.0, 8.0) : between(1.6, 4.4), 2);
    }

    // Sparks fan briefly from the traveled portion of the trace.
    for (let i = 0, n = compact ? 390 : 790; i < n; i++) {
      const f = rand();
      const angle = rand()*TAU;
      add([f,0,0],
        [Math.cos(angle)*between(.04,.30),
         Math.sin(angle)*between(.04,.30),
         between(-.10,.10)],
        rand() < .26 ? pearl(between(.28,.67))
                     : pink(between(.25,.63)),
        rand() < .12 ? between(3.1, 6.0) : between(1.2, 3.0),
        3, f);
    }

    // Seven layered skirts. Separate branch tendrils keep the cone airy.
    const tiers = 7;
    const branches = compact ? 12 : 18;
    const leavesPerBranch = compact ? 100 : 175;
    for (let tier = 0; tier < tiers; tier++) {
      const y0 = -1.75 + tier*.50;
      const radius = 1.77*Math.pow(1-tier/7.3, .88);
      const skirtHeight = .68-tier*.024;
      for (let branch = 0; branch < branches; branch++) {
        const bearing = branch/branches*TAU+tier*.37;
        for (let leaf = 0; leaf < leavesPerBranch; leaf++) {
          const along = Math.pow(rand(), .72);
          const angle = bearing+along*.19+between(-.11,.11);
          const r = radius*(.07+.93*along) *
            (1+.046*Math.sin(angle*branches+tier*1.5));
          const y = y0+skirtHeight*Math.pow(1-along,.80)
            +between(-.070,.070);
          const rim = along > .78;
          const color = along < .35
            ? pearl(between(.30,.58))
            : rim
              ? pink(between(.40,.67))
              : rand() < .37
                ? pearl(between(.26,.48))
                : pink(between(.28,.53));
          addTree([Math.cos(angle)*r,y,Math.sin(angle)*r],
            color, rim && rand()<.18
              ? between(3.1,6.4) : between(1.6,3.5));
        }
      }
    }

    // Denser near-white core remains pointillist, with gaps between tiers.
    for (let i=0, n=compact ? 5500 : 14600; i<n; i++) {
      const tier = Math.floor(rand()*tiers);
      const radius = 1.60*Math.pow(1-tier/7.3,.88);
      const radial = Math.pow(rand(),1.50)*radius;
      const a = rand()*TAU;
      const y = -1.75+tier*.50+
        (.65-tier*.024)*(1-radial/radius)+between(-.075,.075);
      addTree([Math.cos(a)*radial,y,Math.sin(a)*radial],
        rand()<.76 ? pearl(between(.22,.43))
                   : pink(between(.22,.39)),
        between(1.4,3.0));
    }

    // Pink-edged scalloped branch rims glow without becoming continuous mesh.
    for (let tier=0; tier<tiers; tier++) {
      const n=compact ? 310 : 760;
      const radius=1.77*Math.pow(1-tier/7.3,.88);
      const y0=-1.75+tier*.50;
      for (let i=0; i<n; i++) {
        const a=(i+rand()*.8)/n*TAU;
        const r=radius*between(.86,1.045)
          *(1+.06*Math.cos(a*branches-tier*1.5));
        const y=y0+.068*Math.cos(a*branches-tier*1.5)
          +between(-.046,.05);
        addTree([Math.cos(a)*r,y,Math.sin(a)*r],
          rand()<.16 ? pearl(between(.39,.68))
                     : pink(between(.39,.67)),
          between(2.0,4.9),a);
      }
    }

    // A single ribbon is made of three thin interleaved luminous filaments.
    for (let strand=0; strand<3; strand++) {
      const n=compact ? 700 : 1500;
      const offset=(strand-1)*.035;
      for (let i=0; i<n; i++) {
        const f=(i+rand()*.55)/n;
        const angle=f*TAU*5.20+offset;
        const r=(1.81*Math.pow(1-f,.89)+.025)
          *(1+.028*Math.sin(f*TAU*7));
        const p=[
          Math.cos(angle)*(r+between(-.035,.035)),
          -1.69+f*3.51+between(-.04,.04),
          Math.sin(angle)*(r+between(-.035,.035))
        ];
        add(p,p,strand===1
          ? pearl(between(.35,.70))
          : pink(between(.37,.74)),
          rand()<.04 ? between(5.0,8.0) : between(1.9,4.3),
          5,angle);
      }
    }

    // Small heart-shaped topper, outline plus a sparse pearly interior.
    const heart = (a) => [
      Math.pow(Math.sin(a),3)*.21,
      (13*Math.cos(a)-5*Math.cos(2*a)
       -2*Math.cos(3*a)-Math.cos(4*a))*.012
    ];
    for (let i=0, n=compact ? 360 : 720; i<n; i++) {
      const a=(i+rand()*.7)/n*TAU;
      const [x,y]=heart(a);
      const p=[x+between(-.006,.006),2.04+y,between(-.015,.015)];
      add(p,p,i%5===0 ? pearl(between(.47,.78))
                      : pink(between(.41,.76)),
        between(1.7,3.5),6);
    }
    for (let i=0, n=compact ? 130 : 300; i<n; i++) {
      const a=rand()*TAU;
      const [x,y]=heart(a);
      const factor=Math.sqrt(rand())*.83;
      const p=[x*factor,2.04+y*factor,between(-.012,.012)];
      add(p,p,pearl(between(.21,.47)),
        between(1.2,2.6),6);
    }

    // A gift box made of line-sampled particles at the foot of the tree.
    const giftLine=(x1,y1,x2,y2,count,bright=false) => {
      for(let i=0;i<count;i++) {
        const f=(i+rand()*.3)/count;
        const p=[
          x1+(x2-x1)*f+between(-.005,.005),
          y1+(y2-y1)*f+between(-.005,.005),
          between(-.015,.015)
        ];
        add(p,p,bright ? pearl(between(.37,.68))
                       : pink(between(.29,.57)),
          between(1.4,3.2),7);
      }
    };
    const giftY=-1.84;
    giftLine(-.18,giftY-.12,.18,giftY-.12,72);
    giftLine(-.18,giftY-.12,-.18,giftY+.13,52);
    giftLine(.18,giftY-.12,.18,giftY+.13,52);
    giftLine(-.18,giftY+.13,.18,giftY+.13,68,true);
    giftLine(-.21,giftY+.13,.21,giftY+.13,75,true);
    giftLine(-.21,giftY+.13,-.21,giftY+.20,38);
    giftLine(.21,giftY+.13,.21,giftY+.20,38);
    giftLine(-.21,giftY+.20,.21,giftY+.20,75,true);
    giftLine(0,giftY-.12,0,giftY+.20,84,true);
    giftLine(-.18,giftY+.015,.18,giftY+.015,54);
    for(let i=0;i<100;i++) {
      const a=rand()*TAU;
      const side=i%2 ? -1 : 1;
      const x=side*(.048+.04*Math.cos(a));
      const y=giftY+.225+.031*Math.sin(a);
      add([x,y,between(-.01,.01)],[x,y,0],
        pearl(between(.24,.55)),between(1.2,2.8),7);
    }

    // A persistent, nearly flat pink nebula and concentric ground glow.
    for(let i=0,n=compact ? 1400 : 3400;i<n;i++) {
      const a=rand()*TAU;
      const r=Math.pow(rand(),.58)*2.60;
      const p=[
        Math.cos(a)*r,
        -1.86+between(-.016,.016),
        Math.sin(a)*r*.72
      ];
      add(p,p,rand()<.21 ? pearl(between(.06,.19))
                        : pink(between(.07,.24)),
        between(1.2,3.0),8);
    }
    for(let ring=0;ring<6;ring++) {
      const n=compact ? 95 : 205;
      const radius=.46+ring*.39;
      for(let i=0;i<n;i++) {
        const a=(i+rand()*.8)/n*TAU;
        const r=radius+between(-.025,.025);
        const p=[Math.cos(a)*r,-1.86,Math.sin(a)*r*.72];
        add(p,p,pink(between(.12,.33)),between(1.3,2.8),8,a);
      }
    }

    return new Float32Array(points);
  }

  class TreeParticleScene {
    constructor(canvas) {
      this.canvas = canvas;
      this.gl = canvas && canvas.getContext('webgl', {
        alpha:false, antialias:false, premultipliedAlpha:false,
        depth:false, stencil:false, powerPreference:'high-performance'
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
      this.data = createParticles(
        Math.min(window.innerWidth,window.innerHeight)<650
      );
      this.count = this.data.length/STRIDE;
      this.buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
      gl.bufferData(gl.ARRAY_BUFFER,this.data,gl.STATIC_DRAW);
      gl.useProgram(this.program);
      const attribute=(name,size,offset)=>{
        const location=gl.getAttribLocation(this.program,name);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(
          location,size,gl.FLOAT,false,STRIDE*4,offset*4
        );
      };
      attribute('aFinal',3,0);
      attribute('aStart',3,3);
      attribute('aColor',4,6);
      attribute('aMeta',4,10);
      this.uniforms={};
      for(const name of [
        'uViewport','uScale','uDpr','uTime','uRotation','uPass'
      ]) {
        this.uniforms[name]=gl.getUniformLocation(this.program,name);
      }
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
      gl.clearColor(0,0,0,1);
      this.resize(
        canvas.clientWidth||window.innerWidth,
        canvas.clientHeight||window.innerHeight,
        window.devicePixelRatio||1
      );
    }

    setReducedMotion(value) {
      this.reducedMotion=Boolean(value);
    }

    resize(width,height,dpr=1) {
      this.width=Math.max(1,width);
      this.height=Math.max(1,height);
      this.dpr=clamp(dpr,1,2);
      this.scale=Math.min(this.height*.135,this.width*.18);
      if(!this.available) return;
      const pixelWidth=Math.max(1,Math.round(this.width*this.dpr));
      const pixelHeight=Math.max(1,Math.round(this.height*this.dpr));
      if(this.canvas.width!==pixelWidth) this.canvas.width=pixelWidth;
      if(this.canvas.height!==pixelHeight) this.canvas.height=pixelHeight;
      this.gl.viewport(0,0,pixelWidth,pixelHeight);
    }

    start(nowMs) {
      this.started=true;
      this.startAt=Number.isFinite(nowMs)?nowMs:performance.now();
      this.time=this.reducedMotion?14:0;
      this.rotation=0;
    }

    getMetrics() {
      return {
        time:this.time,
        progress:this.started?smooth(.18,11.5,this.time):0,
        rotation:0,
        centerX:this.width*.5,
        centerY:this.height*.56,
        scale:this.scale,
        started:this.started
      };
    }

    project(x,y,z) {
      const viewY=y*Math.cos(PITCH)-z*Math.sin(PITCH);
      const viewZ=y*Math.sin(PITCH)+z*Math.cos(PITCH);
      const perspective=CAMERA/Math.max(1.5,CAMERA-viewZ);
      const sx=this.width*.5+x*this.scale*perspective;
      const sy=this.height*.56-viewY*this.scale*perspective;
      return {
        x:sx,y:sy,scale:this.scale*perspective,
        depth:viewZ,front:z>=0,
        visible:sx>=-80&&sx<=this.width+80&&
          sy>=-80&&sy<=this.height+80&&viewZ<CAMERA-1.5
      };
    }

    render(nowMs=performance.now()) {
      if(!this.available) return;
      if(this.started) {
        this.time=this.reducedMotion?14:
          Math.max(0,(nowMs-this.startAt)/1000);
        this.rotation=0;
      }
      const gl=this.gl;
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(this.program);
      gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
      gl.uniform2f(this.uniforms.uViewport,this.width,this.height);
      gl.uniform1f(this.uniforms.uScale,this.scale);
      gl.uniform1f(this.uniforms.uDpr,this.dpr);
      gl.uniform1f(this.uniforms.uTime,this.time);
      gl.uniform1f(this.uniforms.uRotation,0);
      gl.uniform1f(this.uniforms.uPass,1);
      gl.drawArrays(gl.POINTS,0,this.count);
      gl.uniform1f(this.uniforms.uPass,0);
      gl.drawArrays(gl.POINTS,0,this.count);
    }

    destroy() {
      if(!this.available) return;
      this.gl.deleteBuffer(this.buffer);
      this.gl.deleteProgram(this.program);
      this.available=false;
    }
  }

  window.TreeParticleScene=TreeParticleScene;
})();
