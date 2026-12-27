"""Agrandit x4 toutes les textures de src/ vers up/. Reprend là où il s'était arrêté."""
import json,os,sys,time,ncnn,numpy as np
from PIL import Image
from scipy import ndimage as nd
I=json.load(open('index.json'))['tex']
order=sorted(I,key=lambda k:(I[k]['kind']!='mdl',-len(I[k]['uses'])))
net=ncnn.Net(); net.opt.num_threads=1; net.load_param('../marine/esr/models/realesrgan-x4plus.param'); net.load_model('../marine/esr/models/realesrgan-x4plus.bin')
def up(a,mode,tile=128,pad=10):
    H,W,_=a.shape; out=np.zeros((H*4,W*4,3),np.float32); p=np.pad(a,((pad,pad),(pad,pad),(0,0)),mode)
    for y in range(0,H,tile):
        for x in range(0,W,tile):
            h=min(tile,H-y); w=min(tile,W-x); t=np.ascontiguousarray(p[y:y+h+2*pad,x:x+w+2*pad].transpose(2,0,1))
            ex=net.create_extractor(); ex.input('data',ncnn.Mat(t)); _,o=ex.extract('output'); o=np.array(o).transpose(1,2,0)
            out[y*4:(y+h)*4,x*4:(x+w)*4]=o[pad*4:(pad+h)*4,pad*4:(pad+w)*4]
    return out.clip(0,1)
for k in order:
    if os.path.exists(f'up/{k}.png'): continue
    try: os.close(os.open(f'up/{k}.lock',os.O_CREAT|os.O_EXCL))
    except FileExistsError: continue
    v=I[k]; a=np.asarray(Image.open(f'src/{k}.png'),np.float32)/255; mode='wrap' if v['kind']=='map' else 'edge'
    if v['masked']:
        m=a[...,3]>.5; rgb=a[...,:3].copy()
        if m.any() and not m.all():
            i=nd.distance_transform_edt(~m,return_distances=False,return_indices=True); rgb=rgb[i[0],i[1]]
        o=up(rgb,mode); e=np.pad(m.astype(np.float32),4,mode='wrap' if mode=='wrap' else 'edge')
        al=nd.gaussian_filter(np.kron(e,np.ones((4,4),np.float32)),1.8)[16:-16,16:-16]; o=np.dstack([o,np.clip((al-.5)*3+.5,0,1)])
    else: o=up(a,mode)
    if v['kind']=='sky':
        # raccord entre les faces : au bord, on revient exactement à l'image d'origine agrandie
        H,W=o.shape[:2]; b=np.stack([nd.zoom(a[...,c],4,order=1,mode='nearest',grid_mode=True) for c in range(3)],2)
        y,x=np.mgrid[0:H,0:W]; e=np.minimum(np.minimum(x,W-1-x),np.minimum(y,H-1-y)); t=np.clip(e/20,0,1)[...,None]; o=b*(1-t)+o*t
    Image.fromarray((o*255+.5).astype(np.uint8)).save(f'up/{k}.tmp.png'); os.rename(f'up/{k}.tmp.png',f'up/{k}.png'); os.remove(f'up/{k}.lock')
