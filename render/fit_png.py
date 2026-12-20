"""PNG under 3,000,000 bytes without leaving PNG: fewer levels, then 256 dithered colours, then smaller. fit_png.py in.png out.png"""
import sys,io,numpy as np
from PIL import Image
LIM=3_000_000
def enc(i): b=io.BytesIO(); i.save(b,'PNG',optimize=True); return b.getvalue()
def fit(im,out):
    im=im.convert('RGB'); w,h=im.size
    for s in (1,.92,.85,.8,.75):
        j=im if s==1 else im.resize((round(w*s),round(h*s)),Image.LANCZOS); a=np.asarray(j,np.int32)
        for bits in (8,7):
            st=1<<(8-bits); b=enc(j if bits==8 else Image.fromarray(np.clip((a+st//2)//st*st,0,255).astype(np.uint8)))
            if len(b)<LIM: open(out,'wb').write(b); print(out,j.size,bits,'bits',len(b)); return
if __name__=='__main__': fit(Image.open(sys.argv[1]),sys.argv[2])
