import json, subprocess, os
exec(open('build.py').read().split("C={}")[0])  # load helpers, SQ, LOCK, KEY
nodes=[(463+dx*70,575+dy*70) for dy in (-1,0,1) for dx in (-1,0,1)]
lines=''.join(f'<line x1="393" y1="{575+d*70}" x2="533" y2="{575+d*70}"></line><line x1="{463+d*70}" y1="505" x2="{463+d*70}" y2="645"></line>' for d in (-1,0,1))
dots=''.join(f'<circle cx="{x}" cy="{y}" r="{22 if (x,y)==(463,575) else 15}"></circle>' for x,y in nodes)
LAT=f'<g stroke="#1FA195" stroke-width="9" stroke-linecap="round">{lines}</g><g fill="#1FA195">{dots}</g><circle cx="463" cy="575" r="10" fill="#FFC928"></circle>'
full=icon('L',keyhole=False,extra=LAT)
sq_el=f'<path d="{SQ}" fill="url(#bgL)"></path>'
assert sq_el in full
defs,rest=full.split('</defs>',1); defs+='</defs>'; rest=rest.replace(sq_el,'')
def variant(bg_el, scale):
    t=f'translate(512 512) scale({scale}) translate(-523 -480)'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">{defs}{bg_el}<g transform="{t}">{rest}</g></svg>'
open('L-squircle.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">{full}</svg>')
open('L-android.svg','w').write(variant('<rect x="92" y="92" width="840" height="840" rx="84" fill="url(#bgL)"></rect>',0.84))
open('L-round.svg','w').write(variant('<circle cx="512" cy="512" r="470" fill="url(#bgL)"></circle>',0.84))
def r(svg,s,out): subprocess.run(['rsvg-convert','-w',str(s),'-h',str(s),svg,'-o',out],check=True)
D='/home/goose/Desktop/repo/buttercup-desktop/resources/'; M='/home/goose/Desktop/repo/buttercup-mobile/'
r('L-squircle.svg',1024,D+'build/icon.png')
for s in (16,32,48,128,256): r('L-squircle.svg',s,D+f'build/icons/{s}x{s}.png')
r('L-squircle.svg',256,D+'images/buttercup-256.png')
r('L-squircle.svg',256,M+'resources/images/bcup-256.png')
for s in (16,24,32,48,64,128,256): r('L-squircle.svg',s,f'ico{s}.png')
subprocess.run(['magick']+[f'ico{s}.png' for s in (16,24,32,48,64,128,256)]+[D+'build/icon.ico'],check=True)
for d,s in (('ldpi',36),('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)):
    r('L-android.svg',s,M+f'android/app/src/main/res/mipmap-{d}/ic_launcher.png')
    r('L-round.svg',s,M+f'android/app/src/main/res/mipmap-{d}/ic_launcher_round.png')
# tray
r('tray-white.svg',48,D+'icons/tray-linux.png')
for s in (16,32,48,256): r('tray-white.svg',s,f'tray{s}.png')
subprocess.run(['magick']+[f'tray{s}.png' for s in (16,32,48,256)]+[D+'icons/tray.ico'],check=True)
r('tray-black.svg',16,D+'icons/trayTemplate.png'); r('tray-black.svg',32,D+'icons/trayTemplate@2x.png'); r('tray-black.svg',48,D+'icons/trayTemplate@3x.png')
