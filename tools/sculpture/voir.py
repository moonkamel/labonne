# voir.py <sortie> <vues> [taille] [mats] [npz] [mode] : modèle multi-peintures ; vues perspective (oeil) ou orthographiques sur l'arme
import bpy,sys,os,numpy as np; from mathutils import Vector; from PIL import Image
J=os.environ['NSR_JEU']+'/'; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lire import lire
out,vues=sys.argv[1:3]; size=int(sys.argv[3]) if len(sys.argv)>3 else 700
npz=sys.argv[4] if len(sys.argv)>4 and sys.argv[4]!='-' else None; mode=sys.argv[5] if len(sys.argv)>5 else 'tex'
nom=os.path.basename(os.environ['ARME']); m=lire(J+'models/%s.mdl'%nom); T=[m['peintures'][t][:-4] for t in m['pieces']]; ar=[i for i,t in enumerate(T) if not t.lower().startswith('hands')]; mats=ar
if npz: d=np.load(npz); P,F,UV,M=d['P'],d['F'],d['UV'],d['M']; N=d['N']
else: P,F,UV,M=m['P'],m['tri'],m['uv'],m['mesh']; N=m['N'][m['tn']]
k=np.isin(M,mats); F,UV,M=F[k],UV[k],M[k]; N=N[k] if N is not None else None
bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; me=bpy.data.meshes.new('m'); me.from_pydata(P.tolist(),[],F[:,::-1].tolist() if not npz else F.tolist())
X=(UV[:,::-1] if not npz else UV).reshape(-1,2).copy(); X[:,1]=1-X[:,1]; u=me.uv_layers.new(); u.data.foreach_set('uv',X.ravel().astype('f')); me.polygons.foreach_set('material_index',M.astype('i'))
me.polygons.foreach_set('use_smooth',[True]*len(F))
if N is not None: me.normals_split_custom_set((N[:,::-1] if not npz else N).reshape(-1,3).tolist())
o=bpy.data.objects.new('m',me); s.collection.objects.link(o); C=[(.5,.4,.4),(.4,.4,.6),(.8,.3,.2),(.2,.4,.9),(.3,.8,.3),(1,1,0),(.4,.4,.4)]
for i,t in enumerate(T):
    a=bpy.data.materials.new(t); a.use_nodes=True; b=a.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.45
    if mode=='tex':
        n=a.node_tree.nodes.new('ShaderNodeTexImage'); n.image=bpy.data.images.load(J+'materials/models/%s/%s.tga'%(nom,t)); a.node_tree.links.new(n.outputs[0],b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value=(*(C[i%7] if mode=='mat' else (.5,.5,.5)),1)
    me.materials.append(a)
w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.5,.55,.65,1); w.node_tree.nodes['Background'].inputs[1].default_value=.7
def sun(d,e,c):
    l=bpy.data.lights.new('l','SUN'); l.energy=e; l.color=c; l.angle=.1; q=bpy.data.objects.new('l',l); q.rotation_euler=Vector(d).to_track_quat('-Z','Y').to_euler(); s.collection.objects.link(q)
sun((.5,.5,-.9),3,(1,.95,.88)); sun((.2,-.9,-.2),2,(.8,.85,1))
cam=bpy.data.cameras.new('c'); c=bpy.data.objects.new('c',cam); s.collection.objects.link(c); s.camera=c
s.render.engine='CYCLES'; s.cycles.samples=16; s.cycles.use_denoising=False; s.view_settings.view_transform='Standard'; s.render.threads_mode='FIXED'; s.render.threads=2; s.render.resolution_x=s.render.resolution_y=size
Q=P[np.unique(F)]; ctr=(Q.min(0)+Q.max(0))/2; sc=(Q.max(0)-Q.min(0)).max()*1.05
V={'canon':(0,-1,.0),'crosse':(0,1,0),'flancg':(-1,0,0),'flancd':(1,0,0),'haut':(0,.01,1),'bas':(0,.01,-1),'34':(.45,1,.5),'34g':(-.6,1,.6),'34d':(.8,.4,.35)}
Z={'zlun':((.5,1,.7),(-4.2,-8.6,-2.6),9),'zav':((.8,.5,.35),(-4,-19,-4.4),10),'zcha':((.6,.7,.8),(-2,-12,-4.5),9),'zg':((-.8,.7,.4),(-4.5,-9,-4.5),11),'zfps':((.35,1,.55),(-3.4,-10,-4),13)}
L=vues.split(';'); im=[]
for i,v in enumerate(L):
    if ':' in v: _z=v.split(':'); Z[v]=(eval(_z[0]),eval(_z[1]),float(_z[2]))
    cam.clip_start=.1
    if v in Z: d_,c_,e_=Z[v]; cam.type='ORTHO'; cam.ortho_scale=e_; D=Vector(d_).normalized(); c.location=Vector(c_)+D*100
    elif v=='oeil': cam.type='PERSP'; cam.angle=1.57; c.location=(0,0,0); D=Vector((-1,0,0))
    else: cam.type='ORTHO'; cam.ortho_scale=sc; D=Vector(V[v]).normalized(); c.location=Vector(ctr)+D*100
    c.rotation_euler=(-D).to_track_quat('-Z','Y').to_euler(); s.render.filepath=os.getcwd()+'/_%d.png'%os.getpid(); bpy.ops.render.render(write_still=True); im.append(Image.open(s.render.filepath).convert('RGB'))
n=len(L); co=min(n,3); R=Image.new('RGB',(co*size,-(-n//co)*size)); [R.paste(q,((i%co)*size,(i//co)*size)) for i,q in enumerate(im)]; R.save(out); os.remove(s.render.filepath); print(Q.min(0),Q.max(0))
