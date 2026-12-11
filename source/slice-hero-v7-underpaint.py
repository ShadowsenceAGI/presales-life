from pathlib import Path
from PIL import Image
import json, shutil
root=Path(__file__).resolve().parents[1]
source=Path('H:/CodexData/CodexHome/generated_images/01a16278-39c3-7440-90c0-32cec66a06e1/exec-3a6e4c4a-b275-481e-a577-a3544467f5c5.png')
out=root/'assets/hero-v7/underpaint';out.mkdir(exist_ok=True)
shutil.copyfile(source,out/'source.png')
im=Image.open(source).convert('RGBA');m=json.loads((root/'assets/hero-v7/parts/metadata.json').read_text('utf-8'))
result={}
for view,q in m['directions'].items():
 x,y,w,h=q['frameSourceXYWH'];start=400;end={'S':630,'SE':635,'E':630,'NE':635,'N':630}[view]
 a=im.crop((x,start,x+w,end));a.save(out/f'{view}.png')
 result[view]={'file':f'assets/hero-v7/underpaint/{view}.png','spriteBox':[0,start-y,w,end-start], 'source':'underpaint/source.png','usage':'hidden torso and trouser root only; approved zero art is never replaced'}
(out/'metadata.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),'utf-8')
