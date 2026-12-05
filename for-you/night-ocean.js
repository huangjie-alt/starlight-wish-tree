// A perspective field of individual water particles. The reflection samples
// the current swimmer frame, so the flukes, shoal and travelling lights match.
class NightOcean {
  constructor(canvas, swimmer) {
    this.canvas=canvas;
    this.swimmer=swimmer;
    this.ctx=canvas.getContext('2d');
    this.mirror=document.createElement('canvas');
    this.mirrorCtx=this.mirror.getContext('2d',{willReadFrequently:true});
    this.sine=Float32Array.from({length:4096},(_,i)=>Math.sin(i*Math.PI/2048));
    this.last=-Infinity;
  }
  resize() {
    if(!this.ctx) return;
    const rect=this.canvas.getBoundingClientRect(), whale=this.swimmer.getBoundingClientRect();
    const density=Math.min(devicePixelRatio||1,1.65,1180/Math.max(1,rect.width));
    const w=Math.max(2,Math.round(rect.width*density)),h=Math.max(2,Math.round(rect.height*density));
    const mirrorLine=rect.top+.17*rect.height;
    this.left=rect.left-whale.left; this.top=rect.top-whale.top;
    const squash=Math.min(.58,.88*rect.height/Math.max(1,mirrorLine-whale.top));
    this.placement={
      x:(whale.left-rect.left)*density, w:whale.width*density,
      y:(mirrorLine-rect.top+(mirrorLine-whale.top)*squash)*density, h:whale.height*squash*density
    };
    this.last=-Infinity;
    this.density=density;
    if(this.frame && w===this.canvas.width && h===this.canvas.height) return;
    this.canvas.width=w; this.canvas.height=h; this.density=density;
    this.mirror.width=Math.ceil(w*.72); this.mirror.height=Math.ceil(h*.8);
    this.frame=this.ctx.createImageData(w,h);
    this.pixels=new Uint32Array(this.frame.data.buffer);
    this.ridge=new Float32Array(Math.ceil(w/5));
    this.columns=new Float32Array(w);
    let seed=4063;
    const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
    const span=rect.width/Math.max(160,Math.min(450,rect.height*2));
    const rows=Math.max(45,Math.min(94,Math.round(rect.height*.44)));
    this.rows=Array.from({length:rows},(_,i)=>{
      const q=1.38*(1-i/(rows-1))**1.37, inv=1/(.31+.79*q);
      const count=Math.ceil(rect.width/(1.50+2.1*q));
      const data=new Float32Array(count*4);
      for(let j=0;j<count;j++) {
        data[j*4]=(j+rand()*.95)/count;
        data[j*4+1]=(rand()-.5);
        data[j*4+2]=rand();
        data[j*4+3]=rand()*4096;
      }
      return {q,z:1.45*inv,span:span*inv,data};
    });
    for(let x=0;x<w;x++) this.columns[x]=rand();
  }
  waterline(x) {
    const col=Math.max(0,Math.min(this.ridge.length-1,(x-this.left)*this.density/5));
    const i=Math.floor(col), next=Math.min(i+1,this.ridge.length-1);
    const h=this.frame.height;
    const y0=this.ridge[i]<h?this.ridge[i]:h*.19;
    const y1=this.ridge[next]<h?this.ridge[next]:h*.19;
    return this.top+(y0+(y1-y0)*(col-i))/this.density;
  }
  surface(t) {
    const {width:w,height:h}=this.frame;
    const s=this.sine, pix=this.pixels, top=this.ridge, density=this.density;
    top.fill(h);
    for(const {q,z,span,data} of this.rows) {
      const level=h*(.19+.81*q), lift=h*(.092+.235*q);
      const near=Math.min(q,1), phaseA=z*.53-t*.134, phaseB=z*.84-t*.173;
      for(let i=0;i<data.length;i+=4) {
        const u=data[i], wx=(u-.5)*span;
        const depthJitter=data[i+1]*q*.067;
        const ai=((.44*wx+phaseA+depthJitter)*4096)|0,bi=((-.22*wx+phaseB+1.5*depthJitter)*4096)|0;
        const a=s[ai&4095],b=s[bi&4095];
        const ci=((1.08*wx+z*2.12-.24*t)*4096+350*b)|0;
        const c=s[ci&4095], wave=.59*a+.30*b+.11*c;
        const x=Math.round(u*(w-1)+near*density*(1.3*s[(ai+1024)&4095]+.65*b));
        if(x<0 || x>=w) continue;
        const yf=level-wave*lift+data[i+1]*(1.7+3.8*q)*density;
        const y=Math.floor(yf);
        if(y<0 || y>=h) continue;
        const col=(x/5)|0, obscured=y-top[col];
        if(obscured>4*density) continue;
        top[col]=Math.min(top[col],y);
        const slope=.49*s[(ai+1024)&4095]+.35*s[(bi+1024)&4095]+.16*s[(ci+1024)&4095];
        const crest=Math.min(1,Math.max(0,(wave+.03)*1.8));
        const sparkle=.5+.5*s[(data[i+3]+t*630)&4095];
        const front=Math.max(0,slope*.6+.4);
        const intensity=(.14+.43*front+crest*crest*(.58+.66*sparkle))*(.47+.85*data[i+2])*(obscured>1?.47:1);
        const r=Math.min(218,7+intensity*76),g=Math.min(243,25+intensity*132),blue=Math.min(255,47+intensity*133);
        const k=y*w+x;
        const ink=(255<<24)|(blue<<16)|(g<<8)|r;
        pix[k]=ink;
        if(near>.24 && x+1<w && data[i+2]>.33) {
          pix[k+1]=(255<<24)|((blue*.68)<<16)|((g*.68)<<8)|(r*.68);
        }
        if(near>.55 && crest>.63 && data[i+2]>.87 && y+1<h) pix[k+w]=ink;
        if(near>.35 && crest>.77 && data[i+2]>.978 && sparkle>.76 && x>1 && x+2<w && y>0 && y+1<h) {
          pix[k]=0xfffff2c9; pix[k-1]=ink; pix[k+2]=ink; pix[k-w]=ink; pix[k+w]=ink;
        }
      }
    }
  }
  reflection(t) {
    if(!this.mirrorCtx || !this.swimmer.width) return;
    const {width:w,height:h}=this.frame, {width:mw,height:mh}=this.mirror;
    const c=this.mirrorCtx, p=this.placement, s=this.sine;
    c.setTransform(mw/w,0,0,-mh/h,0,p.y*mh/h);
    c.clearRect(0,p.y-h,w,h);
    c.drawImage(this.swimmer,p.x,0,p.w,p.h);
    const light=c.getImageData(0,0,mw,mh).data, pix=this.pixels;
    for(let y=0;y<h;y++) {
      const q=y/h, row=y*w;
      const swell=(q*2.6-t*.21)*4096, ripple=(q*15.3+t*.43)*4096;
      const broken=s[((q*33-t*.69)*4096)&4095];
      for(let x=0;x<w;x++) {
        if(y<this.ridge[(x/5)|0]) continue;
        const u=x/w;
        const a=s[(swell+u*6500)&4095],b=s[(ripple+u*3150+a*1050)&4095];
        const sx=Math.floor((x+this.density*((3+6*q)*a+(1.3+3*q)*b))*mw/w);
        const sy=Math.floor((y+h*(.017*a+.013*b))*mh/h);
        if(sx<0||sx>=mw||sy<0||sy>=mh) continue;
        const k=4*(sy*mw+sx), alpha=light[k+3]/255;
        if(alpha<.08) continue;
        // Interrupt the inverted image in thin, moving bands of silver grains.
        let noise=Math.imul(x+1,73856093)^Math.imul(y+1,19349663);
        noise=Math.imul(noise^(noise>>>16),0x45d9f3b);
        if((noise>>>24)<36+40*Math.max(0,broken)) continue;
        const strength=alpha*(.84+.24*b+.11*broken)*(1-.17*q)*(.80+.20*this.columns[x]);
        const luminance=3+.30*light[k]+.64*light[k+1]+.20*light[k+2];
        if(luminance*strength<5) continue;
        const under=pix[row+x], r=Math.min(255,(under&255)+luminance*strength*.87);
        const g=Math.min(255,((under>>>8)&255)+luminance*strength*.96);
        const blue=Math.min(255,((under>>>16)&255)+luminance*strength*1.19);
        pix[row+x]=(255<<24)|(blue<<16)|(g<<8)|r;
      }
    }
  }
  render(t, force=false, drawSwimmer) {
    if(!this.frame || (!force && t>=this.last && t-this.last<1/20)) { drawSwimmer?.(t); return; }
    this.last=t;
    this.pixels.fill(0);
    this.surface(t);
    drawSwimmer?.(t);
    this.reflection(t);
    this.ctx.putImageData(this.frame,0,0);
    this.canvas.classList.add('painted');
  }
}
