# rendu.py <sortie.png> <npz> <vues> <clay|tex|wire> [taille] : npz = P(n,3) F(m,3) UV(m,3,2) [N(m,3,3)]
import bpy,sys,numpy as np,math
from mathutils import Vector
out,npz,vues,mode=sys.argv[1:5]; size=int(sys.argv[5]) if len(sys.argv)>5 else 700
V={'cote':(1,-.15,.15),'coteg':(-1,-.15,.15),'face':(0.05,-1,.1),'34':(.75,-1,.35),'34g':(-.8,-1,.2),'dos':(.5,1,.5),'haut':(.05,-.2,1),'bas':(.3,-.6,-1),'tete':(.8,-1,.15),'tetef':(0.02,-1,.0),'tetec':(1,-.1,.05),'gueule':(.35,-1,-.45),'patte':(.7,-1,.2),'queue':(.7,1,.3)}
C={'tete':((0,-37,23),26),'tetef':((0,-40,22),24),'tetec':((0,-37,23),26),'gueule':((0,-41,20),20),'patte':((9,-38,9),26),'queue':((0,8,24),34)}
d=np.load(npz); P,F,UV=d['P'],d['F'],d['UV']
bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene
me=bpy.data.meshes.new('m'); me.from_pydata(P.tolist(),[],F.tolist()); u=me.uv_layers.new(); X=UV.reshape(-1,2).copy(); X[:,1]=1-X[:,1]; u.data.foreach_set('uv',X.ravel().astype('f'))
o=bpy.data.objects.new('m',me); s.collection.objects.link(o)
if 'N' in d: me.normals_split_custom_set(d['N'].reshape(-1,3).tolist())
elif mode!='wire': me.polygons.foreach_set('use_smooth',[True]*len(F))
m=bpy.data.materials.new('m'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.55; b.inputs['Base Color'].default_value=(.45,.42,.4,1)
if mode=='tex':
    t=m.node_tree.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(sys.argv[6] if len(sys.argv)>6 else __import__('os').environ['NSR_JEU']+'/materials/models/player/alien1/alien1/alien_level1.tga'); m.node_tree.links.new(t.outputs[0],b.inputs['Base Color'])
me.materials.append(m)
w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.5,.55,.65,1); w.node_tree.nodes['Background'].inputs[1].default_value=.35
def sun(dir,e,c):
    l=bpy.data.lights.new('l','SUN'); l.energy=e; l.color=c; l.angle=.1; q=bpy.data.objects.new('l',l); q.rotation_euler=Vector(dir).to_track_quat('-Z','Y').to_euler(); s.collection.objects.link(q)
sun((-.6,.5,-.9),3.2,(1,.95,.88)); sun((.9,.3,.1),.9,(.6,.75,1)); sun((.2,-1,-.2),1.2,(1,.8,.6))
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; c=bpy.data.objects.new('c',cam); s.collection.objects.link(c); s.camera=c
s.render.engine='CYCLES'; s.cycles.samples=12; s.cycles.use_denoising=False; s.render.resolution_x=s.render.resolution_y=size; s.view_settings.view_transform='Standard'; s.render.threads_mode='FIXED'; s.render.threads=2
from PIL import Image
L=vues.split(','); n=len(L); cols=min(n,3); S=Image.new('RGB',(cols*size,-(-n//cols)*size))
for i,v in enumerate(L):
    ctr,sc=C.get(v,((0,-14,15),76)); D=Vector(V[v]).normalized(); c.location=Vector(ctr)+D*200; c.rotation_euler=(-D).to_track_quat('-Z','Y').to_euler(); cam.ortho_scale=sc; cam.clip_end=1000
    s.render.filepath='/tmp/_v%d.png'%__import__('os').getpid(); bpy.ops.render.render(write_still=True); S.paste(Image.open(s.render.filepath).convert('RGB'),((i%cols)*size,(i//cols)*size))
S.save(out)
