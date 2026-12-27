# planche_tout.py <avant a> <avant b> <après a> <après b> <sortie> : cadre chaque modèle, avant (mode k=0) / après (k=1)
import sys,numpy as np; from PIL import Image,ImageDraw,ImageFont,ImageFilter
def raw(p,i,k):
    d=open(f'mes/{p}-{i}.raw','rb').read(); w,h=np.frombuffer(d,'<i4',2); n=w*h
    return np.frombuffer(d,'u1',n*3,8+(n*3 if k==0 else 0)).reshape(h,w,3)[::-1]
N=['Skulk','Gorge','Lerk','Fade','Onos','Œuf','Ruche','Collecteur de ressources','Chambre offensive','Chambre défensive','Chambre de mouvement','Chambre sensorielle']
W,H=930,700; T=[]; f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',28); lut=[round(255*(v/255)**(1/1.3)) for v in range(256)]*3
for s in(0,1):
    a,b=sys.argv[1+s],sys.argv[3+s]; I=[l.split()[0] for l in open(f'mes/{a}-liste.txt')]; J=[l.split()[0] for l in open(f'mes/{b}-liste.txt')]
    O=[raw(b,j,0) for j in J]; M=np.median(np.stack([o[::2,::2] for o in O]),0)
    for i,j,o in zip(I,J,O):
        d=Image.fromarray((np.abs(o[::2,::2].astype(float)-M).max(2)>22).astype('u1')*255).filter(ImageFilter.MedianFilter(7)); q=[2*v for v in d.getbbox()]
        cx,cy=(q[0]+q[2])/2,(q[1]+q[3])/2; h=max((q[3]-q[1])*1.1,(q[2]-q[0])*1.1*H/W); w=h*W/H; q=tuple(int(v) for v in(cx-w/2,cy-h/2,cx+w/2,cy+h/2))
        T.append([Image.fromarray(z).crop(q).resize((W,H),Image.LANCZOS).point(lut) for z in(raw(a,i,0),raw(b,j,1))])
for p in range(0,len(T),3):
    L=T[p:p+3]; im=Image.new('RGB',(2*W+30,len(L)*(H+50)+10),(18,18,20)); D=ImageDraw.Draw(im)
    for r,t in enumerate(L):
        y=r*(H+50); D.text((10,y+8),N[p+r]+' : avant',font=f,fill=(255,170,70)); D.text((W+20,y+8),'après',font=f,fill=(255,170,70)); im.paste(t[0],(10,y+46)); im.paste(t[1],(W+20,y+46))
    im.save(f'{sys.argv[5]}{p//3+1}.jpg',quality=92)
