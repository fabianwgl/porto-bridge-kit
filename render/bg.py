"""Warm grade and lens blur for the backdrop photo (CC0). python render/bg.py in.jpg out.png radius warmth"""
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.signal import fftconvolve
src,out,rad,warm=sys.argv[1],sys.argv[2],float(sys.argv[3]),float(sys.argv[4])
a=np.asarray(Image.open(src).convert('RGB').resize((2560,1442),Image.LANCZOS),np.float32)/255
a=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
h,w,_=a.shape; y=np.linspace(0,1,h)[:,None,None]; x=np.linspace(0,1,w)[None,:,None]
lum=a.mean(2,keepdims=True); a=lum+(a-lum)*1.35                                   # the day was grey: bring colour back
if warm>0:
    sky=np.clip((.36-y)/.36,0,1)**.8; glow=np.exp(-(((x-.30)/.42)**2+((y-.34)/.26)**2))
    tint=np.array([1.16,.97,.74],np.float32); a=a*(1+(tint-1)*warm)
    a=a*(1-.55*warm*sky)+lum*np.array([1.0,.74,.50])*.55*warm*sky*1.15
    a=a+glow*np.array([.85,.46,.17])*.42*warm
a=np.clip(a,0,None); a=a*(1+1.6*np.clip(a.mean(2,keepdims=True)-.62,0,1))          # bright spots bloom like in a lens
r=int(rad*2)+1; k=np.zeros((2*r+1,2*r+1),np.float32); yy,xx=np.mgrid[-r:r+1,-r:r+1]; k=np.clip(rad*2+.5-np.hypot(xx,yy),0,1); k/=k.sum()
p=np.pad(a,((r,r),(r,r),(0,0)),mode='reflect'); b=np.stack([fftconvolve(p[...,c],k,mode='same') for c in range(3)],2)[r:-r,r:-r]
b=np.clip(b,0,1); b=np.where(b<=.0031308,b*12.92,1.055*b**(1/2.4)-.055)
Image.fromarray((b*255+.5).astype(np.uint8)).save(out); print(out,b.shape)
