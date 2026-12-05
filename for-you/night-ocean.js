// A shallow viewing angle compresses distant waves. Walk each column from
// near to far so a rising swell hides the water on its far side.
class NightOcean {
  constructor(canvas) {
    this.canvas=canvas;
    this.ctx=canvas.getContext('2d');
    this.sine=Float32Array.from({length:4096},(_,i)=>Math.sin(i*Math.PI/2048));
    this.rows=[];
    this.last=-Infinity;
  }
  resize() {
    if(!this.ctx) return;
    const rect=this.canvas.getBoundingClientRect();
    const density=Math.min(devicePixelRatio||1,1.5,920/Math.max(1,rect.width));
    const w=Math.max(2,Math.round(rect.width*density)), h=Math.max(2,Math.round(rect.height*density));
    if(w===this.canvas.width && h===this.canvas.height && this.frame) return;
    this.canvas.width=w; this.canvas.height=h;
    this.frame=this.ctx.createImageData(w,h);
    this.pixels=new Uint32Array(this.frame.data.buffer);
    this.ceiling=new Int32Array(w);
    const span=rect.width/Math.max(156,Math.min(400,rect.height*2.25));
    const steps=Math.max(75,Math.ceil(h*1.05));
    this.rows=Array.from({length:steps+1},(_,i)=>{
      const q=(1-i/steps)*1.14, inv=1/(.14+.86*q);
      return {q, z:1.4*inv, dx:span*inv/w, x0:-.5*span*inv,
        level:h*(.14+.86*q), lift:h*(.012+.16*q*q)};
    });
    this.last=-Infinity;
  }
  render(t) {
    if(!this.frame || (t>=this.last && t-this.last<1/20)) return;
    this.last=t;
    const {width:w,height:h}=this.frame;
    const s=this.sine, pixels=this.pixels, top=this.ceiling;
    pixels.fill(0); top.fill(h);
    for(const row of this.rows) {
      const {q,z,dx,x0,level,lift}=row;
      // Two oblique swells carry smaller ripples. All phases are in turns;
      // their quarter-turn offsets give the slope for the reflected light.
      let a=(.47*x0+.75*z-.114*t)*4096;
      let b=(-.26*x0+1.21*z-.165*t)*4096;
      let c=(1.12*x0+2.82*z-.234*t)*4096;
      let d=(-2.18*x0+5.04*z-.36*t)*4096;
      let e=(3.53*x0+8.37*z-.48*t)*4096;
      const da=.47*dx*4096,db=-.26*dx*4096,dc=1.12*dx*4096,dd=-2.18*dx*4096,de=3.53*dx*4096;
      const reflectAt=.38+.056*Math.sin(z*.9+t*.2);
      for(let x=0;x<w;x++,a+=da,b+=db,c+=dc,d+=dd,e+=de) {
        const ai=a|0,bi=b|0;
        const sa=s[ai&4095],sb=s[bi&4095];
        const ci=(c+340*sb)|0, di=(d+510*sa)|0, ei=(e+530*s[ci&4095])|0;
        const wave=.49*sa+.31*sb+.14*s[ci&4095]+.052*s[di&4095]+.019*s[ei&4095];
        const y=Math.max(0,Math.floor(level-wave*lift));
        if(y>=top[x]) continue;
        const ca=s[(ai+1024)&4095],cb=s[(bi+1024)&4095],cc=s[(ci+1024)&4095];
        const cd=s[(di+1024)&4095],ce=s[(ei+1024)&4095];
        const sx=.32*ca-.19*cb+.20*cc-.14*cd+.08*ce;
        const sz=.38*ca+.41*cb+.38*cc+.23*cd+.14*ce;
        const facing=Math.max(0,Math.min(1,.43+.43*sz+.09*wave));
        const distance=x/w-reflectAt+.095*sx;
        const reflection=1/(1+17*distance*distance);
        const facets=Math.max(0,1-2.8*Math.abs(sz-.40)-2.7*Math.abs(sx+distance*.74));
        const gleam=facets*facets*(.27+.73*reflection)*(.42+.58*q);
        const skyLight=facing*facing*reflection;
        const crest=Math.min(1,Math.max(0,(wave-.36)*3.4));
        const foam=crest*crest*Math.max(0,.42+.38*cd+.35*ce)*(.18+.82*q);
        const r=4+10*facing+16*skyLight+163*gleam+65*foam;
        const g=12+16*facing+49*skyLight+183*gleam+96*foam;
        const blue=27+25*facing+51*skyLight+180*gleam+105*foam;
        const color=(255<<24)|(Math.min(255,blue)<<16)|(Math.min(255,g)<<8)|Math.min(255,r);
        for(let iy=y;iy<top[x];iy++) pixels[iy*w+x]=color;
        top[x]=y;
      }
    }
    this.ctx.putImageData(this.frame,0,0);
    if(!this.canvas.classList.contains('painted')) this.canvas.classList.add('painted');
  }
}
