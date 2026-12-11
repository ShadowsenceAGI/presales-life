from PIL import Image, ImageChops
from pathlib import Path
import json
records=[]
for path in Path('assets/rooms-v2').glob('*.png'):
    with Image.open(path) as im:
        before=im.convert('RGBA')
        before.save(path,format='PNG',compress_level=6)
        with Image.open(path) as after:
            assert before.tobytes()==after.convert('RGBA').tobytes()
        records.append({'file':str(path),'size':before.size,'pixelChange':False,'operation':'Lossless PNG re-encode for native Canvas decoder'})
Path('work/qa/image-compatibility.json').write_text(json.dumps(records,indent=2),encoding='utf-8')
print('Validated lossless compatibility:',len(records))
