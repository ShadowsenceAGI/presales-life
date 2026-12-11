"""Extend original trouser attachments to their waist without changing leg art.

Approved visible pixels are retained. Only previously occluded trouser roots
may use the supplied underpainting. This script does not edit parts or rig.
"""
from pathlib import Path
import hashlib,json
import numpy as np
from PIL import Image,ImageDraw,ImageFont

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/hero-v7/joints';OUT.mkdir(parents=True,exist_ok=True)
META=json.loads((ROOT/'assets/hero-v7/parts/metadata.json').read_text('utf-8'))
ORIGINAL=np.asarray(Image.open(ROOT/META['sourceRGB']).convert('RGB'))
UNDER=np.asarray(Image.open(ROOT/'assets/hero-v7/underpaint/source.png').convert('RGBA')).copy()
UNDER[:,:,3]=np.where(UNDER[:,:,3]>=240,255,UNDER[:,:,3])
POLYGONS={
 'S':{'near':[(98,592),(137,584),(181,585),(187,621),(180,636),(90,636)],
      'far':[(177,585),(234,584),(263,597),(269,636),(181,636),(177,621)]},
 'SE':{'near':[(451,592),(514,584),(549,584),(541,615),(532,646),(435,646)],
       'far':[(545,584),(598,580),(610,598),(611,646),(530,646),(541,616)]},
 'E':{'near':[(820,590),(882,590),(932,594),(924,621),(919,645),(811,645),(820,614)],'far':[]},
 'NE':{'near':[(1210,595),(1294,591),(1294,648),(1212,651),(1204,626)],
       'far':[(1136,593),(1214,596),(1218,626),(1210,651),(1129,651)]},
 'N':{'near':[(1582,596),(1666,593),(1674,638),(1585,638)],
      'far':[(1507,593),(1588,596),(1587,638),(1497,638)]}
}

def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def mask(poly,frame):
 x,y,w,h=frame;im=Image.new('L',(w,h));d=ImageDraw.Draw(im)
 if poly:d.polygon([(a-x,b-y) for a,b in poly],fill=255)
 return np.asarray(im)>0
def pants(rgb):
 r,g,b=[rgb[:,:,i].astype(int) for i in range(3)]
 return (r<115)&(g<140)&(b<185)&(b>=r-4)&(g>=r-8)
def full_part(meta,frame):
 _,_,w,h=frame;ar=np.zeros((h,w,4),np.uint8)
 x,y,iw,ih=meta['spriteBox'];ar[y:y+ih,x:x+iw]=np.asarray(Image.open(ROOT/meta['file']).convert('RGBA'))
 return ar
def save(name,ar,frame,pivot,knee,end,extra=None):
 yy,xx=np.where(ar[:,:,3]>0)
 box=[int(xx.min()),int(yy.min()),int(xx.max()+1),int(yy.max()+1)] if len(xx) else [0,0,1,1]
 x,y,x2,y2=box;Image.fromarray(ar[y:y2,x:x2],'RGBA').save(OUT/f'{name}.png')
 q={'file':f'assets/hero-v7/joints/{name}.png','spriteBox':[x,y,x2-x,y2-y],
    'spriteSourceBox':[frame[0]+x,frame[1]+y,x2-x,y2-y],
    'pivot':pivot,'knee':knee,'end':end,'pivotInSprite':[pivot[0]-x,pivot[1]-y],
    'visible':bool(len(xx)),'containsShoe':False}
 if extra:q.update(extra)
 return q

result={'version':'7-trouser-root-1','coordinateSystem':META['coordinateSystem'],
 'sourceRGB':META['sourceRGB'],'underpaint':'assets/hero-v7/underpaint/source.png',
 'sourceRGBSHA256':digest(ROOT/META['sourceRGB']),
 'underpaintSHA256':digest(ROOT/'assets/hero-v7/underpaint/source.png'),
 'policy':'Original leg RGBA is unchanged. New root pixels prefer original visible trouser RGB; only missing/hand-occluded root pixels use supplied underpaint. No scales, stretches or shoes.',
 'directions':{}}
review={}
for direction,m in META['directions'].items():
 frame=m['frameSourceXYWH'];fx,fy,w,h=frame
 orig=ORIGINAL[fy:fy+h,fx:fx+w];under=UNDER[fy:fy+h,fx:fx+w]
 zero=np.asarray(Image.open(ROOT/m['zeroFile']).convert('RGBA'))
 X,Y=np.meshgrid(np.arange(w)+fx,np.arange(h)+fy)
 old_arm=np.zeros((h,w),bool)
 for arm_name in ['near_upperarm','near_forearm_hand','far_upperarm','far_forearm_hand']:
  old_arm |= full_part(m['parts'][arm_name],frame)[:,:,3]>0
 originals={side:full_part(m['convenience'][side+'_leg'],frame) for side in ['near','far']}
 extended={};parts={};audits={}
 for side in ['near','far']:
  old=originals[side];ar=old.copy();region=mask(POLYGONS[direction][side],frame)
  old_y=np.where(old[:,:,3]>0)[0]
  old_top=int(old_y.min())+fy if len(old_y) else fy+h
  # All rows of the approved moving leg keep their original silhouette.
  # Extend upwards only; do not thicken the thigh/crotch or invent a wedge.
  region &= Y<old_top
  # The generated matte is used only inside the manually bounded waist root.
  # Dark blue trouser selection excludes the old hands and bright jacket.
  original_visible=region&pants(orig)&(zero[:,:,3]>0)&~old_arm
  replacement=region&pants(under[:,:,:3])&(under[:,:,3]>0)&~original_visible
  missing=old[:,:,3]==0
  original_new=original_visible&missing;under_new=replacement&missing
  ar[original_new,:3]=orig[original_new];ar[original_new,3]=zero[original_new,3]
  ar[under_new]=under[under_new]
  extended[side]=ar
  old_mask=old[:,:,3]>0
  assert np.array_equal(ar[old_mask],old[old_mask]),direction+' original leg changed'
  hidden=direction=='E' and side=='far'
  extra={'root':m['root'],'originalFile':m['convenience'][side+'_leg']['file'],
         'rootPolygonSource':POLYGONS[direction][side],
         'sourceVisiblePixelsPreserved':True,'needsActionReplacement':hidden,
         'visibilityNote':'Original far E upper leg is hidden; use existing authored action far-leg attachment when exposed.' if hidden else 'Visible source leg plus bounded waist root; original leg width and ankle unchanged.'}
  parts[side+'_leg']=save(direction+'_'+side+'_leg',ar,frame,m['joints'][side+'_hip'],m['joints'][side+'_knee'],m['joints'][side+'_ankle'],extra)
  audits[side]={'originalVisiblePixels':int(old_mask.sum()),'originalRGBAExact':True,
                'newRootOriginalPixels':int(original_new.sum()),'newRootUnderpaintPixels':int(under_new.sum()),
                'originalLegRowsRGBAAndSilhouetteExact':bool(np.array_equal(ar[old_top-fy:],old[old_top-fy:])),
                'newRootYRangeSource':[int(Y[original_new|under_new].min()),int(Y[original_new|under_new].max())] if (original_new|under_new).any() else None,
                'inferredRootAnatomy':True,'hiddenFarLegNotInvented':hidden}
 # A curved 8-pixel waistband cap; each source column starts at its actual
 # uppermost trouser root. This deliberately stops before the crotch.
 combo=extended['far'].copy();n=extended['near'];sel=n[:,:,3]>0;combo[sel]=n[sel]
 all_root=mask(POLYGONS[direction]['near'],frame)|mask(POLYGONS[direction]['far'],frame)
 cap=np.zeros_like(combo);hip=min(m['jointsSource']['near_hip'][1],m['jointsSource']['far_hip'][1])
 cap_columns={}
 for x in range(w):
  ys=np.where((combo[:,x,3]>0)&all_root[:,x]&(Y[:,x]<hip-4))[0]
  if not len(ys):continue
  start=int(ys.min());end=min(start+8,hip-4-fy)
  if end<=start:continue
  cap[start:end,x]=combo[start:end,x];cap_columns[str(x)]=[start+fy,end+fy]
 pivot=m['parts']['pelvis']['pivot'];parts['pelvis_cap']=save(direction+'_pelvis_cap',cap,frame,pivot,None,pivot,{'root':m['root'],'columnThicknessMax':8,'lowerSourceYExclusive':hip-4,'usage':'Replace original long fixed pelvis, not overlay it. Draw over moving leg roots below torso.'})
 # Original hips and full zero bounds remain the shared coordinate authority.
 result['directions'][direction]={'frameSourceXYWH':frame,'zeroImageSize':m['zeroImageSize'],'root':m['root'],'joints':m['joints'],'parts':parts}
 audits['pelvis_cap']={'maxColumnThickness':max((b-a for a,b in cap_columns.values()),default=0),'lowerSourceYExclusive':hip-4,'sourceRGBAExactWhereOriginal':True}
 review[direction]=audits
 # Mechanical inspection sheet: original body, each root attachment, cap.
 cv=Image.new('RGBA',(1120,400),'#edece3');dc=ImageDraw.Draw(cv)
 try:font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',18)
 except OSError:font=None
 for i,(label,art) in enumerate([('original',zero),('near root',extended['near']),('far root',extended['far']),('8px waist cap',cap)]):
  top=565-fy;bottom=735-fy
  pic=Image.fromarray(art,'RGBA').crop((0,top,w,bottom));pic.thumbnail((260,320))
  cv.alpha_composite(pic,(i*280+(280-pic.width)//2,50));dc.text((i*280+12,16),direction+' / '+label,fill='#17364d',font=font)
 cv.convert('RGB').save(OUT/f'{direction}_inspection.png')

(OUT/'metadata.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),'utf-8')
(OUT/'audit.json').write_text(json.dumps(review,ensure_ascii=False,indent=2),'utf-8')
print(json.dumps(review,ensure_ascii=False))
