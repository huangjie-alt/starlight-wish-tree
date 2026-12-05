(() => {
  'use strict';
  const main = document.querySelector('.night');
  const picture = document.querySelector('#whale-picture');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2;
  const clamp = value => Math.max(0, Math.min(1, value));
  const smooth = value => { const x = clamp(value); return x*x*(3-2*x); };
  const fract = x => x - Math.floor(x);
  let seed = 2803;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function layer(id) {
    const canvas = document.getElementById(id);
    return {canvas, ctx:canvas.getContext('2d'), w:0, h:0, dpr:1};
  }
  const sky = layer('stars'), sea = layer('swimmer'), writing = layer('writing');
  if (!sky.ctx || !sea.ctx || !writing.ctx || typeof WHALE_ROUTES === 'undefined') return;
  function fit(l) {
    const rect = l.canvas.getBoundingClientRect();
    l.w = rect.width; l.h = rect.height; l.dpr = Math.min(2,devicePixelRatio || 1);
    l.canvas.width = Math.max(1,Math.round(l.w*l.dpr));
    l.canvas.height = Math.max(1,Math.round(l.h*l.dpr));
    l.ctx.setTransform(l.dpr,0,0,l.dpr,0,0);
  }
  function glow(rgb) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const ctx = c.getContext('2d'), grad = ctx.createRadialGradient(32,32,0,32,32,31);
    for (const [stop,alpha] of [[0,.83],[.12,.42],[.33,.18],[.7,.035],[1,0]]) {
      grad.addColorStop(stop,'rgba('+rgb+','+alpha+')');
    }
    ctx.fillStyle = grad; ctx.fillRect(0,0,64,64); return c;
  }
  const mint = glow('72,255,204'), blue = glow('99,155,255'), ice = glow('185,235,255');
  const stars = Array.from({length:340},()=>[random(),random(),random(),random()]);
  const curtains = Array.from({length:220},(_,j)=>({
    u:(j+.4*random())/220, lane:j%2,
    flecks:Array.from({length:23},()=>[random(),random()-.5,random()])
  }));
  function paintSky(t) {
    const {ctx,w,h} = sky;
    ctx.clearRect(0,0,w,h);
    const height = Math.min(h*.30,Math.max(98,w*.18),290);
    ctx.fillStyle = '#d6e9ff';
    for (const [u,v,a,p] of stars) {
      const size = .55+1.05*a*a;
      ctx.globalAlpha = .22+.55*a+.16*Math.sin(p*TAU+t*(.25+a*.5));
      ctx.fillRect(fract(u+t*(.00035+a*.0004))*w,fract(v-t*.00035)*h,size,size);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const col of curtains) {
      const {u,lane,flecks} = col;
      const fold = Math.sin(u*9.2 + lane*1.3 + .19*t + .8*Math.sin(u*11-.13*t));
      const edge = (.50 + .18*fold + .105*Math.sin(u*16.5-.16*t+lane) + .105*lane)*height;
      const cx = w*(1.15*u-.09 + .028*Math.sin(u*18+.12*t+lane));
      const tall = height*(.44 + .21*Math.cos(u*12+lane+.19*t) + .16*(1-fold));
      const power = (.58+.42*Math.sin(u*3.4+.1+lane*.46)**2)*(.78+.22*fold);
      ctx.globalAlpha = (lane ? .105 : .26)*power;
      ctx.drawImage(lane ? blue : mint,cx-w*.032,edge-tall*1.02,w*.064,tall*1.42);
      ctx.fillStyle = lane ? '#9caaff' : '#77ffda';
      for (const [a,b,c] of flecks) {
        const travel = fract(a+t*(.055+.018*c)+u*.45);
        const lift = travel*travel;
        const x = cx + w*(.026*lift + b*.008 + .003*Math.sin(travel*6+u*19+t*.25));
        const y = edge - tall*lift + b*height*.027;
        ctx.globalAlpha = power*(1-travel)*(.28+.6*c);
        const px = .55+.65*c;
        ctx.fillRect(x,y,px,px*(1+2.3*lift));
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  const paths = WHALE_ROUTES.map(([kind,packed])=>{
    const points = Float32Array.from(packed,v=>v*.25);
    let length = 0;
    for (let i=2;i<points.length;i+=2) length += Math.hypot(points[i]-points[i-2],points[i+1]-points[i-1]);
    return {kind,points,last:points.length/2-1,length,speed:(kind===2?15:8)*(0.8+random()*.75),phase:random()};
  });
  const palette = ['#3979a2','#5596be','#78bdd9','#a5dfea','#dcf5ff','#fff8e9'];
  // Travelling groups of points describe long, legible currents across the flank.
  const ribbons = paths.filter(r=>r.kind===2 && r.length>210).filter((_,i)=>i%4===1);
  const lanes = palette.map(()=>[]), dust = palette.map(()=>[]);
  paths.forEach((route,index)=>{
    const n = Math.ceil(route.length*(route.kind===2 ? .24 : .48));
    for (let j=0;j<n;j++) {
      const tone = random();
      const color = tone<.41 ? 0 : tone<.66 ? 1 : tone<.84 ? 2 : tone<.96 ? 3 : 4;
      lanes[color].push({route,index,st:(j+random())/n,off:random()-.5,w:random(),phase:random()*TAU});
    }
  });
  // Retain the eye, jaw pleats and fin details as individual, moving motes.
  // The illustration is sampled here once. The live whale is drawn point by point.
  function sampleDetails() {
    const c = document.createElement('canvas'); c.width=640; c.height=274;
    const ctx = c.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(picture,0,0,640,274);
    const pixels=ctx.getImageData(0,0,640,274).data;
    for(let i=0;i<640*274;i++) {
      const p=i*4, alpha=pixels[p+3]/255, light=(pixels[p]*.22+pixels[p+1]*.6+pixels[p+2]*.18)/255;
      if (random()>alpha*alpha*(.017+.74*light*light)) continue;
      const k=Math.min(5,Math.floor(light*5.7+random()*.65));
      dust[k].push({x:i%640+random(),y:Math.floor(i/640)+random(),p:random()*TAU,s:random(),a:light});
    }
  }
  const wake = Array.from({length:480},()=>[random(),random(),random(),random()]);
  let tailBend = 0;
  function bend(x,y) {
    const f=clamp((x-322)/314);
    return f*f*tailBend + Math.max(0,y-180)*.032*Math.sin(tailBend*.065);
  }
  function paintWhale(t) {
    const {ctx,w,h}=sea;
    ctx.clearRect(0,0,w,h);
    const scale=Math.min(w/685,h/330);
    if(!scale) return;
    const rise = Math.sin(t*.36)*2;
    const offsetX=(w-640*scale)/2+Math.sin(t*.21)*3*scale;
    const offsetY=(h-274*scale)*.53+rise*scale;
    ctx.save(); ctx.translate(offsetX,offsetY); ctx.scale(scale,scale);
    tailBend=12*Math.sin(.73*t)+4*Math.sin(1.03*t);
    // An open current enters on the left, threads the body and leaves the tail.
    const wakeOpacity=.36+.23*(1-smooth(t/7));
    ctx.fillStyle='#80cee6'; ctx.globalAlpha=wakeOpacity;
    for(const [u,v,s,g] of wake) {
      const q=fract(u+t*(.025+.012*s));
      const x=-55+755*q, lane=Math.floor(g*5);
      const y=141+26*Math.sin(q*7.6+t*.28+lane*.39)
          +27*Math.sin(q*3.1+lane*.42)-42*Math.pow(q,3)+(v-.5)*(8+17*Math.sin(q*Math.PI));
      const spot=.65+s;
      ctx.fillRect(x,y,spot,spot*.8);
    }
    const formation=smooth(t/6);
    const stream=1-formation;
    for(const route of paths) route.shift=route.phase+t*route.speed/route.length;
    for(let color=0;color<lanes.length;color++){
      ctx.fillStyle=palette[color];
      ctx.globalAlpha=(color<2?.67:.94)*(.45+.55*formation);
      for(const m of lanes[color]){
        const r=m.route, u=fract(m.st+r.shift);
        const v=u*r.last, k=Math.floor(v)*2, f=v%1;
        let x=r.points[k]+(r.points[k+2]-r.points[k])*f;
        let y=r.points[k+1]+(r.points[k+3]-r.points[k+1])*f;
        x+=m.off*(r.kind===2?3.2:1.7);
        y+=m.off*2.1+Math.sin(m.phase+t*.7)*.53+bend(x,y);
        if(stream>.0001) {
          const delay=1-smooth((t-m.w*1.55)/4.55);
          const drift=(m.index%7-3)*8;
          x-=delay*(165+279*m.w);
          y+=delay*(drift+47*Math.sin(x*.014+t*1.4+m.index%6));
        }
        const glint=Math.cos(u*17.5-t*1.9+r.phase*6);
        const size=(.65+color*.13+m.w*.37)*(glint>.85?1.35:1);
        ctx.fillRect(x,y,size,size*.81);
        if (color>=3 && glint>.75 && r.kind===2) {
          const dx=r.points[k+2]-r.points[k],dy=r.points[k+3]-r.points[k+1];
          ctx.fillRect(x-dx*.55,y-dy*.55,size*.64,size*.55);
        }
      }
      ctx.globalAlpha=.93*smooth((t-1.6)/4);
      if(ctx.globalAlpha>.003) for(const m of dust[color]) {
        const drift=Math.sin(t*(.85+.28*m.s)+m.p)*(1.3+(1-m.a)*2.7);
        const x=m.x+drift;
        const y=m.y+drift*.28*Math.sin(m.x*.011)+bend(x,m.y)+(1-formation)*34*Math.sin(m.p+t);
        const size=.57+m.a*.93+m.s*.38;
        ctx.fillRect(x,y,size,size);
      }
    }
    // Luminous packets carry the eye along selected streamlines after assembly.
    ctx.globalCompositeOperation='lighter';
    ctx.fillStyle='#79daff';
    for(let i=0;i<ribbons.length;i++) {
      const r=ribbons[i];
      for(let cluster=0;cluster<3;cluster++) {
        const front=fract(.132*i+.357*cluster+t*(21+i%4)/r.length);
        for(let bead=0;bead<28;bead++) {
          const u=front-(bead+.16*Math.sin(bead*2.7))*(1.47+i%3*.29)/r.length;
          if(u<=0) break;
          const v=u*r.last,k=Math.floor(v)*2,f=v%1;
          const x=r.points[k]+(r.points[k+2]-r.points[k])*f;
          const y=r.points[k+1]+(r.points[k+3]-r.points[k+1])*f+bend(x,r.points[k+1]);
          ctx.globalAlpha=formation*(.85-.025*bead)*smooth(u*22)*smooth((1-u)*22);
          ctx.fillRect(x,y,1.65-.021*bead,1.06);
          if(bead===0) ctx.drawImage(ice,x-3.5,y-3.5,7,7);
        }
      }
    }
    // Preserve the small eye as a moving constellation above the throat pleats.
    const eyeX=201, eyeY=126+bend(201,126);
    ctx.globalCompositeOperation='source-over';
    ctx.fillStyle='#031020'; ctx.globalAlpha=formation*.88;
    ctx.beginPath(); ctx.ellipse(eyeX,eyeY,7.6,4.7,-.075,0,TAU); ctx.fill();
    ctx.globalCompositeOperation='lighter';
    ctx.fillStyle='#c0f1ff';
    for(let j=0;j<32;j++) {
      const a=TAU*fract(j/32+t*.10), x=eyeX+8.9*Math.cos(a),y=eyeY+4.4*Math.sin(a);
      ctx.globalAlpha=formation*(.25+.6*Math.max(0,-Math.sin(a)));
      ctx.fillRect(x,y,1.24,1.0);
    }
    ctx.globalAlpha=formation*.91; ctx.drawImage(ice,eyeX-3,eyeY-3.4,5.6,5.6);
    for(let i=1;i<paths.length;i+=3) {
      const r=paths[i],u=fract(r.shift*1.18+i*.43),v=u*r.last,k=Math.floor(v)*2,f=v%1;
      const x=r.points[k]+(r.points[k+2]-r.points[k])*f;
      const y=r.points[k+1]+(r.points[k+3]-r.points[k+1])*f+bend(x,r.points[k+1]);
      const d=6+(i%5)*1.55;
      ctx.globalAlpha=.52*formation;
      ctx.drawImage(ice,x-d/2,y-d/2,d,d);
    }
    ctx.restore();
  }

  const cues = [];
  function cue(element,start,duration=1.15) {
    element.style.setProperty('--at',start+'s');
    element.style.setProperty('--duration',duration+'s');
    cues.push({element,start,duration});
  }
  cue(document.querySelector('.code-title .ink'),0,.6);
  const code=[...document.querySelectorAll('li code')];
  const starts=[.35,1.45,2.5,4.2,6.1];
  code.forEach((e,i)=>cue(e,starts[i],.85));
  cue(document.querySelector('.salutation .ink'),6.4);
  cue(document.querySelector('h1 .ink'),7.05,1.55);
  document.querySelectorAll('.words .ink').forEach((e,i)=>cue(e,8.65+i*.90,1.18));
  cue(document.querySelector('.signature .ink'),15.4,1.05);
  const sparks=Array.from({length:55},()=>[random(),random(),random(),random()]);
  function locateText() {
    const origin=writing.canvas.getBoundingClientRect();
    for(const c of cues) {
      const r=c.element.getBoundingClientRect();
      c.box={x:r.left-origin.left,y:r.top-origin.top,w:r.width,h:r.height};
    }
  }
  function paintWriting(t) {
    const {ctx,w,h}=writing;
    ctx.clearRect(0,0,w,h);
    for(let i=0;i<code.length;i++) {
      code[i].parentElement.classList.toggle('running', t>=starts[i] && t<(starts[i+1]||8.5));
    }
    if (motion.matches) return;
    for(const c of cues) {
      const u=(t-c.start)/c.duration;
      if(u<0 || u>1.15) continue;
      const b=c.box, x=b.x+b.w*clamp(u), opacity=smooth(u*9)*smooth((1.15-u)*5);
      ctx.fillStyle='#c0eeff';
      for(const [p,a,bias,s] of sparks) {
        const flight=fract(p-t*(.65+s*.31));
        ctx.globalAlpha=opacity*(1-flight)*(.25+.62*s);
        const xx=x+flight*(6+22*s)-1.3;
        const yy=b.y+b.h*(.18+.65*bias)+Math.sin(flight*3.9+a*TAU)*flight*9;
        const size=.55+.72*s;
        ctx.fillRect(xx,yy,size,size);
      }
    }
    ctx.globalAlpha=1;
  }
  let elapsed=0,previous=null,request=0,ready=false,resizeRequest=0;
  function paint(t) { paintSky(t); paintWhale(t); paintWriting(t); }
  function frame(now) {
    request=0;
    if(previous!==null && now-previous<1000/32) { request=requestAnimationFrame(frame); return; }
    if(previous!==null) elapsed+=(now-previous)/1000;
    previous=now;
    paint(elapsed);
    if(!document.hidden && !motion.matches) request=requestAnimationFrame(frame);
  }
  function resume() {
    cancelAnimationFrame(request); previous=null;
    main.classList.toggle('asleep',document.hidden);
    if(!ready || document.hidden) return;
    if(motion.matches) { paint(22); return; }
    request=requestAnimationFrame(frame);
  }
  function resize() {
    [sky,sea,writing].forEach(fit); locateText();
    if(ready) paint(motion.matches?22:elapsed);
  }
  function queueResize() {
    cancelAnimationFrame(resizeRequest); resizeRequest=requestAnimationFrame(resize);
  }
  function start() {
    if(ready) return;
    function loadDetails() {
      try { if(picture.naturalWidth) sampleDetails(); } catch { /* Contours also work on their own. */ }
      if(ready && motion.matches) paint(22);
    }
    if(picture.complete) loadDetails();
    else picture.addEventListener('load',loadDetails,{once:true});
    resize(); ready=true;
    main.classList.add('swimming');
    paint(motion.matches?22:0);
    resume();
    new ResizeObserver(queueResize).observe(main);
    window.addEventListener('resize',queueResize);
    document.fonts.ready.then(queueResize);
    document.addEventListener('visibilitychange',resume);
    motion.addEventListener('change',()=>{ elapsed=0; resume(); });
  }
  start();
})();
