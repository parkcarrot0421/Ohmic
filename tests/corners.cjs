// Run with node tests/corners.cjs. No camera, browser or third-party packages needed.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const src = name => fs.readFileSync(path.join(__dirname, '../src/', name + '.js'), 'utf8');
const {js, css, html} = new Function('window', src('order') + '; return window.ohmicOrder')({});
const piece = name => {
  const s = src(name);
  return s.slice(s.indexOf('{\n')+2, s.lastIndexOf('}'));
};
const app = js.map(x => typeof x === 'string' ? piece(x) : x.code).join('');
new Function(app);
for (const name of css) fs.accessSync(path.join(__dirname, '../src/', name + '.css'));
for (const name of html) new Function(src(name + '.html'));
const geometry = app.slice(app.indexOf('/*ANALYSIS-BEGIN*/'), app.indexOf('/*ANALYSIS-END*/'));
const crop = piece('pages/project/work/camera/crop');
const corners = crop.slice(crop.indexOf('    function validCameraCorners'), crop.indexOf('    async function detectCameraBoard'));
const methods = new Function(`
  const SENS=34, SHAPE=5, DIGIT_OFF=false, FILL_MISSING=true;
  const clamp=(v,a,b)=>Math.max(a, Math.min(b, v));
  ${geometry}
  DIGITS = []; // synthetic boards have no printed text
  const RECT_UNIT=[[0,0],[1,0],[1,1],[0,1]];
  ${corners}
  return {cameraFraming,PHYS, groupOf, fitHomography, projectBoard, railLayout, guessCameraCorners, analyzeImage, relight, fitLayout, detect}
`)();
const {PHYS, groupOf, fitHomography, projectBoard, railLayout, guessCameraCorners, analyzeImage, relight, fitLayout, detect} = methods;
const quad = [[-1.7,-1.6],[63.7,-1.6],[63.7,20.4],[-1.7,20.4]];
function sample(q, w=1200, h=700, drop=0) {
  const H = fitHomography(quad, q);
  const pts = [];
  for(let y=0; y<14; y++) for(let x=0; x<=62; x++){
    if(!groupOf(x,y) || (drop && ((x*137 + y*73)%101 < drop))) continue;
    const [u,v] = projectBoard(H,x,PHYS[y]);
    pts.push({x:u,y:v,col:x,row:y});
  }
  return {pts,w,h};
}
function check(q, points, w, h, name) {
  assert(points, name + ' no corners');
  const err = Math.max(...q.map(([x,y])=>Math.min(...points.map(([u,v])=>Math.hypot(u*w-x,v*h-y)))));
  console.log(name, 'max error',err.toFixed(2),'px');
  assert(err < 3);
}
const straight = [[90,180],[1110,180],[1110,523],[90,523]];
const tilted = [[74,111],[1115,212],[1035,535],[162,487]];
const vertical = tilted.map(([x,y])=>[700-y,x]);
for(const [name, q, w,h] of [['straight',straight,1200,700],['tilted',tilted,1200,700],['vertical',vertical,700,1200]]){
  const {pts} = sample(q,w,h);
  const fit = railLayout(pts,15,true);
  assert.equal(fit?.detected,830);
  check(q,guessCameraCorners({pre:{fit,pitch:15},w,h}),w,h,name);
}
const sparse = sample(tilted,1200,700,80).pts.map(p=>({x:p.col,y:p.row,px:p.x,py:p.y}));
const guess = cells=>guessCameraCorners({pre:{fit:{cells},pitch:15},w:1200,h:700});
check(tilted,guess(sparse),1200,700,'80% missing');
assert.equal(guess(sparse.filter(p=>p.x < 48)), null);
assert.equal(guess(sparse.map(p=>({...p, inferred:true}))),null);
assert.equal(guess(sparse.map(p=>({...p, px:p.px-200}))),null);
assert.equal(guess(sparse.map((p,i)=>({...p,py:p.py+(i%2)*20}))),null);
assert.equal(railLayout([], 0, true),null);
for(const [name, q, brightness] of [['flat',straight,220], ['perspective',tilted,220], ['dim',tilted,92]]){
  const {pts,w,h}=sample(q);
  const data = new Uint8ClampedArray(w*h*4).fill(brightness);
  for(const p of pts){
    const x = Math.round(p.x), y = Math.round(p.y);
    for(let j=y-3;j<=y+3;j++)for(let i=x-3;i<=x+3;i++){
      const k = (j*w+i)*4;
      data[k]=data[k+1]=data[k+2]=brightness/5;
    }
  }
  const pixels = relight(data,w,h)||data;
  const {res,fit} = analyzeImage(pixels,w,h,1);
  let before = 0;
  for(const dir of [0,2]) for(const mode of [false,true,'chain'])
    before = Math.max(before,fitLayout(res.pts,res.pitch,w,h,true,dir,mode)?.detected||0);
  console.log(name,'initial grid hits before/after',before,fit?.detected-(fit?.rechecked||0),'candidates',res.pts.length);
  assert(fit?.detected >= 800);
  check(q,guessCameraCorners({pre:{fit,pitch:res.pitch},w,h}),w,h,name);
}

// Simulate the capture dialog, without a browser or a Raspberry Pi.
async function flow() {
  let dialogs=0, analyses=0, mode='auto', dimensions, valid=true;
  const noop=()=>{}, ctx = {
    clearRect:noop, beginPath:noop, rect:noop, moveTo:noop, lineTo:noop, closePath:noop, fill:noop, stroke:noop,
    drawImage:noop, getImageData:()=>({data:new Uint8ClampedArray(1200*700*4)}),
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}), putImageData:noop
  };
  const document={createElement:()=>({getContext:()=>ctx,toBlob(cb,type){
    dimensions=[this.width,this.height]; cb(new Blob(['test'],{type}));
  }})};
  const dialog=Object.assign(new EventTarget(),{
    showModal(){ dialogs++; this.open=true; setImmediate(()=>this.close(mode==='ask'?'cancel':'original')); },
    close(v){ this.open=false;this.returnValue=v;this.dispatchEvent(new Event('close')); }
  });
  const elements={cameraCrop:dialog};
  const $=id=>elements[id]??=Object.assign(new EventTarget(),{
    style:{},querySelectorAll:()=>Array.from({length:4},()=>Object.assign(new EventTarget(),{style:{}})),getContext:()=>ctx,removeAttribute:noop
  });
  const camera = new Function('$','document','recogGet','analyzeAsync',`
    const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
    const decodeImage=async()=>({src:'test',width:1200,height:700}), shrink=()=>({w:1200,h:700,id:{}});
    ${geometry}
    ${crop}
    return adjustCameraCorners;
  `)($,document,()=>mode,async (img,w,h,id,only)=>{
    assert.equal(only,true);analyses++;
    return {fit:valid?{cells:sparse}:null,pitch:15};
  });
  const original=new File(['original'],'board.jpg',{type:'image/jpeg'});
  const result=await camera(original);
  assert.notEqual(result,original);
  assert.equal(result.type,'image/jpeg');
  const padded = methods.cameraFraming(guess(sparse),1200,700);
  assert(Math.abs(dimensions[0]/dimensions[1]-padded.ratio)<.01);
  assert(dimensions[0]>1050 && dimensions[1]>385);
  assert.equal(dialogs,0);assert.equal(analyses,1);
  mode='original';assert.equal(await camera(original),original);assert.equal(analyses,1);
  mode='auto';valid=false;assert.equal(await camera(original),original);
  assert.equal(dialogs,1);assert.equal(analyses,2);
  mode='ask';valid=true;assert.equal(await camera(original),null);assert.equal(dialogs,2);
  console.log('Auto / original / uncertain / manual cancel passed');
}
flow().catch(error=>{console.error(error);process.exitCode=1;});

for(const [name,board,w,h] of [
  ['straight',straight,1200,700], ['tilt',tilted,1200,700],
  ['portrait',vertical,700,1200],
  ['flush',[[0,10],[1000,10],[1000,350],[0,350]],1200,700]
]){
  const corners=board.map(([x,y])=>[x/w,y/h]);
  const {frame,ratio}=methods.cameraFraming(corners,w,h);
  assert(frame.flat().every(n=>n>=0 && n<=1));
  const inverse=fitHomography(frame,[[0,0],[1,0],[1,1],[0,1]]);
  const rect=corners.map(q=>projectBoard(inverse,...q));
  assert(rect.flat().every(v=>v>=-1e-6 && v<=1+1e-6),name);
  if(name==='flush') {
    assert(frame[0][0]<1e-6 && frame[1][0]>corners[1][0] && frame[2][1]>corners[2][1]);
  } else {
    assert(rect.flat().every(v=>v>.02 && v<.98),name);
    assert(Math.abs(ratio-70.4/27)<.01);
  }
  console.log('margin verified',name);
}
