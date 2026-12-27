"""démo Half-Life (GoldSrc, protocole 48) -> démo Xash3D : même contenu réseau, réemballé.  usage : convertir.py entree.dem sortie.dem [debut fin]"""
import struct,sys
def trames(d,o,fin):
    while o<fin:
        t,tm,fr=struct.unpack('<Bfi',d[o:o+9]);o+=9
        if t in(0,1):
            seq=struct.unpack('<7i',d[o+436:o+464]);l=struct.unpack('<i',d[o+464:o+468])[0];o+=468
            yield t,tm,seq,d[o:o+l];o+=l
        elif t==2: yield 2,tm,None,b''
        elif t==3:o+=64
        elif t==4:o+=32
        elif t==5:return
        elif t==6:o+=84
        elif t==7:o+=8
        elif t==8:l=struct.unpack('<i',d[o+4:o+8])[0];o+=8+l+16
        elif t==9:l=struct.unpack('<i',d[o:o+4])[0];o+=4+l
        else: raise SystemExit(f'trame inconnue {t} à {o}')
def convertir(src,dst,fps=60.):
    d=open(src,'rb').read(); assert d[:6]==b'HLDEMO'; proto=struct.unpack('<ii',d[8:16]); assert proto==(5,48),proto
    carte=d[16:276].split(b'\0')[0]; do=struct.unpack('<i',d[540:544])[0]; n=struct.unpack('<i',d[do:do+4])[0]
    E=[struct.unpack('<i64siifiii',d[do+4+i*92:do+96+i*92]) for i in range(n)]
    out=bytearray(struct.pack('<4siid64s64s64si',b'IDEM',3,176,fps,carte,b'converti depuis GoldSrc',b'ns',0)); R=[]
    for k,e in enumerate(E):
        deb=len(out); nb=0; der=0.
        for t,tm,seq,m in trames(d,e[6],len(d) if e[7]<=0 else e[6]+e[7]):
            if t==2: out+=struct.pack('<Bf',3,0.); continue
            if not m: continue
            out+=struct.pack('<Bf7ii',1 if k==0 else 2,0. if k==0 else tm,*seq,len(m))+m; nb+=1; der=tm
        out+=struct.pack('<Bf',6,der); R.append((0 if k==0 else 1,der if k else 0.,nb,deb,len(out)-deb,0,(b'LOADING' if k==0 else b'Playback')))
    pos=len(out); out+=struct.pack('<i',len(R))
    for r in R: out+=struct.pack('<ifiiii64s',*r)
    struct.pack_into('<i',out,20+192,pos); open(dst,'wb').write(out); print(carte.decode(),R)
if __name__=='__main__': convertir(sys.argv[1],sys.argv[2])
