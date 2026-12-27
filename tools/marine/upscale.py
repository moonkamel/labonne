import ncnn,numpy as np,sys,time
from PIL import Image
def up(im,tile=192,pad=12):
    net=ncnn.Net(); net.opt.num_threads=4; net.load_param('esr/models/realesrgan-x4plus.param'); net.load_model('esr/models/realesrgan-x4plus.bin')
    a=np.asarray(im.convert('RGB'),np.float32)/255; H,W,_=a.shape; out=np.zeros((H*4,W*4,3),np.float32)
    p=np.pad(a,((pad,pad),(pad,pad),(0,0)),'reflect')
    for y in range(0,H,tile):
        for x in range(0,W,tile):
            h=min(tile,H-y); w=min(tile,W-x); t=np.ascontiguousarray(p[y:y+h+2*pad,x:x+w+2*pad].transpose(2,0,1))
            ex=net.create_extractor(); ex.input('data',ncnn.Mat(t)); _,o=ex.extract('output'); o=np.array(o).transpose(1,2,0)
            out[y*4:(y+h)*4,x*4:(x+w)*4]=o[pad*4:(pad+h)*4,pad*4:(pad+w)*4]
    return Image.fromarray((out.clip(0,1)*255+.5).astype(np.uint8))
if __name__=='__main__':
    t=time.time(); up(Image.open(sys.argv[1])).save(sys.argv[2]); print(sys.argv[2],round(time.time()-t),'s')
