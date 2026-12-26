"""Effets, impacts, interface et menus : agrandissement x4 (modèle rapide), puis fichiers prêts à livrer.
Sortie : effets/{ns,valve}/images (PNG -> TGA à l'installation) + liste.txt, et effets/{ns,valve}/fichiers (copiés tels quels)."""
import glob,json,os,shutil,struct,sys,ncnn,numpy as np
from multiprocessing import Pool
from PIL import Image
from scipy import ndimage as nd
NS='../ns-remastered/work/ns/'; HL='../steam/hlds/valve/'; OUT='effets/'
_n=None
def up(a,pad=8):
    """a : h,w,3 en 0..1 -> x4"""
    global _n
    if _n is None:
        _n=ncnn.Net(); o=_n.opt; o.num_threads=1; o.use_fp16_arithmetic=o.use_fp16_storage=o.use_fp16_packed=o.use_packing_layout=False
        _n.load_param('../marine/esr/models/realesr-animevideov3-x4.param'); _n.load_model('../marine/esr/models/realesr-animevideov3-x4.bin')
    t=np.ascontiguousarray(np.pad(a,((pad,pad),(pad,pad),(0,0)),'edge').astype(np.float32).transpose(2,0,1)); m=ncnn.Mat(t).clone()   # copie : ncnn ne garde pas le tableau en vie
    ex=_n.create_extractor(); ex.input('data',m); r=np.array(ex.extract('output')[1]).transpose(1,2,0); p=pad*4
    return r[p:-p,p:-p].clip(0,1)
def soft(a):
    """fumées et lueurs : surtout un agrandissement doux, le modèle seul leur donne des bords durs"""
    c=np.dstack([nd.zoom(a[...,k],4,order=3,mode='grid-constant',grid_mode=True) for k in range(3)]).clip(0,1); return .35*up(a)+.65*c
def halve(x): return x.reshape(x.shape[0]//2,2,x.shape[1]//2,2,-1).mean((1,3))
def damier(m):
    """zones où un pixel sur deux est transparent : c'est la demi-transparence de NS, à garder telle quelle"""
    p=np.pad(m,1,'edge'); c=sum((p[1+y:1+y+m.shape[0],1+x:1+x+m.shape[1]]!=m).astype(int) for y,x in((0,1),(1,0),(0,-1),(-1,0)))==4
    return nd.binary_dilation(nd.uniform_filter(c.astype(float),5)>.6,np.ones((3,3)),iterations=2)
def bouche(im,m):
    if not m.any() or m.all(): return im
    i=nd.distance_transform_edt(~m,return_distances=False,return_indices=True); return im[i[0],i[1]]
def gros(x,s): return np.kron(x,np.ones((s,s)))>0
def masked(rgb,m,s=4):
    """image à trous : les couleurs débordent sous les trous, le contour est lissé"""
    rgb=bouche(rgb,m); z=damier(m)
    c=up(rgb); al=up(np.repeat(m[...,None].astype(np.float32),3,2)).mean(2)
    if s==2: c=halve(c); al=halve(al[...,None])[...,0]
    return c,np.where(gros(z,s),gros(m,s),al>.5)
def spr(f):
    d=open(f,'rb').read(); head=struct.unpack_from('<iiifiiifi',d,4); n,=struct.unpack_from('<h',d,40); pal=np.frombuffer(d[42:42+3*n],np.uint8).reshape(-1,3); p=42+3*n; fr=[]
    for _ in range(head[6]):
        t,ox,oy,w,h=struct.unpack_from('<iiiii',d,p); assert t==0,f; fr.append((ox,oy,np.frombuffer(d[p+20:p+20+w*h],np.uint8).reshape(h,w))); p+=20+w*h
    return head,pal,fr
def frame(tf,pal,a,mini,s,f=up):
    """-> image x s : (rgb, alpha ou None)"""
    pal=np.vstack([pal,np.zeros((256-len(pal),3),np.uint8)])/255.
    if tf==2:                                       # couleur unique, transparence = indice
        g=f(np.repeat((a/255.)[...,None],3,2)).mean(2,keepdims=True); g=halve(g) if s==2 else g; return np.broadcast_to(pal[255],g.shape[:2]+(3,)),g[...,0]
    im=pal[a]
    if tf==3:
        m=a!=255
        if mini:                                    # minicarte : les traits en pointillé deviennent continus, le texte reste net
            z=damier(m); trait=m&(im.max(2)>.4); fond=bouche(im,m&~trait); im=np.where(m[...,None],im,0)
            text=im.max(2)>.85; near=nd.binary_dilation(text,np.ones((3,3)),iterations=2)[...,None]   # noms de salles, contour noir compris
            solid=nd.uniform_filter(m.astype(float),5)>.95; keep=near|nd.binary_dilation(solid,np.ones((3,3)),iterations=2)[...,None]   # zones pleines : teinte d'origine
            flou=lambda a: np.clip(nd.gaussian_filter(a,(.8,.8,0))*1.5,0,1)
            cov=flou(trait[...,None].astype(float))[...,0]; zone=np.where((cov>.2)[...,None],bouche(im,trait)*.8,fond)   # traits en pointillé : continus, un peu moins vifs
            c=up(np.where(keep,im,np.where(z[...,None],zone,flou(im)))); lc=nd.zoom(cov,4,order=1,mode='grid-constant',grid_mode=True)
            if s==2: c=halve(c); lc=halve(lc[...,None])[...,0]
            black=m&(im.max(2)<.08)&near[...,0]; full=gros(solid|black,s)
            return c,np.where(gros(z,s),gros(m,s)|(lc>.27)|(gros(near[...,0],s)&(c.max(2)>.5)),(c.max(2)>.12)|full)
        return masked(im,m,s)
    c=f(im); return (halve(c) if s==2 else c),None
def write_spr(dst,head,pal,res):
    """même type et même format que l'original, images plus grandes, palette de 256 couleurs refaite"""
    tf=head[2]; H=[x[2].shape[0] for x in res]; W=max(x[2].shape[1] for x in res); px=np.vstack([np.pad((c.clip(0,1)*255+.5).astype(np.uint8),((0,0),(0,W-c.shape[1]),(0,0))) for _,_,c,_ in res])
    if tf==2: npal=np.vstack([pal,np.zeros((256-len(pal),3),np.uint8)]); idx=None
    else:
        vis=np.vstack([(c[al] if al is not None else c.reshape(-1,3)) for _,_,c,al in res]); vis=vis if len(vis) else np.zeros((1,3)); vis=(vis[::max(1,len(vis)//300000)].clip(0,1)*255+.5).astype(np.uint8)
        q=Image.fromarray(vis[None]).quantize(255,method=Image.Quantize.MEDIANCUT,kmeans=2,dither=Image.Dither.NONE); P=np.array(q.getpalette()[:765],np.uint8).reshape(-1,3); npal=np.zeros((256,3),np.uint8); npal[:len(P)]=P
        if tf==1: npal[npal.max(1)<6]=0              # le noir d'une image additive doit rester invisible
        if tf==3: npal[255]=[0,0,255]
        t=Image.new('P',(1,1)); t.putpalette(np.vstack([npal[:len(P)],np.repeat(npal[:1],256-len(P),0)]).tobytes()); idx=np.array(Image.fromarray(px).quantize(palette=t,dither=Image.Dither.FLOYDSTEINBERG))
        if tf==1: idx[px.max(2)<3]=npal[:len(P)].astype(int).sum(1).argmin()
    r,wmax,hmax=head[3],max(x[2].shape[1] for x in res),max(H); o=b'IDSP'+struct.pack('<iiifiiifi',head[0],head[1],tf,head[3]*wmax/head[4],wmax,hmax,len(res),head[7],head[8])+struct.pack('<h',256)+npal.tobytes(); y=0
    for (ox,oy,c,al),h in zip(res,H):
        w=c.shape[1]; a=(al*255+.5).astype(np.uint8) if tf==2 else idx[y:y+h,:w].copy(); y+=h
        if tf==3: a[~al]=255
        o+=struct.pack('<iiiii',0,ox,oy,w,h)+a.tobytes()
    os.makedirs(os.path.dirname(dst),exist_ok=True); open(dst,'wb').write(o)
def png(dst,c,al):
    x=(c.clip(0,1)*255+.5).astype(np.uint8)
    if al is not None: x=np.dstack([x,(al.astype(float).clip(0,1)*255+.5).astype(np.uint8)])
    os.makedirs(os.path.dirname(dst),exist_ok=True); Image.fromarray(x).save(dst)
# Interface de NS dessinée en proportion de l'écran (AvHSpriteDraw) : un fichier plus fin ne déplace rien.
# Absents : viseurs, icônes d'armes, chiffres, curseurs et petits repères, dessinés pixel pour pixel par le jeu.
HUD='''640a-cloak 640a-energy 640a-resources 640alienupgradecategories 640alienupgrades 640experience 640jetpack 640order 640progress
b-build b-health ba-build ba-health buildcircle blip0 blip1 blip2 blip3 blip4 blip5 blip6 blip7 blip8 commandbutton commandstatus helpicons hivehealth hiveinfo hudorder
logout mainhud membrane digesting query selectall topdownbg topdownbottom topdowntop upgrades'''.split()
def is_hud(r):
    n=os.path.basename(r)[:-4]; d=os.path.dirname(r)
    return d in('minimaps','techtree','nl/techtree') or n in HUD and d in('','nl','minimal')
WORLD_HL='''WXplo1 XSpark1 xspark1 blood bloodspray explode1 glow01 glow02 glow04 redflare1 redflare2 yelflare2 hotglow laserbeam laserdot lgtning shockwave smoke xbeam1 xsmoke1 zbeam6 zerogxplode
stmbal1 rjet1 fire ballsmoke steam1 bubble'''.split()
NOTWORLD=('xhair','320','640','font_','topdown','small640','iplayer')
def do_spr(j):
    src,rel,side,hud=j; head,pal,fr=spr(src); tf=head[2]; big=max(a.size for *_,a in fr)*len(fr); mini=rel.startswith('minimaps'); base=rel[:-4]
    s=2 if mini or big>256*256*5 or max(max(a.shape) for *_,a in fr)>256 else 4; out=[]
    if not hud and (len(fr)>4 or big*s*s*4*1.334>5e6): s=2   # effets animés : x2, pour rester dans la mémoire d'un programme 32 bits
    res=[]
    for ox,oy,a in fr:
        if max(a.shape)<8: return 0,rel,[]
        c,al=frame(tf,pal,a,mini,s,up if hud else soft); res.append((ox,oy,c,al))
    if hud: write_spr(f'{OUT}{side}/fichiers/ns_addon/sprites/{rel}',head,pal,res); return len(fr),rel,[]
    for i,(ox,oy,c,al) in enumerate(res):
        n=f'spr-{base.replace("/","-")}-{i//10}{i%10}.png'; png(f'{OUT}{side}/images-1/{n}',c,al); out.append(f'{n}|ns/materials/sprites/{base}/frame{i//10}{i%10}')
    return len(fr),rel,out
def do_decal(j):
    f,off,name,side=j; d=open(f,'rb').read(); w,h,o0,_,_,o3=struct.unpack_from('<6I',d,off+16); a=np.frombuffer(d[off+o0:off+o0+w*h],np.uint8).reshape(h,w); q=off+o3+w//8*(h//8)+2; pal=np.frombuffer(d[q:q+768],np.uint8).reshape(-1,3)
    if name[0]!='{': c,al=up(pal[a]/255.),None
    elif tuple(pal[255])==(0,0,255): c,al=masked(pal[a]/255.,a!=255)
    else: c,al=frame(2,pal,a,False,4)
    n=f'decal-{name.strip("{").replace("#","n").replace("~","t")}.png'.lower(); png(f'{OUT}{side}/images-1/{n}',c,al); return 1,name,[f'{n}|ns/materials/decals/{name}']
def do_menu(j):
    src,rel,side=j; im=Image.open(src); a=im.convert('RGBA') if im.mode=='RGBA' else im.convert('RGB'); x=np.asarray(a,np.float32)/255; c=up(x[...,:3]); o=(c*255+.5).astype(np.uint8)
    if x.shape[2]==4: o=np.dstack([o,(up(np.repeat(x[...,3:],3,2)).mean(2)*255+.5).astype(np.uint8)])
    dst=f'{OUT}{side}/fichiers/ns_addon/{rel}'; os.makedirs(os.path.dirname(dst),exist_ok=True); Image.fromarray(o).save(dst); return 1,rel,[]
def run(j): k,a=j; return a[2] if k=='spr' else a[3] if k=='decal' else a[2],{'spr':do_spr,'decal':do_decal,'menu':do_menu}[k](a)
def jobs():
    J=[]; low=set()
    for f in sorted(glob.glob(NS+'sprites/**/*.spr',recursive=True)):
        r=os.path.relpath(f,NS+'sprites'); hud=is_hud(r); low.add(r.lower())
        if hud or not(os.path.basename(r).startswith(NOTWORLD) or r.split('/')[0] in('nl','minimal','minimaps','techtree','additive')) and os.path.basename(r)[:-4] not in('cursors','aliencursor','itech','structurescursor','reticle','fov','alert','comm-blip','white','blank','green','ns','tile','camera','ch_sniper','nl_crosshairs','640circle','aliennode','marinenode'): J.append(('spr',(f,r,'ns',hud)))
    for n in WORLD_HL:
        for f in glob.glob(HL+'sprites/*.spr'):
            b=os.path.basename(f)
            if b.lower()==n.lower()+'.spr' and b.lower() not in low: J.append(('spr',(f,n+'.spr','valve',False)))
    def wad(f):
        d=open(f,'rb').read(); c,o=struct.unpack_from('<ii',d,4); r={}
        for i in range(c):
            p,_,s,t=struct.unpack_from('<iiib',d,o+32*i)
            if t==67: r[d[o+32*i+16:o+32*i+32].split(b'\0')[0].decode('latin1')]=(p,d[p+16:p+s])
        return r
    v={k.lower():x[1] for k,x in wad(HL+'decals.wad').items()}
    for n,(p,x) in wad(NS+'decals.wad').items(): J.append(('decal',(NS+'decals.wad',p,n,'valve' if v.get(n.lower())==x else 'ns')))
    for f in sorted(glob.glob(NS+'gfx/shell/*')):
        b=os.path.basename(f)
        if b.lower().startswith('head_') and b.lower().endswith('.bmp') or b=='splash.bmp': J.append(('menu',(f,'gfx/shell/'+b,'ns')))
    return J
if __name__=='__main__':
    J=jobs(); only=sys.argv[1] if len(sys.argv)>1 else ''; J=[j for j in J if only in str(j[1])]
    if not only and os.path.isdir(OUT): shutil.rmtree(OUT)
    L={'ns':[],'valve':[]}; n=0
    with Pool(2) as p:
        for side,(c,_,l) in p.imap_unordered(run,J,chunksize=1): n+=c; L[side]+=l
    for s in L:
        if not only: os.makedirs(OUT+s,exist_ok=True); open(OUT+s+'/liste.txt','w').write('\n'.join(sorted(L[s]))+'\n')
    print('éléments',len(J),'images',n,{k:len(v) for k,v in L.items()})
