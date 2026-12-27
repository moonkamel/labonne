"""Prépare le pack de textures : pack/liste.txt et pack/images-N/ (parties d'environ 90 Mo). Usage : package.py <sortie>"""
import json,os,sys,shutil,collections
from PIL import Image
from budget import plan
I=json.load(open('index.json'))['tex']; out=sys.argv[1]; HL=out+'-halflife'   # textures de Valve : pack séparé, usage personnel
F=plan(I); place=collections.defaultdict(list); byname=collections.defaultdict(collections.Counter); case={}   # clés : (image, facteur)
for k,v in I.items():
    for u in v['uses']:
        q=(k,F[k,u])
        if u.startswith('maps/'): n=u.split('/',2)[2]; byname[n.lower()][q]+=1; case.setdefault(n.lower(),n)
        elif u.startswith('sky/'): place[q].append('ns_addon/gfx/env/'+u[4:])
        else: place[q].append('ns/materials/'+u)
# le moteur cherche d'abord dans maps/<carte>, puis dans common : la version la plus courante va dans common
common={n:max(c,key=lambda q:(c[q],q[1],q[0])) for n,c in byname.items()}
for n,q in common.items(): place[q].append('ns/materials/common/'+case[n])
for k,v in I.items():
    for u in v['uses']:
        q=(k,F[k,u])
        if u.startswith('maps/') and common[u.split('/',2)[2].lower()]!=q: place[q].append('ns/materials/'+u)
def write(dst,keys):
    part,size,lines,tot,tga=1,0,[],0,0; os.makedirs(dst)
    for q in keys:
        k,s=q; f=next((f'out/base/{k}{e}' for e in('.png','.jpg') if os.path.exists(f'out/base/{k}{e}')),None)
        if f is None: sys.exit(f'texture absente : {k} {place[q][:2]}')
        t=f'{dst}/tmp{f[-4:]}'
        if s==4: shutil.copy(f,t)
        else: im=Image.open(f); im=im.resize((im.width*s//4,im.height*s//4),Image.LANCZOS); im.save(t,**({} if f.endswith('png') else dict(quality=93,subsampling=0)))
        n=os.path.getsize(t)
        if size+n>90e6: part+=1; size=0
        size+=n; tot+=n; d=f'{dst}/images-{part}'; os.makedirs(d,exist_ok=True); nom=k+('' if s==4 else f'-x{s}')+f[-4:]; w,h=Image.open(t).size; os.rename(t,f'{d}/{nom}')
        lines.append('|'.join([nom]+place[q])); tga+=w*h*(4 if nom.endswith('png') else 3)*len(place[q])
    open(f'{dst}/liste.txt','w').write('\n'.join(lines)+'\n'); print(dst,'images',len(lines),'emplacements',sum(len(place[q]) for q in keys),'parties',part,'Mo',round(tot/1e6),'Mo TGA',round(tga/1e6))
def effets(dst,src):
    """ajoute les images et les fichiers préparés par effets.py"""
    if not os.path.exists(src+'/liste.txt'): sys.exit('effets et interface absents : lancer effets.py')
    t=open(src+'/liste.txt').read(); manque=[l for l in t.split('\n') if l and not os.path.exists(f'{src}/images-1/{l.split("|")[0]}')]
    if manque: sys.exit(f'{len(manque)} images d\'effets absentes')
    n=1+max([int(d.split('-')[1]) for d in os.listdir(dst) if d.startswith('images-')],default=0)
    if t.strip(): shutil.copytree(src+'/images-1',f'{dst}/images-{n}'); open(dst+'/liste.txt','a').write(t)
    if os.path.isdir(src+'/fichiers'): shutil.copytree(src+'/fichiers',dst+'/fichiers')
    print(dst,'effets',t.count('\n'),'fichiers',sum(len(f) for *_,f in os.walk(dst+'/fichiers')))
if __name__=='__main__':
    for d in(out,HL):
        if os.path.isdir(d): shutil.rmtree(d)
    write(out,[q for q in sorted(place) if not I[q[0]].get('valve')]); write(HL,[q for q in sorted(place) if I[q[0]].get('valve')])
    effets(out,'effets/ns'); effets(HL,'effets/valve')
