"""Mechanical sprite atlas slicing. Preserves generated pixels and alpha."""
from pathlib import Path
from PIL import Image
import json
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/hero-v7'
VIEWS=['S','SE','E','NE','N']
def zero():
    im=Image.open(OUT/'zero-five.png').convert('RGBA')
    specs={}
    columns=[0,350,700,1040,1400,im.width]
    for i,v in enumerate(VIEWS):
        cell=im.crop((columns[i],0,columns[i+1],im.height))
        bb=cell.getchannel('A').point(lambda x:255 if x>100 else 0).getbbox()
        crop=cell.crop(bb);crop.save(OUT/f'zero_{v}.png')
        specs[v]={'sourceBox':[columns[i]+bb[0],bb[1],bb[2]-bb[0],bb[3]-bb[1]],'width':crop.width,'height':crop.height}
    (OUT/'zero-metrics.json').write_text(json.dumps(specs,indent=2),'utf-8')
    print(json.dumps(specs))
if __name__=='__main__':zero()
