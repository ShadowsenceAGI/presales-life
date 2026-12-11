"""Register painted facial landmarks. Run with: uv run --with pillow --with numpy python ..."""

import argparse
import json
import os
import re
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[1] / 'assets/v17'
VIEWS = ('S', 'SE', 'E')
STEP = re.compile(r'(?:walk|down|pass|up)[12]')
FRONT = re.compile(rf'(S|SE|E)(?:_(?:wave|read|carry|{STEP.pattern}))?')
# Search windows on reference paintings (eye centres, native eye sizes, lip centre).
# Each actual frame is registered independently: a waving pose is not a translated idle pose.
GUIDES = {
    'hero': (((103,175,36,31),(156,175,36,31),(131,201)), ((135,175,40,31),(181,176,23,30),(161,201)), ((181,176,27,30),(190,206))),
    'xiaolan': (((107,134,29,22),(150,134,29,22),(130,157)), ((138,133,28,23),(175,134,17,21),(161,156)), ((170,133,20,22),(181,155))),
    'guyan': (((109,138,27,18),(152,138,28,18),(131,157)), ((134,135,26,17),(172,136,19,18),(154,154)), ((159,135,22,18),(170,157))),
    'xiaomai': (((109,146,28,22),(153,146,27,22),(132,167)), ((136,145,27,21),(173,145,18,22),(157,166)), ((172,145,21,22),(182,167))),
    'ahe': (((109,130,28,23),(153,130,29,23),(132,152)), ((136,130,28,23),(173,131,19,23),(157,152)), ((165,131,22,23),(176,154))),
    'mom': (((107,147,27,20),(151,147,26,20),(130,168)), ((140,143,24,21),(175,144,15,20),(159,164)), ((169,143,18,22),(181,165))),
    'luo': (((112,122,23,16),(152,122,22,16),(133,144)), ((141,120,21,16),(172,121,13,16),(161,142)), ((165,121,17,16),(176,144))),
    'linche': (((110,140,25,19),(153,140,25,19),(132,159)), ((155,136,25,20),(186,137,13,19),(172,157)), ((180,136,20,20),(192,158))),
    'granny': (((108,134,26,16),(151,134,25,16),(130,154)), ((141,129,24,17),(175,130,13,17),(160,152)), ((172,125,16,17),(182,146))),
    'atuo': (((108,143,25,21),(149,143,24,21),(130,162)), ((138,138,25,21),(171,140,15,21),(154,161)), ((158,138,21,21),(165,160))),
    'suke': (((105,140,29,20),(151,134,29,21),(131,157)), ((138,135,26,21),(176,134,19,21),(159,155)), ((166,133,23,21),(177,153))),
    'xuan': (((108,140,28,17),(152,137,27,17),(132,156)), ((139,134,25,17),(175,137,16,17),(159,155)), ((166,135,21,17),(175,158))),
    'tang': (((110,146,27,19),(153,144,26,19),(133,165)), ((142,137,26,20),(176,139,15,19),(161,157)), ((170,136,20,20),(177,158))),
}

# Native-pixel bounds traced to the visible lashes, sclera and iris of the
# eight reference paintings. A profile has one visible eye. These also seed
# image registration on independently painted action poses.
REFERENCE_EYES = {
    'guyan': (((95,128,28,19),(141,128,28,19)), ((119,126,29,18),(164,127,16,17)), ((147,128,22,18),)),
    'linche': (((96,131,26,18),(142,131,25,18)), ((141,127,26,19),(181,129,12,19)), ((172,127,19,20),)),
    'xiaolan': (((90,124,28,22),(140,124,27,22)), ((123,123,30,23),(171,124,16,22)), ((159,123,21,23),)),
    'xiaomai': (((94,135,29,22),(143,135,28,22)), ((122,134,29,22),(168,134,15,22)), ((159,133,23,23),)),
    'ahe': (((94,119,28,24),(142,119,29,24)), ((121,118,28,24),(166,118,17,24)), ((153,120,24,23),)),
    'suke': (((90,131,27,20),(138,124,28,21)), ((123,124,29,21),(170,124,18,21)), ((153,123,23,20),)),
    'xuan': (((94,132,26,15),(140,128,29,17)), ((126,128,27,17),(170,128,17,18)), ((153,127,23,18),)),
    'atuo': (((94,132,26,21),(139,132,25,21)), ((124,127,26,21),(165,131,15,19)), ((145,127,22,20),)),
}
# Lip corners traced on plates where the chin outline, glasses, or blush
# touches the colour-search window. Coordinates are in the unmirrored PNG.
LIP_BOXES = {
    ('xiaolan', 'E'): (177,154,8,4),
    ('guyan', 'E'): (162,155,11,4),
    ('mom', 'SE'): (153,162,14,4),
    ('linche', 'SE'): (166,155,12,3),
    ('granny', 'SE'): (153,149,14,3),
    ('granny', 'E'): (177,145,8,4),
    ('suke', 'SE'): (154,153,10,3),
}


def rgb_hex(color):
    return '#%02x%02x%02x' % tuple(np.clip(color, 0, 255).astype(int))


def features(pixels):
    red, green, blue = pixels[:, :, :3].astype(float).transpose(2, 0, 1)
    warm = (red > green + 8) & (green >= blue - 2) & (red > 170) & (green > 100) & (pixels[:, :, 3] > 210)
    ink = ((red + green + blue < 380) | ((blue > red * 1.1) & (blue > green)) | ((green > red * 1.15) & (green > blue))) & (pixels[:, :, 3] > 210)
    return warm, ink


def eye_reference(guide, warm, ink):
    cx, cy, width, height = guide
    def score(shift):
        dx, dy = shift
        left, top = cx + dx - width // 2, cy + dy - height // 2
        core = ink[top:top+height, left:left+width]
        cheek = warm[top+height:top+height+5, left:left+width]
        return core.mean() + .24 * cheek.mean() - .025 * (abs(dx) + abs(dy))
    dx, dy = max(((dx, dy) for dx in range(-3,4) for dy in range(-3,4)), key=score)
    return cx+dx, cy+dy, width, height


def register_eye(reference, plate, guide, warm, ink):
    cx, cy, width, height = guide
    # Sparse colour-template registration includes brow, sclera, iris and cheek;
    # skin support prevents a dark fringe or jacket from winning on contrast alone.
    xs, ys = np.meshgrid(np.linspace(-width*.64,width*.64,11), np.linspace(-height*.7,height*.85,10))
    xs, ys = xs.ravel(), ys.ravel()
    template = reference[np.rint(cy+ys).astype(int), np.rint(cx+xs).astype(int), :3].astype(np.float32)
    best = None
    def search(grid_x, grid_y, scales):
        nonlocal best
        centres_x, centres_y = np.meshgrid(grid_x, grid_y)
        for scale in scales:
            ix = centres_x[:,:,None] + np.rint(xs*scale).astype(int)
            iy = centres_y[:,:,None] + np.rint(ys*scale).astype(int)
            delta = plate[iy,ix,:3].astype(np.float32) - template
            cost = np.minimum(np.abs(delta),100).mean(axis=(2,3))
            cost += 3*(1-warm[iy[:,:,-22:],ix[:,:,-22:]].mean(axis=2)) + 6*(1-ink[iy[:,:,33:66],ix[:,:,33:66]].mean(axis=2))
            cost += .018*(np.abs(centres_x-cx)+np.abs(centres_y-cy))
            row,col = np.unravel_index(cost.argmin(),cost.shape)
            candidate=(cost[row,col],int(centres_x[row,col]),int(centres_y[row,col]),scale)
            if best is None or candidate[0] < best[0]: best=candidate
    search(np.arange(max(45,cx-44),min(220,cx+44)+1,3),np.arange(max(100,cy-48),min(210,cy+48)+1,3),(.7,.85,1.,1.15,1.3))
    _, left, top, scale = best
    search(np.arange(left-2,left+3),np.arange(max(100,top-2),min(210,top+2)+1),np.linspace(scale-.08,scale+.08,5))
    _, left, top, scale = best
    return left,top,round(width*scale),round(height*scale)


def box(cx,cy,width,height):
    return dict(x=int(cx-width//2),y=int(cy-height//2),w=int(width),h=int(height))


def detect(image, reference, view, guides, traced=None, rigid=False):
    pixels, ref = np.array(image), np.array(reference)
    warm, ink = features(pixels)
    ref_warm, ref_ink = features(ref)
    base = ([(x+w//2,y+h//2,w,h) for x,y,w,h in traced] if traced else
            [eye_reference(guide,ref_warm,ref_ink) for guide in guides[:-1]])
    centres = base if image is reference or rigid else [register_eye(ref,pixels,guide,warm,ink) for guide in base]
    if len(centres)==2 and centres[1][0]-centres[0][0] < 12: raise ValueError('Eyes overlap; review this plate before publishing')
    eyes=[box(*eye) for eye in centres]
    cheeks=[]
    highlights=[]
    for eye in eyes:
        left,top,width,height = eye.values(); bottom=top+height
        area=np.s_[bottom:bottom+6,left+width//4:left+3*width//4+1]
        cheeks.extend(pixels[area][:,:,:3][warm[area]])
        below=np.s_[bottom:bottom+6,left:left+width]
        highlights.extend(pixels[below][:,:,:3][warm[below]])
    if not cheeks: raise ValueError('No warm cheek samples underneath detected eyes')
    colors=np.array(cheeks,dtype=float); median=np.median(colors,axis=0)
    skin=colors[np.abs(colors-median).sum(axis=1).argmin()]
    mx,my=guides[-1]; shift=np.mean(np.array(centres)[:,:2]-np.array(base)[:,:2],axis=0)
    scale=np.mean(np.array(centres)[:,2]/np.array(base)[:,2]); base_mid=np.mean(np.array(base)[:,:2],axis=0)
    mx,my=np.rint(base_mid+shift+(np.array([mx,my])-base_mid)*scale).astype(int)
    sample=pixels[my-9:my+11,mx-15:mx+16,:3].astype(float); red,green,blue=sample.transpose(2,0,1)
    lip=(red-green > max(48,skin[0]-skin[1]+20)) & (green < skin[1]-22) & (blue < skin[2]+5) & (red>105)
    yy,xx=np.nonzero(lip); near=(np.abs(xx-15)<(9 if view=='E' else 14))&(np.abs(yy-9)<9)
    if near.sum()>=4:
        xx,yy=xx[near],yy[near]; mx+=round((xx.min()+xx.max())/2)-15; my+=round((yy.min()+yy.max())/2)-9
        mw,mh=int(xx.max()-xx.min()+1),int(yy.max()-yy.min()+1)
    else: mw,mh=(7 if view=='E' else 14),3
    light=np.percentile(np.array(highlights),85,axis=0)
    return dict(eyes=eyes,mouth=box(mx,my,mw,mh),skinColor=rgb_hex(skin),lidLight=rgb_hex(light),lidShade=rgb_hex(skin*[.94,.84,.82]),lashColor='#1b1f33')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--qa',type=Path,default=Path(tempfile.gettempdir())/'v17-face-detect-qa.png')
    args=parser.parse_args(); directory=ROOT/'chars'; path=directory/'manifest.json'; manifest=json.loads(path.read_text()); rows=[]
    for actor,views in GUIDES.items():
        poses=sorted(file.stem for file in (directory/actor).glob('*.png')); faces={}; row=[]
        for view,guides in zip(VIEWS,views):
            reference=Image.open(directory/actor/(view+'.png')).convert('RGBA')
            for pose in poses:
                if not FRONT.fullmatch(pose) or pose.split('_')[0]!=view: continue
                image=reference if pose==view else Image.open(directory/actor/(pose+'.png')).convert('RGBA')
                if image.size!=(256,384): raise ValueError(f'{actor}/{pose}: expected 256 x 384')
                traced = REFERENCE_EYES.get(actor, (None,None,None))[VIEWS.index(view)]
                rigid = bool(traced and STEP.fullmatch(pose.partition('_')[2]))
                if rigid:
                    # Verify the face coordinates in the actual walking plate.
                    # Alpha fringe cleanup affects only the outer silhouette.
                    for x,y,w,h in traced:
                        crop = (x+2,y+2,x+w-2,y+h-2)
                        if image.crop(crop).tobytes() != reference.crop(crop).tobytes():
                            raise ValueError(f'{actor}/{pose}: face moved relative to {view}')
                try: face=detect(image,reference,view,guides,traced,rigid)
                except ValueError as error: raise ValueError(f'{actor}/{pose}: {error}') from error
                lip = LIP_BOXES.get((actor,view if rigid else pose))
                if lip:
                    face['mouth']=dict(zip(('x','y','w','h'),lip))
                faces[pose]=face; row.append((pose,image,face))
        manifest.setdefault(actor,{}).update(poses=poses,portrait=(ROOT/'portraits'/(actor+'_SE.png')).is_file(),faces=faces); rows.append((actor,row))
    cards=[(actor,pose,image,face) for actor,row in rows for pose,image,face in row]; cols=6; cw,ch=220,145
    sheet=Image.new('RGB',(cols*cw,((len(cards)+cols-1)//cols)*ch),'#263143'); draw=ImageDraw.Draw(sheet)
    for index,(actor,pose,image,face) in enumerate(cards):
        left=index%cols*cw; top=index//cols*ch; mid=int(np.mean([eye['x']+eye['w']/2 for eye in face['eyes']]))
        ox,oy=mid-54,min(eye['y'] for eye in face['eyes'])-15
        patch=image.crop((ox,oy,ox+108,oy+60)).resize((216,120),Image.Resampling.NEAREST); sheet.paste(patch,(left,top),patch)
        for region,color in [(eye,'#36ffba') for eye in face['eyes']]+[(face['mouth'],'#ff9776')]:
            x=left+(region['x']-ox)*2; y=top+(region['y']-oy)*2;draw.rectangle((x-1,y-1,x+region['w']*2,y+region['h']*2),outline=color)
        draw.text((left+5,top+122),actor+' / '+pose,fill='white')
    args.qa.parent.mkdir(parents=True,exist_ok=True);sheet.save(args.qa)
    with tempfile.NamedTemporaryFile('w',dir=directory,delete=False) as output:
        json.dump(manifest,output,indent=2,ensure_ascii=False); output.write('\n'); name=output.name
    os.chmod(name,path.stat().st_mode & 0o777);os.replace(name,path)
    print(f'{len(rows)} characters, {len(cards)} front-facing plates; {args.qa}')


if __name__=='__main__': main()
