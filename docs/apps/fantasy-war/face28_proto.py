# face28_proto.py — 28.6km面の見え方の試作（代表区画2.4x1.8km）。
# 注意（2026-12-21 統合の側の訂正）: 道・街・畑の色と一定の水面は、持ち主
# （交通網・街の形成・気候）から渡される線・多角形・土地種類・水面高さの代役。
# 置き場所の規則ではない。水面の高さはこの試作では決めない。
# 土地種類は森・畑・街・水の範囲。「湿り」「田」は使わない。
import numpy as np, math, json
from PIL import Image, ImageDraw
rng=np.random.default_rng(7)
# sector 2400x1800 m representative of 28.6km face; river meander centreline
W,H=2400,1800
def river_x(z): return 200*np.sin(z/520)+90*np.sin(z/210+1.3)  # x offset
def fbm(X,Z):
    v=np.zeros_like(X); amp=1; L=1400
    for k in range(8):
        # value noise via sin hash grid interpolation approximated by summed sines (deterministic)
        v+=amp*np.sin(X/L*6.28+k*1.7)*np.cos(Z/L*6.28+k*0.9)
        v+=amp*0.6*np.sin((X+Z)/L*4.4+k*2.3)
        amp*=0.55; L/=2
    return v/2.2
def fields(nx,nz):
    xs=np.linspace(-W/2,W/2,nx); zs=np.linspace(-H/2,H/2,nz)
    X,Z=np.meshgrid(xs,zs)
    rx=river_x(Z); d=np.abs(X-rx)  # dist to river approx
    base=28+ X*0.012 + fbm(X,Z)*16 + np.maximum(0,(np.abs(X)-650)/500)**2*55  # valley sides rise
    # valley carve + levee + floodplain: water halfwidth 22, levee crest at d~38 h+2.6, backswamp dip d~140 -1.2, terrace step d>420
    prof=np.zeros_like(X)
    prof+= -7*np.exp(-(d/55)**2)                 # channel/valley bottom
    prof+= 2.8*np.exp(-((d-42)/26)**2)           # natural levee
    prof+= -1.4*np.exp(-((d-150)/90)**2)         # backswamp
    prof+= 6/(1+np.exp(-(d-430)/60))             # terrace rise
    h=base+prof
    # flatten floodplain near river (reduce noise)
    h=np.where(d<260, h*0.55+ (26+prof)*0.45, h)
    water=d<22
    GIVEN_WATER_LEVEL=20.5  # 代役: 本来は交通網・気候から渡された値
    h=np.where(water, GIVEN_WATER_LEVEL, h)
    slope=np.gradient(h,axis=1)
    return xs,zs,X,Z,h,d,water
def colorize(h,d,water,X,Z):
    nz,nx=h.shape; col=np.zeros((nz,nx,3),float)
    gy,gx=np.gradient(h,H/nz,W/nx); slope=np.hypot(gx,gy)
    # base grass variation
    var=0.9+0.18*np.sin(X*0.02)*np.cos(Z*0.017)
    col[:]=np.array([0.45,0.58,0.32])*var[:,:,None]
    # fields on floodplain: rectangular patches by hashed blocks, only flat & d 70-380
    bx=np.floor((X+1200)/180); bz=np.floor((Z+900)/140)
    hh=np.sin(bx*12.9898+bz*78.233)*43758.5453; hh=hh-np.floor(hh)
    field=(d>75)&(d<390)&(slope<0.14)
    cols=np.array([[0.76,0.68,0.36],[0.55,0.66,0.30],[0.62,0.52,0.30],[0.48,0.62,0.38]])
    for i,c in enumerate(cols): col[field&(hh>i/4)&(hh<=(i+1)/4)]=c
    # forest on slopes / far from river patches
    forest=(d>430)&(hh>0.45)&(slope<0.45)
    col[forest]=[0.24,0.42,0.24]
    # rock steep
    col[slope>0.38]=[0.52,0.50,0.46]
    col[slope>0.65]=[0.45,0.43,0.40]
    # sand point-bar / shore
    col[(d>=22)&(d<34)]=[0.78,0.70,0.50]
    # road band: 代役の線（本来は交通網が渡す線に沿わせる。場所は決めない）
    col[np.abs(d-48)<5]=[0.72,0.63,0.45]  # road (approx both sides; west fainter handled by shade)
    # town patch: 代役の多角形（本来は街の形成が渡す）
    town=(X>300)&(X<620)&(Z>-260)&(Z<180)&(d>300)
    col[town]=[0.70,0.64,0.50]
    col[water]=[0.25,0.48,0.66]
    # hillshade NW light
    shade=1-0.45*np.clip((gx*0.7+gy*0.4)*2.2,-1,1)
    return np.clip(col*shade[:,:,None],0,1),field,forest,town,slope

def render(nx,nz,cam,path,trees=0,houses=0):
    xs,zs,X,Z,h,d,water=fields(nx,nz)
    col,field,forest,town,slope=colorize(h,d,water,X,Z)
    # project
    if cam=='overview': eye=np.array([0,-2600,1900.]); fwd=np.array([0,0.82,-0.57]); 
    elif cam=='levee': eye=np.array([river_x(-700)+48,-700,34.]); fwd=np.array([0.12,1,-0.03])
    else: eye=np.array([180,-520,120.]); fwd=np.array([0.55,0.75,-0.18])
    fwd=fwd/np.linalg.norm(fwd); right=np.cross(fwd,[0,0,1]); right/=np.linalg.norm(right); up=np.cross(right,fwd)
    P=np.stack([X,Z,h],-1).reshape(-1,3); rel=P-eye
    cz=rel@fwd; cx=rel@right; cy=rel@up
    img=Image.new('RGB',(1000,700),(205,222,235)); dr=ImageDraw.Draw(img)
    polys=[]
    for i in range(nz-1):
        for j in range(nx-1):
            idx=[i*nx+j,i*nx+j+1,(i+1)*nx+j+1,(i+1)*nx+j]
            if min(cz[idx])<30: continue
            sx=500+cx[idx]/cz[idx]*750; sy=350-cy[idx]/cz[idx]*750
            if sx.max()<-50 or sx.min()>1050 or sy.max()<-50 or sy.min()>750: continue
            c=tuple((col[i,j]*255).astype(int)); polys.append((cz[idx].mean(),list(zip(sx,sy)),c))
    polys.sort(key=lambda t:-t[0])
    for _,pts,c in polys: dr.polygon(pts,fill=c)
    tri=len(polys)*2
    # trees instanced cones (near/mid) deterministic on forest
    if trees:
        cand=np.argwhere(forest)
        sel=cand[::max(1,len(cand)//trees)][:trees]
        objs=[]
        for i,j in sel:
            p=np.array([X[i,j],Z[i,j],h[i,j]]); r=p-eye; z=r@fwd
            if z<40: continue
            sx=500+(r@right)/z*750; sy=350-(r@up)/z*750; s=max(2,9000/z)
            objs.append((z,sx,sy,s))
        for z,sx,sy,s in sorted(objs,reverse=True):
            dr.polygon([(sx,sy-s*2.2),(sx-s,sy),(sx+s,sy)],fill=(34,84,40))
        tri+=len(objs)*8
    if houses:
        objs=[]
        for k in range(houses):
            x=340+ (k%9)*34 + rng.normal(0,5); z=-220+(k//9)*42+rng.normal(0,6)
            # height approx sample via fields coarse: use 38
            p=np.array([x,z,40.]); r=p-eye; zz=r@fwd
            if zz<40: continue
            sx=500+(r@right)/zz*750; sy=350-(r@up)/zz*750; s=max(3,14000/zz)
            objs.append((zz,sx,sy,s))
        for zz,sx,sy,s in sorted(objs,reverse=True):
            dr.rectangle([sx-s,sy-s*0.7,sx+s,sy],fill=(232,220,196))
            dr.polygon([(sx-s*1.1,sy-s*0.7),(sx,sy-s*1.5),(sx+s*1.1,sy-s*0.7)],fill=(150,70,50))
        tri+=len(objs)*60
    img.save(path); return tri,len(polys)
out={}
out['far_overview']=render(48,36,'overview','face_far.png')
out['mid_overview']=render(96,72,'overview','face_mid.png',trees=400,houses=45)
out['near_overview']=render(150,112,'overview','face_overview.png',trees=900,houses=45)
out['levee']=render(150,112,'levee','face_levee.png',trees=500,houses=45)
out['town']=render(150,112,'town','face_town.png',trees=500,houses=45)
print(json.dumps(out,indent=1))
