"""Inventorie toutes les textures (modèles, cartes) : une image par contenu unique + un index des emplacements."""
import struct,glob,os,hashlib,json,numpy as np
from PIL import Image
R='/tmp/claude-0/s/890200121774/scratchpad/ns-remastered/work/ns/'; os.makedirs('src',exist_ok=True)
IDX={}   # id -> dict(w,h,kind,masked,uses=[chemin materials])
def add(pix,pal,w,h,masked,kind,use,valve=False):
    k=hashlib.md5(pix+pal+bytes([masked,kind=='map'])).hexdigest()[:16]
    if k not in IDX:
        p=np.frombuffer(pal,np.uint8).reshape(-1,3); p=np.vstack([p,np.zeros((256-len(p),3),np.uint8)]) if len(p)<256 else p
        ix=np.frombuffer(pix,np.uint8).reshape(h,w); im=p[ix]
        if masked: im=np.dstack([im,np.where(ix==255,0,255).astype(np.uint8)])
        Image.fromarray(im).save(f'src/{k}.png'); IDX[k]=dict(w=w,h=h,kind=kind,masked=bool(masked),uses=[],valve=True)
    if not valve: IDX[k]['valve']=False   # une seule source NS suffit
    if use not in IDX[k]['uses']: IDX[k]['uses'].append(use)
low={os.path.relpath(f,R).lower() for f in glob.glob(R+'models/**/*',recursive=True)}
skipm=[]
for f in sorted(glob.glob(R+'models/**/*.mdl',recursive=True)):
    d=open(f,'rb').read(); nt,ti=struct.unpack_from('<ii',d,180); rel=os.path.relpath(f,R)[:-4]
    if d[:4]!=b'IDST' or nt==0: continue
    if rel.lower().endswith('t') and rel.lower()[:-1]+'.mdl' in low:
        m=[g for g in glob.glob(R+'models/**/*.mdl',recursive=True) if os.path.relpath(g,R)[:-4].lower()==rel.lower()[:-1]][0]
        if struct.unpack_from('<i',open(m,'rb').read(),180)[0]==0: rel=os.path.relpath(m,R)[:-4]
    for i in range(nt):
        nm,fl,w,h,ix=struct.unpack_from('<64s4i',d,ti+80*i); nm=os.path.splitext(os.path.basename(nm.split(b'\0')[0].decode('latin1').replace('\\','/')))[0]
        if nm.lower().startswith(('dm_base','remap')) : skipm.append(rel+'/'+nm); continue
        add(d[ix:ix+w*h],d[ix+w*h:ix+w*h+768],w,h,bool(fl&0x40),'mdl',f'{rel}/{nm}')
HLM='../steam/hlds/valve/models/'  # modèles de Half-Life chargés par NS (débris, caisse d'arme), fournis par le joueur
for rel in('w_weaponbox','fleshgibs','computergibs','glassgibs','metalplategibs','cindergibs','rockgibs','ceilinggibs','woodgibs'):
    if not os.path.exists(HLM+rel+'.mdl') or 'models/'+rel+'.mdl' in low: continue
    d=open(HLM+rel+'.mdl','rb').read(); nt,ti=struct.unpack_from('<ii',d,180)
    for i in range(nt):
        nm,fl,w,h,ix=struct.unpack_from('<64s4i',d,ti+80*i); nm=os.path.splitext(os.path.basename(nm.split(b'\0')[0].decode('latin1').replace('\\','/')))[0]
        add(d[ix:ix+w*h],d[ix+w*h:ix+w*h+768],w,h,bool(fl&0x40),'mdl',f'models/{rel}/{nm}',True)
def mip(d,o):
    nm,w,h,*of=struct.unpack_from('<16s6I',d,o); return nm.split(b'\0')[0].decode('latin1'),w,h,of
def pixpal(d,o,w,h,of):
    e=o+of[3]+(w//8)*(h//8); n=struct.unpack_from('<H',d,e)[0]; return d[o+of[0]:o+of[0]+w*h],d[e+2:e+2+3*min(n,256)]
W={}
HL='../hlwad/'  # halflife.wad et xeno.wad, fournis par le joueur
for f in glob.glob(R+'**/*.wad',recursive=True)+[g for g in glob.glob(HL+'*') if g.lower().endswith('.wad')]:
    d=open(f,'rb').read(); c,o=struct.unpack_from('<ii',d,4)
    for i in range(c):
        fp,_,_,t=struct.unpack_from('<iiib',d,o+32*i)
        if t==0x43: nm,w,h,of=mip(d,fp); W.setdefault(nm.lower(),{})[os.path.basename(f).lower()]=(w,h)+pixpal(d,fp,w,h,of)
miss={};skip=set();amb=0
# à défaut : textures de Half-Life intégrées dans d'anciennes cartes de NS
OLD={}
for f in sorted(glob.glob('/home/user/unknownworlds/ns/main/maps/*.bsp')+glob.glob('/home/user/unknownworlds/ns/dev/3.2-LUA/maps/*.bsp')):
    d=open(f,'rb').read(); o,_=struct.unpack_from('<ii',d,20); c=struct.unpack_from('<i',d,o)[0]
    for q in struct.unpack_from('<%di'%c,d,o+4):
        if q<0: continue
        nm,w,h,of=mip(d,o+q)
        if of[0]: OLD.setdefault(nm.lower(),((w,h)+pixpal(d,o+q,w,h,of)))
for f in sorted(glob.glob(R+'maps/*.bsp')):
    d=open(f,'rb').read(); mp=os.path.basename(f)
    eo,el=struct.unpack_from('<ii',d,4); ent=d[eo:eo+el].decode('latin1'); wl=[os.path.basename(x.replace('\\','/')).lower() for x in ent.split('"wad" "',1)[1].split('"',1)[0].split(';')] if '"wad" "' in ent else []
    o,_=struct.unpack_from('<ii',d,20); c=struct.unpack_from('<i',d,o)[0]
    for i in range(c):
        q=struct.unpack_from('<i',d,o+4+4*i)[0]
        if q<0: continue
        nm,w,h,of=mip(d,o+q); l=nm.lower()
        if l.startswith(('sky','aaatrigger','clip','null','origin','hint','skip','bevel','black','white','env_')) or w*h<=256: skip.add(l); continue
        vv=False
        if of[0]: r=(w,h)+pixpal(d,o+q,w,h,of)
        elif l in W:
            c2=[x for x in wl if x in W[l]] or list(W[l]); r=W[l][c2[0]]; vv=c2[0] in('halflife.wad','xeno.wad'); amb+=len(W[l])>1
        elif l in OLD and OLD[l][:2]==(w,h): r=OLD[l]
        else: miss.setdefault(nm,[]).append(mp); continue
        add(r[2],r[3],r[0],r[1],nm.startswith('{'),'map',f'maps/{mp}/{nm.replace(chr(42),chr(33),1) if nm[0]==chr(42) else nm}',vv)
for f in sorted(glob.glob(R+'gfx/env/*')):
    im=Image.open(f).convert('RGB'); k='sky'+hashlib.md5(im.tobytes()).hexdigest()[:13]; u='sky/'+os.path.splitext(os.path.basename(f))[0]
    if k not in IDX: im.save(f'src/{k}.png'); IDX[k]=dict(w=im.width,h=im.height,kind='sky',masked=False,uses=[])
    IDX[k]['uses'].append(u)
bad=[u for v in IDX.values() for u in v['uses'] if set(u)&set('<>:"|?*')]; print('noms interdits sous Windows',bad)
json.dump(dict(tex=IDX,miss=miss),open('index.json','w'))
for k in('mdl','map','sky'): t=[v for v in IDX.values() if v['kind']==k]; print(k,len(t),'Mpx',round(sum(v['w']*v['h'] for v in t)/1e6,2),'masques',sum(v['masked'] for v in t),'emplacements',sum(len(v['uses']) for v in t))
print('absentes (WAD Half-Life)',len(miss),'cartes',sorted({m for v in miss.values() for m in v})); print('ignorees',sorted(skip)); print(skipm)
import collections; print(collections.Counter((v['w'],v['h']) for v in IDX.values()).most_common(8))
