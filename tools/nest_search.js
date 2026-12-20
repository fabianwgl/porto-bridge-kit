// Local search around a good seed: move left-over parts earlier in the order until everything fits on 3 sheets
const fs=require('fs');const [,,seed,out,flag]=process.argv;
let src=fs.readFileSync(__dirname+'/nest.js','utf8').replace("require('../site/kit.js')","require('"+__dirname+"/../site/kit.js')");
const cut=src.indexOf('const layout={};'),end=src.indexOf('fs.writeFileSync(OUT');
const head=src.slice(0,cut),body=src.slice(cut,end),write=src.slice(end,src.indexOf('console.log(',end));
const run=new Function('require','process','LIM','FLAG','fs0',head.replace(/const rs=/,'const rs=')+`
const cache={};const ras0=raster;let ord=order.slice(),best=null;
function pack(ord){sheets.length=0;const layout={},left=[];let area=0;
 for(const o of ord){const p=o.p;const rs=cache[p.key]||(cache[p.key]=(p.id==='M1'?[1,3]:[0,1,2,3]).map(r=>ras0(p,r)));let done=false;
  for(let si=0;si<3&&!done;si++){if(si>=sheets.length)newSheet();const s=sheets[si];let best=null;
   for(const q of rs){if(q.w>cols-2*m0||q.h>rows-2*m0)continue;search:for(let y=m0;y+q.h<=rows-m0;y++){if(best&&y+q.h*.5>=best.c)break;for(let x=m0;x+q.w<=cols-m0;x++)if(fits(s,q,x,y)){const c=y+q.h*.5+x*.02;if(!best||c<best.c)best={q,x,y,c};break search}}}
   if(best){put(s,best.q,best.x,best.y);layout[p.key]={s:si,r:best.q.r,x:+(best.x*R-best.q.ox).toFixed(2),y:+(best.y*R-best.q.oy).toFixed(2)};done=true}}
  if(!done){left.push(o);area+=o.a}}
 return{layout,left,area}}
best=pack(ord);
for(let it=0;it<LIM&&best.left.length&&!fs0.existsSync(FLAG);it++){const n=ord.filter(o=>!best.left.includes(o));for(const o of best.left)n.splice(Math.floor(rnd()*n.length*.9),0,o);if(rnd()<.6){const i=Math.floor(rnd()*n.length),j=Math.floor(rnd()*n.length);[n[i],n[j]]=[n[j],n[i]]}
 const r=pack(n);if(r.area<best.area)console.error('step',it,'left',r.left.length,'area',Math.round(r.area));if(r.area<=best.area){best=r;ord=n}}
return best;`);
const r=run(require,{argv:['','',seed,out]},+(process.env.LIM||400),flag,fs);
{const K=require('../site/kit.js'),T=[([x,y])=>[x,y],([x,y])=>[-y,x],([x,y])=>[-x,-y],([x,y])=>[y,-x]];for(const p of K.build({t:3.3}).parts){const l=r.layout[p.key];if(!l)continue;const q=T[l.r](K.centre(p));l.x=+(l.x+q[0]).toFixed(2);l.y=+(l.y+q[1]).toFixed(2)}} // part centres
if(!r.left.length&&!fs.existsSync(flag)){fs.writeFileSync(flag,seed);fs.writeFileSync(out,'/* where each part sits on its 400 x 300 mm sheet: s sheet, r quarter turns, x y = part centre. Made by tools/nest_search.js */\n(function(r){const L='+JSON.stringify(r.layout).replace(/"(\w+#\d+)":/g,'\n"$1":')+';\nif(typeof module==="object"&&module.exports)module.exports=L;else r.KitLayout=L})(typeof self!=="undefined"?self:this);\n')}
console.log(seed,'left',r.left.length,'area',Math.round(r.area));
