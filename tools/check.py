"""Virtual build: every part is a real 3 mm solid. Checks
1 one-piece shapes and minimum web width, 2 no two parts share volume when assembled,
3 every part can travel its assembly path without hitting parts already in place,
4 every part touches something (nothing floats)."""
import json,sys,numpy as np,math
from shapely.geometry import Polygon
from manifold3d import Manifold,CrossSection
from shapely.geometry.polygon import orient
T=sys.argv[1]; d=json.load(open(f'out/kit_{T}.json')); t=d['t']; P=d['parts']; G=d['groups']; bad=0
def gat(g,s):
    o=G[g][0][1]
    for a,v in G[g]:
        if a<=s:o=v
    return np.array(o,float)
for p in P:
    key=f"{p['id']}#{p['n']}"; p['key']=key
    pg=Polygon(p['outer'],p['holes'])
    if not pg.is_valid: print('INVALID',key,pg.buffer(0).geom_type); bad+=1
    if p['n']==1:
        lo,hi=0.2,3
        for w in (1.0,1.2,1.3,1.4,1.5,1.6,1.8,2):
            op=pg.buffer(-w/2,join_style=1).buffer(w/2+.02,join_style=1)
            lost=[g for g in getattr(pg.difference(op),'geoms',[pg.difference(op)]) if g.area>.35]
            er=pg.buffer(-w/2); 
            if er.geom_type!='Polygon': p['web']=w; break
        else: p['web']=2
    q=orient(pg,1.0); cs=CrossSection([np.array(q.exterior.coords[:-1])]+[np.array(h.coords[:-1]) for h in q.interiors]); assert abs(cs.area()-pg.area)<.01*pg.area,key
    m=cs.extrude(t).translate([0,0,-t/2]); f=p['f']
    M=np.array([[f['u'][i],f['v'][i],f['n'][i],f['o'][i]] for i in range(3)],float)
    assert abs(np.linalg.det(M[:,:3])-1)<1e-6,key
    p['m']=m.transform(M); p['vol']=p['m'].volume(); b=p['m'].bounding_box(); p['bb']=np.array(b).reshape(2,3)
print('min web (mm, smallest width where a part would split):',{p['id']:p['web'] for p in P if p['n']==1})
def hit(a,oa,b,ob):
    A=a['bb']+oa;B=b['bb']+ob
    if (A[1]<B[0]-1e-3).any() or (A[0]>B[1]+1e-3).any(): return 0
    rel=oa-ob
    return ((a['m'].translate(rel.tolist()) if np.abs(rel).max()>0 else a['m'])^b['m']).volume()
# 2 assembled
Z=np.zeros(3); n=0
for i,a in enumerate(P):
    for b in P[:i]:
        v=hit(a,Z,b,Z)
        if v>.05: print('OVERLAP',a['key'],b['key'],round(v,3)); bad+=1
# 4 touching
for a in P:
    if not any(hit({'m':a['m'],'bb':a['bb']},np.array(o,float),b,Z)>1e-3 for b in P if b is not a for o in ([.15,0,0],[-.15,0,0],[0,.15,0],[0,-.15,0],[0,0,.15],[0,0,-.15])): print('FLOATS',a['key']); bad+=1
# 3 paths
def samples(path):
    out=[]
    for a,b in zip(path[:-1],path[1:]):
        a=np.array(a,float);b=np.array(b,float);L=np.linalg.norm(b-a); n=max(2,int(L/6))
        us=[k/n for k in range(n)]+[1-x/L for x in (4,3,2,1,.5) if x<L]
        out+= [a+(b-a)*u for u in us]
    return out
placed=[]
cur=0
def moves(step):
    """group motions that happen at this step"""
    return {g:(gat(g,step-1),gat(g,step)) for g in G if (gat(g,step-1)!=gat(g,step)).any()}
for step in range(1,17):
    new=[p for p in P if p['step']==step]; mv=moves(step)
    if step==9: new=[]           # platforms go on after the shores are lowered
    def addparts(lst):
        global bad
        for p in lst:
            g0=gat(p['group'],step)
            for o in samples(p['path']):
                for q in placed:
                    v=hit(p,g0+o,q,gat(q['group'],step))
                    if v>.08: print('PATH',step,p['key'],'hits',q['key'],np.round(o,1),round(v,2)); bad+=1; break
                else: continue
                break
            placed.append(p)
    if step==11:                  # towers are built up in the air, then lowered
        for p in new:
            g0=gat(p['group'],10)
            for o in samples(p['path']):
                h=[q['key'] for q in placed if hit(p,g0+o,q,gat(q['group'],10))>.08]
                if h: print('PATH',step,p['key'],h,o); bad+=1; break
            placed.append(p)
        new=[]
    if mv:
        names=set(mv)
        A=[p for p in placed if p['group'] in names]; B=[p for p in placed if p['group'] not in names]
        a0=next(iter(mv.values())); L=max(np.linalg.norm(v[1]-v[0]) for v in mv.values())
        for u in [k/20 for k in range(20)]+[1-x/L for x in (4,3,2,1,.5)]:
            for i,p in enumerate(A):
                op=mv[p['group']][0]*(1-u)+mv[p['group']][1]*u
                for q in B+[x for x in A[:i] if x['group']!=p['group']]:
                    oq=gat(q['group'],step) if q['group'] not in names else mv[q['group']][0]*(1-u)+mv[q['group']][1]*u
                    v=hit(p,op,q,oq)
                    if v>.08: print('GROUP',step,p['key'],'hits',q['key'],'u',round(u,3),round(v,2)); bad+=1
    addparts(new if step!=9 else [p for p in P if p['step']==9])
print('t',t,'parts',len(P),'weight g at 0.45 g/cm3',round(sum(p['vol'] for p in P)/1000*.45),'size',np.round(np.max([p['bb'][1] for p in P],0)-np.min([p['bb'][0] for p in P],0),1),'PROBLEMS',bad)
