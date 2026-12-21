// node tests/circuit.cjs — generated 830-pin scenes with known endpoints. No captured photos.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
function read(name) {
  const file = 'src/' + name + '.js';
  if (process.env.OHMIC_BASE) return require('node:child_process').execFileSync('git',['show',process.env.OHMIC_BASE+':'+file],{cwd:path.join(__dirname,'..'),encoding:'utf8'});
  return fs.readFileSync(path.join(__dirname,'..',file),'utf8');
}
const piece = name => {
  const text = read(name);
  return text.slice(text.indexOf('{\n')+2,text.lastIndexOf('}'));
};
const {js} = new Function('window',read('order')+';return window.ohmicOrder')({});
const app = js.map(x=>typeof x==='string'?piece(x):x.code).join('');
new Function(app);
const core=app.slice(app.indexOf('/*ANALYSIS-BEGIN*/'),app.indexOf('/*ANALYSIS-END*/'));
const engine=new Function(`
  const SENS=34, SHAPE=5, DIGIT_OFF=false, FILL_MISSING=true;
  let cv, imgData, wireId=null, srcImg=null;
  ${core}
  DIGITS=[];
  return {PHYS,groupOf,findLed,findResistor,traceResistor,findParts,photoCore,
    frame(w,h,data){cv={width:w,height:h};imgData={data};wireId=null;},
    hit(q){return wireId?.[q]??-1;},
    clipped:typeof addClippedWires==='function'?addClippedWires:null,
    pins:typeof checkPartPins==='function'?checkPartPins:null};
`)();
const {PHYS,groupOf}=engine;
function scene(p=14,rot=0,dark=1) {
  const W=66*p,H=23*p,w=rot%2?H:W,h=rot%2?W:H;
  const data=new Uint8ClampedArray(w*h*4).fill(255);
  const background=Math.round(220*dark);
  for(let i=0;i<data.length;i+=4)data[i]=data[i+1]=data[i+2]=background;
  const point=(x,y)=>[[x,y],[H-1-y,x],[W-1-x,H-1-y],[y,W-1-x]][rot];
  const dot=(X,Y,r,color)=>{
    for(let y=Math.ceil(Y-r);y<=Y+r;y++)for(let x=Math.ceil(X-r);x<=X+r;x++){
      if(x<0||y<0||x>=w||y>=h||(x-X)**2+(y-Y)**2>r*r)continue;
      for(let k=0;k<3;k++)data[(y*w+x)*4+k]=color[k]*dark;
    }
  };
  const line=(a,b,r,col)=>{
    const steps=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])*2);
    for(let i=0;i<=steps;i++)dot(a[0]+(b[0]-a[0])*i/steps,a[1]+(b[1]-a[1])*i/steps,r,col);
  };
  const cells=[],at=(x,y)=>cells.find(c=>c.x===x&&c.y===y);
  const pos=(x,y)=>point((x+2)*p,(20.8-PHYS[y])*p);
  for(let y=0;y<14;y++)for(let x=0;x<=62;x++){
    const group=groupOf(x,y); if(!group)continue;
    const [px,py]=pos(x,y);cells.push({x,y,px,py,group});
    dot(px,py,p*.18,[38,38,38]);
  }
  const lead=(a,b)=>line(a,b,Math.max(1,p*.082),[65,65,65]);
  const addLed=(pins,color=[205,28,23],offset=2.5)=>{
    const a=pos(...pins[0]),b=pos(...pins[1]),axis=point(0,-p*offset),base=point(0,0);
    const center=a.map((v,i)=>(v+b[i])/2+axis[i]-base[i]);
    for(const q of [a,b])lead(q,center);
    dot(...center,p*.98,color);
  };
  const addResistor=(x,y)=>{
    const a=pos(x-4,y),b=pos(x+4,y);
    lead(a,b);
    line(pos(x-1,y),pos(x+1,y),.43*p,[202,153,93]);
    for(const d of [-.6,0,.55])dot(...pos(x+d,y),.16*p,[54,39,32]);
  };
  engine.frame(w,h,data);
  return {w,h,data,p,point,at,pos,cells,addLed,addResistor,line,lead,dot};
}
const coords=list=>(list||[]).map(c=>c?[c.x,c.y].join(','):'?').sort().join('|');
let hits=0,total=0;
function compare(label,actual,expected){
  total++;
  if(coords(actual)===expected.map(a=>a.join(',')).sort().join('|'))hits++;
  else console.log('miss',label,'got',coords(actual),'expected',expected);
}
for(const rot of [0,1,2,3]){
  const board=scene(12,rot),{p,cells,at,pos,point,lead,line}=board;
  const expected=[[0,4],[62,8]];
  for(const [x,y] of expected){
    const pin=at(x,y);
    pin.inferred=true;
    line(pos(x,y),pos(x?64:-2,y),.22*p,[24,24,24]);
  }
  const wires=[];
  wires.push(...engine.findParts({A:{fit:{cells},res:{pts:[],pitch:p},scale:1},R:null}).wires);
  compare('edge '+rot,wires.map(w=>w.plug),expected);
  if(engine.clipped)wires.forEach((w,i)=>assert.equal(engine.hit(w.px[0]),i));
}
for(const [rot,dark,gap,noise] of [[0,1,2,0],[0,.67,1,0],[1,1,2,0],[2,1,1,0],[0,1,2,1],[3,.8,2,1],[2,1,1,1]]){
  const {cells,p,addLed,lead,pos}=scene(14,rot,dark);
  const pins=[[14,8],[14+gap,8]];
  addLed(pins,rot%2?[20,55,210]:[205,27,25]);
  if(noise)lead(pos(20,7),pos(19,8));
  const led=engine.findLed(cells,p,[]);
  compare('LED '+[rot,dark,gap,noise],led?.legs,pins);
}
for(const rot of [0,1,2,3]){
  const {cells,p,addResistor}=scene(14,rot);
  addResistor(24,9);
  const r=engine.findResistor(cells,p);
  const legs=r && (engine.traceResistor(cells,p,[],r,null)||r.legs);
  compare('resistor '+rot,legs,[[20,9],[28,9]]);
}
console.log('Exact endpoint pairs',hits,'/',total);
if(!process.env.OHMIC_BASE)assert.equal(hits,total);

// End-to-end images: detect the grid from pixels, then identify the parts together.
for(const [rotation,brightness] of [[0,1],[1,.83],[2,.55],[3,1]]) {
  const {addLed,addResistor,lead,pos,point,line,p}=scene(15,rotation,brightness);
  for(const [rail,gap] of [[13,.9],[12,-.9],[1,.9],[0,-.9]]){
    const at=x=>point((x+2)*p,(20.8-PHYS[rail]-gap)*p);
    line(at(1),at(61),p*.09,gap>0?[25,72,210]:[221,41,33]);
  }
  addLed([[9,8],[11,8]],[215,30,32]);
  addResistor(26,9);
  lead(pos(15,7),pos(14,8));
  const result=engine.photoCore();
  console.log('scene',rotation,brightness,result.fit?.detected,coords(result.led?.legs),coords(result.resistor?.legs),result.wires.length);
  compare('scene LED '+rotation,result.led?.legs,[[9,8],[11,8]]);
  compare('scene resistor '+rotation,result.resistor?.legs,[[22,9],[30,9]]);
}
for(const rotation of [0,1]){
  const {p,line,pos,w,h,cells}=scene(14,rotation);
  const empty=engine.photoCore();
  assert(!empty.led && !empty.resistor && !empty.wires.length,'false positive on blank board');
  if(engine.clipped){
    const cut=[];
    line(pos(-2,2),pos(-2,6),.33*p,[30,30,30]); // edge shadow
    engine.clipped(cells,p,cut);
    assert.equal(cut.length,0);
    const a=cells[0],b=cells[1],c=cells[2];
    const r={legs:[a,b]},l={legs:[c,b]};
    engine.pins(cells,[{plugs:[a]}],r,l);
    assert.deepEqual(r.legs,[null,b]);assert.deepEqual(l.legs,[c,null]);
    assert(r.unsure && l.unsure);
  }
}
console.log('Combined checks',hits,'/',total);
if(!process.env.OHMIC_BASE)assert.equal(hits,total);

// Connectivity after the image recognizer and wire editor have assigned their pins.
if (!process.env.OHMIC_BASE) {
  const evaluate = new Function('cells','wires','manual','resistor','led',`
    const isRail=y=>y<=1||y>=12, isPower=r=>['5V','3V3','GND'].includes(r);
    const imgData={},holes=cells,roles=new Map(),analysis={},quiet=true;
    let plug,shownHand,warnLong;
    const warn={classList:{remove(){},add(){},toggle(){}}};
    ${piece('pages/project/work/result/issues')}
    ${piece('pages/project/work/photo/roles')}
    applyRoles();
    return collectIssues().map(i=>i.text);
  `);
  const {cells,at}=scene();
  const ext=(role,pin)=>({role,plug:pin,plugs:[pin],kind:'external'});
  const link=(...plugs)=>({kind:'internal',plugs});
  const signal=ext('D5',at(1,2)), gnd=ext('GND',at(9,7));
  const w=[signal,link(at(1,4),at(3,7)),gnd];
  const r={legs:[at(3,9),at(5,8)]},l={legs:[at(7,9),at(9,8)]};
  const manual=[['5,10','7,8']];
  assert.deepEqual(evaluate(cells,w,manual,r,l),[]);
  assert(l.closed && r.to===at(5,8) && at(7,11).out && at(3,11).sig==='D5');
  assert(!at(3,2).sig && !at(1,7).sig);
  evaluate(cells,w,[],r,l);
  assert(!l.closed && !at(7,11).out);
  const floating={legs:[at(30,6),at(32,6)]};
  evaluate(cells,[ext('5V',at(1,3)),gnd],[],floating,null);
  assert(!cells.some(c=>c.out));
  const bypass=link(at(3,8),at(5,9));
  assert(evaluate(cells,[...w,bypass],[],r,null).some(x=>x.includes('저항 두 다리')));
  assert(evaluate(cells,[...w,ext('D6',at(3,10))],[],null,null).some(x=>x.includes('D5·D6')));
  const supply=ext('3V3',at(1,5));
  assert(evaluate(cells,[supply,w[1],ext('GND',at(3,10))],[],null,null).includes('3.3V·GND 직접 연결'));
  assert(evaluate(cells,[supply,w[1],ext('5V',at(3,10))],[],null,null).includes('3.3V·5V 직접 연결'));
  evaluate(cells,[signal,link(at(1,4),at(3,7),at(4,9))],[],null,null);
  assert(!at(3,9).sig && !at(4,9).sig);
  evaluate(cells,[signal,link(at(1,4),at(2,0))],[],null,null);
  assert(at(60,0).sig==='D5' && !at(60,1).sig);
  console.log('Jumper networks, conflicts and disconnected parts passed');
}
