// Use the pink card's floor rings, emergence timing, meteor and impact cue.
// The whale's eye is the landing point in this scene.
class WhaleEntrance {
  constructor(model) {
    this.model=model;
    this.floor=model.build().points.filter(p=>p.y===-2);
    this.m=new Float32Array(256*6);
    this.end=model.VORTEX+.7+model.VORTEX_DURATION*1.2;
  }
  prepare(t) {
    if(t>=this.end) return;
    const {VORTEX,VORTEX_DURATION}=this.model;
    for(let i=0;i<256;i++){
      const k=i*6, age=t-VORTEX-(i/255)*.7;
      if(age<0){this.m[k]=-9;continue;}
      const duration=VORTEX_DURATION*(.85+.35*((i*73)%256)/255);
      const left=Math.pow(1-Math.min(age/duration,1),2.4);
      const scale=1-left, angle=-2*left, sin=Math.sin(angle), cos=Math.cos(angle);
      const a=scale*cos, b=-scale*.74*sin, c=scale*.4*sin, d=scale*(.74+.26*cos);
      this.m[k]=a; this.m[k+1]=b; this.m[k+2]=c; this.m[k+3]=d;
      this.m[k+4]=318+left*20*Math.cos(i*2.4+t*1.7)-a*318-b*242;
      this.m[k+5]=242+left*4*Math.sin(i*2.4+t*1.7)-c*318-d*242;
    }
  }
  floorAt(ctx,t) {
    const opacity=Math.max(0,1-Math.max(0,t-this.model.IMPACT)/1.8);
    if(!opacity) return;
    ctx.save(); ctx.fillStyle='#a5ceff'; ctx.globalAlpha=.58*opacity;
    const yaw=t<2?t*t/4:t-1;
    for(const p of this.floor) {
      if(t<p.appear) continue;
      const rem=Math.pow(1-Math.min(1,(t-p.appear)/p.duration),2.4);
      const r=(p.radius*(1-rem)+20*rem)*.49, a=p.angle-yaw-2*rem;
      const x=318+Math.cos(a)*r,y=242+Math.sin(a)*r*.16;
      ctx.fillRect(x,y,p.size*.64,p.size*.54);
    }
    ctx.restore();
  }
  lightAt(ctx,t,sprite) {
    const {METEOR,IMPACT,WAVE_DURATION}=this.model;
    if(t<METEOR || t>=IMPACT+WAVE_DURATION) return;
    ctx.save(); ctx.globalCompositeOperation='lighter';
    if(t<IMPACT){
      const p=Math.pow((t-METEOR)/(IMPACT-METEOR),1.35);
      for(let i=47;i>=0;i--){
        const u=Math.max(0,p-i*.011), x=-24+225*u,y=72+54*u, tail=1-i/48;
        ctx.globalAlpha=tail*.85; ctx.fillStyle=i?'#9dc8ff':'#f3f6ff';
        ctx.fillRect(x,y,1.2+2.5*tail,1+1.8*tail);
        if(!i) ctx.drawImage(sprite,x-18,y-18,36,36);
      }
    } else {
      const age=(t-IMPACT)/WAVE_DURATION, radius=18+330*age;
      ctx.globalAlpha=Math.pow(1-age,1.8); ctx.fillStyle='#c2deff';
      for(let i=0;i<230;i++) {
        const a=i*Math.PI*2/230;
        ctx.fillRect(318+radius*Math.cos(a),242+radius*.18*Math.sin(a),2.1,1.3);
      }
      const size=65*(1-age)+8;
      ctx.drawImage(sprite,201-size/2,126-size/2,size,size);
    }
    ctx.restore();
  }
}
