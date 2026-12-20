import json,sys
from PIL import Image,ImageDraw
d=json.load(open('out/kit_3.json')); seen={}
for p in d['parts']: seen.setdefault(p['id'],p)
ids=sys.argv[2].split(',') if len(sys.argv)>2 else list(seen)
S=float(sys.argv[3]) if len(sys.argv)>3 else 5
W=2000; x=y=20; rowh=0; im=Image.new('RGB',(W,3000),'#2a4d7a'); dr=ImageDraw.Draw(im)
for i in ids:
    p=seen[i]; xs=[q[0] for q in p['outer']]; ys=[q[1] for q in p['outer']]
    w=(max(xs)-min(xs))*S; h=(max(ys)-min(ys))*S
    if x+w>W-10: x=20; y+=rowh+36; rowh=0
    f=lambda q:(x+(q[0]-min(xs))*S, y+20+(max(ys)-q[1])*S)
    dr.polygon([f(q) for q in p['outer']],fill='#ecd3a2',outline='#5a3418')
    for hh in p['holes']: dr.polygon([f(q) for q in hh],fill='#2a4d7a',outline='#5a3418')
    for l in p['eng']: dr.line([f(q) for q in l],fill='#8a5a33',width=1)
    for l in p['tag']: dr.line([f(q) for q in l],fill='#c00',width=2)
    dr.text((x,y),f"{i} {w/S:.1f}x{h/S:.1f}",fill='white',font_size=16)
    x+=w+24; rowh=max(rowh,h)
im.crop((0,0,W,int(min(3000,y+rowh+40)))).save(sys.argv[1]); print(y+rowh)
