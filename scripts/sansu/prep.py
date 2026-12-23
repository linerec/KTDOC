# 산수 원화(public/assets/images/sansu.jpg)를 원경·중경·바위산·소나무 겹으로 나눈다.
# uv run --with numpy --with scipy --with pillow python prep.py
import numpy as np; from PIL import Image, ImageDraw; from scipy import ndimage as nd
S=2; im=Image.open('../../public/assets/images/sansu.jpg').convert('L'); W,H=im.size
im=im.resize((W*S,H*S),Image.LANCZOS); lum=np.asarray(im,float)/255; d=np.clip((0.985-lum)/0.955,0,1)
def poly(pts,feather):
    m=Image.new('L',(W*S,H*S),0); ImageDraw.Draw(m).polygon([(x*S,y*S) for x,y in pts],fill=255); return nd.gaussian_filter(np.asarray(m,float)/255,feather*S)
P={ 'far':([(0,235),(1568,235),(1568,352),(1420,350),(1010,346),(985,352),(840,325),(700,322),(560,326),(420,352),(0,350)],5),
 'mid':([(380,372),(560,330),(660,345),(760,322),(870,345),(985,372),(1060,348),(1160,360),(1300,398),(1440,436),(1440,480),(960,480),(940,452),(840,452),(800,478),(730,474),(610,438),(505,412),(455,382),(392,378)],5),
 'cragL':([(-20,390),(60,355),(130,358),(205,405),(270,405),(340,370),(440,392),(500,420),(600,455),(725,494),(725,530),(560,552),(300,560),(-20,560)],5),
 'cragR':([(470,640),(560,560),(620,530),(680,528),(750,485),(810,492),(890,452),(960,470),(1010,500),(1070,505),(1160,540),(1300,596),(1300,690),(470,690)],5)}
pines=poly([(-20,560),(36,542),(44,506),(92,483),(146,483),(192,508),(202,536),(228,526),(272,524),(330,568),(346,548),(366,520),(410,511),(482,540),(498,564),(476,584),(470,602),(505,606),(535,622),(552,644),(520,654),(470,652),(452,690),(-20,690)],1.5)
Y=np.arange(H*S)[:,None]/S; X=np.arange(W*S)[None,:]/S; low=np.clip((Y-556)/14,0,1)*np.clip((330-X)/40,0,1)
pa=(np.clip((d-0.58)/0.24,0,1)*(1-low)+np.clip((d-0.10)/0.72,0,1)*low); tip=np.clip((X-446)/8,0,1)*np.clip((Y-598)/6,0,1); pa=(pa*(1-tip)+np.clip((d-0.84)/0.12,0,1)*tip)*pines
# 바위산 아래쪽의 소나무 획은 빼서 산의 결로 섞이지 않게 한다
out={}
for k,(pts,f) in P.items():
    m=poly(pts,f); dd=d*m
    if k in('cragL','cragR'): hole=np.clip(nd.gaussian_filter(pa,2.0*S)*6,0,1); keep=1-hole; f=nd.gaussian_filter(dd*keep,9*S)/(nd.gaussian_filter(keep,9*S)+.02); dd=dd*keep+f*hole*m
    sm=nd.gaussian_filter(dd,2.2*S); on=sm>(0.05 if k=='far' else 0.10)
    top=np.where(on.any(0),on.argmax(0),H*S).astype(float); has=top<H*S
    xs=np.arange(W*S); top=np.interp(xs,xs[has],top[has]); top=nd.gaussian_filter1d(top,1.5*S); edge=np.clip(nd.gaussian_filter1d(has.astype(float),(46 if k in('far','mid') else 16)*S)*2-1,0,1)
    yy=np.arange(H*S)[:,None]; depth=(yy-top[None,:])
    reach={'far':70,'mid':95,'cragL':150,'cragR':190}[k]*S
    fill=(depth>0)*np.clip(1-depth/reach,0,1)**0.8*edge[None,:]
    fill=np.maximum(nd.gaussian_filter(fill,(1.2*S,2.0*S)),0)
    out[k]=(np.clip(dd,0,1),np.clip(fill,0,1))
save=lambda n,chs:Image.fromarray((np.clip(np.stack(chs,-1),0,1)*255).astype('uint8'),'RGBA').save(n)
save('ink.png',[out[k][0] for k in('far','mid','cragL','cragR')]); save('body.png',[out[k][1] for k in('far','mid','cragL')]+[np.maximum(out['cragR'][1],1/255)])
Image.fromarray((np.stack([pa*255]*3,-1)).astype('uint8')).save('pines.png')
