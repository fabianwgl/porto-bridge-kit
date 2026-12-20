// Cut files for buyers: one folder per ply thickness, with and without kerf compensation. node tools/pack.js outdir
const Kit=require('../site/kit.js'),L=require('../site/layout.js'),fs=require('fs'),path=require('path');const out=process.argv[2];
const src=fs.readFileSync(__dirname+'/../site/app.js','utf8'),a=src.indexOf('function testSvg()'),body=src.slice(a,src.indexOf('\n}',a)+2);
const test=(t,k)=>new Function('S','Kit','f2',body+';return testSvg()')({t,k},Kit,v=>v.toFixed(2));
const w=(f,d)=>{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,d)};
for(const [kn,kerf] of [['kerf-0.15-included',.15],['no-kerf',0]]){w(`${out}/${kn}/fit-test.svg`,test(3,kerf));
 for(const t of [2.8,2.9,3,3.1,3.2]){const kit=Kit.build({t});for(let i=0;i<Kit.sheetCount(L);i++)for(const x of ['svg','dxf'])w(`${out}/${kn}/ply-${t.toFixed(1)}mm/${x}/board-${i+1}.${x}`,Kit[x](kit,L,i,{kerf}))}}
