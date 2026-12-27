import glob,os,numpy as np
from PIL import Image,ImageFont,ImageDraw
from fontTools.ttLib import TTFont
S='/tmp/claude-0/s/890200121774/scratchpad/'
im=np.asarray(Image.open(S+'jeu/ns/gfx/shell/splash.bmp').convert('RGB')).astype(float)[10:90,18:348]
m=np.clip((im[...,0]-im[...,1]*.55-im[...,2]*.3-30)/90,0,1)
# lettres : NATURAL en haut (y~12-46), SELECTION (y~53-75)
def bandes(m,y0,y1,n):
    c=m[y0:y1].max(0)>.35; r=[];a=None
    for x in range(len(c)+1):
        on=x<len(c) and c[x]
        if on and a is None:a=x
        if not on and a is not None:
            if x-a>3:r.append((a,x))
            a=None
    q=[]
    for a,x in r:
        if q and a-q[-1][1]<=n: q[-1]=(q[-1][0],x)
        else: q.append((a,x))
    return q
H=bandes(m,8,40,6);B=bandes(m,44,68,2);print(len(H),H);print(len(B),B)
Image.fromarray((m*255).astype('uint8')).resize((1320,320),3).save('vig/masque.png')
def norm(a):
    ys=np.where(a.max(1)>.35)[0];xs=np.where(a.max(0)>.35)[0];a=a[ys[0]:ys[-1]+1,xs[0]:xs[-1]+1];return np.asarray(Image.fromarray((a*255).astype('uint8')).resize((64,64),3)).astype(float)/255,a.shape[1]/a.shape[0]
L=[(c,)+norm(m[4:44,x0:x1]) for c,(x0,x1) in zip('NATURAL',H)] if len(H)==7 else []
L+=[(c,)+norm(m[44:70,x0:x1]) for c,(x0,x1) in zip('SELECTION',B)] if len(B)==9 else []
R=[]
for w in glob.glob('polices/*/*.woff2'):
    t=w[:-5]+'ttf'
    try:
        if not os.path.exists(t): f=TTFont(w);f.flavor=None;f.save(t)
        F=ImageFont.truetype(t,200)
        s=0
        for c,a,r in L:
            i=Image.new('L',(400,400));ImageDraw.Draw(i).text((80,60),c,font=F,fill=255);q=np.asarray(i.reduce(5)).astype(float)/255
            b,r2=norm(q);s+=np.abs(a-b).mean()+.35*abs(np.log(r2/r))
        R.append((s/len(L),t))
    except Exception as e: print(w,e)
R.sort()
for r in R[:14]: print(f'{r[0]:.3f}',r[1])
C=Image.new('RGB',(1320,80*9));C.paste(Image.fromarray((m*255).astype('uint8')).resize((660,160),3).crop((0,0,660,80)),(0,0))
d=ImageDraw.Draw(C)
for i,(s,t) in enumerate(R[:8]): d.text((10,85+78*i),'NATURAL SELECTION  U R',font=ImageFont.truetype(t,58),fill='white')
C.save('vig/polices.png')
