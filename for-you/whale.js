(() => {
  'use strict';
  const recipient = new URLSearchParams(location.hash.slice(1)).get('to')?.trim();
  if (recipient) {
    const salutation = '给' + Array.from(recipient).slice(0,24).join('');
    document.querySelector('.salutation .ink').textContent = salutation;
    document.title = '星海里的鲸 · ' + salutation;
  }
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
  const sky = layer('stars'), sea = layer('swimmer');
  const ocean = typeof NightOcean==='undefined' ? null : new NightOcean(document.querySelector('#ocean'),sea.canvas);
  if (!sky.ctx || !sea.ctx || typeof WHALE_ROUTES === 'undefined' ||
      typeof WhaleGrains==='undefined' || typeof WhaleEntrance==='undefined' ||
      typeof WhaleCurrents==='undefined' || !window.WishPostModel) return;
  const entrance=new WhaleEntrance(window.WishPostModel);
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
      const travel=voyageAge(t)*(.006+.023*a*a)*Math.min(w,900);
      const x=fract(u-travel/w)*w;
      ctx.fillRect(x,fract(v-t*.00035)*h,size,size);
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
  const palette = ['#31549b','#507aba','#8cb9fa','#bcdcff','#e0f3ff','#fffcf2'];
  const lanes = palette.map(()=>[]), dust = palette.map(()=>[]);
  paths.forEach(route=>{
    const n = Math.ceil(route.length*(route.kind===2 ? .55 : .87));
    route.population=n;
    for (let j=0;j<n;j++) {
      const tone = random();
      const color = tone<.41 ? 0 : tone<.66 ? 1 : tone<.84 ? 2 : tone<.96 ? 3 : 4;
      lanes[color].push({route,st:(j+random())/n,off:random()-.5,w:random(),phase:random()*TAU});
    }
  });
  const fineGrains=new WhaleGrains(paths);
  const currents=new WhaleCurrents();
  // The fine surface stars and the larger moving lights have different jobs.
  // Preserve contrast in the throat grooves and in the narrow gap around the near fin.
  let skin=null, eyeField=null;
  const eye={x:201,y:126,w:52,h:32};
  // Borrow nearby unbroken stardust to feather out the photographic eyelids.
  function makeEyeField(source) {
    const field=document.createElement('canvas');
    field.width=eye.w*3; field.height=eye.h*3;
    const c=field.getContext('2d'), sx=source.width/640, sy=source.height/274;
    c.drawImage(source,(eye.x-eye.w/2+40)*sx,(eye.y-eye.h/2-8)*sy,
      eye.w*sx,eye.h*sy,0,0,field.width,field.height);
    c.scale(field.width/2,field.height/2);
    const shade=c.createRadialGradient(1,1,0,1,1,.72);
    shade.addColorStop(0,'rgba(4,15,32,.54)'); shade.addColorStop(1,'rgba(4,15,32,0)');
    c.fillStyle=shade; c.fillRect(0,0,2,2);
    const edge=c.createRadialGradient(1,1,0,1,1,1);
    edge.addColorStop(0,'#000'); edge.addColorStop(.7,'#000'); edge.addColorStop(1,'transparent');
    c.globalCompositeOperation='destination-in'; c.fillStyle=edge; c.fillRect(0,0,2,2);
    return field;
  }

  // Two broken arcs of independent grains leave a little dark space between them.
  const eyeStars=[];
  for(const [count,width,height,offset] of [[14,8,-3.2,0],[9,6.5,2.1,.5]]) {
    for(let i=0;i<count;i++) {
      const u=i/(count-1), phase=(i+offset)*2.39996;
      const x=(u*2-1)*width;
      eyeStars.push({x,y:height*Math.sin(Math.PI*u)+.1*x+.25*Math.sin(phase),
        r:.32+.43*Math.sin(Math.PI*u)**2,phase,color:height<0?'#c2e6ff':'#94c6e5'});
    }
  }
  eyeStars.push({x:-1.4,y:-.6,r:1.12,phase:1,color:'#edfcff'},
    {x:.45,y:-1.1,r:.52,phase:3,color:'#b9eaff'},
    {x:-2.9,y:.65,r:.34,phase:5,color:'#9dd3f6'});
  function drawEyeStars(ctx,t,opacity) {
    ctx.save(); ctx.globalCompositeOperation='lighter';
    for (const p of eyeStars) {
      const pulse=Math.sin(t*1.45+p.phase);
      ctx.globalAlpha=opacity*(.80+.16*pulse);
      ctx.fillStyle=p.color; ctx.beginPath();
      ctx.arc(p.x+.13*pulse,p.y+.10*Math.cos(t+p.phase),p.r,0,TAU); ctx.fill();
    }
    ctx.restore();
  }
  const jewels=[];
  function sampleDetails() {
    const material=document.createElement('canvas');
    const width=1280, height=548;
    material.width=width; material.height=height;
    const ctx=material.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(picture,0,0,width,height);
    const image=ctx.getImageData(0,0,width,height), pixels=image.data;
    for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
      const p=(y*width+x)*4, alpha=pixels[p+3]/255;
      if(alpha<.025) { pixels[p+3]=0; continue; }
      const light=(pixels[p]*.23+pixels[p+1]*.59+pixels[p+2]*.18)/255;
      // A deep indigo midtone gives the silver lip, grooves and fluke edges definition.
      const silver=255*Math.pow(light,1.18);
      pixels[p]=4+.84*silver;
      pixels[p+1]=12+.96*silver;
      pixels[p+2]=33+1.20*silver;
      if(random()<alpha*alpha*(.011+.17*light*light)) {
        const tone=Math.min(5,Math.floor(light*5.4+random()*.65));
        dust[tone].push({x:x/2,y:y/2,p:random()*TAU,s:random(),a:light});
      }
      if(light>.55 && random()<.018 && alpha>.75) {
        jewels.push({x:x/2,y:y/2,phase:random()*TAU,size:.55+random()*.85,type:Math.floor(random()*5)});
      }
    }
    ctx.putImageData(image,0,0);
    skin=material;
    eyeField=makeEyeField(material);
    ctx.drawImage(eyeField,(eye.x-eye.w/2)*2,(eye.y-eye.h/2)*2,eye.w*2,eye.h*2);
    fineGrains.setDetails(dust,jewels);
  }

  const wake = Array.from({length:720},()=>[random(),random(),random(),random()]);
  const displacement=new Float32Array(641), thickness=new Float32Array(641);
  function pose(t) {
    // A travelling stroke starts at the spine. The flukes follow the peduncle
    // and tilt through the turn, with the head staying nearly level.
    const beat=t*1.42;
    for(let x=0;x<=640;x++) {
      const u=smooth((x-227)/388);
      const wave=Math.sin(beat-1.12*u);
      thickness[x]=1+u*u*(.11*Math.cos(beat-1.12*u)-.035);
      displacement[x]=u*(68*wave+3.5*Math.sin(beat*2-1.6*u))-(thickness[x]-1)*77;
    }
  }
  function bend(x,y) {
    const k=Math.max(0,Math.min(640,x|0));
    return displacement[k]+(thickness[k]-1)*y;
  }
  function paintSkin(ctx,formation) {
    if(!skin || formation<=0) return;
    // Apply the same spine deformation as the live dust to the fine, dense surface.
    for(let x=0;x<640;x+=5) {
      const reveal=smooth((formation*1.38-x/640*.32)/.92);
      if(!reveal) continue;
      const slope=(bend(x+5,95)-bend(x,95))/5;
      ctx.save();
      ctx.globalAlpha=.86*reveal;
      ctx.transform(1,slope,0,thickness[x],x,displacement[x]);
      const width=Math.min(5.20,640-x);
      ctx.drawImage(skin,x*2,0,width*2,548,0,0,width,274);
      ctx.restore();
    }
  }

  // Follow the whale in its original artwork coordinates. The scene transform
  // mirrors the whole school, its course and its material-space currents together.
  function voyageAge(t) {
    const age=Math.max(0,t-window.WishPostModel.IMPACT);
    return age-1.4*(1-Math.exp(-age/1.4));
  }
  function followTrack(ctx,t,lag=0) {
    const now=voyageAge(t), age=voyageAge(t-lag), a=age*.193;
    const x=44*Math.cos(a+.22)-6*Math.sin(a*2)+18*(now-age);
    const y=-25*Math.sin(a+.15)-10*Math.sin(a*1.72);
    const zoom=.985+.032*Math.cos(a*.73+.5);
    const pitch=.065*Math.cos(a+.15)+.025*Math.cos(a*1.72);
    ctx.translate(x,y); ctx.rotate(pitch); ctx.scale(zoom,zoom); ctx.translate(-320,-101);
  }
  // A trailing shoal samples an earlier point on the leader's course.
  // Its spacing and heading respond to the turn instead of orbiting the whale.
  const schools=[
    {count:5,lag:.55,x:355,y:226,size:1.03,front:true},
    {count:4,lag:1.22,x:425,y:76,size:.78,front:false},
    {count:5,lag:1.76,x:459,y:172,size:.90,front:true}
  ];
  const fish=schools.flatMap(school=>Array.from({length:school.count},(_,i)=>({
    school,slot:i,row:(i%2?1:-1)*(4+i*1.6),
    size:school.size*(.86+random()*.32),seed:random()*TAU
  })));
  function paintFish(ctx,t,front,opacity) {
    if(opacity<=0) return;
    for(const f of fish) {
      const s=f.school;
      if(s.front!==front) continue;
      const lag=s.lag+.105*f.slot, beat=(t-lag)*.82, wiggle=Math.sin(t*7.4+f.seed);
      const x=s.x+f.slot*18+8*Math.cos(beat+f.seed);
      const y=s.y+f.row+7*Math.sin(beat)+2*Math.sin(t*1.7+f.seed);
      ctx.save(); followTrack(ctx,t,lag); ctx.translate(x,y);
      ctx.rotate(-.16*Math.cos(beat)-.055*Math.cos(t*1.7+f.seed));
      ctx.scale(-f.size,f.size);
      ctx.globalAlpha=opacity*(front?.87:.62);
      ctx.fillStyle=front?'#93ccf1':'#6a98c4';
      ctx.beginPath(); ctx.moveTo(7,0);
      ctx.quadraticCurveTo(2,-4.1,-5,-.7); ctx.lineTo(-10,-3.4+wiggle*1.4);
      ctx.lineTo(-8,wiggle*.85); ctx.lineTo(-10,3.5+wiggle*.9); ctx.lineTo(-5,.7);
      ctx.quadraticCurveTo(1,3.5,7,0); ctx.fill();
      ctx.fillStyle=front?'#d9e9ff':'#8caddd';
      ctx.beginPath(); ctx.moveTo(-2,-1.2); ctx.lineTo(-3.4,-4.2); ctx.lineTo(1.4,-2); ctx.fill();
      ctx.fillRect(-2,-.65,5,.62);
      ctx.fillStyle='#223549'; ctx.fillRect(3.8,-.95,1.05,.98);
      ctx.restore();
    }
  }
  function paintWhale(t) {
    const {ctx,w,h}=sea;
    ctx.clearRect(0,0,w,h);
    const scale=Math.min(w/747,h/458);
    if(!scale) return;
    ctx.save(); ctx.translate(w/2,h/2); ctx.scale(-scale,scale);
    const schoolOpacity=smooth((t-window.WishPostModel.IMPACT)/2);
    paintFish(ctx,t,false,schoolOpacity);
    ctx.save(); followTrack(ctx,t);
    pose(t);
    entrance.prepare(t);
    entrance.floorAt(ctx,t);
    // An open current enters on the left, threads the body and leaves the tail.
    const wakeOpacity=.39*smooth((t-2.7)/2.6);
    ctx.fillStyle='#80cee6'; ctx.globalAlpha=wakeOpacity;
    for(const [u,v,s,g] of wake) {
      const q=fract(u+t*(.025+.012*s));
      const x=-55+755*q, lane=Math.floor(g*5);
      const y=141+26*Math.sin(q*7.6+t*.28+lane*.39)
          +27*Math.sin(q*3.1+lane*.42)-42*Math.pow(q,3)+(v-.5)*(8+17*Math.sin(q*Math.PI));
      const spot=.65+s;
      ctx.fillRect(x,y,spot,spot*.8);
    }
    const formation=smooth((t-.6)/2.6);
    paintSkin(ctx,smooth((t-1.65)/1.68));
    fineGrains.render(ctx,t,displacement,thickness,entrance);
    for(const route of paths) route.shift=route.phase+t*route.speed/route.length;
    for(let color=0;color<lanes.length;color++){
      ctx.fillStyle=palette[color];
      ctx.globalAlpha=(skin ? .40+color*.045 : .74)*(.65+.35*formation);
      for(const m of lanes[color]){
        const r=m.route, u=fract(m.st+r.shift);
        const v=u*r.last, k=Math.floor(v)*2, f=v%1;
        let x=r.points[k]+(r.points[k+2]-r.points[k])*f;
        let y=r.points[k+1]+(r.points[k+3]-r.points[k+1])*f;
        x+=m.off*(r.kind===2?3.2:1.7);
        y+=m.off*2.1+Math.sin(m.phase+t*.7)*.53+bend(x,y);
        if(t<entrance.end) {
          const j=(m.w*256|0)*6, a=entrance.m;
          if(a[j]===-9) continue;
          const xx=a[j]*x+a[j+1]*y+a[j+4];
          y=a[j+2]*x+a[j+3]*y+a[j+5]; x=xx;
        }
        const glint=Math.cos(u*17.5-t*1.9+r.phase*6);
        const size=(.39+color*.080+m.w*.30)*(glint>.85?1.38:1);
        ctx.fillRect(x,y,size,size*.81);
        if (color>=3 && glint>.75 && r.kind===2) {
          const dx=r.points[k+2]-r.points[k],dy=r.points[k+3]-r.points[k+1];
          ctx.fillRect(x-dx*.55,y-dy*.55,size*.64,size*.55);
        }
      }
      ctx.globalAlpha=(.25+.057*color)*smooth((t-1.7)/1.6);
      if(ctx.globalAlpha>.003) for(const m of dust[color]) {
        const drift=Math.sin(t*(.85+.28*m.s)+m.p)*(1.3+(1-m.a)*2.7);
        const x=m.x+drift;
        const y=m.y+drift*.28*Math.sin(m.x*.011)+bend(x,m.y)+(1-formation)*34*Math.sin(m.p+t);
        const size=.35+m.a*.70+m.s*.32;
        ctx.fillRect(x,y,size,size);
      }
    }
    currents.render(ctx,t,displacement,thickness,entrance,ice);
    ctx.globalCompositeOperation='lighter';
    for(let i=1;i<paths.length;i+=3) {
      const r=paths[i],u=fract(r.shift*1.18+i*.43),v=u*r.last,k=Math.floor(v)*2,f=v%1;
      const x=r.points[k]+(r.points[k+2]-r.points[k])*f;
      const y=r.points[k+1]+(r.points[k+3]-r.points[k+1])*f+bend(x,r.points[k+1]);
      const d=6+(i%5)*1.55;
      ctx.globalAlpha=.52*formation;
      ctx.drawImage(ice,x-d/2,y-d/2,d,d);
    }
    renderJewels(ctx,t,smooth((t-2.6)/.9));
    ctx.save(); ctx.translate(eye.x,eye.y+bend(eye.x,eye.y));
    const eyeLight=smooth((t-1.85)/1.5);
    if(eyeField) {
      ctx.globalCompositeOperation='source-over'; ctx.globalAlpha=.84*eyeLight;
      ctx.drawImage(eyeField,-eye.w/2,-eye.h/2,eye.w,eye.h);
    }
    drawEyeStars(ctx,t,eyeLight);
    ctx.restore();
    entrance.lightAt(ctx,t,ice);
    ctx.restore();
    ctx.globalCompositeOperation='source-over';
    paintFish(ctx,t,true,schoolOpacity);
    ctx.restore();
  }

  function renderJewels(ctx,t,formation) {
    if(formation<=0) return;
    ctx.fillStyle='#e1edff';
    for(const g of jewels) {
      const pulse=.5+.5*Math.cos(t*1.8+g.phase);
      const x=g.x+.35*Math.sin(t+g.phase),y=g.y+bend(x,g.y);
      const r=g.size*(.58+.67*pulse);
      ctx.globalAlpha=formation*(.28+.49*pulse);
      if(g.type===0) {
        ctx.fillRect(x-r*2.3,y-.32,r*4.6,.64);
        ctx.fillRect(x-.34,y-r*2.8,.68,r*5.6);
      } else if(g.type===1) {
        ctx.beginPath(); ctx.moveTo(x,y-r*1.6); ctx.lineTo(x+r,y);
        ctx.lineTo(x,y+r*1.6); ctx.lineTo(x-r,y); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(x,y,r,0,TAU); ctx.fill();
      }
      if(g.type<=1 && pulse>.74) ctx.drawImage(ice,x-4*r,y-4*r,8*r,8*r);
    }
  }

  function cue(element,start,duration=1.15) {
    element.style.setProperty('--at',start+'s');
    element.style.setProperty('--duration',duration+'s');
  }
  cue(document.querySelector('.code-title .ink'),0,.6);
  const code=[...document.querySelectorAll('li code')];
  const {VORTEX,METEOR,IMPACT}=window.WishPostModel;
  const messageAt=IMPACT+.65;
  const starts=[.15,VORTEX,METEOR,IMPACT,messageAt];
  code.forEach((e,i)=>cue(e,starts[i],.63));
  cue(document.querySelector('.salutation .ink'),messageAt);
  cue(document.querySelector('h1 .ink'),messageAt+.65,1.4);
  document.querySelectorAll('.words .ink').forEach((e,i)=>cue(e,messageAt+2+i*.95,1.15));
  const signature=document.querySelector('.signature');
  signature.style.setProperty('--at',(messageAt+9)+'s');
  cue(signature.querySelector('.ink'),messageAt+9,1.05);
  function highlightCode(t) {
    for (let i=0;i<code.length;i++) {
      code[i].parentElement.classList.toggle('running', t>=starts[i] && t<(starts[i+1]||8.5));
    }
  }
  let elapsed=0,previous=null,request=0,ready=false,resizeRequest=0;
  function paint(t) { paintSky(t); paintWhale(t); ocean?.render(t,motion.matches); highlightCode(t); }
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
    [sky,sea].forEach(fit);
    ocean?.resize();
    if(ready) paint(motion.matches?22:elapsed);
  }
  function queueResize() {
    cancelAnimationFrame(resizeRequest); resizeRequest=requestAnimationFrame(resize);
  }
  function start() {
    if(ready) return;
    function loadDetails() {
      try { if(picture.naturalWidth) sampleDetails(); } catch { /* Contours also work on their own. */ }
      const hosts=paths.reduce((n,r)=>n+r.population,0)+dust.reduce((n,d)=>n+d.length,0)+jewels.length;
      const previousBodyCount=hosts*WhaleGrains.multiplier;
      currents.setPopulation(previousBodyCount*9);
      if(ready && motion.matches) paint(22);
    }
    if(picture.complete) loadDetails();
    else {
      picture.addEventListener('load',loadDetails,{once:true});
      picture.addEventListener('error',loadDetails,{once:true});
    }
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
