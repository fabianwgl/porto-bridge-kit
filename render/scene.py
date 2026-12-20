"""Product renders of the kit: Blender -b --factory-startup -P render/scene.py -- shot[,shot] scale samples
Background: CC0 photo of the bridge (Wikimedia Commons, "2025-Arosa Alva auf dem Douro in Porto - 4"), graded and blurred by bg.py"""
import bpy,sys,json,math,random,os
from mathutils import Vector,Matrix
A=sys.argv[sys.argv.index('--')+1:]; SHOTS=A[0].split(','); SC=float(A[1]); SPP=int(A[2])
R=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),''); random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; col=sc.collection

# ---------- node helper ----------
class N:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.out=s.n('ShaderNodeOutputMaterial')
    def n(s,k,**p):
        x=s.t.nodes.new(k)
        for a,v in p.items():
            if a.startswith('i_'): x.inputs[a[2:].replace('_',' ')].default_value=v
            else: setattr(x,a,v)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def math(s,op,a,b=None,clamp=False):
        x=s.n('ShaderNodeMath',operation=op,use_clamp=clamp)
        for i,v in enumerate((a,b)):
            if v is None: continue
            if hasattr(v,'links'): s.l(v,x.inputs[i])
            else: x.inputs[i].default_value=v
        return x.outputs[0]
    def noise(s,vec,scale,detail=4,rough=.55,dist=0):
        x=s.n('ShaderNodeTexNoise'); x.inputs['Scale'].default_value=scale; x.inputs['Detail'].default_value=detail; x.inputs['Roughness'].default_value=rough; x.inputs['Distortion'].default_value=dist
        if vec: s.l(vec,x.inputs['Vector'])
        return x.outputs[0]
    def map(s,vec,scale,loc=(0,0,0)):
        x=s.n('ShaderNodeMapping'); x.inputs['Scale'].default_value=scale; x.inputs['Location'].default_value=loc; s.l(vec,x.inputs['Vector']); return x.outputs[0]
    def ramp(s,f,stops):
        x=s.n('ShaderNodeValToRGB'); e=x.color_ramp.elements
        while len(e)<len(stops): e.new(.5)
        for q,(p,c) in zip(e,stops): q.position=p; q.color=(*c,1)
        s.l(f,x.inputs[0]); return x.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        x=s.n('ShaderNodeMix',data_type='RGBA',blend_type=mode)
        I=[i for i in x.inputs if i.enabled]
        for i,v in zip(I,(f,a,b)):
            if hasattr(v,'links'): s.l(v,i)
            else: i.default_value=v if not isinstance(v,tuple) else (*v,1)
        return [o for o in x.outputs if o.enabled][0]
    def bsdf(s,c,r,bump=None,bd=.0002,bs=.4,**p):
        b=s.n('ShaderNodeBsdfPrincipled')
        for v,k in ((c,'Base Color'),(r,'Roughness')):
            if hasattr(v,'links'): s.l(v,b.inputs[k])
            else: b.inputs[k].default_value=v if not isinstance(v,tuple) else (*v,1)
        if bump is not None:
            q=s.n('ShaderNodeBump'); q.inputs['Strength'].default_value=bs; q.inputs['Distance'].default_value=bd; s.l(bump,q.inputs['Height']); s.l(q.outputs[0],b.inputs['Normal'])
        for k,v in p.items(): b.inputs[k.replace('_',' ')].default_value=v
        s.l(b.outputs[0],s.out.inputs[0]); return b

def ply(name,coord='UV',unit=.21,split=False):
    """birch ply: pale face with fine grain, darker laser-burnt edge with the three layers showing"""
    k=N(name); tc=k.n('ShaderNodeTexCoord'); info=k.n('ShaderNodeObjectInfo'); v=tc.outputs[coord]
    off=k.n('ShaderNodeVectorMath',operation='ADD'); k.l(v,off.inputs[0]); cx=k.n('ShaderNodeCombineXYZ'); k.l(k.math('MULTIPLY',info.outputs['Random'],37.),cx.inputs[0]); k.l(k.math('MULTIPLY',info.outputs['Random'],91.),cx.inputs[1]); k.l(cx.outputs[0],off.inputs[1]); v=off.outputs[0]
    u=unit/.21
    broad=k.noise(k.map(v,(1.2/u,9/u,1)),1.4,5,.6,1.2); fine=k.noise(k.map(v,(6/u,190/u,1)),1.,3,.65); fl=k.noise(k.map(v,(26/u,240/u,1)),1.,1,.5)
    c=k.ramp(broad,[(.28,(.56,.325,.130)),(.5,(.69,.435,.190)),(.74,(.78,.535,.265))])
    c=k.mix(k.math('MULTIPLY',k.math('SUBTRACT',fine,.42,True),1.5,True),c,(.43,.225,.080)); c=k.mix(k.math('MULTIPLY',k.math('SUBTRACT',fl,.62,True),2.2,True),c,(.33,.165,.060))
    hue=k.n('ShaderNodeHueSaturation'); k.l(k.math('ADD',k.math('MULTIPLY',info.outputs['Random'],.20),.88),hue.inputs['Value']); k.l(c,hue.inputs['Color']); c=hue.outputs[0]
    if not split: k.bsdf(c,.56,fine,.00012,.35); return k.m
    g=k.n('ShaderNodeNewGeometry'); z=k.n('ShaderNodeSeparateXYZ'); k.l(g.outputs['Normal'],z.inputs[0]); e=k.math('LESS_THAN',k.math('ABSOLUTE',z.outputs[2]),.5); k.bsdf(k.mix(e,c,(.075,.032,.013)),.56,fine,.00012,.35); return k.m
def burnt():
    k=N('edge'); tc=k.n('ShaderNodeTexCoord'); s=k.n('ShaderNodeSeparateXYZ'); k.l(tc.outputs['UV'],s.inputs[0]); n=k.noise(tc.outputs['Object'],260,4,.7); str_=k.noise(k.map(tc.outputs['Object'],(900,900,60)),1,2,.6)
    c=k.ramp(n,[(.25,(.040,.016,.007)),(.55,(.105,.046,.018)),(.8,(.21,.10,.042))]); mid=k.math('MULTIPLY',k.math('LESS_THAN',k.math('ABSOLUTE',k.math('SUBTRACT',s.outputs[1],.5)),.17),.35); c=k.mix(mid,c,(.030,.012,.006)); k.bsdf(c,.62,str_,.0002,.5); return k.m
def flat(name,c,r,**p): k=N(name); k.bsdf(c,r,**p); return k.m

PLY,EDGE,ENG,PLYB=ply('ply'),burnt(),flat('engrave',(.050,.019,.007),.8),ply('ply board','Object',.21,True)

# ---------- model ----------
bpy.ops.import_scene.gltf(filepath=R+'export/model/ponte-luis-i.glb'); MODEL=[o for o in bpy.data.objects if o.type=='MESH']
for o in MODEL:
    for s in o.material_slots: s.material={'Material_0':PLY,'Material_1':EDGE,'Material_2':ENG}[s.material.name]
root=bpy.data.objects.new('kit',None); col.objects.link(root)
for o in [o for o in bpy.data.objects if o.parent is None and o is not root]: o.parent=root

# ---------- table ----------
Z0=-.003
def table():
    k=N('table'); tc=k.n('ShaderNodeTexCoord'); v=tc.outputs['Object']; info=k.n('ShaderNodeObjectInfo'); cx=k.n('ShaderNodeCombineXYZ'); k.l(k.math('MULTIPLY',info.outputs['Random'],53.),cx.inputs[0]); k.l(k.math('MULTIPLY',info.outputs['Random'],17.),cx.inputs[1]); a=k.n('ShaderNodeVectorMath',operation='ADD'); k.l(v,a.inputs[0]); k.l(cx.outputs[0],a.inputs[1]); v=a.outputs[0]
    rings=k.noise(k.map(v,(2.4,14,14)),2.1,7,.64,1.1); fine=k.noise(k.map(v,(22,330,330)),1,4,.7); pores=k.noise(k.map(v,(30,620,620)),1,1,.5)
    c=k.ramp(rings,[(.25,(.060,.026,.012)),(.47,(.125,.058,.026)),(.62,(.185,.092,.042)),(.8,(.100,.045,.020))]); c=k.mix(k.math('MULTIPLY',k.math('SUBTRACT',fine,.45,True),1.6,True),c,(.045,.019,.009))
    hue=k.n('ShaderNodeHueSaturation'); k.l(k.math('ADD',k.math('MULTIPLY',info.outputs['Random'],.5),.75),hue.inputs['Value']); k.l(c,hue.inputs['Color'])
    ro=k.math('ADD',k.math('MULTIPLY',fine,.22),.30); h=k.math('ADD',k.math('MULTIPLY',fine,.5),k.math('MULTIPLY',k.math('SUBTRACT',pores,.6,True),-2.)); k.bsdf(hue.outputs[0],ro,h,.0004,.35,Coat_Weight=.12,Coat_Roughness=.25); return k.m
TM=table(); W=.135; y=-.80
while y<.52:
    w=W*random.uniform(.9,1.1); bpy.ops.mesh.primitive_cube_add(size=1,location=(random.uniform(-.1,.1),y+w/2,Z0-.0175+random.uniform(-.0002,.0002))); o=bpy.context.object; o.scale=(3.4,w-.0012,.035); bpy.ops.object.transform_apply(location=False,scale=True); b=o.modifiers.new('b','BEVEL'); b.width=.0016; b.segments=3; o.data.materials.append(TM); o.name='plank'; y+=w
YB=y

# ---------- cup of coffee and pencil ----------
def lathe(name,prof,mat,loc,n=96):
    me=bpy.data.meshes.new(name); V=[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z) for r,z in prof for i in range(n)]; F=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(prof)-1) for i in range(n)]; me.from_pydata(V,[],F); me.materials.append(mat)
    for p in me.polygons: p.use_smooth=True
    o=bpy.data.objects.new(name,me); o.location=loc; col.objects.link(o); return o
CER=flat('ceramic',(.62,.57,.50),.22,Coat_Weight=.5,Coat_Roughness=.06); COF=flat('coffee',(.018,.007,.003),.06)
def cup(x,y):
    o=[]; o.append(lathe('saucer',[(.0001,.003),(.030,.003),(.034,.0035),(.062,.010),(.066,.0125),(.0665,.0115),(.036,.0012),(.0001,.0012)],CER,(x,y,Z0)))
    o.append(lathe('cup',[(.0001,.005),(.022,.005),(.025,.007),(.034,.022),(.0385,.045),(.0395,.062),(.0388,.0632),(.0375,.062),(.0365,.045),(.032,.024),(.020,.010),(.0001,.0095)],CER,(x,y,Z0))); o.append(lathe('coffee',[(.0001,.052),(.0369,.052)],COF,(x,y,Z0)))
    bpy.ops.mesh.primitive_torus_add(location=(x+.045,y-.012,Z0+.036),rotation=(math.pi/2,0,-.25),major_radius=.0155,minor_radius=.0036,major_segments=48,minor_segments=16); h=bpy.context.object; h.data.materials.append(CER); bpy.ops.object.shade_smooth(); o.append(h); return o
def pencil(x,y,ang):
    G=flat('pencil',(.50,.115,.030),.35,Coat_Weight=.4); P=[]; L=.15
    def cone(r1,r2,d,at,m,v=6):
        bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r1,radius2=r2,depth=d,location=(0,0,0)); o=bpy.context.object; o.matrix_world=Matrix.Translation((x,y,Z0+.0035))@Matrix.Rotation(ang,4,'Z')@Matrix.Rotation(math.pi/2,4,'Y')@Matrix.Translation((0,0,at)); o.data.materials.append(m); P.append(o)
    cone(.0038,.0038,L,0,G); cone(.0037,.0011,.016,L/2+.008,flat('pw',(.62,.42,.24),.6),24); cone(.0011,.0001,.004,L/2+.018,flat('lead',(.02,.02,.022),.4),16); return P

# ---------- laser-cut boards lying flat ----------
def board(i,loc,ang):
    d=json.load(open(f'{R}out/sheets3/sheet-{i}.json')); e=bpy.data.objects.new(f'board{i}',None); col.objects.link(e); e.location=loc; e.rotation_euler=(0,0,ang); gap=.00022; S=.001; ob=[]
    import numpy as np
    def curve(name,loops,h,mat,z):
        c=bpy.data.curves.new(name,'CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=h/2
        for L in loops:
            s=c.splines.new('POLY'); s.points.add(len(L)-1); s.use_cyclic_u=True
            for q,(a,b) in zip(s.points,L): q.co=((a-200)*S,(b-150)*S,0,1)
        c.materials.append(mat); o=bpy.data.objects.new(name,c); o.parent=e; o.location=(0,0,z); col.objects.link(o); ob.append(o); return o
    def grow(L,g):
        a=np.array(L,float); ar=.5*np.sum(a[:,0]*np.roll(a[:,1],-1)-np.roll(a[:,0],-1)*a[:,1]); p,n=np.roll(a,1,0),np.roll(a,-1,0); t=n-p; t/=np.maximum(np.hypot(*t.T),1e-9)[:,None]; nn=np.stack([t[:,1],-t[:,0]],1)*(1 if ar>0 else -1); return (a+nn*g).tolist()
    curve('waste',[[(0,0),(400,0),(400,300),(0,300)]]+[grow(p['outer'],.42) for p in d],.003,PLYB,.0015)
    for p in d:
        curve(p['key'],[p['outer']]+p['holes'],.003,PLYB,.0015+random.uniform(0,.00025))
        small=[grow(h,-.28) for h in p['holes'] if len(h)<9 or True]
        if small and random.random()<.0: curve(p['key']+'w',small,.003,PLYB,.0015)
    V=[];F=[]
    for p in d:
        for L in p['eng']+p['tag']:
            for (a,b),(c,f) in zip(L,L[1:]):
                l=math.hypot(c-a,f-b)
                if l<1e-6: continue
                nx,ny=-(f-b)/l*.13,(c-a)/l*.13; k=len(V); V+=[((X-200)*S,(Y-150)*S,.00330) for X,Y in((a+nx,b+ny),(c+nx,f+ny),(c-nx,f-ny),(a-nx,b-ny))]; F.append((k,k+1,k+2,k+3))
    me=bpy.data.meshes.new('eng'); me.from_pydata(V,[],F); me.materials.append(ENG); o=bpy.data.objects.new('eng',me); o.parent=e; col.objects.link(o); ob.append(o); return e,ob

# ---------- backdrop, light, camera ----------
def backdrop(img,cam_z,dist,width,hor=.585,strength=1.,xoff=0.):
    """photo on a far plane; hor = height of the waterline horizon in the photo, kept at eye level"""
    k=N('photo'); t=k.n('ShaderNodeTexImage'); t.image=bpy.data.images.load(R+'render/'+img); t.extension='EXTEND'; e=k.n('ShaderNodeEmission'); e.inputs['Strength'].default_value=strength; k.l(t.outputs[0],e.inputs[0]); k.l(e.outputs[0],k.out.inputs[0]); H=width*1442/2560
    me=bpy.data.meshes.new('bg'); z1=cam_z+hor*H; z0=z1-H; me.from_pydata([(-width/2,0,z0),(width/2,0,z0),(width/2,0,z1),(-width/2,0,z1)],[],[(0,1,2,3)]); uv=me.uv_layers.new()
    for i,q in enumerate(((0,0),(1,0),(1,1),(0,1))): uv.data[i].uv=q
    me.materials.append(k.m); o=bpy.data.objects.new('bg',me); o.location=(xoff,dist,0); col.objects.link(o); o.visible_shadow=False; o.visible_diffuse=False; return o
def light(kind,loc,at,power,color,size=1.,sy=None,ang=None):
    d=bpy.data.lights.new('l',kind); d.energy=power; d.color=color
    if kind=='AREA': d.size=size; d.shape='RECTANGLE'; d.size_y=sy or size
    if kind=='SUN': d.angle=ang
    o=bpy.data.objects.new('l',d); o.location=loc; o.rotation_euler=(Vector(at)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; col.objects.link(o); return o
def world(hdr,strength,rot):
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; t=w.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputWorld'); b=t.nodes.new('ShaderNodeBackground'); e=t.nodes.new('ShaderNodeTexEnvironment'); m=t.nodes.new('ShaderNodeMapping'); c=t.nodes.new('ShaderNodeTexCoord')
    e.image=bpy.data.images.load(os.path.join(bpy.utils.resource_path('LOCAL'),'datafiles/studiolights/world',hdr)); m.inputs['Rotation'].default_value=(0,0,rot); b.inputs[1].default_value=strength; t.links.new(c.outputs['Generated'],m.inputs[0]); t.links.new(m.outputs[0],e.inputs[0]); t.links.new(e.outputs[0],b.inputs[0]); t.links.new(b.outputs[0],o.inputs[0])
def camera(p,at,lens,f,focus=None,res=(2668,2000)):
    d=bpy.data.cameras.new('c'); d.lens=lens; d.sensor_width=36; o=bpy.data.objects.new('c',d); o.location=p; o.rotation_euler=(Vector(at)-Vector(p)).to_track_quat('-Z','Y').to_euler(); col.objects.link(o); sc.camera=o; d.dof.use_dof=True; d.dof.aperture_fstop=f; d.dof.aperture_blades=9; d.dof.focus_distance=(Vector(focus or at)-Vector(p)).length; d.clip_end=50; sc.render.resolution_x,sc.render.resolution_y=int(res[0]*SC),int(res[1]*SC)

sc.render.engine='CYCLES'; cy=sc.cycles; cy.samples=SPP; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.015; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.max_bounces=8; cy.caustics_reflective=cy.caustics_refractive=False; cy.sample_clamp_indirect=6
pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices()
for d in pr.devices: d.use=d.type=='METAL'
cy.device='GPU'; vs=sc.view_settings; vs.view_transform='AgX'; vs.look='AgX - Medium High Contrast'; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_depth='16'

WARM=dict(sun=(1.,.66,.36),fill=(.72,.82,1.)); BASE=set(bpy.data.objects)
def golden(sun=5.,key=9.,w=.5):
    world('sunset.exr',w,2.2); light('SUN',(-1.5,.10,.72),(0,0,0),sun,WARM['sun'],ang=.03); light('AREA',(-.8,-1.3,.9),(0,0,.06),key,(1.,.84,.66),.9,.7); light('AREA',(1.3,-.5,.7),(.1,0,.06),key*.25,WARM['fill'],.8)
def day(sun=2.6,key=6.,w=.55):
    world('courtyard.exr',w,.8); light('SUN',(-1.2,-.55,1.0),(0,0,0),sun,(1.,.90,.74),ang=.05); light('AREA',(1.,-1.3,.8),(0,0,.06),key*.4,(.9,.94,1.),1.)
def aim(p,at,y): k=(y-p[1])/(at[1]-p[1]); return p[0]+(at[0]-p[0])*k                 # where the view axis meets the backdrop
def s_hero():   golden(); cup(.44,.21); p=(-.40,-1.16,.235); at=(.012,0,.118); camera(p,at,56,10,(-.02,-.04,.07)); backdrop('bg_warm.png',p[2],3.4,3.9,xoff=aim(p,at,3.4)+.16)
def s_front():  day(); p=(0,-1.45,.17); at=(0,0,.128); camera(p,at,72,9,(0,-.04,.08)); backdrop('bg_day.png',p[2],3.2,3.1,xoff=.05,strength=1.1)
def s_tower():  golden(5.,7.5); p=(-.40,-.40,.135); at=(-.165,0,.082); camera(p,at,58,8,(-.19,-.028,.075)); backdrop('bg_warm.png',p[2]-.1,3.2,3.6,xoff=aim(p,at,3.2)+.3)
def s_plate():  golden(4.8,13.,.6); p=(.13,-.36,.085); at=(-.012,0,.048); camera(p,at,50,7.,(0,-.040,.012)); backdrop('bg_warm.png',p[2]-.05,3.2,3.7,xoff=aim(p,at,3.2))
def s_deck():   golden(5.,9.,.6); p=(.33,-.40,.215); at=(.025,0,.126); camera(p,at,58,8.,(.08,-.02,.14)); backdrop('bg_warm.png',p[2]-.30,3.2,4.4,xoff=aim(p,at,3.2)-.1)
def s_boards():
    golden(5.0,11.,.6); root.location=(.02,.20,0); pencil(.42,-.02,2.6)
    board(1,(-.235,-.185,Z0+.0001),.05); board(2,(.225,-.205,Z0+.0001),-.06); board(3,(-.02,-.51,Z0+.0001),.015)
    p=(-.10,-1.42,.74); at=(0,-.12,.035); camera(p,at,50,11,(0,-.12,0)); backdrop('bg_warm.png',-.42,3.4,5.2,xoff=aim(p,at,3.4)+.1)
def s_wide(): golden(); cup(.46,.17); p=(-.30,-1.30,.215); at=(0.02,0,.122); camera(p,at,50,10,(0,-.04,.07),(2880,1620)); backdrop('bg_warm.png',p[2],3.4,4.1,xoff=aim(p,at,3.4)+.12)
for s in SHOTS:
    for o in set(bpy.data.objects)-BASE: bpy.data.objects.remove(o,do_unlink=True)
    root.location=(0,0,0); globals()['s_'+s](); sc.render.filepath=f'{R}render/out/{s}{"" if SC>=1 else "_test"}.png'; bpy.ops.render.render(write_still=True); print('DONE',s,flush=True)
