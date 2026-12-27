# relief.py <couleur> <couleur finale.jpg> <relief.png> [taille des écailles, 1 : skulk] [brillance, 1 : skulk] [aperçu.png] : peau détaillée et carte de matière
# (pente x, pente y, brillance, hauteur) lue par ref_nsr sous le nom <texture>_nsr.tga
# La couleur est travaillée telle qu'on la voit en jeu (voir Gamma dans kit/Textures.cs), puis ramenée à celle du pack.
import os,sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, binary_fill_holes, binary_closing
from scipy.spatial import cKDTree
A=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; A=A**(2/2.95); H,W=A.shape[:2]; k=W/2048; pas=float(sys.argv[4]) if len(sys.argv)>4 else 1; rng=np.random.default_rng(7)
L=A@np.float32([.3,.59,.11]); g=lambda x,s:G(x,s*k,mode='wrap')
mx=A.max(2); sat=(mx-A.min(2))/np.maximum(mx,.04)
step=lambda x,a,b:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
mousse=g(step(A[...,1]-A[...,0]*.97,-.02,.05)*step(sat,.2,.4),4); os_=g(step(L,.42,.62)*step(.32-sat,0,.12),3)
brille=float(sys.argv[5]) if len(sys.argv)>5 else 1
# lueurs (cœur de ruche, poches brûlantes, sensorielle) : de la lumière, pas de la peau ; carapaces noires : lisses et brillantes
lueur=g(np.maximum(step(L,.42,.62)*step(sat,.45,.65)*step(A[...,0]-A[...,2],.35,.55),step(A[...,2]-A[...,0],.12,.3)*step(L,.35,.5)),6)
nom=os.path.basename(sys.argv[2]).split('.')[0]
if nom=='oeuf': lueur*=0 # membrane d'une seule matière : pas de plaques
if nom=='ruche': n=max(1,W//256); petit=binary_fill_holes(binary_closing(np.pad(g(lueur,14)[::n,::n]>.3,20),iterations=16))[20:-20,20:-20]; coeur=np.kron(petit,np.ones((n,n),np.float32))[:H,:W]
if nom=='ruche': lueur=np.maximum(lueur,g(coeur*step(L,.4,.6),8)) # le centre blanc d'une lueur en fait partie
olive=g(step(A[...,1]-A[...,0]*.82,0,.05)*step(sat,.28,.5)*(1-lueur),9) # peau couverte de mousse : mate, les reflets la délavaient
noir=g(step(.30-L,0,.10)*step(.42-sat,0,.14),7)
mousse=mousse*(1-lueur); os_=os_*(1-lueur); chair=np.clip(1-mousse-os_-lueur,0,1); fond=step(L,.012,.05)
# formes : la peinture est éclairée d'en haut, le clair est en relief et les traits sombres sont des creux
h=0
for s,w in((2,.16),(4.5,.24),(10,.34),(22,.42),(48,.5)):
    b=g(L,s)-g(L,s*2.2); h=h+w*np.tanh(b/(1.6*np.sqrt(g(b*b,s*5))+.012))
h=np.tanh(h)
# grain de peau : petites écailles déformées, coupées là où la peinture a déjà ses propres motifs
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
def bruit(s):
    n=g(rng.standard_normal((H,W)).astype(np.float32),s); return n/n.std()
dx,dy=bruit(26)*7*k,bruit(26)*7*k
def cellules(p):
    p*=k; ny,nx=int(H/p),int(W/p); py,px=np.mgrid[0:ny,0:nx]; P=np.stack([(py+rng.random((ny,nx))*.8)*H/ny,(px+rng.random((ny,nx))*.8)*W/nx],-1).reshape(-1,2)
    d,_=cKDTree(P).query(np.stack([yy+dy,xx+dx],-1).reshape(-1,2),k=2,workers=4); return np.clip((d[:,1]-d[:,0]).reshape(H,W)/p*2.2,0,1).astype(np.float32)
motif=np.sqrt(g((g(L,2)-g(L,7))**2,14)); calme=1-step(motif,.02,.06)
ec=cellules(17*pas)*.65+cellules(7*pas)*.35-.55
brins=1-np.abs(g(rng.standard_normal((H,W)).astype(np.float32),2.2)); brins=(brins-g(brins,6)); brins/=brins.std()*3
micro=ec*chair*(1-.75*noir)*(.35+.65*calme)*.42+brins*mousse*.30
h=h*(1-.7*lueur); t=(h+micro*(.3 if nom=='oeuf' else 1))*fond
# couleur : mêmes teintes et même luminosité locale, creux plus nets
fin=np.clip(1+micro*.42+(L-g(L,1.6))*1.1/np.maximum(L,.08)*.6,.55,1.5); C=A*fin[...,None]
for c in range(3): C[...,c]*=np.clip((g(A[...,c],18)+.004)/(g(C[...,c],18)+.004),.8,1.25)
br=np.clip((.52*chair+.26*noir*chair+.22*mousse+.1*lueur-.3*olive*(1-noir)+.85*os_+.16*np.clip(h,0,1)-.22*np.clip(-t,0,1)+.12*step(A[...,0]-A[...,1]*1.7,0,.2))*brille,.05,1)
d=max(1,round(2*k)); gx=np.roll(t,-d,1)-np.roll(t,d,1); gy=np.roll(t,-d,0)-np.roll(t,d,0)
haut=g(h*fond+mousse*.45,5); haut=np.clip(haut*.5+.5,0,1)
u=lambda x:(np.clip(x,0,1)*255+.5).astype('u1')
Image.fromarray(u(np.clip(C,0,1)**(2.95/2))).save(sys.argv[2],quality=95,subsampling=0); Image.fromarray(np.dstack([u(gx*.5+.5),u(gy*.5+.5),u(br),np.maximum(u(haut),1)]),'RGBA').save(sys.argv[3])
r=g(C@np.float32([.3,.59,.11]),18)/np.maximum(g(L,18),.02); print('luminosite locale',np.percentile(r[fond>.5],[1,50,99]).round(3),'pentes sat',(np.abs(gx)>1).mean())
if len(sys.argv)>6:
    n=np.dstack([-gx*2,-gy*2,np.ones_like(gx)]); n/=np.linalg.norm(n,axis=2)[...,None]; s=np.clip(n@np.float32([-.4,-.5,.77]),0,1)
    q=lambda x:Image.fromarray(x).resize((700,700)); o=Image.new('RGB',(2800,700)); [o.paste(q(x),(700*i,0)) for i,x in enumerate((u(A),u(C),np.dstack([u(s)]*3),np.dstack([u(np.clip(m,0,1)) for m in (lueur+os_*.6,mousse,noir+os_*.6)])))]; o.save(sys.argv[6])
