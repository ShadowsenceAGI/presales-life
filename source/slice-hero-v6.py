"""Extract separate generated animation attachments; preserve source PNGs."""
from pathlib import Path
from PIL import Image
import json
root=Path(__file__).resolve().parents[1]
folder=root/'assets/hero-v6'
atlas=Image.open(folder/'generated-parts.png').convert('RGBA')
directions=['S','SE','E','NE','N']
manifest={}
def bounds(im):
    pixels=im.getchannel('A').tobytes();w,h=im.size;seen=bytearray(w*h);best=(0,None)
    for start,value in enumerate(pixels):
        if value<=100 or seen[start]:continue
        seen[start]=1;stack=[start];count=0;x0=w;y0=h;x1=y1=0
        while stack:
            p=stack.pop();x=p%w;y=p//w;count+=1;x0=min(x0,x);x1=max(x1,x);y0=min(y0,y);y1=max(y1,y)
            for nx,ny in [(x-1,y),(x+1,y),(x,y-1),(x,y+1)]:
                if 0<=nx<w and 0<=ny<h:
                    j=ny*w+nx
                    if not seen[j] and pixels[j]>100:seen[j]=1;stack.append(j)
        if count>best[0]:best=(count,(max(0,x0-1),max(0,y0-1),min(w,x1+2),min(h,y1+2)))
    return best[1]
def save(atlas,part,regions):
    for direction,rect in zip(directions,regions):
        im=atlas.crop(rect);box=bounds(im);im=im.crop(box)
        name=f'{part}_{direction}.png';im.save(folder/name)
        manifest[f'rig_hero6_{part}_{direction}']={'src':f'assets/hero-v6/{name}','w':im.width,'h':im.height,'sourceFrame':[rect[0]+box[0],rect[1]+box[1],im.width,im.height]}
for part,lo,hi in [('head',0,.225),('arm',.435,.607),('leg',.625,.79),('fararm',.797,1)]:
    save(atlas,part,[(round(i*atlas.width/5),round(lo*atlas.height),round((i+1)*atlas.width/5),round(hi*atlas.height)) for i in range(5)])
torso=Image.open(folder/'generated-torsos.png').convert('RGBA')
save(torso,'body',[(round(i*torso.width/5),0,round((i+1)*torso.width/5),torso.height) for i in range(5)])
heads=Image.open(folder/'generated-heads.png').convert('RGBA')
save(heads,'head',[(round(i*heads.width/5),0,round((i+1)*heads.width/5),heads.height) for i in range(5)])
file=root/'assets/manifest.js';txt=file.read_text('utf-8').split('// HERO_V6_ASSETS')[0].rstrip()
file.write_text(txt+'\n// HERO_V6_ASSETS\nObject.assign(window.ASSET_MANIFEST,'+json.dumps(manifest,ensure_ascii=False)+');\n','utf-8')
(folder/'frames.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),'utf-8')
print(json.dumps({'parts':len(manifest),'sourcesPreserved':True}))
