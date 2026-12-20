const Kit=require('../site/kit.js'),L=require('../site/layout.js'),fs=require('fs');
const t=+process.argv[2]||3,kerf=+(process.argv[3]||0),dir=process.argv[4]||'out/sheets';fs.mkdirSync(dir,{recursive:true});
const k=Kit.build({t});for(let i=0;i<Kit.sheetCount(L);i++){fs.writeFileSync(`${dir}/sheet-${i+1}.svg`,Kit.svg(k,L,i,{kerf}));fs.writeFileSync(`${dir}/sheet-${i+1}.dxf`,Kit.dxf(k,L,i,{kerf}));
fs.writeFileSync(`${dir}/sheet-${i+1}.json`,JSON.stringify(Kit.sheetData(k,L,i,kerf).map(q=>({key:q.part.key,outer:q.outer,holes:q.holes,eng:q.eng,tag:q.tag}))))}
