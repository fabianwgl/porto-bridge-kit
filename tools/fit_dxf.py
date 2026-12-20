# fit-test.svg -> fit-test.dxf (R12, mm, same layers as the boards)
import re,sys,xml.etree.ElementTree as ET,ezdxf
r=ET.parse(sys.argv[1]).getroot(); vb=[float(v) for v in r.get('viewBox').split()]; H0=vb[1]+vb[3]; d=ezdxf.new('R12'); m=d.modelspace()
for n,c in(('ENGRAVE',5),('CUT_INSIDE',1),('CUT_OUTSIDE',1)): d.layers.add(n,color=c)
from shapely.geometry import Polygon
cut=[];eng=[]
def walk(e,st):
    st=e.get('stroke') or st
    if e.tag.endswith('path'):
        p=[]; x=y=0.0
        def done(z):
            if len(p)>1: (cut if z else eng).append(([(a,H0-b) for a,b in p],st))
        for c,a in re.findall(r'([A-Za-z])([^A-Za-z]*)',e.get('d')):
            n=[float(v) for v in re.findall(r'-?\d*\.?\d+',a)]
            if c in 'Zz': done(True); p=[]; continue
            if c=='M': done(False); p=[]
            if c in 'ML':
                for x,y in zip(n[::2],n[1::2]): p.append((x,y))
            elif c in 'hvHV':
                for v in n:
                    if c=='h': x+=v
                    elif c=='H': x=v
                    elif c=='v': y+=v
                    else: y=v
                    p.append((x,y))
            else: raise SystemExit('unsupported path command '+c)
        done(False)
    for k in e: walk(k,st)
walk(r,None); print('cut',len(cut),{s for _,s in cut},'engrave',len(eng),{s for _,s in eng})
P=[Polygon(p) for p,_ in cut]
for i,(p,_) in enumerate(cut): m.add_polyline2d(p,close=True,dxfattribs={'layer':'CUT_INSIDE' if any(j!=i and P[j].contains(P[i]) for j in range(len(P))) else 'CUT_OUTSIDE'})
for p,_ in eng: m.add_polyline2d(p,dxfattribs={'layer':'ENGRAVE'})
d.saveas(sys.argv[2])
