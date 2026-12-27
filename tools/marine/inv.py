import struct,glob,os,collections,hashlib,json,sys
R='/tmp/claude-0/s/890200121774/scratchpad/ns-remastered/work/ns/'
seen={};px=0;n=0;per=[]
for f in sorted(glob.glob(R+'models/**/*.mdl',recursive=True)):
    d=open(f,'rb').read()
    if d[:4]!=b'IDST': print('autre',f,d[:4]); continue
    nt,ti=struct.unpack_from('<ii',d,180); a=0
    for i in range(nt):
        nm,fl,w,h,ix=struct.unpack_from('<64s4i',d,ti+80*i); k=hashlib.md5(d[ix:ix+w*h+768]).digest(); n+=1
        if k not in seen: seen[k]=(f,w,h,fl); px+=w*h; a+=w*h
    per.append((a,os.path.relpath(f,R),nt))
print('modeles',len(per),'textures',n,'uniques',len(seen),'Mpx',px/1e6)
for p in sorted(per,reverse=True)[:45]: print(p)
def mip(d,o):
    nm,w,h,*of=struct.unpack_from('<16s6I',d,o); return nm.split(b'\0')[0].decode('latin1').lower(),w,h,of
W={};wads={}
for f in glob.glob(R+'**/*.wad',recursive=True):
    d=open(f,'rb').read(); c,o=struct.unpack_from('<ii',d,4); wads[os.path.basename(f)]=c
    for i in range(c):
        fp,ds,sz,t=struct.unpack_from('<iiib',d,o+32*i)
        if t==0x43:
            nm,w,h,of=mip(d,fp); W[nm]=(f,w,h)
print('wads',wads)
U={};miss=collections.Counter();maps=0
for f in sorted(glob.glob(R+'maps/*.bsp')):
    d=open(f,'rb').read(); o,l=struct.unpack_from('<ii',d,4+8*2); c=struct.unpack_from('<i',d,o)[0]; maps+=1; e=0
    for i in range(c):
        q=struct.unpack_from('<i',d,o+4+4*i)[0]
        if q<0: continue
        nm,w,h,of=mip(d,o+q)
        if of[0]: e+=1; U[(nm,hashlib.md5(d[o+q+of[0]:o+q+of[0]+w*h]).digest())]=(w,h)
        elif nm in W: U[(nm,'wad')]=W[nm][1:]
        else: miss[nm]+=1
    print(os.path.basename(f),c,'integrees',e)
print('cartes',maps,'textures uniques',len(U),'Mpx',sum(a*b for a,b in U.values())/1e6,'manquantes',len(miss),list(miss)[:20])
