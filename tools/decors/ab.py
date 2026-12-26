# ab.py <sortie> <préfixe> [x0 y0 x1 y1 en fraction] : avant / après, mêmes instants ; écrit aussi la clarté relative
import sys,numpy as np; from PIL import Image
def raw(p,i):
    d=open(f'mes/{p}-{i}.raw','rb').read(); w,h=np.frombuffer(d,'<i4',2); return np.frombuffer(d,'u1',w*h*3,8).reshape(h,w,3)[::-1]
P=sys.argv[2]; b=[float(v) for v in sys.argv[3:7]] or [0,0,1,1]; W=900; R=[]
for i in range(0,8,2):
    try: a=[raw(P,i),raw(P,i+1)]
    except FileNotFoundError: break
    print(i//2,'clarté x%.3f'%(a[1].mean()/a[0].mean()),end='  ')
    h,w,_=a[0].shape; c=[Image.fromarray(v[int(b[1]*h):int(b[3]*h),int(b[0]*w):int(b[2]*w)]) for v in a]; H=W*c[0].height//c[0].width
    o=Image.new('RGB',(2*W,H)); [o.paste(q.resize((W-4,H-4),Image.LANCZOS),(k*W,0)) for k,q in enumerate(c)]; R.append(o)
print(); im=Image.new('RGB',(2*W,sum(o.height for o in R))); y=0
for o in R: im.paste(o,(0,y)); y+=o.height
im.save(sys.argv[1])
