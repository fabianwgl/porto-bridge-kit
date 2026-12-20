// Raster bottom-left nesting of every part on 400 x 300 sheets. Writes site/layout.js
const Kit=require('../site/kit.js'),fs=require('fs');
const [W,H]=Kit.SHEET,R=0.5,M=4,LAB=0,GAP=0.8,cols=W/R,rows=H/R,words=Math.ceil(cols/32)+1;
const kit=Kit.build({t:3.3});
const ROT=[([x,y])=>[x,y],([x,y])=>[-y,x],([x,y])=>[-x,-y],([x,y])=>[y,-x]];
function raster(part,r){
  const g=Kit.offset([part.outer],GAP) /* holes count as solid: a part in another part's waste would come loose before it is cut */.map(p=>p.map(ROT[r]));
  let a=1e9,b=1e9,c=-1e9,d=-1e9;g.forEach(p=>p.forEach(([x,y])=>{a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}));
  const w=Math.ceil((c-a)/R),h=Math.ceil((d-b)/R),ww=Math.ceil(w/32),rowsB=[];
  for(let j=0;j<h;j++){const y=b+(j+.5)*R,xs=[],row=new Uint32Array(ww);
    for(const p of g)for(let i=0,k=p.length-1;i<p.length;k=i++)if((p[i][1]>y)!==(p[k][1]>y))xs.push((p[k][0]-p[i][0])*(y-p[i][1])/(p[k][1]-p[i][1])+p[i][0]);
    xs.sort((m,n)=>m-n);for(let i=0;i+1<xs.length;i+=2){const s=Math.max(0,Math.floor((xs[i]-a)/R)),e=Math.min(w-1,Math.floor((xs[i+1]-a)/R));for(let x=s;x<=e;x++)row[x>>5]|=1<<(x&31)}
    rowsB.push(row)}
  return{w,h,ww,rows:rowsB,ox:a,oy:b,r};
}
const SEED=+(process.argv[2]||0),OUT=process.argv[3]||'site/layout.js';let sd=SEED*7919+13;const rnd=()=>(sd=(sd*1103515245+12345)&0x7fffffff)/0x7fffffff;
const sheets=[];const newSheet=()=>{const s=Array.from({length:rows},()=>new Uint32Array(words));sheets.push(s);return s};
function fits(s,p,x,y){const sh=x&31,q=x>>5;for(let j=0;j<p.h;j++){const a=s[y+j],b=p.rows[j];for(let k=0;k<p.ww;k++){const v=b[k];if(!v)continue;if(a[q+k]&(v<<sh))return false;if(sh&&(a[q+k+1]&(v>>>(32-sh))))return false}}return true}
function put(s,p,x,y){const sh=x&31,q=x>>5;for(let j=0;j<p.h;j++)for(let k=0;k<p.ww;k++){const v=p.rows[j][k];s[y+j][q+k]|=v<<sh;if(sh)s[y+j][q+k+1]|=v>>>(32-sh)}}
const m0=Math.round((M-GAP)/R);
const order=kit.parts.map(p=>{const b=Kit.bounds(p.outer);return{p,a:Math.abs(Kit.area([p.outer])),l:Math.max(b[2]-b[0],b[3]-b[1]),bb:(b[2]-b[0])*(b[3]-b[1])*(SEED?1+(rnd()-.5)*(.2+SEED%5*.25):1)}}).sort((a,b)=>(b.l>300)-(a.l>300)||b.bb-a.bb||a.p.key.localeCompare(b.p.key));
const layout={};
for(const{p}of order){
  const rs=[0,1,2,3].map(r=>raster(p,r));let done=false;
  for(let si=0;!done;si++){
    if(si>=sheets.length)newSheet();if(si>12)throw new Error('no fit '+p.key);
    const s=sheets[si];let best=null;
    for(const q of rs){if(q.w>cols-2*m0||q.h>rows-2*m0)continue;
      search:for(let y=m0;y+q.h<=rows-m0;y+=1){if(best&&y+q.h*.5>=best.c)break;for(let x=m0;x+q.w<=cols-m0;x+=1)if(fits(s,q,x,y)){const c=y+q.h*.5+x*.02;if(!best||c<best.c)best={q,x,y,c};break search}}}
    if(best){put(s,best.q,best.x,best.y);layout[p.key]={s:si,r:best.q.r,x:+(best.x*R-best.q.ox).toFixed(2),y:+(best.y*R-best.q.oy).toFixed(2)};/*legacy origin, see below*/done=true}
  }
}
fs.writeFileSync(OUT,'/* where each part sits on its 400 x 300 mm sheet: s sheet, r quarter turns, x y shift. Made by tools/nest.js */\n(function(r){const L='+JSON.stringify(layout).replace(/"(\w+#\d+)":/g,'\n"$1":')+';\nif(typeof module==="object"&&module.exports)module.exports=L;else r.KitLayout=L})(typeof self!=="undefined"?self:this);\n');
console.log('SEED',SEED,'sheets',sheets.length,'last',(kit.parts.filter(p=>layout[p.key].s===sheets.length-1).reduce((a,p)=>a+Math.abs(Kit.area([p.outer])),0)/W/H*100).toFixed(1));if(!SEED)sheets.forEach((s,i)=>{const ps=kit.parts.filter(p=>layout[p.key].s===i);console.log('sheet',i+1,ps.length,'parts fill',(ps.reduce((a,p)=>a+Math.abs(Kit.area([p.outer])),0)/W/H*100).toFixed(0)+'%')});
