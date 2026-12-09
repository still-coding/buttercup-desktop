import math, json
from PIL import Image
P=json.load(open('paths.json'))
# trace squircle from alpha
im=Image.open('/home/goose/Desktop/repo/buttercup-desktop/resources/build/icon.png'); A=im.split()[3].load()
def fa(x,y):
    x0,y0=int(x),int(y); dx,dy=x-x0,y-y0
    if x0<0 or y0<0 or x0+1>=1024 or y0+1>=1024: return 0
    return A[x0,y0]*(1-dx)*(1-dy)+A[x0+1,y0]*dx*(1-dy)+A[x0,y0+1]*(1-dx)*dy+A[x0+1,y0+1]*dx*dy
pts=[]
for i in range(720):
    a=2*math.pi*i/720; r=300
    while fa(500+math.cos(a)*r,500+math.sin(a)*r)>=200 and r<720: r+=0.25
    pts.append((500+math.cos(a)*r,500+math.sin(a)*r))
def path(pts,s=4):
    pts=pts[::s]; n=len(pts); d=f'M{pts[0][0]:.1f} {pts[0][1]:.1f}'
    for i in range(n):
        p0,p1,p2,p3=pts[i-1],pts[i],pts[(i+1)%n],pts[(i+2)%n]
        d+=f'C{p1[0]+(p2[0]-p0[0])/6:.1f} {p1[1]+(p2[1]-p0[1])/6:.1f} {p2[0]-(p3[0]-p1[0])/6:.1f} {p2[1]-(p3[1]-p1[1])/6:.1f} {p2[0]:.1f} {p2[1]:.1f}'
    return d+'Z'
SQ=path(pts)
LOCK=P['outer']+' '+P['hole']; KEY=P['keyhole']

def flower(cx,cy,R,uid,disk='#E58A00'):
    # five broad cup petals; R = petal reach
    w=R*0.62
    petal=f'M0 {-R*0.12:.1f} C {-w:.1f} {-R*0.25:.1f} {-w*1.05:.1f} {-R*0.92:.1f} 0 {-R:.1f} C {w*1.05:.1f} {-R*0.92:.1f} {w:.1f} {-R*0.25:.1f} 0 {-R*0.12:.1f}Z'
    ps=''.join(f'<g transform="rotate({a})"><path d="{petal}" fill="url(#pet{uid})" stroke="#D98E00" stroke-opacity="0.55" stroke-width="{R*0.03:.1f}"></path><ellipse cx="{-w*0.18:.1f}" cy="{-R*0.66:.1f}" rx="{w*0.32:.1f}" ry="{R*0.14:.1f}" transform="rotate(-20 {-w*0.18:.1f} {-R*0.66:.1f})" fill="#FFFFFF" fill-opacity="0.38"></ellipse></g>' for a in (0,72,144,216,288))
    st=''.join(f'<circle cx="{math.cos(math.radians(a))*R*0.2:.1f}" cy="{math.sin(math.radians(a))*R*0.2:.1f}" r="{R*0.045:.1f}" fill="#FFE27A"></circle>' for a in range(0,360,36))
    defs=f'<radialGradient id="pet{uid}" cx="0" cy="0" r="{R:.1f}" gradientUnits="userSpaceOnUse"><stop offset="0.15" stop-color="#FFE56B"></stop><stop offset="0.75" stop-color="#FFC400"></stop><stop offset="1" stop-color="#F2A900"></stop></radialGradient>'
    body=f'<g transform="translate({cx} {cy})">{ps}<circle cx="0" cy="0" r="{R*0.27:.1f}" fill="{disk}"></circle>{st}</g>'
    return defs,body

def icon(uid, bg=('#3ACFAE','#1FAA9F'), lock=('#FFFFFF','#BFE8E3'), shadow=('#0A6F69',0.45), keyhole=True, extra_defs='', extra=''):
    defs=f'''<defs>
<linearGradient id="bg{uid}" x1="120" y1="60" x2="900" y2="980" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="{bg[0]}"></stop><stop offset="1" stop-color="{bg[1]}"></stop></linearGradient>
<linearGradient id="lk{uid}" x1="330" y1="260" x2="720" y2="740" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="{lock[0]}"></stop><stop offset="1" stop-color="{lock[1]}"></stop></linearGradient>
<filter id="sh{uid}" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur in="SourceAlpha" stdDeviation="26"></feGaussianBlur><feOffset dy="34" result="b"></feOffset><feFlood flood-color="{shadow[0]}" flood-opacity="{shadow[1]}"></feFlood><feComposite in2="b" operator="in"></feComposite><feMerge><feMergeNode></feMergeNode><feMergeNode in="SourceGraphic"></feMergeNode></feMerge></filter>
{extra_defs}</defs>'''
    kh=f'<path d="{KEY}" fill="#1FA195"></path><path d="{KEY}" fill="none" stroke="#178A80" stroke-opacity="0.5" stroke-width="5"></path>' if keyhole else ''
    return f'''{defs}
<path d="{SQ}" fill="url(#bg{uid})"></path>
<g filter="url(#sh{uid})"><path d="{LOCK}" fill="url(#lk{uid})" fill-rule="evenodd"></path></g>
<path d="{LOCK}" fill="none" stroke="#FFFFFF" stroke-opacity="0.5" stroke-width="3" fill-rule="evenodd"></path>
{kh}{extra}'''

def badge_ring(uid,cx,cy,r,inner):
    return f'<g filter="url(#bs{uid})"><circle cx="{cx}" cy="{cy}" r="{r}" fill="#FFFFFF"></circle></g>{inner}', f'<filter id="bs{uid}" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur in="SourceAlpha" stdDeviation="10"></feGaussianBlur><feOffset dy="10" result="b"></feOffset><feFlood flood-color="#0A6F69" flood-opacity="0.35"></feFlood><feComposite in2="b" operator="in"></feComposite><feMerge><feMergeNode></feMergeNode><feMergeNode in="SourceGraphic"></feMergeNode></feMerge></filter>'

C={}
C['Original']=('Rebuilt original', icon('O'))
# Seal
fd,fb=flower(782,782,96,'S'); ring,rd=badge_ring('S',782,782,122,'<circle cx="782" cy="782" r="108" fill="#FFF6D6"></circle>'+fb)
C['IconBloom']=('Buttercup seal', icon('S',extra_defs=fd+rd,extra=ring))
# Lattice
nodes=[(463+dx*70,575+dy*70) for dy in (-1,0,1) for dx in (-1,0,1)]
lines=''.join(f'<line x1="{393}" y1="{575+d*70}" x2="{533}" y2="{575+d*70}"></line><line x1="{463+d*70}" y1="505" x2="{463+d*70}" y2="645"></line>' for d in (-1,0,1))
dots=''.join(f'<circle cx="{x}" cy="{y}" r="{22 if (x,y)==(463,575) else 15}"></circle>' for x,y in nodes)
C['IconLattice']=('Lattice lock', icon('L',keyhole=False,extra=f'<g stroke="#1FA195" stroke-width="9" stroke-linecap="round">{lines}</g><g fill="#1FA195">{dots}</g><circle cx="463" cy="575" r="10" fill="#FFC928"></circle>'))
# PQ badge
ring,rd=badge_ring('B',782,782,122,'<circle cx="782" cy="782" r="106" fill="#FFC928"></circle><text x="782" y="826" text-anchor="middle" font-family="Space Grotesk, Noto Sans, sans-serif" font-weight="700" font-size="124" letter-spacing="-4" fill="#14202E">PQ</text>')
C['IconBadge']=('PQ badge', icon('B',extra_defs=rd,extra=ring))
# Night
fd,fb=flower(463,568,92,'N',disk='#C86F00')
C['IconNight']=('Night bloom', icon('N',bg=('#24374D','#0D1620'),lock=('#62E6C9','#18998F'),shadow=('#000000',0.55),keyhole=False,extra_defs=fd,extra=fb))
json.dump(C,open('concepts.json','w'))
for k,(t,s) in C.items():
    open(f'{k}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">{s}</svg>')
