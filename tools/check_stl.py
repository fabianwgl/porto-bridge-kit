import numpy as np,sys
d=np.fromfile(sys.argv[1],dtype=np.dtype([('n','<f4',3),('v','<f4',(3,3)),('a','<u2')]),offset=84); v=d['v'].reshape(-1,3)
u,i=np.unique(v,axis=0,return_inverse=True); f=i.reshape(-1,3); deg=(f[:,0]==f[:,1])|(f[:,1]==f[:,2])|(f[:,0]==f[:,2]); print('tris',len(f),'degenerate',deg.sum())
# directed edges must cancel: every edge used once each way
a=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]); k=a[:,0].astype(np.int64)*len(u)+a[:,1]; r=a[:,1].astype(np.int64)*len(u)+a[:,0]
from collections import Counter
c=Counter(k.tolist()); c.subtract(Counter(r.tolist())); bad=[(divmod(x,len(u)),n) for x,n in c.items() if n]; print('open edges',len(bad)); 
for (p,q),n in bad[:6]: print(u[p],u[q],n)
