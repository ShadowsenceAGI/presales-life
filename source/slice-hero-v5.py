"""Slice generated rig attachments without repainting pixels; retain source atlas."""
from pathlib import Path
from PIL import Image
import json

root=Path(__file__).resolve().parents[1]
folder=root/'assets/hero-v5'
atlas=Image.open(folder/'generated-components.png').convert('RGBA')
directions=['S','SE','E','NE','N']
manifest={}
def content_bounds(cell):
    # Select the main attachment's bounding rectangle; ignore detached atlas
    # specks outside that rectangle. Never repaint or threshold saved pixels.
    a=cell.getchannel('A');w,h=a.size;pixels=a.tobytes();seen=bytearray(w*h);best=(0,None)
    for start,value in enumerate(pixels):
        if value<=64 or seen[start]:continue
        seen[start]=1;stack=[start];count=0;x0=w;y0=h;x1=y1=0
        while stack:
            index=stack.pop();x=index%w;y=index//w;count+=1;x0=min(x0,x);x1=max(x1,x);y0=min(y0,y);y1=max(y1,y)
            for nx,ny in [(x-1,y),(x+1,y),(x,y-1),(x,y+1)]:
                if 0<=nx<w and 0<=ny<h:
                    j=ny*w+nx
                    if not seen[j] and pixels[j]>64:seen[j]=1;stack.append(j)
        if count>best[0]:best=(count,(max(0,x0-1),max(0,y0-1),min(w,x1+2),min(h,y1+2)))
    return best[1]
for part,y0,y1 in [('head',35,310),('bag',600,850),('shoe',900,1090)]:
    for i,d in enumerate(directions):
        x0=round(i*atlas.width/5); x1=round((i+1)*atlas.width/5)
        cell=atlas.crop((x0,y0,x1,y1))
        box=content_bounds(cell)
        cell=cell.crop(box)
        name=f'{part}_{d}.png'
        cell.save(folder/name)
        manifest[f'rig_hero5_{part}_{d}']={'src':f'assets/hero-v5/{name}','w':cell.width,'h':cell.height,'sourceFrame':[x0+box[0],y0+box[1],box[2]-box[0],box[3]-box[1]]}
bags=folder/'generated-bags.png'
if bags.exists():
    atlas=Image.open(bags).convert('RGBA')
    for i,d in enumerate(['E','NE','N']):
        cell=atlas.crop((round(i*atlas.width/3),0,round((i+1)*atlas.width/3),atlas.height))
        box=content_bounds(cell)
        cell=cell.crop(box);name=f'bag_{d}_clean.png';cell.save(folder/name)
        manifest[f'rig_hero5_bag_{d}']={'src':f'assets/hero-v5/{name}','w':cell.width,'h':cell.height}
torso=folder/'generated-torsos.png'
if torso.exists():
    atlas=Image.open(torso).convert('RGBA')
    for i,d in enumerate(directions):
        x0=round(i*atlas.width/5); x1=round((i+1)*atlas.width/5)
        cell=atlas.crop((x0,0,x1,atlas.height))
        box=content_bounds(cell)
        cell=cell.crop(box);name=f'body_{d}.png';cell.save(folder/name)
        manifest[f'rig_hero5_body_{d}']={'src':f'assets/hero-v5/{name}','w':cell.width,'h':cell.height}
target=root/'assets/manifest.js'
text=target.read_text('utf-8').split('// HERO_V5_ASSETS')[0].rstrip()
target.write_text(text+'\n// HERO_V5_ASSETS\nObject.assign(window.ASSET_MANIFEST,'+json.dumps(manifest,ensure_ascii=False)+');\n',encoding='utf-8')
(folder/'frames.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'attachments':len(manifest),'sourceAtlasPreserved':True}))
