import math, json
from PIL import Image
im=Image.open('/home/goose/Desktop/repo/buttercup-desktop/resources/build/icon.png').convert('RGB')
W,H=im.size; R=im.split()[0].load()
T=115
def f(x,y):
    x0=int(math.floor(x)); y0=int(math.floor(y)); dx=x-x0; dy=y-y0
    if x0<0 or y0<0 or x0+1>=W or y0+1>=H: return 0
    return (R[x0,y0]*(1-dx)*(1-dy)+R[x0+1,y0]*dx*(1-dy)+R[x0,y0+1]*(1-dx)*dy+R[x0+1,y0+1]*dx*dy)
def ray(c,a,mode,rmax=620,step=0.25):
    cx,cy=c; ca,sa=math.cos(a),math.sin(a)
    prev=f(cx,cy); r=step; hits=[]
    while r<rmax:
        v=f(cx+ca*r,cy+sa*r)
        if (prev>=T)!=(v>=T):
            t=(T-prev)/(v-prev); rr=r-step+t*step
            hits.append((rr, 'out' if prev>=T else 'in'))
        prev=v; r+=step
    if mode=='outer': rr=[h for h in hits if h[1]=='out'][-1][0]
    else: rr=[h for h in hits if h[1]=='in'][0][0]
    return (cx+ca*rr, cy+sa*rr)
def trace(c,mode,n=720): return [ray(c,2*math.pi*i/n,mode) for i in range(n)]
shapes={'outer':trace((470,500),'outer'),'hole':trace((462,350),'inner'),'keyhole':trace((463,560),'inner')}
json.dump(shapes,open('pts.json','w'))
def path(pts,simplify=3):
    pts=pts[::simplify]; n=len(pts); d=f'M{pts[0][0]:.1f} {pts[0][1]:.1f}'
    for i in range(n):
        p0=pts[i-1];p1=pts[i];p2=pts[(i+1)%n];p3=pts[(i+2)%n]
        c1=(p1[0]+(p2[0]-p0[0])/6,p1[1]+(p2[1]-p0[1])/6); c2=(p2[0]-(p3[0]-p1[0])/6,p2[1]-(p3[1]-p1[1])/6)
        d+=f'C{c1[0]:.1f} {c1[1]:.1f} {c2[0]:.1f} {c2[1]:.1f} {p2[0]:.1f} {p2[1]:.1f}'
    return d+'Z'
out={k:path(v) for k,v in shapes.items()}
json.dump(out,open('paths.json','w'))
# verify: render silhouette and compare with mask
svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" fill="black"/><path d="{out["outer"]} {out["hole"]}" fill="white" fill-rule="evenodd"/><path d="{out["keyhole"]}" fill="black"/></svg>'
open('check.svg','w').write(svg)
