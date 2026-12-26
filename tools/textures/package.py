"""Prépare le pack de textures : pack/liste.txt et pack/images-N/ (parties d'environ 90 Mo). Usage : package.py <sortie>"""
import json,os,sys,shutil,collections
from PIL import Image
I=json.load(open('index.json'))['tex']; out=sys.argv[1]
if os.path.isdir(out): shutil.rmtree(out)
place=collections.defaultdict(list); byname=collections.defaultdict(collections.Counter); case={}
for k,v in I.items():
    for u in v['uses']:
        if u.startswith('maps/'): n=u.split('/',2)[2]; byname[n.lower()][k]+=1; case.setdefault(n.lower(),n)
        elif u.startswith('sky/'): place[k].append('ns_addon/gfx/env/'+u[4:])
        else: place[k].append('ns/materials/'+u)
# le moteur cherche d'abord dans maps/<carte>, puis dans common : la version la plus courante va dans common
for n,c in byname.items(): place[c.most_common(1)[0][0]].append('ns/materials/common/'+case[n])
for k,v in I.items():
    for u in v['uses']:
        if u.startswith('maps/') and byname[u.split('/',2)[2].lower()].most_common(1)[0][0]!=k: place[k].append('ns/materials/'+u)
part,size,lines,tot,tga=1,0,[],0,0
for k in sorted(place):
    f=next((f'out/base/{k}{e}' for e in('.png','.jpg') if os.path.exists(f'out/base/{k}{e}')),None)
    if f is None: sys.exit(f'texture absente : {k} {place[k][:2]}')
    s=os.path.getsize(f)
    if size+s>90e6: part+=1; size=0
    size+=s; tot+=s; d=f'{out}/images-{part}'; os.makedirs(d,exist_ok=True); shutil.copy(f,d); lines.append('|'.join([os.path.basename(f)]+place[k])); w,h=Image.open(f).size; tga+=w*h*(4 if f.endswith('png') else 3)*len(place[k])
open(f'{out}/liste.txt','w').write('\n'.join(lines)+'\n'); print('images',len(lines),'emplacements',sum(map(len,place.values())),'parties',part,'Mo',round(tot/1e6),'Mo TGA',round(tga/1e6))
