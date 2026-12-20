const Kit=require('../site/kit.js'),fs=require('fs');
for(const t of (process.argv[2]||'3').split(',').map(Number)){
 const t0=Date.now(),k=Kit.build({t});
 fs.writeFileSync(`out/kit_${t}.json`,JSON.stringify({t,parts:k.parts,groups:Kit.GROUPS}));
 const c={};k.parts.forEach(p=>c[p.id]=(c[p.id]||0)+1);
 console.log(t,'parts',k.parts.length,'ms',Date.now()-t0,'verts',k.parts.reduce((s,p)=>s+p.outer.length+p.holes.reduce((a,h)=>a+h.length,0),0),'area',Math.round(k.parts.reduce((s,p)=>s+Math.abs(Kit.area([p.outer])),0)));
 console.log(Object.entries(c).map(([a,b])=>a+'x'+b).join(' '));
 console.log('untagged',[...new Set(k.parts.filter(p=>!p.tag||!p.tag.length).map(p=>p.id))].join(' '));
}
