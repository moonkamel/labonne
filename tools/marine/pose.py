import struct,numpy as np
from mdl import load
def quat(r):
    # AngleQuaternion (roll,pitch,yaw)
    sr,cr=np.sin(r[0]/2),np.cos(r[0]/2); sp,cp=np.sin(r[1]/2),np.cos(r[1]/2); sy,cy=np.sin(r[2]/2),np.cos(r[2]/2)
    return np.array([sr*cp*cy-cr*sp*sy, cr*sp*cy+sr*cp*sy, cr*cp*sy-sr*sp*cy, cr*cp*cy+sr*sp*sy])
def mat(q,p):
    x,y,z,w=q
    return np.array([[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y),p[0]],[2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x),p[1]],[2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y),p[2]],[0,0,0,1]])
class M:
    def __init__(s,path):
        s.b,s.h=load(path); I=s.I; b=s.b; s.bones=[]
        for i in range(s.h['numbones']):
            o=s.h['boneindex']+112*i; s.bones.append((b[o:o+32].split(b'\0')[0].decode(),I(o+32),np.array(struct.unpack_from('<6f',b,o+64)),np.array(struct.unpack_from('<6f',b,o+88))))
        s.seqs=[]
        for i in range(s.h['numseq']):
            o=s.h['seqindex']+176*i; s.seqs.append((b[o:o+32].split(b'\0')[0].decode(),I(o+56),I(o+120),I(o+124)))
    def I(s,o): return struct.unpack_from('<i',s.b,o)[0]
    def val(s,o,frame):
        k=frame
        while s.b[o+1]<=k:
            k-=s.b[o+1]; o+=2*(s.b[o]+1)
            if s.b[o+1]==0: return 0
        v,_=s.b[o],s.b[o+1]
        return struct.unpack_from('<h',s.b,o+2*(k+1 if k<v else v))[0]
    def pose(s,seq=None,frame=0,blend=0.5,over=None):
        out={}; W=[]
        for i,(n,par,v,sc) in enumerate(s.bones):
            def chan(bl):
                r=v.copy()
                if seq is not None:
                    a=s.seqs[seq][3]+12*(bl*len(s.bones)+i)
                    for j,of in enumerate(struct.unpack_from('<6H',s.b,a)):
                        if of: r[j]+=s.val(a+of,frame)*sc[j]
                return r
            nb=1 if seq is None else s.seqs[seq][2]
            r=chan(0); q=quat(r[3:])
            if nb==2:
                r2=chan(1); q2=quat(r2[3:]); q2=q2 if q@q2>0 else -q2; q=q*(1-blend)+q2*blend; q/=np.linalg.norm(q); r=r*(1-blend)+r2*blend
            m=mat(q,r[:3]); m=m if par<0 else W[par]@m
            if over and n in over: m=over[n]
            W.append(m); out[n]=m
        return W,out
    def mesh(s,model,W):
        """tris: list of (skin, [(pos,normal,uvpx)*3])"""
        b,I=s.b,s.I; q=I(s.h['bodypartindex']+72)+112*model
        nm,mi,nv,vi,vx,nn,ni,nx=[I(q+72+4*k) for k in range(8)]
        V=np.frombuffer(b,'<f4',nv*3,vx).reshape(-1,3); N=np.frombuffer(b,'<f4',nn*3,nx).reshape(-1,3)
        P=np.array([(W[b[vi+k]]@np.append(V[k],1))[:3] for k in range(nv)]); Q=np.array([W[b[ni+k]][:3,:3]@N[k] for k in range(nn)])
        tris=[]
        for k in range(nm):
            o=mi+20*k; t=I(o+4); skin=I(o+8)
            while True:
                c=struct.unpack_from('<h',b,t)[0]; t+=2
                if c==0: break
                vs=[struct.unpack_from('<4h',b,t+8*j) for j in range(abs(c))]; t+=8*abs(c)
                for j in range(2,len(vs)):
                    a=(vs[0],vs[j-1],vs[j]) if c<0 else ((vs[j-2],vs[j-1],vs[j]) if j%2==0 else (vs[j-1],vs[j-2],vs[j]))
                    tris.append((skin,[(x[0],x[1],x[2],x[3]) for x in a]))
        return P,Q,tris
if __name__=='__main__':
    import sys
    m=M(sys.argv[1]); print([ (i,)+x[:3] for i,x in enumerate(m.seqs)]); print([x[0] for x in m.bones])
