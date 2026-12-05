// All distances here are in CSS pixels or in the whale's 640-unit portrait.
// The same moving waterline hides the body and anchors the spray.
class WhaleEntrance {
  constructor() {
    this.duration=5.8;
    // Upper and lower silhouette at 32-unit intervals, from nose to flukes.
    this.hull=[[97,138],[88,152],[82,169],[80,185],[80,233],[80,204],
      [84,209],[92,213],[101,232],[113,251],[122,262],[117,201],[129,189],
      [122,172],[108,146],[30,108],[51,81],[39,73],[36,57]];
  }
  progress(t) {
    const u=Math.min(1,Math.max(0,(t-.18)/(this.duration-.18)));
    return u*u*(3-2*u);
  }
  position(ctx,t,w,stageHeight,water,scale) {
    const u=this.progress(t), submerged=1-u;
    ctx.translate(w*.5-103*scale*submerged,
      stageHeight*.5+(water-stageHeight*.5+181*scale)*submerged-12*scale*Math.sin(u*Math.PI));
    ctx.scale(-scale,scale);
    ctx.rotate(submerged*.47+.13*Math.sin(Math.PI*u));
  }
  submerge(ctx,w,h,waterAt) {
    // Mask the completed swimmer once; clipping each of its grains separately
    // is particularly expensive on phone browsers using software Canvas.
    ctx.save(); ctx.globalCompositeOperation='destination-out'; ctx.fillStyle='#000';
    ctx.beginPath(); ctx.moveTo(0,h); ctx.lineTo(w,h);
    for(let x=w;x>0;x-=4) ctx.lineTo(x,waterAt(x));
    ctx.lineTo(0,waterAt(0)); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  spray(ctx,t,transform,dpr,scale,bend,waterAt) {
    if(t>=this.duration) return;
    ctx.save(); ctx.globalCompositeOperation='lighter';
    const {a,b,c,d,e,f}=transform;
    // Project a cross-section and intersect it with the wave. Only sections
    // still cutting the surface can throw droplets.
    for(let i=0;i<(this.hull.length-1)*4;i++) {
      const j=i>>2, mix=(i%4)/4, x=32+i*8;
      const a0=this.hull[j], a1=this.hull[j+1];
      const top=a0[0]+mix*(a1[0]-a0[0]), base=a0[1]+mix*(a1[1]-a0[1]);
      const lo=top+bend(x,top), hi=base+bend(x,base);
      const sx=(a*x+c*lo+e)/dpr, sy=(b*x+d*lo+f)/dpr;
      const dx=c*(hi-lo)/dpr, dy=d*(hi-lo)/dpr;
      let hit=(waterAt(sx)-sy)/dy;
      hit=(waterAt(sx+dx*Math.max(0,Math.min(1,hit)))-sy)/dy;
      if(hit<=0 || hit>=1) continue;
      const px=sx+dx*hit, py=waterAt(px);
      const strength=Math.min(1,hit*6,(1-hit)*6);
      for(let n=0;n<6;n++) {
        const age=(t*(.9+(i%5)*.06)+i*.617+n*.163)%1;
        const spread=Math.sin(i*47.32+n*2.41);
        const lift=4*age*(1-age)*(5+12*spread*spread)*scale;
        const size=(.65+.6*(1-age))*scale;
        ctx.fillStyle=n%3?'#a1d8f1':'#e1f6ff';
        ctx.globalAlpha=strength*(1-age)*.74;
        ctx.fillRect(px+spread*age*19*scale,py-lift,size,size*(1+.45*age));
      }
    }
    ctx.restore();
  }
  ripples(ctx,t,w,scale,waterAt) {
    if(t>=this.duration+1) return;
    ctx.save(); ctx.fillStyle='#8fc8e5';
    for(const [launch,center,radius] of [[0,.63,77],[.35,.61,106],[1.45,.57,134],[2.45,.43,157],[3.05,.32,111]]) {
      const age=(t-launch)/3.4;
      if(age<=0 || age>=1) continue;
      const r=scale*radius*(.1+.9*age), cx=w*center;
      for(let i=0;i<134;i++) {
        const angle=i*2.39996, x=cx+r*Math.cos(angle);
        const y=waterAt(x)+scale*4+r*.085*Math.sin(angle);
        ctx.globalAlpha=.43*Math.sin(Math.PI*age)*(1-age)*(.6+.4*Math.cos(i*5));
        ctx.fillRect(x,y,scale*(1.1+.8*age),scale);
      }
    }
    ctx.restore();
  }
}
