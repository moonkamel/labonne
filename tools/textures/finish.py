"""Traitement final d'une texture agrandie : couleur, normal, orm, emit (même recette que le marine, version générale)."""
import json,os,sys,numpy as np
from PIL import Image
from scipy import ndimage as nd
sm=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def hsv(a):
    mx=a.max(2);d=mx-a.min(2)+1e-6;r,g,b=a[...,0],a[...,1],a[...,2]
    return np.where(mx==r,((g-b)/d)%6,np.where(mx==g,(b-r)/d+2,(r-g)/d+4))*60,d/(mx+1e-6),mx
def finish(src,up,tile,organic=False,light=False,pbr=True,seed=7):
    """src : image d'origine (h,w,3|4) ; up : agrandie x4 ; valeurs 0..1. tile : la texture se répète."""
    md='wrap' if tile else 'nearest'; G=lambda a,s:nd.gaussian_filter(a,s,mode=md); C=lambda a,s:np.stack([G(a[...,i],s) for i in range(3)],2)
    al=up[...,3:] if up.shape[2]==4 else None; a=up[...,:3]; H,W,_=a.shape
    # 1. fidélité : les teintes à basse fréquence restent exactement celles de l'original
    if al is None:
        s0=np.kron(src[...,:3],np.ones((4,4,1),np.float32)); a=np.clip(a+C(s0-a,5),0,1)
    L=a@np.array([.3,.59,.11],np.float32); h,s,v=hsv(C(a,2.5)); rng=np.random.default_rng(seed)
    # 2. le moucheté dû aux 256 couleurs est lissé en teinte, pas en détail
    a=np.clip(L[...,None]+C(a-L[...,None],1.6),0,1)
    N=lambda q:(lambda n:n/max(n.std(),1e-6))(nd.gaussian_filter(rng.normal(size=(H,W)).astype(np.float32),q,mode='wrap'))
    n1,n2=N(1.),N(min(6,H/16,W/16))
    glow=sm(v,.80,.95)*sm(s,.35,.6) if not light else sm(v,.55,.85)
    metal=(1-sm(s,.16,.34))*(0. if organic else 1.); dark=1-sm(G(L,4),.06,.16)
    # 3. netteté locale, creux et grain fin
    q=min(14,H/12,W/12); cav=np.clip((G(L,q)-G(L,1.5))*2.6,0,1); fine=L-G(L,1.4)
    k=(1-glow)
    b=a*(1-.16*cav*k)[...,None]; b=b+(fine*.45*k)[...,None]; b=b*(1+(.022*n1+.018*n2)*k*(1-dark*.6))[...,None]; b=np.clip(b,0,1)
    out={'base':b if al is None else np.dstack([b,al])}
    if not pbr: return out
    c=lambda x,t:t*np.tanh(x/t)
    ht=1.4*c(G(L,1.4)-G(L,6),.10)+2.2*c(G(L,4)-G(L,min(20,H/8,W/8)),.11); ht=ht*(1-.85*glow)+.003*n1+.004*n2
    dx=nd.sobel(ht,1,mode=md)/8;dy=nd.sobel(ht,0,mode=md)/8; st=8.; nr=np.stack([-dx*st,dy*st,np.ones_like(ht)],2); nr/=np.linalg.norm(nr,axis=2,keepdims=True); out['normal']=nr*.5+.5
    rough=np.where(organic,.42,.78)-(.20*metal)-.12*sm(G(L,3),.45,.8)*metal+.05*n2*.6+.1*dark
    out['orm']=np.stack([1-.55*cav,np.clip(rough,.2,.95),np.clip(metal*.55*(1-dark*.5),0,1)*(1-glow)],2); out['emit']=a*glow[...,None]
    return out
LIGHTW=('light','lite','lamp','glow','spot','screen','monitor')
def one(k,v,pbr=True):
    src=np.asarray(Image.open(f'src/{k}.png'),np.float32)/255; up=np.asarray(Image.open(f'up/{k}.png'),np.float32)/255
    if v['kind']=='sky':
        G=lambda x,s:np.stack([nd.gaussian_filter(x[...,i],s,mode='nearest') for i in range(3)],2)
        return {'base':np.clip(up+G(np.kron(src,np.ones((4,4,1),np.float32))-up,6),0,1)}
    u=' '.join(v['uses']).lower(); org=any(t in u for t in('alien','v_lvl','hive','ba_','skulk','lerk','fade','onos','gestate','web','spore','umbra','bilebomb','acid')) and v['kind']=='mdl' or any(t in u for t in('/tex_org','organ','infest','hive_'))
    li=v['kind']=='map' and any(os.path.basename(x).startswith(('~','+0~','+a~')) or any(t in os.path.basename(x).lower() for t in LIGHTW) for x in v['uses'])
    return finish(src,up,v['kind']=='map',org,li,pbr,int(k[:6],16))
def save(k,o):
    for n,x in o.items():
        im=Image.fromarray((x.clip(0,1)*255+.5).astype(np.uint8)); os.makedirs('out/'+n,exist_ok=True)
        if im.mode=='RGBA': im.save(f'out/{n}/{k}.png')
        else: im.save(f'out/{n}/{k}.jpg',quality=93,subsampling=0)
if __name__=='__main__':
    from multiprocessing import Pool
    I=json.load(open('index.json'))['tex']; todo=[k for k in I if os.path.exists(f'up/{k}.png') and not os.path.exists(f'out/base/{k}.jpg') and not os.path.exists(f'out/base/{k}.png')]
    if len(sys.argv)>1: todo=todo[:int(sys.argv[1])]
    def job(k): save(k,one(k,I[k]))
    with Pool(2) as p: p.map(job,todo,chunksize=1)
    print('finies',len(todo))
