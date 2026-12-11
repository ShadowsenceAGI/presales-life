"""Mechanical original-pixel attachment extraction. Does not redraw or rescale art.

Coordinates below are hand-authored on the approved 1774x887 five-view sheet.
The generated zero sheet supplies alpha only. Original RGB is always retained.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import numpy as np
import json, hashlib
from collections import deque

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets/hero-v7/parts'
AUDIT = ROOT / 'work/hero-v7/parts-audit.json'
OUT.mkdir(parents=True, exist_ok=True)
rgb_image = Image.open(ROOT/'assets/hero-v5/hero-five-view-design.png').convert('RGB')
matte_image = Image.open(ROOT/'assets/hero-v7/zero-five.png').convert('RGBA')
RGB = np.asarray(rgb_image)
RAW_ALPHA = np.asarray(matte_image)[:, :, 3]
# Authorised matte-only correction: opaque artwork must not accumulate
# triangle/attachment seams from the generated sheet's interior alpha=253.
ALPHA = np.where(RAW_ALPHA>=240,255,RAW_ALPHA).astype(np.uint8)
ZERO = json.loads((ROOT/'assets/hero-v7/zero-metrics.json').read_text('utf-8'))

PARTS = ['head','torso','near_upperarm','near_forearm_hand','far_upperarm',
         'far_forearm_hand','pelvis','near_thigh','near_shin','near_shoe',
         'far_thigh','far_shin','far_shoe']

def poly(points): return [points]
def box(x0,y0,x1,y1): return poly([(x0,y0),(x1,y0),(x1,y1),(x0,y1)])
def mirror(polygons, about):
    return [[(about-x,y) for x,y in p] for p in polygons]

V = {}
V['S'] = {
 'root':[180,774], 'neck':[184,428], 'hem':600,
 'head':poly([(15,130),(345,130),(345,398),(278,398),(245,413),(216,418),(214,435),(155,436),(152,417),(115,410),(82,398),(15,398)]),
 'torso':poly([(107,404),(144,409),(158,432),(184,440),(210,433),(221,411),(248,405),(264,425),(272,456),(263,506),(270,601),(233,604),(137,602),(95,601),(100,561),(111,500),(114,457),(103,438)]),
 'near_upperarm':poly([(94,432),(113,441),(121,466),(113,496),(103,528),(96,541),(54,542),(41,534),(58,493),(77,454)]),
 'near_forearm_hand':poly([(54,522),(104,522),(106,544),(99,573),(99,605),(90,620),(67,623),(50,612),(47,583),(41,562),(39,542)]),
 'pelvis':poly([(98,585),(269,585),(266,617),(263,630),(195,632),(181,626),(169,632),(97,630)]),
 'near_thigh':poly([(96,622),(180,622),(175,645),(169,676),(89,676),(91,649)]),
 'near_shin':poly([(91,661),(171,661),(168,697),(160,717),(142,724),(109,720),(88,707),(85,690)]),
 'near_shoe':box(68,703,164,780),
 'far_thigh':poly([(181,622),(267,622),(267,653),(269,677),(190,676),(186,646)]),
 'far_shin':poly([(189,662),(269,662),(270,697),(264,717),(226,724),(195,714),(190,691)]),
 'far_shoe':box(190,702,290,780),
 'joints':{'near_shoulder':[104,454],'near_elbow':[80,527],'near_wrist':[76,579],
           'far_shoulder':[258,454],'far_elbow':[282,527],'far_wrist':[286,578],
           'near_hip':[136,612],'near_knee':[129,668],'near_ankle':[126,710],'near_toe':[115,766],
           'far_hip':[226,612],'far_knee':[228,668],'far_ankle':[229,710],'far_toe':[248,766]},
 'hidden':{},'nearDefinition':'screen-left arm and leg; frontal depth is essentially symmetric'
}
V['S']['far_upperarm'] = mirror(V['S']['near_upperarm'],362)
V['S']['far_forearm_hand'] = mirror(V['S']['near_forearm_hand'],362)

V['SE'] = {
 'root':[530,777], 'neck':[538,423], 'hem':600,
 'head':poly([(350,130),(690,130),(690,399),(640,397),(602,411),(562,416),(558,432),(519,434),(510,420),(476,407),(443,400),(350,400)]),
 'torso':poly([(446,400),(486,399),(508,412),(520,430),(540,435),(560,429),(571,410),(592,406),(610,423),(621,451),(622,599),(603,603),(508,604),(455,592),(461,561),(475,531),(487,496),(490,468),(477,444),(448,429)]),
 'near_upperarm':poly([(438,432),(460,440),(478,463),(479,491),(469,522),(458,541),(408,542),(391,532),(405,488),(421,454)]),
 'near_forearm_hand':poly([(406,521),(468,524),(466,548),(457,578),(456,601),(444,621),(420,625),(403,615),(400,583),(393,568),(389,548)]),
 'far_upperarm':poly([(614,440),(628,454),(641,491),(652,531),(651,549),(619,552),(609,530),(609,486)]),
 'far_forearm_hand':poly([(618,527),(650,530),(655,552),(647,576),(647,599),(635,614),(615,615),(610,598),(615,574)]),
 'pelvis':poly([(454,581),(622,579),(613,619),(607,639),(544,645),(529,637),(519,646),(446,640),(448,614)]),
 'near_thigh':poly([(447,632),(535,632),(527,658),(519,681),(431,680),(438,652)]),
 'near_shin':poly([(434,668),(519,667),(515,700),(502,719),(475,726),(440,719),(430,702)]),
 'near_shoe':box(418,703,510,783),
 'far_thigh':poly([(534,633),(609,630),(605,657),(600,679),(528,680)]),
 'far_shin':poly([(528,666),(601,665),(600,698),(590,714),(561,721),(528,710)]),
 'far_shoe':box(522,698,644,772),
 'joints':{'near_shoulder':[451,454],'near_elbow':[432,529],'near_wrist':[430,579],
           'far_shoulder':[621,459],'far_elbow':[633,530],'far_wrist':[631,576],
           'near_hip':[486,615],'near_knee':[478,672],'near_ankle':[472,712],'near_toe':[465,770],
           'far_hip':[569,612],'far_knee':[568,669],'far_ankle':[568,706],'far_toe':[605,756]},
 'hidden':{},'nearDefinition':'screen-left sleeve and left/low shoe; far arm partially hidden by torso'
}

V['E'] = {
 'root':[880,776], 'neck':[895,417], 'hem':595,
 'head':poly([(705,130),(1025,130),(1025,398),(969,403),(952,416),(914,416),(899,429),(879,424),(868,411),(837,407),(806,408),(779,400),(705,400)]),
 'torso':[
  [(799,401),(850,401),(882,409),(908,419),(927,436),(941,477),(949,532),(951,586),(929,599),(883,598),(813,589),(815,570),(826,528),(837,481),(828,455),(800,437)],
  [(794,416),(819,417),(830,438),(829,485),(826,573),(784,576),(757,563),(755,505),(761,466),(771,440),(794,436)]],
 'near_upperarm':poly([(842,443),(868,443),(888,455),(896,479),(893,515),(886,544),(826,544),(814,532),(818,501),(822,474),(827,456)]),
 'near_forearm_hand':poly([(817,528),(892,528),(897,552),(890,579),(891,607),(883,623),(849,624),(835,614),(831,592),(814,584),(810,559)]),
 'far_upperarm':[], 'far_forearm_hand':[],
 'pelvis':poly([(815,583),(934,584),(930,620),(925,639),(821,640),(820,619)]),
 'near_thigh':poly([(818,631),(925,630),(919,650),(909,679),(804,679),(813,649)]),
 'near_shin':poly([(809,665),(910,665),(902,694),(892,718),(860,727),(817,719),(803,700)]),
 'near_shoe':poly([(807,709),(836,712),(861,713),(876,706),(892,708),(899,724),(918,730),(935,746),(939,765),(925,779),(868,782),(800,769),(799,740)]),
 'far_thigh':[],
 'far_shin':poly([(903,672),(916,674),(913,694),(929,709),(917,718),(894,716),(893,701)]),
 'far_shoe':poly([(886,690),(910,690),(928,703),(947,713),(962,731),(963,749),(941,760),(920,756),(913,736),(902,723),(884,720)]),
 'joints':{'near_shoulder':[854,465],'near_elbow':[854,535],'near_wrist':[854,583],
           'far_shoulder':[917,456],'far_elbow':[929,524],'far_wrist':[938,571],
           'near_hip':[876,616],'near_knee':[860,668],'near_ankle':[853,716],'near_toe':[913,764],
           'far_hip':[904,611],'far_knee':[904,667],'far_ankle':[907,704],'far_toe':[945,741]},
 'hidden':{'far_upperarm':'fully occluded by torso in original; empty attachment, no invented pixels',
           'far_forearm_hand':'fully occluded by torso in original; empty attachment, no invented pixels',
           'far_thigh':'fully occluded by near thigh in original; empty attachment, no invented pixels',
           'far_shin':'only visible outside the near-leg silhouette; partial attachment'},
 'nearDefinition':'left blue sleeve immediately below orange strap is foreground; entire far arm stays behind torso'
}

V['NE'] = {
 'root':[1230,773], 'neck':[1251,416], 'hem':598,
 'head':poly([(1050,130),(1390,130),(1390,401),(1331,399),(1311,414),(1282,419),(1257,420),(1233,410),(1208,414),(1193,405),(1166,412),(1141,405),(1115,400),(1050,400)]),
 'torso':[
  [(1143,401),(1192,400),(1240,406),(1268,415),(1287,438),(1289,477),(1270,534),(1288,599),(1227,603),(1135,597),(1134,564),(1143,526),(1152,477),(1139,442)],
  [(1147,417),(1185,416),(1205,437),(1229,447),(1241,482),(1243,550),(1229,580),(1193,585),(1111,580),(1099,558),(1096,492),(1104,458),(1138,437)]],
 'near_upperarm':poly([(1261,440),(1290,442),(1306,462),(1306,491),(1320,524),(1331,550),(1326,568),(1279,570),(1251,544),(1244,509),(1245,476)]),
 'near_forearm_hand':poly([(1257,535),(1321,535),(1335,559),(1327,587),(1327,607),(1317,624),(1291,625),(1275,613),(1270,588),(1254,570)]),
 'far_upperarm':poly([(1102,511),(1111,515),(1115,551),(1106,562),(1095,560),(1091,542)]),
 'far_forearm_hand':poly([(1103,555),(1120,556),(1136,578),(1140,600),(1135,616),(1117,614),(1108,604),(1104,584)]),
 'pelvis':poly([(1136,591),(1296,591),(1297,627),(1293,646),(1223,651),(1211,642),(1201,650),(1137,646)]),
 'near_thigh':poly([(1212,639),(1297,638),(1295,661),(1291,685),(1214,686)]),
 'near_shin':poly([(1213,671),(1293,670),(1294,706),(1287,725),(1222,726),(1210,709)]),
 'near_shoe':box(1212,712,1343,779),
 'far_thigh':poly([(1136,638),(1214,639),(1210,664),(1204,686),(1124,683)]),
 'far_shin':poly([(1127,671),(1206,673),(1203,709),(1197,722),(1130,723),(1121,707)]),
 'far_shoe':box(1118,703,1221,770),
 'joints':{'near_shoulder':[1276,463],'near_elbow':[1290,539],'near_wrist':[1293,587],
           'far_shoulder':[1123,476],'far_elbow':[1107,545],'far_wrist':[1121,578],
           'near_hip':[1255,618],'near_knee':[1258,676],'near_ankle':[1257,719],'near_toe':[1317,759],
           'far_hip':[1177,618],'far_knee':[1170,674],'far_ankle':[1168,713],'far_toe':[1146,755]},
 'hidden':{'far_upperarm':'only a narrow blue sliver remains visible at the left edge of the backpack',
           'far_forearm_hand':'partial sleeve plus hand below backpack; no unseen surface reconstructed'},
 'nearDefinition':'screen-right arm and leg are foreground; left arm is mostly behind backpack'
}

V['N'] = {
 'root':[1585,771], 'neck':[1585,420], 'hem':598,
 'head':poly([(1420,130),(1750,130),(1750,399),(1701,400),(1676,398),(1652,405),(1625,407),(1608,414),(1585,408),(1565,415),(1545,407),(1528,408),(1507,398),(1469,400),(1420,399)]),
 'torso':poly([(1514,402),(1657,402),(1671,427),(1671,464),(1657,511),(1672,600),(1500,600),(1505,555),(1512,502),(1499,456),(1504,425)]),
 'near_upperarm':poly([(1498,432),(1516,445),(1525,469),(1522,496),(1513,528),(1502,544),(1464,545),(1449,533),(1464,491),(1483,451)]),
 'near_forearm_hand':poly([(1460,524),(1515,526),(1514,552),(1506,579),(1506,603),(1496,619),(1474,620),(1461,608),(1459,582),(1450,562),(1448,543)]),
 'pelvis':poly([(1500,590),(1671,590),(1669,621),(1668,630),(1600,634),(1585,624),(1574,633),(1501,630)]),
 'near_thigh':poly([(1501,622),(1584,622),(1579,649),(1574,677),(1494,679)]),
 'near_shin':poly([(1497,666),(1577,666),(1574,702),(1568,724),(1498,724),(1493,705)]),
 'near_shoe':box(1475,711,1578,777),
 'far_thigh':poly([(1586,622),(1670,622),(1672,651),(1674,678),(1595,677)]),
 'far_shin':poly([(1593,666),(1674,666),(1677,705),(1670,724),(1602,724),(1596,705)]),
 'far_shoe':box(1596,711,1692,777),
 'joints':{'near_shoulder':[1502,456],'near_elbow':[1481,532],'near_wrist':[1483,582],
           'far_shoulder':[1668,456],'far_elbow':[1689,532],'far_wrist':[1687,582],
           'near_hip':[1541,612],'near_knee':[1537,670],'near_ankle':[1538,718],'near_toe':[1531,764],
           'far_hip':[1629,612],'far_knee':[1633,670],'far_ankle':[1632,718],'far_toe':[1640,764]},
 'hidden':{},'nearDefinition':'screen-left arm and leg; rear view depth is essentially symmetric'
}
V['N']['far_upperarm'] = mirror(V['N']['near_upperarm'],3170)
V['N']['far_forearm_hand'] = mirror(V['N']['near_forearm_hand'],3170)
# The rear view uses the screen-right side as near, as requested by runtime.
for kind in ['upperarm','forearm_hand','thigh','shin','shoe']:
    V['N']['near_'+kind],V['N']['far_'+kind] = V['N']['far_'+kind],V['N']['near_'+kind]
for joint in ['shoulder','elbow','wrist','hip','knee','ankle','toe']:
    a,b='near_'+joint,'far_'+joint
    V['N']['joints'][a],V['N']['joints'][b] = V['N']['joints'][b],V['N']['joints'][a]
V['N']['nearDefinition']='screen-right arm and leg are designated near; rear-view depth is essentially symmetric'
GROUND={'S':[[116,774],[242,773]],'SE':[[464,777],[588,765]],'E':[[875,776],[930,753]],'NE':[[1270,773],[1167,763]],'N':[[1644,771],[1531,771]]}
for direction in V:
    V[direction]['joints']['near_ground']=GROUND[direction][0]
    V[direction]['joints']['far_ground']=GROUND[direction][1]

def mask_from(polygons,frame):
    x,y,w,h=frame;im=Image.new('1',(w,h))
    d=ImageDraw.Draw(im)
    for pts in polygons:d.polygon([(u-x,v-y) for u,v in pts],fill=1)
    return np.asarray(im,dtype=bool).copy()

def dilate(mask, radius):
    h,w=mask.shape;p=np.pad(mask,radius)
    result=np.zeros_like(mask)
    for dy in range(2*radius+1):
        for dx in range(2*radius+1):result |= p[dy:dy+h,dx:dx+w]
    return result

def largest_component(mask):
    h,w=mask.shape;seen=np.zeros_like(mask);best=[]
    for y,x in zip(*np.where(mask)):
        if seen[y,x]:continue
        queue=deque([(y,x)]);seen[y,x]=True;component=[]
        while queue:
            yy,xx=queue.popleft();component.append((yy,xx))
            for dy,dx in [(0,1),(0,-1),(1,0),(-1,0)]:
                ny,nx=yy+dy,xx+dx
                if 0<=ny<h and 0<=nx<w and mask[ny,nx] and not seen[ny,nx]:
                    seen[ny,nx]=True;queue.append((ny,nx))
        if len(component)>len(best):best=component
    result=np.zeros_like(mask)
    for y,x in best:result[y,x]=True
    return result

def anchors(name,v):
    j=v['joints'];root=v['root']
    if name=='head':return v['neck'],[v['neck'][0],v['neck'][1]-100]
    if name=='torso':return [v['neck'][0],v['hem']-5],v['neck']
    if name=='pelvis':return [(j['near_hip'][0]+j['far_hip'][0])/2,(j['near_hip'][1]+j['far_hip'][1])/2],root
    side=name.split('_')[0]
    if name.endswith('upperarm'):return j[side+'_shoulder'],j[side+'_elbow']
    if name.endswith('forearm_hand'):return j[side+'_elbow'],j[side+'_wrist']
    if name.endswith('thigh'):return j[side+'_hip'],j[side+'_knee']
    if name.endswith('shin'):return j[side+'_knee'],j[side+'_ankle']
    return j[side+'_ankle'],j[side+'_toe']

def local(pt,frame):return [round(pt[0]-frame[0],3),round(pt[1]-frame[1],3)]
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()

metadata={'version':'7-original-pixel-parts-1','coordinateSystem':'All root/pivot/end/joint points and spriteBox values are relative to each direction original zero frame; source coordinates are also retained.',
 'sourceRGB':'assets/hero-v5/hero-five-view-design.png','sourceAlpha':'assets/hero-v7/zero-five.png',
 'sourceRGBSHA256':digest(ROOT/'assets/hero-v5/hero-five-view-design.png'),
 'sourceAlphaSHA256':digest(ROOT/'assets/hero-v7/zero-five.png'),
 'rgbPolicy':'Every nontransparent pixel is copied from the approved source at the same coordinate. No redraw, recolor, fill or scaling.',
 'alphaPolicy':'Source alpha >= 240 is set to 255; values 0..239 are unchanged. This is a matte-only correction explicitly requested for mesh seam prevention.',
 'anchorPolicy':'Shoulder/elbow/hip/knee positions under clothing are authored estimates for rotation, not anatomy measured through clothing. Wrist/cuff and ankle/sole landmarks are directly visible. Never change zero proportions to fit inferred joints.',
 'directions':{}}
audit={'version':metadata['version'],'sourceRGBSHA256':metadata['sourceRGBSHA256'],'sourceAlphaSHA256':metadata['sourceAlphaSHA256'],'directions':{}}

for direction,v in V.items():
    frame=ZERO[direction]['sourceBox'];x,y,w,h=frame
    rgb=RGB[y:y+h,x:x+w].copy();alpha=ALPHA[y:y+h,x:x+w].copy();visible=alpha>0
    masks={name:mask_from(v.get(name,[]),frame) for name in PARTS}
    Y,X=np.indices((h,w));Y+=y;X+=x
    # Exact pixel colour selection only trims blue hood from the head seam.
    blue=(rgb[:,:,2].astype(int)>rgb[:,:,0].astype(int)+5)&(rgb[:,:,2].astype(int)>rgb[:,:,1].astype(int)+5)
    masks['head'] &= ~((Y>=397)&blue)
    # Keep shoulder straps and backpack in the torso. They are not sleeve pixels.
    orange=(rgb[:,:,0]>90)&(rgb[:,:,0].astype(int)>rgb[:,:,1].astype(int)+5)&(rgb[:,:,0].astype(int)>rgb[:,:,2].astype(int)+8)
    for side in ['near','far']:
        masks[side+'_upperarm'] &= ~orange
        wrist=v['joints'][side+'_wrist'][1]
        masks[side+'_forearm_hand'] &= ~((Y<wrist-10)&orange)
    # Shoes are independent attachments; remove their bright/colourful upper
    # pixels from shin masks so shin rotation cannot carry a second shoe.
    for side in ['near','far']:
        ankleY=v['joints'][side+'_ankle'][1]
        pants=(rgb[:,:,0]<115)&(rgb[:,:,1]<140)&(rgb[:,:,2]<185)
        masks[side+'_shin'] &= ~((Y>=ankleY-16)&~pants)
    # The E hand touches the trousers; alpha alone cannot split this seam.
    if direction=='E':
        hand=mask_from(poly([(837,580),(881,580),(890,590),(889,605),(884,615),(876,621),(869,620),(863,622),(855,620),(847,621),(839,614),(835,604),(835,590)]),frame)
        cuff=(Y<=593)&(rgb[:,:,1].astype(int)>rgb[:,:,0].astype(int)+30)&(rgb[:,:,2].astype(int)>rgb[:,:,1].astype(int)+40)
        masks['near_forearm_hand'] &= (Y<=583)|hand|cuff
    if direction=='NE':
        hand=mask_from(poly([(1278,583),(1322,583),(1326,597),(1323,609),(1316,620),(1308,623),(1298,621),(1293,623),(1283,616),(1276,605)]),frame)
        masks['near_forearm_hand'] &= (Y<=585)|hand
    # Far-side visible artwork is clipped by the whole near-leg silhouette.
    nearleg=masks['near_thigh']|masks['near_shin']|masks['near_shoe']
    for kind in ['thigh','shin','shoe']:
        masks['far_'+kind] &= ~nearleg
    # Torso must not carry fixed sleeve, hand, head or trouser pixels.
    limb=np.zeros_like(visible)
    for n in PARTS:
        if n not in ['head','torso','pelvis']:limb |= masks[n]
    masks['torso'] &= ~limb & ~masks['head'] & (Y<=v['hem']+2)
    # Open jackets show trousers below the white shirt. Those pixels belong
    # exclusively to pelvis, never to the fixed torso attachment.
    saturated_blue=(rgb[:,:,2].astype(int)>rgb[:,:,0].astype(int)+90)&(rgb[:,:,2].astype(int)>rgb[:,:,1].astype(int)+65)
    if direction=='S':masks['torso'] &= ~((X>=137)&(X<=235)&(Y>=585)&~saturated_blue)
    if direction=='SE':masks['torso'] &= ~((X>=512)&(X<=604)&(Y>=583)&~saturated_blue)
    if direction=='E':masks['torso'] &= ~((X<884)&(Y>575))
    # Preserve a modest eight-pixel overlap between waist and moving thighs.
    crotch={'S':630,'SE':640,'E':640,'NE':646,'N':630}[direction]
    masks['pelvis'] &= ~masks['head'] & ~masks['torso'] & (Y<=crotch)
    for side in ['near','far']:
        masks['pelvis'] &= ~masks[side+'_forearm_hand']
        masks[side+'_thigh'] &= Y>=crotch-8
    waistTop={'S':585,'SE':583,'E':583,'NE':591,'N':590}[direction]
    masks['pelvis'] |= ((Y>=waistTop)&(Y<=crotch)&~limb&~masks['head']&~masks['torso'])
    # Record and assign tiny uncovered edge fragments to the closest existing
    # visible part. No pixels are created; this only assigns existing RGB/alpha.
    union=np.logical_or.reduce(list(masks.values()));gap=visible&~union
    unassigned_before=int((gap&(alpha>127)).sum());assigned={}
    order=['head','near_upperarm','near_forearm_hand','far_upperarm','far_forearm_hand',
           'near_shoe','far_shoe','near_shin','far_shin','near_thigh','far_thigh','pelvis','torso']
    for radius in range(1,9):
        for name in order:
            if not masks[name].any():continue
            candidates=gap&dilate(masks[name],radius)
            # Do not send stray sleeve/trouser pixels into fixed torso.
            if name=='torso':candidates &= (Y>=395)&(Y<=v['hem']+2)
            if name.endswith('upperarm'):candidates &= ~orange
            if name.endswith('forearm_hand'):
                side=name.split('_')[0];candidates &= ~((Y<v['joints'][side+'_wrist'][1]-10)&orange)
            if name=='torso' and direction=='S':candidates &= ~((X>=137)&(X<=235)&(Y>=585)&~saturated_blue)
            if name=='torso' and direction=='SE':candidates &= ~((X>=512)&(X<=604)&(Y>=583)&~saturated_blue)
            if name=='torso' and direction=='E':candidates &= ~((X<884)&(Y>575))
            if name=='pelvis':candidates &= (Y>=waistTop)&(Y<=crotch)
            masks[name] |= candidates;gap &= ~candidates
            assigned[name]=assigned.get(name,0)+int((candidates&(alpha>127)).sum())
    # Low-alpha outline pixels can inherit the warm backdrop hue, so the
    # orange-strap colour filter is unreliable for those perimeter samples.
    # Assign only existing faint edge samples to the immediately adjacent
    # attachment. This preserves the source matte without inventing colour.
    for radius in range(1,5):
        for name in order:
            if not masks[name].any():continue
            candidates=gap&(alpha<128)&dilate(masks[name],radius)
            masks[name] |= candidates;gap &= ~candidates
    for name in PARTS:masks[name] &= visible
    # Detached blue zipper/garment slivers are not articulated upper arms.
    # Move those existing pixels to torso rather than letting them orbit a limb.
    detached_counts={}
    for name in ['near_upperarm','far_upperarm']:
        core=largest_component(masks[name]&(alpha>16))
        detached=masks[name]&~dilate(core,2)&(Y<=v['hem'])
        detached_counts[name]=int((detached&(alpha>127)).sum())
        masks[name] &= ~detached;masks['torso'] |= detached
    # At the silhouette edge a shared antialias pixel must have a single owner,
    # otherwise source-over compositing visibly darkens the joint perimeter.
    # Opaque interiors retain the requested overlapping original pixels.
    edge=alpha<250
    top_order=['head','near_forearm_hand','near_upperarm','torso','pelvis','near_shoe','near_shin','near_thigh','far_shoe','far_shin','far_thigh','far_forearm_hand','far_upperarm']
    claimed=np.zeros_like(visible)
    for name in top_order:
        masks[name] &= ~(edge&claimed)
        claimed |= masks[name]
    union=np.logical_or.reduce(list(masks.values()));gap=visible&~union
    Image.fromarray(np.dstack([rgb,alpha]),'RGBA').save(OUT/f'{direction}_zero_original.png')
    dmeta={'frameSourceXYWH':frame,'zeroImageSize':[w,h],'zeroFile':f'assets/hero-v7/parts/{direction}_zero_original.png',
           'zeroGeneratedReferenceFile':f'assets/hero-v7/zero_{direction}.png',
           'root':local(v['root'],frame),'rootSource':v['root'],'neck':local(v['neck'],frame),
           'nearDefinition':v['nearDefinition'],'joints':{k:local(q,frame) for k,q in v['joints'].items()},
           'jointsSource':v['joints'],
           'sides':{side:{'hip':local(v['joints'][side+'_hip'],frame),'knee':local(v['joints'][side+'_knee'],frame),
                         'ankle':local(v['joints'][side+'_ankle'],frame),'ground':local(v['joints'][side+'_ground'],frame),
                         'groundSource':v['joints'][side+'_ground']} for side in ['near','far']},
           'drawOrderDefault':['far_upperarm','far_forearm_hand','far_thigh','far_shin','far_shoe','near_thigh','near_shin','near_shoe','pelvis','torso','near_upperarm','near_forearm_hand','head'],
           'rotationLimitsNote':'Attachment completeness is limited by the original view. Empty/partial far-side parts require authored pose replacements when they become exposed. Do not scale existing pieces to manufacture those hidden surfaces.',
           'parts':{}}
    daudit={'unassignedOpaqueBeforeEdgeAssignment':unassigned_before,'edgeAssignmentOpaqueCounts':assigned,
            'unassignedOpaqueAfter':int((gap&(alpha>127)).sum()),'unassignedAnyAlphaAfter':int(gap.sum()),
            'allPartRGBExact':True,'partCounts':{},'hiddenAttachments':v['hidden'],
            'detachedUpperArmPixelsReassignedToTorso':detached_counts,'edgeAlphaOwnership':'alpha<250 pixels have one owning attachment; opaque joint interiors may overlap'}
    daudit['zeroOriginalRGBExact']=bool(np.array_equal(np.asarray(Image.open(OUT/f'{direction}_zero_original.png').convert('RGB')),rgb))
    daudit['zeroNormalizedAlphaExact']=bool(np.array_equal(np.asarray(Image.open(OUT/f'{direction}_zero_original.png').convert('RGBA'))[:,:,3],alpha))
    daudit['alphaPolicy']=metadata['alphaPolicy']
    daudit['alphaPromotedPixelCount']=int(((RAW_ALPHA[y:y+h,x:x+w]>=240)&(RAW_ALPHA[y:y+h,x:x+w]<255)).sum())
    composed=np.dstack([rgb,np.where(union,alpha,0).astype(np.uint8)])
    Image.fromarray(composed,'RGBA').save(OUT/f'{direction}_reconstructed.png')
    for name in PARTS:
        mask=masks[name];ys,xs=np.where(mask);pivot,end=anchors(name,v)
        if len(xs):
            b=[int(xs.min()),int(ys.min()),int(xs.max()+1),int(ys.max()+1)]
            a=np.dstack([rgb,np.where(mask,alpha,0).astype(np.uint8)])[b[1]:b[3],b[0]:b[2]]
            Image.fromarray(a,'RGBA').save(OUT/f'{direction}_{name}.png')
            used=a[:,:,3]>0;original=RGB[y+b[1]:y+b[3],x+b[0]:x+b[2]]
            exact=bool(np.array_equal(a[:,:,:3][used],original[used]));daudit['allPartRGBExact'] &= exact
            bbox=[b[0],b[1],b[2]-b[0],b[3]-b[1]]
        else:
            bbox=[0,0,1,1];Image.new('RGBA',(1,1)).save(OUT/f'{direction}_{name}.png');exact=True
        dmeta['parts'][name]={'file':f'assets/hero-v7/parts/{direction}_{name}.png',
            'spriteBox':bbox,'spriteSourceBox':[x+bbox[0],y+bbox[1],bbox[2],bbox[3]],
            'root':dmeta['root'],'pivot':local(pivot,frame),'end':local(end,frame),
            'pivotInSprite':[round(pivot[0]-x-bbox[0],3),round(pivot[1]-y-bbox[1],3)],
            'pivotSource':pivot,'endSource':end,'visible':bool(len(xs)),
            'visibilityNote':v['hidden'].get(name,'original visible pixels only'),
            'polygonSource':v.get(name,[]),'rgbaOriginalRGBExact':exact}
        daudit['partCounts'][name]=int((mask&(alpha>127)).sum())
    # Convenience masks preserve original source pixels and zero placement.
    dmeta['convenience']={}
    for name,mask,pivot,end in [
      ('near_arm',masks['near_upperarm']|masks['near_forearm_hand'],v['joints']['near_shoulder'],v['joints']['near_wrist']),
      ('far_arm',masks['far_upperarm']|masks['far_forearm_hand'],v['joints']['far_shoulder'],v['joints']['far_wrist']),
      ('near_leg',masks['near_thigh']|masks['near_shin'],v['joints']['near_hip'],v['joints']['near_ankle']),
      ('far_leg',masks['far_thigh']|masks['far_shin'],v['joints']['far_hip'],v['joints']['far_ankle']),
      ('torso_clean',masks['torso'],[v['neck'][0],v['hem']-5],v['neck'])]:
        ys,xs=np.where(mask)
        if len(xs):
            b=[int(xs.min()),int(ys.min()),int(xs.max()+1),int(ys.max()+1)]
            a=np.dstack([rgb,np.where(mask,alpha,0).astype(np.uint8)])[b[1]:b[3],b[0]:b[2]]
            Image.fromarray(a,'RGBA').save(OUT/f'{direction}_{name}.png');bbox=[b[0],b[1],b[2]-b[0],b[3]-b[1]]
        else:
            bbox=[0,0,1,1];Image.new('RGBA',(1,1)).save(OUT/f'{direction}_{name}.png')
        dmeta['convenience'][name]={'file':f'assets/hero-v7/parts/{direction}_{name}.png','spriteBox':bbox,
          'root':dmeta['root'],'pivot':local(pivot,frame),'end':local(end,frame),
          'pivotInSprite':[pivot[0]-x-bbox[0],pivot[1]-y-bbox[1]],'visible':bool(len(xs))}
        if name.endswith('_leg'):
            side=name.split('_')[0];dmeta['convenience'][name]['knee']=local(v['joints'][side+'_knee'],frame)
            dmeta['convenience'][name]['containsShoe']=False
    # True source-over reconstruction, not just union/coverage accounting.
    stack=['far_upperarm','far_forearm_hand','far_thigh','far_shin','far_shoe','near_thigh','near_shin','near_shoe','pelvis','torso','near_upperarm','near_forearm_hand','head']
    result=Image.new('RGBA',(w,h))
    for name in stack:
        pm=dmeta['parts'][name];im=Image.open(OUT/f'{direction}_{name}.png').convert('RGBA')
        result.alpha_composite(im,(pm['spriteBox'][0],pm['spriteBox'][1]))
    result.save(OUT/f'{direction}_recomposed.png')
    target=Image.fromarray(np.dstack([rgb,alpha]),'RGBA')
    bg=Image.new('RGBA',(w,h),(238,240,231,255))
    actual=np.asarray(Image.alpha_composite(bg,result).convert('RGB')).astype(int)
    expected=np.asarray(Image.alpha_composite(bg,target).convert('RGB')).astype(int)
    diff=np.abs(actual-expected)
    daudit['recomposeSourceOver']={'maxRGBDifferenceOnLightBackground':int(diff.max()),'meanRGBDifference':round(float(diff.mean()),5),
      'pixelsWithAnyChannelDifferenceGT3':int((diff.max(2)>3).sum()),'explanation':'Compared with original RGB plus the authorised alpha>=240-to-255 normalization. RGB positions and colours are unchanged; semitransparent perimeter pixels have one owner.'}
    metadata['directions'][direction]=dmeta;audit['directions'][direction]=daudit

(OUT/'metadata.json').write_text(json.dumps(metadata,ensure_ascii=False,indent=2),'utf-8')
AUDIT.parent.mkdir(parents=True,exist_ok=True)
AUDIT.write_text(json.dumps(audit,ensure_ascii=False,indent=2),'utf-8')

# Contact sheets are a mechanical view of attachments at their original ratio.
fontpath=Path('C:/Windows/Fonts/arial.ttf')
font=ImageFont.truetype(str(fontpath),18) if fontpath.exists() else ImageFont.load_default()
for direction,dmeta in metadata['directions'].items():
    cols=4;cw=290;ch=220;canvas=Image.new('RGB',(cols*cw,4*ch),(232,235,230));draw=ImageDraw.Draw(canvas)
    names=['reconstructed']+PARTS
    for i,name in enumerate(names):
        col=i%cols;row=i//cols;ox=col*cw;oy=row*ch
        draw.rectangle((ox+4,oy+4,ox+cw-4,oy+ch-4),outline=(174,186,174),width=1)
        draw.text((ox+12,oy+10),f'{direction} / {name}',font=font,fill=(35,53,63))
        im=Image.open(OUT/f'{direction}_{name}.png').convert('RGBA')
        if im.width==1 and im.height==1:
            draw.text((ox+12,oy+85),'HIDDEN IN SOURCE',font=font,fill=(130,80,70));continue
        scale=min((cw-24)/im.width,(ch-43)/im.height,1.0)
        im=im.resize((max(1,round(im.width*scale)),max(1,round(im.height*scale))),Image.Resampling.LANCZOS)
        canvas.paste(im,(ox+(cw-im.width)//2,oy+35+(ch-43-im.height)//2),im)
    canvas.save(OUT/f'{direction}_contact.png')
print(json.dumps({d:{'unassignedOpaque':a['unassignedOpaqueAfter'],'RGBExact':a['allPartRGBExact']} for d,a in audit['directions'].items()}))
