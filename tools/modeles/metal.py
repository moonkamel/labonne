# metal.py <couleur> <couleur finale.jpg> <relief.png> [aperçu.jpg] : armures et armes. Même format que relief.py
# (pente x, pente y, brillance, hauteur). Le métal reste plat et net : seuls les traits peints se creusent ; tissu et peau ont leur grain.
import os,sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
A=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; A=A**(2/2.95); H,W=A.shape[:2]; k=max(W,H)/1024; rng=np.random.default_rng(7)
L=A@np.float32([.3,.59,.11]); g=lambda x,s:G(x,s*k,mode='wrap')
step=lambda x,a,b:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
r,v,b=(g(A[...,i],3) for i in range(3)); mx=np.maximum(np.maximum(r,v),b); sat=(mx-np.minimum(np.minimum(r,v),b))/np.maximum(mx,.05)
nom=os.path.basename(sys.argv[2]); corps=nom.startswith(('marine-soldat','marine-noir','main')); uni=nom.startswith('marine')
# matières, lues dans la peinture d'origine
ecran=g(step(b-r,.18,.35)*step(np.maximum(v,b),.35,.55),3)
peau=g(step(r-v,.06,.14)*step(r-b,.12,.25)*step(r,.35,.5)*step(.62-sat,0,.1),5)*corps
tissu=step(g(step(b-r,-.02 if uni else .015,.02 if uni else .06)*step((.6 if uni else .55)-g(L,8),0,.12),14),.35,.65)*(1-ecran)*corps # l'uniforme est gris
nu=(1-step(sat,.10,.24))*(1-tissu)*(1-peau)*(1-ecran)          # métal nu ; le reste est peint
fond=step(g(L,2),.012,.05); dur=1-np.clip(tissu+peau,0,1)
# traits peints : gravures sombres, arêtes claires ; un seuil écarte le bruit de la peinture
h=0
for s,w in((1.1,.42),(2.6,.42),(6,.26),(15,.10)):
    d=g(L,s)-g(L,s*2.2); e=np.sqrt(g(d*d,s*6)); d=np.sign(d)*np.maximum(np.abs(d)-.006-.25*e,0); h=h+w*np.tanh(d/(1.5*e+.02))
h=np.tanh(h*1.15)
plis=0
for s,w in((5,.3),(12,.45),(28,.5)): d=g(L,s)-g(L,s*2.2); plis=plis+w*np.tanh(d/(1.6*np.sqrt(g(d*d,s*5))+.012))
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); n=rng.standard_normal((H,W)).astype(np.float32)
q=2*np.pi/(5.2*k); trame=np.sin(xx*q)*np.sin(yy*q)
def norme(x): return x/x.std()
grain=norme(g(n,.9)-g(n,2.2)); pore=norme(g(n,1.3)-g(n,3.5)); brosse=norme(G(n,(.5*k,9*k),mode='wrap'))
micro=.10*trame*tissu+.07*pore*peau+.016*grain*(1-nu)*dur*(1-ecran)+.014*brosse*nu
t=(h*(.62*dur+.25)*(1-.8*ecran)+plis*.5*tissu+micro)*fond
# usure : les arêtes claires de la peinture sont du métal poli
use=step(g(L,1)-g(L,9),.05,.16)*dur
tache=norme(g(n,14))*.05+norme(g(n,40))*.05
br=np.clip(.70*nu+.34*(1-nu)*dur*(1-ecran)+.10*tissu+.30*peau+.35*ecran+.22*use-.25*np.clip(-h,0,1)+tache*dur*(1-ecran),.05,1)
fin=np.clip(1+micro*.8+(L-g(L,1.3))/np.maximum(L,.08)*.55,.6,1.45); C=A*fin[...,None]
for c in range(3): C[...,c]*=np.clip((g(A[...,c],12)+.004)/(g(C[...,c],12)+.004),.85,1.18)
d=max(1,round(k)); gx=np.roll(t,-d,1)-np.roll(t,d,1); gy=np.roll(t,-d,0)-np.roll(t,d,0)
haut=np.clip(.5+(.16*g(h,2)*dur+.42*g(plis,4)*tissu)*fond,.004,1)
u=lambda x:(np.clip(x,0,1)*255+.5).astype('u1')
Image.fromarray(u(np.clip(C,0,1)**(2.95/2))).save(sys.argv[2],quality=94,subsampling=0); Image.fromarray(np.dstack([u(gx*.5+.5),u(gy*.5+.5),u(br),u(haut)]),'RGBA').save(sys.argv[3])
r=g(C@np.float32([.3,.59,.11]),12)/np.maximum(g(L,12),.02); print('luminosite locale',np.percentile(r[fond>.5],[1,50,99]).round(3),'pentes sat',round(float((np.abs(gx)>1).mean()),4))
if len(sys.argv)>4:
    n=np.dstack([-gx*2,-gy*2,np.ones_like(gx)]); n/=np.linalg.norm(n,axis=2)[...,None]; s=np.clip(n@np.float32([-.4,-.5,.77]),0,1)
    q=lambda x:Image.fromarray(x).resize((700,700)); o=Image.new('RGB',(2800,700)); [o.paste(q(x),(700*i,0)) for i,x in enumerate((u(A),np.dstack([u(s)]*3),np.dstack([u(br)]*3),np.dstack([u(np.clip(m,0,1)) for m in (peau+ecran,tissu+ecran,nu)])))]; o.save(sys.argv[4])
