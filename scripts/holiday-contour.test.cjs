const {test}=require('node:test'),assert=require('node:assert/strict');
const {loadTypeScript:load}=require('./load-runtime-typescript.cjs');
const {contourY,publishLiquidContour,readLiquidContour,clearLiquidContour}=load('runtime/characters/liquid-contour.ts');
const {garlandPoints,garlandBrightness,garlandPerimeter}=load('runtime/holidays/garland.ts');
const {snowCapPaths,snowCrownOffsets,sideSnowCapPaths,SNOW_CAP_HEIGHT}=load('runtime/holidays/snow-cap.ts');
const {createLocalSnow}=load('runtime/holidays/snowfall.ts');

test('Directional garland closes the entire perimeter and moves only on the spectrum edge',()=>{
  const wave={width:128,height:52,points:[[-38,52],[0,63],[38,52]]};
  const live=garlandPerimeter(128,52,26,wave);
  const quiet=garlandPerimeter(128,52,26);
  assert.equal(live.point(38).x,64);
  assert(Math.abs(live.point(38).y-quiet.point(38).y-11)<.001);
  assert.deepEqual(live.point(0),live.point(live.length));
  const points=Array.from({length:200},(_,i)=>live.point(i*live.length/200));
  assert(points.some(p=>p.x<.01)&&points.some(p=>p.x>127.99));
  assert(points.some(p=>p.y===0)&&points.some(p=>p.y>60));
  for(let i=0;i<100;i++){
    const d=i*live.length/100, p=live.point(d);
    if(!p.wave) assert.deepEqual(p,quiet.point(d));
  }
});

test('The notch garland stops at its two shoulders and keeps the live spectrum',()=>{
  const wave={width:128,height:52,points:[[-38,52],[0,63],[38,52]]};
  const notch=garlandPerimeter(128,52,26,wave,true);
  assert.equal(notch.point(0).x,0);
  assert.equal(notch.point(notch.length).x,128);
  const points=Array.from({length:201},(_,i)=>notch.point(i*notch.length/200));
  assert(points.every(point=>point.y>=14));
  assert(points.some(point=>point.wave&&point.y>62));
});

test('Snow on an upward wave uses the peaks and valleys of the same contour as the lamps',()=>{
  const calm={width:150,height:30,direction:'up',points:[[-60,30],[0,32],[60,30]]};
  const pull={...calm,points:[[-60,30],[0,47],[60,30]]};
  assert.equal(Math.min(...snowCrownOffsets(calm,150,30,15)),-2);
  const offsets=snowCrownOffsets(pull,150,30,15);
  assert.equal(Math.min(...offsets),-17);
  assert.deepEqual(snowCrownOffsets({...pull,audioWeight:1},150,30,15),offsets);
  assert.deepEqual(offsets,offsets.map((_,i)=>
    Math.round((30-contourY(pull,15+120*(i+1)/16,150,30))*4)/4));
  const still=snowCapPaths(150,15,1,true), moved=snowCapPaths(150,15,1,true,offsets);
  const calmCap=snowCapPaths(150,15,1,true,snowCrownOffsets(calm,150,30,15));
  assert.equal(moved.body.split(' L')[1],calmCap.body.split(' L')[1],'Rising peaks leave a continuous snow bank against the pill');
  assert.notEqual(still.body,moved.body);
  assert.equal(still.body.split('C').length,moved.body.split('C').length);
  assert.equal(snowCapPaths(52,26,1,false).body.split('C').length,
    snowCapPaths(680,32,1,false).body.split('C').length,'Morph keeps the same number of crown samples');
});

test('Side snow covers the notch all the way to its wall in both pill sizes',()=>{
  const left=sideSnowCapPaths(52,0,26,1,'left'), right=sideSnowCapPaths(52,26,0,1,'right');
  const capsule=sideSnowCapPaths(52,26,26,1), wide=sideSnowCapPaths(680,32,0,1,'right');
  const outline = path => [...path.body.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([,x,y])=>[Number(x),Number(y)]);
  assert(outline(left).some(([x,y])=>x===0 && y<-9),'Left snow follows the rising notch shoulder');
  assert(outline(right).some(([x,y])=>x===52 && y<-9),'Right snow reaches the physical edge');
  assert(outline(wide).some(([x,y])=>x===680 && y<-9),'A wide open card still reaches its wall');
  assert(outline(capsule).every(([x,y])=>x>0 && x<52 && y>=0),'Round snow hugs the arc');
  for (const [path,width] of [[left,52],[right,52],[capsule,52],[wide,680]]) {
    assert(outline(path).every(([x,y])=>x>=0 && x<=width && y>=-17 && y<26));
  }
});

test('Falling snow keeps its screen position through a moving frame and fades instead of respawning on open',()=>{
  const snow=createLocalSnow(()=>.5);
  const frame={left:50,top:40,width:150,height:32,scale:1,below:90,density:1,emit:true,cap:true,bottomAt:()=>32};
  const initial=snow.step(frame,.025).map(f=>({...f}));
  assert(initial.length>0&&initial.some(f=>f.opacity>0));
  const moved={...frame,left:65,top:32,emit:false};
  const follow=snow.step(moved,0);
  assert.equal(follow.length,initial.length);
  assert.equal(follow[0].x+moved.left,initial[0].x+frame.left);
  assert.equal(follow[0].y+moved.top,initial[0].y+frame.top);
  for(let i=0;i<100;i++) snow.step(moved,.05);
  assert(!snow.hasFlakes());
  const dock=createLocalSnow(()=>.7);
  const shoulders=dock.step({...frame,below:18},.12);
  assert(shoulders.length>0&&shoulders.every(f=>f.shoulder&&f.x>frame.width));
});
test('Snow follows the shoulders and leaves room for the garland across pill sizes',()=>{
  for(const [width,corner] of [[120,15],[350,22],[680,32]]) {
    const alone=snowCapPaths(width,corner,1,false);
    const lit=snowCapPaths(width,corner,1,true);
    assert.notEqual(alone.body,lit.body);
    assert(lit.rim.startsWith('M')&&lit.grain.includes('h'));
    for(const paths of [alone,lit,snowCapPaths(width,corner,3,true)]){
      assert(paths.body.endsWith('Z'));
      const points=[...paths.body.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([,x,y])=>[Number(x),Number(y)]);
      assert(points.length>15);
      assert(points.every(([x,y])=>x>=-2&&x<=width+2&&y>=-5&&y<SNOW_CAP_HEIGHT));
      assert.equal(points[0][0],0,'Snow begins at the left shoulder tangent');
      assert(points.some(([x,y])=>x>=width&&y>=corner+6),'Snow reaches the right shoulder tangent');
      assert(points.some(([x,y])=>x>corner&&x<width-corner&&y<0),'The crown rises above the pill');
    }
  }
});
test('Garland follows both sides and closes only the capsule top at small and expanded sizes',()=>{
 for(const [w,h] of [[150,30],[368,44],[680,336]])for(const capsule of [false,true]){
  const points=garlandPoints(w,h,capsule);assert(points.length>8);
  assert(points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=-2.5&&p.x<=w+2.5&&p.y>=4.5&&p.y<=h+9.5));
  assert(points.some(p=>p.x<5)&&points.some(p=>p.x>w-5),'Both sides need lamps');
  assert(points.some(p=>p.bottom),'Bottom follows liquid');
  assert.equal(points.some(p=>p.y===4.5),capsule,'Top edge belongs only to a capsule');
 }
});
test('Reference lamp normals and shimmer retain small outward offsets and bounded light',()=>{
 const points=garlandPoints(300,60,true,26);
 assert.equal(points.find(p=>p.phase===0).y,69.5);
 assert(points.some(p=>p.x>300)&&points.some(p=>p.x<0));
 for(const mode of ['wave','music','twinkle'])for(const phase of [-4,0,6])for(const seconds of [0,.25,10]){
  const light=garlandBrightness(mode,phase,seconds,.8,2);assert(light>=.22&&light<=1);
 }
 assert.equal(garlandBrightness('wave',0,0),.4375);
 assert.notEqual(garlandBrightness('twinkle',-3,1),garlandBrightness('twinkle',3,1));
});
test('Garland samples live waves rather than a flat bottom and scales to its own viewport',()=>{
 const contour={width:100,height:40,points:[[-50,40],[0,20],[50,40]]};
 assert.equal(contourY(contour,50,100,40),20);assert.equal(contourY(contour,25,100,40),30);
 assert.equal(contourY(contour,100,200,80),40);
 const owner={};publishLiquidContour(owner,contour);assert.equal(readLiquidContour(owner),contour);
 clearLiquidContour(owner);assert.equal(readLiquidContour(owner),undefined);
 const smooth={width:80,height:40,quadratic:true,points:[[-40,40],[-20,40],[0,56],[20,40],[40,40]]};
 assert.equal(contourY(smooth,40,80,40),52,'Lights follow the same rounded peak as the SVG path');
});
