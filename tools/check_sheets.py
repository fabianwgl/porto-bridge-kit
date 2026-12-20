import json,glob,sys
from shapely.geometry import Polygon,box
from shapely.strtree import STRtree
d=sys.argv[1]; kerf=float(sys.argv[2]); n=0; mn=9; edge=9; small=9
for f in sorted(glob.glob(d+'/sheet-*.json')):
    ps=json.load(open(f)); gs=[Polygon(p['outer'],p['holes']) for p in ps]; n+=len(ps)
    for g,p in zip(gs,ps):
        assert g.is_valid,p['key']; b=g.bounds; edge=min(edge,b[0],b[1],400-b[2],300-b[3])
        for h in p['holes']: small=min(small,Polygon(h).area)
    tr=STRtree(gs)
    for i,g in enumerate(gs):
        for j in tr.query(g.buffer(3)):
            if j>i: mn=min(mn,g.distance(gs[j]))
print(d,'parts',n,'smallest gap',round(mn,2),'edge margin',round(edge,2),'smallest hole mm2',round(small,2)); assert mn>.75 and edge>3 and n==100
import ezdxf
for f in sorted(glob.glob(d+'/sheet-*.dxf')):
    doc=ezdxf.readfile(f); au=doc.audit(); assert not au.errors,au.errors[:3]; from collections import Counter; print(f,dict(Counter(e.dxf.layer for e in doc.modelspace())))
inside=[]
for f in sorted(glob.glob(d+'/sheet-*.json')):
    ps=json.load(open(f)); fl=[Polygon(p['outer']) for p in ps]
    inside+=[(p['key'],q['key']) for i,p in enumerate(ps) for j,q in enumerate(ps) if i!=j and fl[j].intersects(fl[i])]
print('parts inside the outline of another part:',inside or 'none'); assert not inside
