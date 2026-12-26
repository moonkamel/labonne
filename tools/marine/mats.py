import numpy as np,sys
from PIL import Image
from scipy import ndimage as nd
G=lambda a,s:nd.gaussian_filter(a,s,mode='nearest')
sm=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def hsv(a):
    mx=a.max(2);mn=a.min(2);d=mx-mn+1e-6;r,g,b=a[...,0],a[...,1],a[...,2]
    h=np.where(mx==r,((g-b)/d)%6,np.where(mx==g,(b-r)/d+2,(r-g)/d+4))*60
    return h,d/(mx+1e-6),mx
def run(src,out,gun=False):
    a=np.asarray(Image.open(src).convert('RGB'),np.float32)/255; H,Wd,_=a.shape; rng=np.random.default_rng(7)
    b=np.stack([G(a[...,i],2.5) for i in range(3)],2); h,s,v=hsv(b); L=a@np.array([.3,.59,.11])
    yy,xx=np.mgrid[0:H,0:Wd].astype(np.float32)
    green=sm(h,70,88)*(1-sm(h,168,185))*sm(s,.16,.30)
    skin=(1-sm(h,30,38))*sm(s,.30,.42)*sm(v,.34,.5)
    gold=sm(h,38,44)*(1-sm(h,64,72))*sm(s,.42,.58)*sm(v,.35,.5)
    glow=sm(h,185,195)*(1-sm(h,222,235))*sm(s,.55,.72)*sm(v,.35,.5)
    red=((h>335)|(h<8))*sm(s,.7,.85)*sm(v,.75,.9)
    if gun: green*=0;skin*=0;glow*=0;red=red*0
    if not gun:
        # zones de peau connues dans le depliage (coordonnees 512) : un reflet clair y reste de la peau
        zone=np.zeros((H,Wd),np.float32); f=H/512
        for x0,y0,x1,y1 in [(268,96,362,160),(350,92,455,166),(256,186,512,256),(230,246,280,362),(322,424,372,512)]: zone[int(y0*f):int(y1*f),int(x0*f):int(x1*f)]=1
        warm=((h<46)|(h>345))*sm(v,.22,.38)*sm(s,.05,.14); skin=np.clip(np.maximum(skin,zone*np.maximum(warm,sm(v,.72,.85)*(s<.3))),0,1)
        face=np.zeros((H,Wd),np.float32); face[int(106*f):int(150*f),int(276*f):int(350*f)]=1; skin=np.maximum(skin,G(face,6))
        skin*=np.maximum(zone,.0); leather=((h<40)|(h>345))*sm(s,.3,.42)*(1-zone)*sm(v,.12,.25)
        # reflet clair au milieu d'une plaque verte : c'est encore de la peinture verte
        maj=np.maximum(G(green,26),G(green,60)*1.05); fill=sm(maj,.36,.55)*(1-sm(v,.80,.92))*sm((a[...,1]-np.minimum(a[...,0],a[...,2])),-.03,.02)*(1-gold)*(1-skin)*(1-glow)*sm(v,.16,.26); green=np.maximum(green,fill)
        hel=np.zeros((H,Wd),np.float32); hel[0:int(100*f),int(256*f):int(490*f)]=1; hel=G(hel,8)*(1-gold)*(1-skin)*(1-glow)*sm(v,.12,.2)*(1-sm(v,.62,.74)*(1-sm(s,.12,.2)))
        for x,y,r in [(372,76,15),(302,21,16)]: hel*=1-(((xx-x*f)**2+(yy-y*f)**2)<(r*f)**2)
        green=np.maximum(green,hel)
    else: leather=red*0
    gold=gold*(1-skin); red=red*(1-skin*.9)
    grey=np.clip(1-green-skin-gold-glow-red-leather,0,1)
    steel=grey*sm(G(L,3),.50,.66); 
    if gun: steel=grey*0+.5; tan=sm(h,40,50)*(1-sm(h,75,90))*sm(s,.12,.22)*sm(v,.3,.45); gold=nd.grey_closing(tan,9)*.0
    dark=grey*(1-sm(G(L,4),.13,.22))
    cloth=np.clip(grey-steel-dark,0,1) if not gun else grey*0
    k=lambda m:G(np.clip(m,0,1),1.2)
    green,skin,gold,glow,red,steel,dark,cloth,leather=map(k,(green,skin,gold,glow,red,steel,dark,cloth,leather))
    # peinture : adoucir les reflets peints a la main pour laisser la vraie lumiere travailler
    low=G(L,38); flat=np.clip((low+.10)/(L*.0+low+.10),0,1); hi=np.clip(L-G(L,14),0,1)
    k_hi=(.55*green+.45*steel+.25*skin+.2*gold)[...,None]
    a=np.clip(L[...,None]+(a-L[...,None])*(1+.30*green+.10*skin*0+.1*gold)[...,None],0,1)
    base=a*(1-k_hi*sm(hi,.06,.35)[...,None]*.55)
    gain=((.33/(low+.14))**.18)[...,None]; base=base*np.where(True,1+(gain-1)*(green+cloth*.6+dark*.3)[...,None],1)
    # micro-relief
    n1=G(rng.normal(size=(H,Wd)).astype(np.float32),1.0); n1/=n1.std(); n2=G(rng.normal(size=(H,Wd)).astype(np.float32),5); n2/=n2.std(); n3=G(rng.normal(size=(H,Wd)).astype(np.float32),22); n3/=n3.std()
    weave=np.sin(xx*2*np.pi/6)*np.sin(yy*2*np.pi/6)*.6+np.sin((xx+yy)*2*np.pi/12)*.4
    scr=np.zeros((H,Wd),np.float32)
    from PIL import ImageDraw
    im=Image.new('L',(Wd,H)); d=ImageDraw.Draw(im)
    for _ in range(int(900*H*Wd/2048**2)):
        x,y=rng.uniform(0,Wd),rng.uniform(0,H);an=rng.normal(.9,.7);l=rng.exponential(26)+6; d.line([x,y,x+l*np.cos(an),y+l*np.sin(an)],fill=int(rng.uniform(70,220)),width=1)
    scr=G(np.asarray(im,np.float32)/255,.6)
    edge=np.clip(G(L,1.2)-G(L,5),0,1); wear=green*np.clip(sm(edge+.018*n2,.075,.15)*.75+scr*sm(n3,.2,1.4)*.8,0,1)
    base=base*(1-wear[...,None])+wear[...,None]*np.array([.52,.53,.50])
    base*=1+(.035*n1*cloth+.02*n1*skin+.03*n3*(green+cloth)+.05*weave*cloth)[...,None]
    dirt=sm(n3+.4*n2,.7,2.2)*(green+steel*.6+cloth*.4)*.28; base=base*(1-dirt[...,None])+dirt[...,None]*np.array([.16,.13,.10])
    # hauteur : grandes formes puis details
    c=lambda x,t:t*np.tanh(x/t)
    ht=1.5*c(G(L,1.6)-G(L,7),.10)+2.6*c(G(L,5)-G(L,22),.12)
    ht=ht*(1-.55*skin)*(1-.85*glow)-.030*scr*green+.012*weave*cloth+.0035*n1*(skin*1.6+dark*2+cloth)+.004*n2*green
    gy,gx=np.gradient(ht); st=9.0; nx,ny,nz=-gx*st,gy*st,np.ones_like(ht); q=np.sqrt(nx*nx+ny*ny+1); nrm=np.stack([nx/q,ny/q,nz/q],2)*.5+.5
    cav=np.clip((G(L,16)-G(L,2))*3.2,0,1); ao=1-.55*cav
    rough=.62*leather+.68*green+.56*skin+.34*gold+.10*glow+.3*red+.46*steel+.52*dark+.86*cloth+.05*n3*green+.04*n2*(green+steel)+dirt*.8-.02*wear; tot=leather+green+skin+gold+glow+red+steel+dark+cloth; rough=np.clip(rough/np.maximum(tot,.3),.08,1)
    if gun: rough=np.clip(.44+.03*n2,.2,1); steel=grey*0+.62; gold=gold*0
    metal=np.clip(steel*.85+gold*.7+wear*.45,0,1)*(1-dirt)
    base=np.clip(base*(1-.25*cav[...,None]),0,1); base=base*(1+.25*(steel+gold)[...,None]).clip(0,1.3)
    emit=a*np.clip(glow+red,0,1)[...,None]**1.5
    S=lambda x,n:Image.fromarray((x.clip(0,1)*255+.5).astype(np.uint8)).save(f'new/{out}_{n}.png')
    S(base,'base');S(nrm,'normal');S(np.stack([ao,rough,metal],2),'orm');S(emit,'emit')
    S(np.stack([green+gold+skin,cloth+skin,steel+glow],2),'mask')
run('up_marine.png','marine'); run('up_gun.png','gun',True)
