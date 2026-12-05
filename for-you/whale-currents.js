// Material coordinates in the whale portrait. Every route starts at the snout,
// passes through the peduncle and ends on one of the two flukes.
const WhaleCurrents = (() => {
  const tau=Math.PI*2, resolution=3, bandHeight=108;
  const leftFluke=[[517,81],[521,66],[516,53],[504,43],[496,32],[498,21],[502,14]];
  const rightFluke=[[520,83],[537,70],[558,61],[580,54],[602,49],[617,39],[627,25]];
  const tracks=[
    {speed:90, tint:[78,161,255], phase:.09, delay:0, width:.74, end:leftFluke,
      body:[[14,111],[49,98],[102,88],[163,88],[222,99],[280,116],[343,135],[403,140],[447,130],[483,112],[508,93]]},
    {speed:99, tint:[53,224,248], phase:.29, delay:1.55, width:.96, end:rightFluke,
      body:[[14,114],[50,104],[105,98],[164,100],[222,116],[281,138],[343,152],[397,153],[447,139],[484,115],[508,95]]},
    {speed:93, tint:[165,151,254], phase:.48, delay:.69, width:.79, end:leftFluke,
      body:[[15,117],[54,114],[102,115],[157,123],[210,139],[272,159],[333,174],[391,170],[445,147],[483,119],[508,97]]},
    {speed:87, tint:[91,201,255], phase:.68, delay:2.27, width:1.04, end:rightFluke,
      body:[[16,121],[52,126],[100,142],[157,159],[216,178],[277,191],[334,192],[392,177],[445,150],[483,123],[508,99]]}
  ];

  // Store equally spaced samples, so the same grains traverse tight bends
  // at the same speed as they do on the long stretch across the flank.
  function trace(knots) {
    const line=[knots[0]], lengths=[0];
    for(let j=0;j<knots.length-1;j++) {
      const a=knots[Math.max(0,j-1)], b=knots[j], c=knots[j+1], d=knots[Math.min(j+2,knots.length-1)];
      for(let k=1;k<=24;k++) {
        const f=k/24, prev=line[line.length-1];
        const xy=b.map((v,i)=>.5*(2*v+f*((c[i]-a[i])+f*((2*a[i]-5*v+4*c[i]-d[i])+f*(3*v-a[i]-3*c[i]+d[i])))));
        lengths.push(lengths[lengths.length-1]+Math.hypot(xy[0]-prev[0],xy[1]-prev[1]));
        line.push(xy);
      }
    }
    const length=Math.ceil(lengths[lengths.length-1]), points=new Float32Array((length+1)*2);
    let next=1;
    for(let i=0;i<=length;i++) {
      const s=i/length*lengths[lengths.length-1];
      while(next<lengths.length-1 && lengths[next]<s) next++;
      const f=(s-lengths[next-1])/(lengths[next]-lengths[next-1]);
      for(let axis=0;axis<2;axis++) points[i*2+axis]=line[next-1][axis]+(line[next][axis]-line[next-1][axis])*f;
    }
    return {length,points};
  }
  class Currents {
    constructor() {
      this.tracks=tracks.map(track=>({...track,...trace(track.body.concat(track.end))}));
      this.count=0;
    }
    // Bin individual subpixel grains once in distance/across-stream coordinates.
    // One belt holds its whole population and is shown exactly once per circuit.
    // Moving the belt by arc length advects every grain without a per-frame
    // loop over millions of point sprites.
    setPopulation(count) {
      if(count===this.count) return;
      const quarter=Math.floor(count/this.tracks.length);
      let deposited=0;
      this.tracks.forEach((r,i)=>{
        const n=quarter+(i<count%this.tracks.length?1:0);
        const width=r.length*resolution, canvas=document.createElement('canvas');
        canvas.width=width; canvas.height=bandHeight;
        const ctx=canvas.getContext('2d'), pixels=ctx.createImageData(width,bandHeight);
        const bins=new Float32Array(width*bandHeight);
        const glints=[], beacons=[], leaders=[null,null];
        let seed=19031+i*13871;
        const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
        // Two pulses per belt. Each one has a compact leading edge, several
        // curved filaments in the wake and a much fainter scattering between them.
        for(let j=0;j<n;j++) {
          const half=j%2, head=(r.phase+half*(.48+i*.008))%1*r.length;
          const q=rand(), strand=j%7-3, tailLength=142+i*7+22*Math.sin(strand*1.9+i);
          const behind=q*q*tailLength, spread=.30+2.85*Math.sin(q*2.55);
          let along=head-behind-strand*strand*.68;
          let across=strand*spread*.66 + spread*.58*Math.sin(q*11+strand*.83+i)
            + (rand()+rand()+rand()-1.5)*(.42+q*1.4);
          const haze=j%9===0;
          if(haze) {
            along=rand()*r.length;
            across=strand*.92+2.3*Math.sin(along*.028+strand*.65)+(rand()+rand()-1)*2;
          }
          const col=Math.floor(((along+r.length)%r.length)*resolution);
          const row=Math.max(0,Math.min(bandHeight-1,Math.floor(bandHeight*.5+across*resolution)));
          const ripple=.21+.79*(.5+.5*Math.cos(behind*.89+strand*1.7))**3;
          bins[row*width+col]+=haze?.28:(1.8*(1-q)**2+.009)*ripple*(j%127===0?9:1);
          // These are larger members of this same grain population.
          if(j%2707===0) glints.push([col,row,haze?.40:.35+.9*(1-q)]);
          if(j%37907===0 && !haze) beacons.push({along:col/resolution,across:row/resolution-18,power:.55+.65*(1-q)});
          if(!haze && strand===0 && (!leaders[half] || behind<leaders[half].behind)) {
            leaders[half]={along:col/resolution,across:row/resolution-18,power:2.6,behind};
          }
        }
        for(let k=0;k<bins.length;k++) {
          const mass=bins[k];
          if(!mass) continue;
          const hot=mass/(mass+13), a=k*4;
          for(let c=0;c<3;c++) pixels.data[a+c]=r.tint[c]+(255-r.tint[c])*hot*hot*.91;
          pixels.data[a+3]=Math.round(253*mass/(mass+3.4));
        }
        ctx.putImageData(pixels,0,0);
        for(const [col,row,light] of glints) {
          ctx.globalAlpha=1;
          ctx.fillStyle='rgba(113,211,255,.56)';
          ctx.fillRect(col-8*light,row,8*light,1.6*light);
          ctx.fillStyle='#dbf8ff'; ctx.globalAlpha=Math.min(1,light);
          ctx.fillRect(col-1.5*light,row-light,3.8*light,2.9*light);
        }
        r.canvas=canvas; r.count=n; r.beacons=beacons.concat(leaders.filter(Boolean));
        deposited+=n;
      });
      this.count=deposited;
    }
    render(ctx,t,offset,thickness,entry,glow) {
      if(!this.count || t<entry.model.VORTEX) return;
      const age=Math.max(0,t-entry.model.IMPACT);
      for(const [i,r] of this.tracks.entries()) {
        ctx.save();
        if(t<entry.end) {
          const a=entry.m,k=((i*53+7)&255)*6;
          if(a[k]===-9){ctx.restore();continue;}
          ctx.transform(a[k],a[k+2],a[k+1],a[k+3],a[k+4],a[k+5]);
        }
        ctx.globalCompositeOperation='screen';
        const opacity=.90*Math.min(1,Math.max(0,(t-.55)/2));
        // Stagger the launches at the nose once the meteor lights the eye.
        const sinceLaunch=age-r.delay;
        const travel=(sinceLaunch*r.speed-r.phase*r.length)%r.length;
        const p=r.points;
        for(let from=0;from<r.length;) {
          const x=p[from*2], idx=Math.max(0,Math.min(640,x|0)), y=p[from*2+1]*thickness[idx]+offset[idx];
          const to=Math.min(r.length,from+(x>475?6:12));
          const x2=p[to*2], idx2=Math.max(0,Math.min(640,x2|0)), y2=p[to*2+1]*thickness[idx2]+offset[idx2];
          const dx=x2-x, dy=y2-y, seg=to-from, norm=Math.hypot(dx,dy)||1;
          const taper=Math.min(1,.23+from/57,.15+(r.length-from)/45);
          const neck=1-.52*Math.exp(-((x-516)**2)/530);
          const h=bandHeight/resolution*r.width*taper*neck;
          ctx.save(); ctx.transform(dx/seg,dy/seg,-dy/norm,dx/norm,x,y);
          const arrival=Math.max(0,Math.min(1,(sinceLaunch*r.speed-from+18)/18));
          ctx.globalAlpha=opacity*(.14+.86*arrival)*Math.min(1,(from+3)/15,(r.length-from)/12);
          let src=((from-travel+r.length)%r.length)*resolution;
          if(src>=r.canvas.width) src=0;
          const first=Math.min(seg,(r.canvas.width-src)/resolution);
          if(first>0) ctx.drawImage(r.canvas,src,0,first*resolution,bandHeight,0,-h/2,first+.16,h);
          if(seg-first>.00001) ctx.drawImage(r.canvas,0,0,(seg-first)*resolution,bandHeight,first,-h/2,seg-first+.16,h);
          ctx.restore(); from=to;
        }
        // Twinkle on selected actual grains; their highlights follow the same
        // belt coordinates, including the final bend into each moving fluke.
        if(glow) for(const b of r.beacons) {
          const s=(b.along+travel+r.length)%r.length, j=Math.floor(s)*2, f=s%1;
          const x=p[j]+(p[j+2]-p[j])*f, ix=Math.max(0,Math.min(640,x|0));
          const y=(p[j+1]+(p[j+3]-p[j+1])*f)*thickness[ix]+offset[ix];
          const dx=p[j+2]-p[j], nx=Math.max(0,Math.min(640,p[j+2]|0));
          const dy=p[j+3]*thickness[nx]+offset[nx]-p[j+1]*thickness[ix]-offset[ix];
          const normal=Math.hypot(dx,dy)||1;
          const spread=Math.min(1,.23+s/57,.15+(r.length-s)/45)*(1-.52*Math.exp(-((x-516)**2)/530));
          const across=b.across*spread*r.width;
          const bx=x-dy/normal*across, by=y+dx/normal*across;
          const life=Math.min(1,s/12,(r.length-s)/12)*Math.max(0,Math.min(1,(sinceLaunch*r.speed-s+18)/18));
          const flash=.72+.28*Math.sin(t*4+b.along);
          ctx.globalAlpha=opacity*life*flash;
          const size=10*b.power;
          ctx.drawImage(glow,bx-size/2,by-size/2,size,size);
          ctx.fillStyle='#ebfcff';
          ctx.beginPath(); ctx.arc(bx,by,.84*b.power,0,tau); ctx.fill();
        }
        ctx.restore();
      }
    }
  }
  return Currents;
})();
