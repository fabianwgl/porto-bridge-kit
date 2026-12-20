"""Tries every part the wrong way round: turned 180 degrees in its plane and flipped over both axes.
Reports the wrong poses that still fit what is already built, and what they would hit later."""
import json,sys,numpy as np
from shapely.geometry import Polygon
from shapely.geometry.polygon import orient
from manifold3d import Manifold,CrossSection
d=json.load(open(f'out/kit_{sys.argv[1]}.json')); t=d['t']; P=d['parts']; seen=set()
def mk(pg):
    q=orient(pg,1.0); return CrossSection([np.array(q.exterior.coords[:-1])]+[np.array(h.coords[:-1]) for h in q.interiors]).extrude(t).translate([0,0,-t/2])
def fm(f): return np.array([[f['u'][i],f['v'][i],f['n'][i],f['o'][i]] for i in range(3)],float)
bb=lambda m:np.array(m.bounding_box()).reshape(2,3)
for p in P: p['M']=fm(p['f']); p['L']=mk(Polygon(p['outer'],p['holes'])); p['m']=p['L'].transform(p['M']); p['full']=mk(Polygon(p['outer'])).transform(p['M']); p['bb']=bb(p['m']); p['key']=f"{p['id']}#{p['n']}"
def near(a,b,e=.3): return not((a[1]+e<b[0]).any() or (a[0]-e>b[1]).any())
def inv(M): R=M[:,:3].T; return np.hstack([R,-R@M[:,3:]])
hit=0
def grip(full,m,ks):                                # how much wood sits inside slots of, or around tabs of, the given neighbours
    return sum((m^P[j]['full']).volume()+(full^P[j]['m']).volume() for j in ks)
for k,p in enumerate(P):
    if p['mark'] in seen: continue
    seen.add(p['mark']); I=inv(p['M']); nb=[q for q in P if q is not p and near(p['bb'],q['bb'])]; cs={}
    for q in nb:                                   # where tabs sit in slots, in the part's own plane
        for e in (p['full']^q['m'],p['m']^q['full']):
            if e.volume()>1: b=bb(e.transform(I)); cs.setdefault('all',[]).append(b); cs.setdefault(q['id'],[]).append(b)
    before=[j for j,q in enumerate(P) if q in nb and ((q['step'],j)<(p['step'],k) and q['group']==p['group'] or q['step']<p['step'])]; right=grip(p['full'],p['m'],before)
    if not before: continue                         # first part of a sub-assembly: nothing to fit into yet
    cen={tuple(np.round((np.min([b[0] for b in v],0)+np.max([b[1] for b in v],0))/2,3)[:2]) for v in cs.values()}
    for name,D in (('turned 180',(-1,-1,1)),('flipped end for end',(-1,1,-1)),('flipped top to bottom',(1,-1,-1))):
        for c in cen:
            W=np.hstack([np.diag(D).astype(float),np.array([[c[0]*(1-D[0])],[c[1]*(1-D[1])],[0]])]); w=p['L'].transform(W)
            if (w-p['L']).volume()<.4: continue     # same shape, harmless
            m=w.transform(p['M']); b=bb(m); early=[];late=[]
            for q in P:
                if q is p or not near(b,q['bb'],0): continue
                v=(m^q['m']).volume()
                if v>.3: (early if (q['step'],P.index(q))<(p['step'],k) and q['group']==p['group'] or q['step']<p['step'] else late).append((q['key'],round(v,1)))
            if not early and grip(mk(Polygon(p['outer'])).transform(W).transform(p['M']),m,before)>.8*right: hit+=1; print(p['mark'],name,'about',tuple(float(v) for v in c),'fits; later hits:',late[:4] or 'nothing','| engraved side',('kept' if D[2]>0 else 'goes to the other face'),'| shape differs by',round((w-p['L']).volume()),'mm3'); break
print('t',t,'wrong poses that go in:',hit)
