// Nine fine grains per original whale particle. Rasterise them together so a
// phone does not have to issue a separate Canvas drawing command for each one.
class WhaleGrains {
  static multiplier = 10;
  constructor(routes) {
    this.density = 1.5;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1008;
    this.canvas.height = 612;
    this.ctx = this.canvas.getContext('2d');
    this.frame = this.ctx.createImageData(this.canvas.width,this.canvas.height);
    this.pixels = new Uint32Array(this.frame.data.buffer);
    this.wave = Float32Array.from({length:1024},(_,i)=>Math.sin(i*Math.PI/512));
    this.colors = Uint32Array.from({length:128},(_,i)=>{
      const alpha=19+i, r=30+i, g=89+(i*.90|0), b=177+(i*.61|0);
      return (alpha<<24)|(b<<16)|(g<<8)|r;
    });
    this.seed=0x73bcc3;
    this.routes=routes.map(route=>{
      const count=route.population*(WhaleGrains.multiplier-1);
      const grain=new Uint16Array(count);
      for(let i=0;i<count;i++) grain[i]=this.next()*65536;
      return {route,grain};
    });
    this.details=new Float32Array(0);
  }
  next() {
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
    return this.seed/4294967296;
  }
  setDetails(dust,jewels) {
    const hosts=dust.flat().concat(jewels);
    const extra=WhaleGrains.multiplier-1;
    const details=new Float32Array(hosts.length*extra*4);
    let k=0;
    for(const host of hosts) for(let i=0;i<extra;i++) {
      const a=this.next()*Math.PI*2, radius=Math.sqrt(this.next())*(host.a===undefined?2:4);
      details[k++]=host.x+radius*Math.cos(a);
      details[k++]=host.y+radius*.65*Math.sin(a);
      details[k++]=this.next()*1024|0;
      details[k++]=((host.a??.9)*49+this.next()*32)|0;
    }
    this.details=details;
  }
  render(ctx,t,offset,thickness,entry) {
    const {pixels,colors,wave,canvas,density}=this;
    const width=canvas.width, height=canvas.height;
    pixels.fill(0);
    const clock=t*90|0, assembling=t<entry.end;
    const plot=(x,y,id,light)=>{
      if(assembling) {
        const k=(id&255)*6, m=entry.m;
        if(m[k]===-9) return;
        const xx=m[k]*x+m[k+1]*y+m[k+4];
        y=m[k+2]*x+m[k+3]*y+m[k+5]; x=xx;
      }
      const col=((x+16)*density)|0, row=((y+100)*density)|0;
      if(col<0 || col>=width || row<0 || row>=height) return;
      const index=row*width+col, ink=colors[light];
      if(ink>pixels[index]) pixels[index]=ink;
    };
    for(const {route:r,grain} of this.routes) {
      const p=r.points, count=grain.length;
      const pos=(r.phase+t*r.speed/r.length)%1;
      for(let i=0;i<count;i++) {
        const id=grain[i];
        let u=(i+(id&127)/128)/count+pos;
        if(u>=1) u-=1;
        const v=u*r.last, base=v|0, j=2*base, f=v-base;
        const x=p[j]+(p[j+2]-p[j])*f+((id>>8)-128)*.021;
        const y=p[j+1]+(p[j+3]-p[j+1])*f+((id&255)-128)*.026;
        const ix=Math.max(0,Math.min(640,x|0));
        const pulse=wave[((u*3400|0)-clock*2)&1023];
        plot(x,y*thickness[ix]+offset[ix],id,26+(id&31)+((pulse+1)*32|0));
      }
    }
    const a=this.details;
    for(let i=0;i<a.length;i+=4) {
      const phase=a[i+2], x=a[i]+wave[(phase+clock)&1023]*2.7;
      const ix=Math.max(0,Math.min(640,x|0));
      const y=(a[i+1]+wave[(phase+clock+210)&1023]*.8)*thickness[ix]+offset[ix];
      plot(x,y,phase,a[i+3]+((wave[(phase+clock)&1023]+1)*16|0));
    }
    this.ctx.putImageData(this.frame,0,0);
    ctx.save(); ctx.globalAlpha=.70; ctx.globalCompositeOperation='screen';
    ctx.drawImage(canvas,-16,-100,width/density,height/density); ctx.restore();
  }
}
