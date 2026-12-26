import struct,sys,os
from PIL import Image
def load(p):
    b=open(p,'rb').read(); I=lambda o:struct.unpack_from('<i',b,o)[0]
    assert b[:4]==b'IDST' and I(4)==10
    # studiohdr_t : 4+4+64+4 =76, 5 vec3 (60)=136 flags
    names=['flags','numbones','boneindex','numbonecontrollers','bcindex','numhitboxes','hbindex','numseq','seqindex','numseqgroups','sgindex','numtextures','textureindex','texturedataindex','numskinref','numskinfamilies','skinindex','numbodyparts','bodypartindex']
    h={n:I(136+4*i) for i,n in enumerate(names)}
    return b,h
if __name__=='__main__':
    p,out=sys.argv[1:3]; os.makedirs(out,exist_ok=True); b,h=load(p); print(h)
    I=lambda o:struct.unpack_from('<i',b,o)[0]
    for i in range(h['numtextures']):
        o=h['textureindex']+80*i; n=b[o:o+64].split(b'\0')[0].decode('latin1'); fl,w,hh,ix=[I(o+64+4*k) for k in range(4)]
        im=Image.frombytes('P',(w,hh),b[ix:ix+w*hh]); im.putpalette(b[ix+w*hh:ix+w*hh+768]); im.convert('RGB').save(f'{out}/{n}.png'.replace('.bmp','')); print(n,w,hh,'flags',fl)
    for i in range(h['numbodyparts']):
        o=h['bodypartindex']+76*i; n=b[o:o+64].split(b'\0')[0]; nm,base,mi=[I(o+64+4*k) for k in range(3)]
        for m in range(nm):
            q=mi+112*m; mn=b[q:q+64].split(b'\0')[0]; nmesh,meshi,nv=I(q+72),I(q+76),I(q+80); print(n,mn,'meshes',nmesh,'verts',nv,'tris',sum(I(meshi+20*k) for k in range(nmesh)))
    print('sequences',h['numseq'],'bones',h['numbones'],'hitboxes',h['numhitboxes'])
