"""render.py <out> <config: before|after> [size] [samples] [view]"""
import bpy,sys,math,numpy as np
from mathutils import Vector
from pose import M
N='/tmp/claude-0/s/890200121774/scratchpad/ns-remastered/work/ns/models'
out,cfg=sys.argv[1],sys.argv[2]; size=int(sys.argv[3]) if len(sys.argv)>3 else 600; spp=int(sys.argv[4]) if len(sys.argv)>4 else 24; view=sys.argv[5] if len(sys.argv)>5 else 'front'
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
def img(p,data=False):
    i=bpy.data.images.load(p); i.colorspace_settings.name='Non-Color' if data else 'sRGB'; return i
def tess_mesh(P,Q,tris,n,alpha=.62):
    """Tessellation de Phong : passe par les sommets d'origine, arrondit entre eux."""
    acc={}
    key=lambda i:tuple(np.round(P[i],3))
    for _,t in tris:
        a,b,c=[P[v[0]] for v in t]; fn=np.cross(b-a,c-a)
        for v in t: q=Q[v[1]]; acc.setdefault(key(v[0]),[]).append(q/np.linalg.norm(q))
    avg={};al={}
    for k,l in acc.items():
        m=np.mean(l,0); ln=np.linalg.norm(m); avg[k]=m/max(ln,1e-6); mn=min(float(x@avg[k]) for x in l); al[k]=alpha*min(1,max(0,(mn-.55)/.35))
    V=[];F=[];NO=[];UV=[]
    for _,t in tris:
        t=t[::-1]; p=np.array([P[v[0]] for v in t]); nn=np.array([Q[v[1]] for v in t]); nn=nn/np.linalg.norm(nn,axis=1)[:,None]; k=[key(v[0]) for v in t]; uv=np.array([[v[2]+.5,v[3]+.5] for v in t])
        if len(set(k))<3: continue
        idx={}; base=len(V)
        for i in range(n+1):
            for j in range(n+1-i):
                w=np.array([i,j,n-i-j])/n; x=w@p; pr=sum(w[m]*(x-((x-p[m])@avg[k[m]])*avg[k[m]]) for m in range(3)); A=sum(w[m]*al[k[m]] for m in range(3))
                idx[i,j]=len(V); V.append(x+A*(pr-x)); q=w@nn; NO.append(q/np.linalg.norm(q)); UV.append(w@uv)
        for i in range(n):
            for j in range(n-i):
                F.append((idx[i,j],idx[i+1,j],idx[i,j+1]))
                if i+j<n-1: F.append((idx[i+1,j],idx[i+1,j+1],idx[i,j+1]))
    return V,F,NO,UV
def build(name,P,Q,tris,tw,th,mat,n=1):
    V,F,NO,UV=tess_mesh(P,Q,tris,n)
    # orientation coherente avec les normales
    F=[f if np.cross(V[f[1]]-V[f[0]],V[f[2]]-V[f[0]])@NO[f[0]]>=0 else f[::-1] for f in F]
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V],[],F); uv=me.uv_layers.new(name='uv')
    for l in me.loops: u=UV[l.vertex_index]; uv.data[l.index].uv=(u[0]/tw,1-u[1]/th)
    me.shade_smooth(); me.normals_split_custom_set_from_vertices([tuple(x) for x in NO]); me.materials.append(mat)
    ob=bpy.data.objects.new(name,me); S.collection.objects.link(ob); print(name,'triangles',len(F)); return ob
def material(name,base,normal=None,orm=None,emit=None,nstr=1.0,interp='Linear'):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; b=t.nodes.get('Principled BSDF'); 
    def tex(p,data): n=t.nodes.new('ShaderNodeTexImage'); n.image=img(p,data); n.interpolation=interp; return n
    t.links.new(tex(base,False).outputs[0],b.inputs['Base Color'])
    if orm:
        s=t.nodes.new('ShaderNodeSeparateColor'); t.links.new(tex(orm,True).outputs[0],s.inputs[0]); t.links.new(s.outputs[1],b.inputs['Roughness']); t.links.new(s.outputs[2],b.inputs['Metallic'])
    else: b.inputs['Roughness'].default_value=1; b.inputs['Specular IOR Level'].default_value=0
    if normal:
        n=t.nodes.new('ShaderNodeNormalMap'); n.inputs[0].default_value=nstr; t.links.new(tex(normal,True).outputs[0],n.inputs[1]); t.links.new(n.outputs[0],b.inputs['Normal'])
    if emit: t.links.new(tex(emit,False).outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=4
    return m
m=M(N+'/player/soldier/soldier.mdl'); W,by=m.pose(11,0,.5)
P,Q,T=m.mesh(0,W); zmin=P[:,2].min()
if cfg=='before': mat=material('m','orig/Marine_final.png'); gm=material('g','gun_p_mg/p_mg.png')
else: mat=material('m','new/marine_base.png','new/marine_normal.png','new/marine_orm.png','new/marine_emit.png'); gm=material('g','new/gun_base.png','new/gun_normal.png','new/gun_orm.png')
o=build('marine',P,Q,T,512,512,mat,1 if cfg=='before' else 5)
g=M(N+'/p_mg.mdl'); GW,_=g.pose(None,over=by); gp,gq,gt=g.mesh(0,GW); build('gun',gp,gq,gt,128,127,gm,1)
c=Vector(((P[:,0].min()+P[:,0].max())/2,(P[:,1].min()+P[:,1].max())/2,(P[:,2].min()+P[:,2].max())/2)); H=P[:,2].max()-zmin
if '--info' in sys.argv: print('bounds',P.min(0),P.max(0))
fl=bpy.data.meshes.new('f'); r=400; fl.from_pydata([(-r,-r,zmin),(r,-r,zmin),(r,r,zmin),(-r,r,zmin)],[],[(0,1,2,3)]); fo=bpy.data.objects.new('f',fl); S.collection.objects.link(fo)
fm=bpy.data.materials.new('f'); fm.use_nodes=True; fb=fm.node_tree.nodes.get('Principled BSDF'); fb.inputs['Base Color'].default_value=(.045,.05,.055,1); fb.inputs['Roughness'].default_value=.45; fl.materials.append(fm)
def light(loc,e,col,sz):
    d=bpy.data.lights.new('l','AREA'); d.energy=e; d.color=col; d.size=sz; ob=bpy.data.objects.new('l',d); ob.location=c+Vector(loc); ob.rotation_euler=(c-ob.location).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(ob)
light((110,70,80),230000,(1,.95,.88),50); light((90,-110,20),90000,(.55,.75,1),70); light((-90,60,70),260000,(.6,.8,1),40)
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.1,.115,.13,1); w.node_tree.nodes['Background'].inputs[1].default_value=1
views={'front':((150,45,12),(3,0,0),44),'back':((-150,-70,25),(0,0,0),44),'head':((95,38,30),(2,-1,H*.33),26)}
pos,tgt,fov=views[view]; cam=bpy.data.cameras.new('c'); cam.angle=math.radians(fov*.75); co=bpy.data.objects.new('c',cam); co.location=c+Vector(pos); t=c+Vector(tgt); co.rotation_euler=(t-co.location).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(co); S.camera=co
S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=spp; S.cycles.use_denoising=True; S.render.threads_mode='FIXED'; S.render.threads=4
S.render.resolution_x=int(size*.72); S.render.resolution_y=size; S.view_settings.view_transform='AgX'; S.view_settings.exposure=0; S.render.filepath=out; bpy.ops.render.render(write_still=True)
