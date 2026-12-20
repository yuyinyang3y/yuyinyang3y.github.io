// A small articulated bird in 3D. Positive z faces the reader. The bird and
// the shadow are drawn from the same solids using two different projections.
(() => {
  'use strict';
  const surface=document.querySelector('#sculpture'), ctx=surface.getContext('2d');
  const {cos,sin,PI}=Math, rad=PI/180;
  const ink='#281d20', clay='#d2a075', palm=[568,396], lamp=[138,263,1000];
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
  const add=(a,b)=>a.map((x,i)=>x+b[i]);
  const path=(c,points)=>{
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  };
  // The hull of a projected convex solid gives a continuous ink outline.
  const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  function hull(points){
    const pts=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]), out=[];
    for(let k=0;k<2;k++){
      const start=out.length;
      for(const p of pts){
        while(out.length>=start+2&&turn(out.at(-2),out.at(-1),p)<=0)out.pop();
        out.push(p);
      }
      out.pop();pts.reverse();
    }
    return out;
  }
  function ring(origin,u,v,count=16){
    return Array.from({length:count},(_,k)=>{
      const t=k*2*PI/count;
      return origin.map((x,j)=>x+u[j]*cos(t)+v[j]*sin(t));
    });
  }
  function shell(sections,vertical=false){
    return sections.flatMap(([x,y,w,h])=>ring([x,y,0],vertical?[w,0,0]:[0,w,0],[0,0,h]));
  }
  // A feather is a tapered blade with a curved shaft and a shallow camber.
  function feather(a,b,width,axis,camber){
    const points=[], shaft=[];
    for(let j=0;j<=10;j++){
      const t=j/10, r=sin(t*PI);
      const p=add(mix(a,b,t),camber.map(x=>x*r));
      const rib=axis.map(x=>x*width*Math.pow(r,.68)*(1.25-.55*t));
      points.push(add(p,rib),add(p,rib.map(x=>-x)));
      if(j>1&&j<9)shaft.push(p);
    }
    return {points,lines:[shaft]};
  }
  const core=[
    {points:shell([[-46,1,3,4],[-27,0,14,14],[-6,0,20,19],[14,0,22,20],[32,-5,19,16],[43,-13,10,9]])},
    {points:shell([[20,0,16,15],[34,-12,14,13],[40,-27,11,11],[43,-35,11,11]],true)},
    {points:shell([[28,-34,2,2],[32,-35,10,10],[38,-35,14,13],[45,-35,15,14],[53,-35,12,11],[59,-34,5,5]])},
    {points:shell([[52,-34,6,6],[61,-34,4,4],[77,-33,.4,.4]])}
  ];
  for(const sign of [-1,1]){
    const eye=[46,-38,13.8*sign];
    core.push({side:sign,lines:[ring(eye,[3.4,0,0],[0,3.4,0],20).concat([[49.4,-38,eye[2]]]),
      [[30,-30,sign*5],[36,-25,sign*11],[44,-23,sign*10],[51,-25,sign*7]],
      [[28,-23,sign*6],[33,-19,sign*11],[41,-17,sign*11],[46,-18,sign*7]],
      [[6,15,sign*14],[17,15,sign*13],[26,11,sign*12],[32,5,sign*11]]]});
  }
  const tail=[];
  for(let i=-2;i<=2;i++){
    tail.push(feather([-22,1,3*i],[-99+4*Math.abs(i),30+8*i,i*13],8,[.28,1,0],[2,6,0]));
  }
  function wing(side,beat){
    const a=rad*(43+beat*8+(side<0?10:0));
    const toWing=([x,l,h])=>[x,-4-l*sin(a)+h*cos(a),side*(12+l*cos(a)+h*sin(a))];
    const parts=[];
    for(let k=0;k<6;k++){
      const a=[4-4*k,3,1+k*1.4],b=[-75-11*k+3.3*k*k,120-k*14,7+k*1.6];
      const f=feather(a,b,12-k*.55,[.7,.74,0],[8,11,-2]);
      parts.push({points:f.points.map(toWing),lines:f.lines.map(line=>line.map(toWing))});
    }
    const coverts=ring([-8,19,2],[22,-12,0],[-6,22,1]).map(toWing);
    parts.push({points:coverts,lines:[[[6,3,2],[4,15,2],[-1,26,2],[-13,36,2],[-24,39,2],[-19,29,2],[-25,28,2],[-19,19,2],[-25,18,2],[-18,10,2]].map(toWing)]});
    return parts;
  }
  const pool=new Path2D();
  pool.ellipse(1223,332,216,202,-.1,0,PI*2);
  const rayLayer=document.createElement('canvas');
  rayLayer.width=surface.width; rayLayer.height=surface.height;
  const rays=rayLayer.getContext('2d');
  path(rays,[lamp,[1205,131],[1240,533]]);
  rays.closePath();rays.fillStyle='rgba(255,232,191,.13)';rays.fill();
  rays.setLineDash([7,12]);rays.lineWidth=2.2;rays.strokeStyle='rgba(255,239,203,.56)';
  for(const h of [149,210,271,332,393,454,515]){
    path(rays,[lamp,[1215,h]]);rays.stroke();
  }
  rays.fillStyle='rgba(255,236,198,.64)';rays.fill(pool);
  let yaw=0,pitch=0,drag=null,visible=false,raf=0,previous=-100;
  const wrap=degree=>((degree+180)%360+360)%360-180;
  const pose=(y,p)=>{
    yaw=wrap(y);pitch=Math.max(-37,Math.min(37,p));
    surface.setAttribute('aria-valuenow',Math.round(yaw));
    surface.setAttribute('aria-valuetext',Math.round(yaw)+'° rotation, '+Math.round(pitch)+'° pitch');
    draw(performance.now());
  };
  function draw(ms){
    const t=motion.matches?0:ms*.001;
    const lean=-.25+.026*sin(t*1.2);
    const dx=sin(lean),dy=-cos(lean);
    const rod=s=>[palm[0]+dx*s,palm[1]+dy*s,0];
    const center=rod(111);
    const a=yaw*rad+.045*sin(t*.96), b=pitch*rad+.022*sin(1.3*t);
    const ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);
    // Pitch about the local cross-body axis, then yaw around the staff.
    const place=([x,y,z])=>{
      const u=x*cb-y*sb;
      return [center[0]+ca*u+sa*z,center[1]+x*sb+y*cb,-sa*u+ca*z];
    };
    const beat=sin(1.82*t)+.16*sin(3.64*t);
    const parts=[...tail,...wing(-1,beat),...core,...wing(1,beat)].map(part=>{
      const points=part.points?.map(place)||[];
      const lines=(part.lines||[]).map(line=>line.map(place));
      const depth=points.length?points.reduce((sum,p)=>sum+p[2],0)/points.length:lines[0][0][2];
      return {points,lines,depth,side:part.side};
    }).sort((a,b)=>a.depth-b.depth);
    // Light rays meet the wall behind the puppet. Foreshorten that wall
    // around the projected pivot so it fits the painted cave opening.
    const wallZ=-1690;
    function hit([x,y,z]){
      const m=(wallZ-lamp[2])/(z-lamp[2]);
      return [lamp[0]+(x-lamp[0])*m,lamp[1]+(y-lamp[1])*m];
    }
    const origin=hit(center);
    const shadow=p=>mix(origin,hit(p),.43);
    const camera=([x,y,z])=>mix(center,[x,y],940/(940-z));
    ctx.clearRect(0,0,surface.width,surface.height);
    ctx.drawImage(rayLayer,0,0);
    ctx.lineJoin='round';ctx.lineCap='round';
    function line(points,width,color){
      path(ctx,points);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    }
    function render(project,shade){
      for(const part of parts){
        if(part.points.length){
          path(ctx,hull(part.points.map(project)));
          ctx.closePath();ctx.fillStyle=shade?'#3c2b29':ink;ctx.fill();
        }
        if(!shade&&(!part.side||part.side*ca>.15)){
          for(const detail of part.lines)line(detail.map(project),1.65,clay);
        }
      }
    }
    ctx.save();ctx.clip(pool);
    line([shadow(center),shadow(rod(-119))],10,'#3c2b29');
    render(shadow,true);ctx.restore();
    line([center,rod(14)],7,ink);line([rod(-14),rod(-134)],7,ink);
    render(camera,false);
  }
  function tick(now){
    if(!visible||document.hidden||motion.matches)return;
    if(now-previous>=1000/25){draw(now);previous=now}
    raf=requestAnimationFrame(tick);
  }
  function refresh(){
    cancelAnimationFrame(raf);draw(performance.now());tick(performance.now());
  }
  surface.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch};
    surface.setPointerCapture(e.pointerId);
  };
  surface.onpointermove=e=>{
    if(e.pointerId!==drag?.id)return;
    const k=550/surface.clientWidth;
    pose(drag.yaw+(e.clientX-drag.x)*k,drag.pitch+(e.clientY-drag.y)*k*.65);
  };
  surface.onlostpointercapture=()=>{drag=null};
  surface.ondblclick=()=>pose(0,0);
  surface.onkeydown=e=>{
    const key={ArrowLeft:[yaw-10,pitch],ArrowRight:[yaw+10,pitch],ArrowUp:[yaw,pitch-5],ArrowDown:[yaw,pitch+5],Home:[0,0],Enter:[0,0]}[e.key];
    if(key){e.preventDefault();pose(...key)}
  };
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;refresh()}).observe(surface);
  document.addEventListener('visibilitychange',refresh);
  motion.addEventListener('change',refresh);
  pose(0,0);
})();
