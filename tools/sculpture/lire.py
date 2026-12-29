# lit un .mdl GoldSrc : maillage de base en pose de repos, os, coordonnées de peinture
import struct,numpy as np
def lire(p):
    b=open(p,'rb').read(); I=lambda o:struct.unpack_from('<i',b,o)[0]; F=lambda o,n:np.array(struct.unpack_from('<%df'%n,b,o))
    H=lambda i:I(136+4*i); nb,bo=H(1),H(2); T=[];N=[];Pa=[]
    for i in range(nb):
        o=bo+112*i; par=I(o+32); v=F(o+64,6); r,pi,y=v[3:]
        cr,sr,cp,sp,cy,sy=np.cos(r),np.sin(r),np.cos(pi),np.sin(pi),np.cos(y),np.sin(y)
        R=np.array([[cp*cy,sr*sp*cy-cr*sy,cr*sp*cy+sr*sy],[cp*sy,sr*sp*sy+cr*cy,cr*sp*sy-sr*cy],[-sp,sr*cp,cr*cp]])
        M=np.eye(4); M[:3,:3]=R; M[:3,3]=v[:3]; T.append(M if par<0 else T[par]@M); N.append(b[o:o+32].split(b'\0')[0].decode()); Pa.append(par)
    T=np.array(T); P=[];B=[];NW=[];tri=[];tn=[];uv=[];mat=[];mesh=[];pts=[];pieces=[];groupe=[]; np_=nn_=0
    for bp in [H(18)+76*i for i in range(H(17))]:            # groupes, puis variantes de chaque groupe
        for sm in range(I(bp+64)):
            q=I(bp+72)+112*sm; nm,mi,nv,vinfo,vi,nn,ninfo,ni=[I(q+72+4*k) for k in range(8)]
            if not nv: continue
            V=F(vi,nv*3).reshape(-1,3); b_=np.frombuffer(b,np.uint8,nv,vinfo).astype(int); NV=F(ni,nn*3).reshape(-1,3); NB=np.frombuffer(b,np.uint8,nn,ninfo).astype(int)
            P.append(np.einsum('nij,nj->ni',T[b_][:,:3,:3],V)+T[b_][:,:3,3]); B.append(b_); NW.append(np.einsum('nij,nj->ni',T[NB][:,:3,:3],NV))
            for k in range(nm):
                n,ix,sk,_,_=[I(mi+20*k+4*j) for j in range(5)]; tex=struct.unpack_from('<h',b,H(16)+2*sk)[0]; to=H(12)+80*tex; w,h=I(to+68),I(to+72); o=ix; pts.append(nv); pieces.append(tex); groupe.append((bp-H(18))//76)
                while 1:
                    c=struct.unpack_from('<h',b,o)[0]; o+=2
                    if not c: break
                    fan=c<0; c=abs(c); L=[struct.unpack_from('<4h',b,o+8*j) for j in range(c)]; o+=8*c
                    for j in range(c-2):
                        t=(0,j+1,j+2) if fan else ((j,j+1,j+2) if j%2==0 else (j+1,j,j+2))
                        tri.append([L[a][0]+np_ for a in t]); tn.append([L[a][1]+nn_ for a in t]); uv.append([(L[a][2]/w,L[a][3]/h) for a in t]); mat.append(tex); mesh.append(len(pieces)-1)
            np_+=nv; nn_+=nn
    P,B,NW=map(np.concatenate,(P,B,NW))
    return dict(T=T,noms=N,parent=Pa,P=P,os=B,N=NW,tri=np.array(tri),tn=np.array(tn),uv=np.array(uv),mat=np.array(mat),peintures=[b[H(12)+80*i:][:64].split(b'\0')[0].decode('latin1') for i in range(H(11))],pieces=pieces,mesh=np.array(mesh),pts=pts,groupe=groupe) # mesh : pièce de chaque triangle ; pts : points du groupe de chaque pièce
if __name__=='__main__':
    import sys; m=lire(sys.argv[1]); print(len(m['P']),'pts',len(m['tri']),'tris',m['P'].min(0),m['P'].max(0)); print(list(enumerate(zip(m['noms'],m['parent']))))
    for i in range(len(m['noms'])):
        k=m['os']==i
        if k.any(): print(i,m['noms'][i],k.sum(),m['P'][k].mean(0).round(1))
    E={}
    _,w=np.unique(m['P'].round(3),axis=0,return_inverse=True); w=w.ravel()
    for t in w[m['tri']]:
        for a in range(3): e=tuple(sorted((t[a],t[(a+1)%3]))); E[e]=E.get(e,0)+1
    import collections; print('soudes',w.max()+1,'aretes par usage',collections.Counter(E.values()))
