"""Mechanical, source-RGB-preserving action-attachment extraction.

Polygons are hand-traced on the generated pose atlases. They are not meshes and
do not redraw any anatomy. Coordinates refer to the full source atlas. The
result is an action-specific sleeve/hand or arms/book overlay, not a full hero.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json, math
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'assets/hero-v7'
OUT=BASE/'actions'
OUT.mkdir(exist_ok=True)
SPECS=[]
ZERO_ANCHORS={
 'S':{'nearShoulder':[93,326],'farShoulder':[236,326],'chest':[163,369]},
 'SE':{'nearShoulder':[112,324],'farShoulder':[263,327],'chest':[192,364]},
 'E':{'nearShoulder':[165,334],'farShoulder':None,'chest':[217,367]},
 'NE':{'nearShoulder':[233,333],'farShoulder':None,'chest':[210,365]},
 'N':{'nearShoulder':[243,330],'farShoulder':[75,330],'chest':[161,370]},
}

def add(view,action,stage,frame,pivot,elbow,end,polygons,*,kind='near',source=None,figure_height=356,head_width=200,note=''):
 SPECS.append(dict(id=f'{view}_{action}_{stage}_{kind}',view=view,action=action,stage=stage,sourceFrame=frame,
  source=source or f'interaction_{view}.png',pivot=pivot,elbow=elbow,end=end,polygons=polygons,
  kind=kind,sourceFigureHeight=figure_height,sourceHeadWidth=head_width,note=note))

# Front: tucked, raised, and outward waving sleeves. No shoulder straps included.
add('S','wave',0,1,[423,202],[411,229],[444,216],[[(414,191),(428,187),(436,199),(440,193),(450,188),(460,193),(465,204),(461,215),(448,221),(441,234),(424,243),(407,244),(395,234),(393,219),(401,204)]])
add('S','wave',1,2,[688,192],[663,193],[654,162],[[(680,182),(694,190),(694,209),(687,219),(675,216),(660,206),(646,192),(642,177),(643,162),(631,151),(626,143),(629,136),(637,138),(633,126),(636,120),(641,122),(647,132),(647,118),(651,114),(655,118),(656,133),(663,126),(670,128),(671,140),(665,151),(663,161),(673,169)]])
add('S','wave',2,3,[961,194],[938,196],[925,175],[[(949,180),(960,184),(971,193),(972,210),(964,219),(948,218),(931,210),(918,195),(913,180),(899,176),(890,171),(887,165),(894,160),(888,153),(891,148),(903,153),(902,144),(907,139),(916,146),(921,141),(927,145),(932,159),(932,175),(941,177)]])
add('S','reach',0,6,[425,562],[409,588],[432,581],[[(415,551),(430,548),(438,559),(443,559),(451,566),(450,575),(440,583),(430,585),(426,596),(414,604),(402,601),(394,591),(394,578),(401,563)]])
add('S','reach',1,7,[691,564],[676,590],[683,582],[[(680,549),(694,549),(707,560),(711,576),(710,589),(704,599),(695,605),(682,607),(670,604),(659,596),(656,585),(659,575),(658,569),(661,562),(669,562),(678,567),(680,560)]])
add('S','reach',2,8,[962,563],[970,590],[950,586],[[(951,550),(965,549),(976,561),(981,578),(980,591),(973,603),(961,607),(947,606),(934,600),(924,597),(920,589),(925,583),(925,576),(917,572),(920,566),(932,567),(946,574),(955,577),(961,571)]])
add('S','read',0,10,[197,934],None,None,[[(131,899),(151,897),(195,907),(208,907),(245,896),(265,900),(261,959),(225,969),(195,971),(140,960)],[(130,916),(141,920),(145,930),(155,933),(159,945),(151,957),(140,963),(126,960),(117,949),(117,934)],[(258,917),(270,926),(277,938),(275,952),(264,961),(251,964),(242,958),(241,945),(246,933)]],kind='arms_book',note='Front cover faces viewer; open page edge points toward hero.')
add('S','read',1,12,[738,938],None,None,[[(687,903),(707,902),(736,916),(759,909),(794,905),(803,913),(799,961),(761,975),(728,974),(695,963)],[(675,903),(687,902),(696,907),(701,916),(696,929),(687,935),(683,949),(675,960),(661,963),(652,954),(650,942),(655,922)],[(802,923),(813,929),(823,942),(824,955),(816,968),(800,973),(787,967),(786,954),(793,939)]],kind='arms_book',note='Page-turn hand and book form a single source-pixel group; no torso included.')

# Front three-quarter: near arm is screen-left.
add('SE','wave',0,1,[506,202],[491,228],[531,215],[[(493,191),(508,184),(520,189),(528,200),(531,190),(540,186),(549,191),(555,200),(553,213),(544,220),(532,219),(525,232),(508,243),(491,244),(479,236),(473,222),(479,204)]])
add('SE','wave',1,2,[836,197],[813,208],[809,178],[[(824,181),(840,183),(849,194),(852,207),(846,220),(829,223),(811,217),(797,205),(792,191),(792,176),(784,164),(780,151),(785,145),(792,153),(789,140),(792,134),(798,140),(801,151),(803,132),(808,128),(812,133),(813,149),(819,135),(825,135),(827,143),(822,155),(832,150),(840,154),(837,164),(823,178)]])
add('SE','reach',0,4,[194,564],[184,594],[220,597],[[(183,551),(198,544),(212,551),(218,568),(217,581),(227,580),(240,582),(247,589),(250,599),(243,608),(229,612),(217,607),(209,615),(194,619),(181,614),(170,602),(169,589),(173,570)]])
add('SE','reach',1,5,[513,565],[525,587],[555,580],[[(501,553),(514,546),(528,552),(536,563),(544,564),(546,556),(553,551),(560,555),(558,566),(569,566),(579,570),(582,578),(578,585),(563,592),(549,591),(537,597),(523,598),(509,591),(500,580),(497,566)]])
add('SE','reach',2,6,[854,562],[887,578],[930,574],[[(840,548),(853,541),(869,544),(887,551),(916,557),(927,555),(941,546),(950,547),(955,551),(952,557),(944,562),(961,566),(979,565),(987,570),(986,576),(975,582),(956,587),(937,585),(926,581),(918,590),(888,595),(866,591),(845,582),(835,570)]])
add('SE','read',0,8,[265,936],None,None,[[(222,900),(254,899),(278,909),(308,891),(334,886),(348,891),(335,948),(312,965),(278,972),(227,960)],[(190,907),(201,910),(211,924),(224,923),(235,927),(237,937),(228,949),(218,953),(211,965),(197,972),(180,966),(170,954),(168,939),(176,920)],[(331,925),(340,930),(341,945),(334,958),(321,964),(315,956),(318,939)]],kind='arms_book')
add('SE','read',1,10,[893,936],None,None,[[(880,909),(899,905),(926,915),(949,898),(976,890),(985,898),(975,943),(949,969),(910,977),(867,961)],[(822,911),(835,907),(847,917),(854,923),(864,916),(877,917),(887,924),(891,932),(885,939),(871,945),(861,945),(853,957),(838,967),(823,965),(812,953),(810,938)],[(965,935),(974,942),(972,956),(963,966),(950,968),(947,958),(954,946)]],kind='arms_book')

# Strict side: only the camera-facing arm is separately visible.
add('E','wave',0,1,[559,202],[558,229],[600,210],[[(544,194),(554,184),(568,185),(583,197),(592,198),(594,188),(601,182),(611,185),(619,194),(620,204),(612,214),(601,217),(595,231),(579,241),(560,244),(546,237),(540,222),(541,206)]])
add('E','wave',1,2,[882,196],[877,211],[867,166],[[(863,178),(851,171),(848,158),(849,142),(845,133),(848,125),(854,125),(855,117),(861,114),(866,121),(870,113),(876,115),(883,126),(887,137),(884,151),(881,167),(889,176),(897,190),(898,206),(891,219),(878,224),(863,216),(855,201),(852,184)]])
add('E','reach',0,4,[241,561],[250,590],[305,572],[[(225,551),(239,541),(252,543),(272,559),(290,557),(298,551),(307,547),(317,547),(326,553),(331,561),(329,573),(320,581),(307,580),(300,578),(292,593),(278,603),(250,609),(232,600),(222,584),(221,566)]])
add('E','reach',1,5,[560,559],[589,567],[646,558],[[(542,553),(554,542),(570,542),(591,546),(633,543),(640,547),(646,543),(657,542),(668,547),(672,557),(668,570),(657,574),(643,573),(637,581),(595,587),(561,588),(545,581),(539,568)]])
add('E','reach',2,6,[875,555],[908,558],[965,550],[[(855,550),(865,539),(883,536),(913,540),(947,538),(958,541),(967,539),(974,530),(982,528),(986,533),(982,540),(997,540),(1007,543),(1009,548),(1002,555),(988,561),(965,565),(958,573),(912,580),(875,582),(858,576),(852,564)]])
add('E','read',0,8,[284,935],None,None,[[(284,923),(306,879),(325,883),(347,881),(356,873),(367,874),(370,881),(353,928),(340,944),(315,953),(293,952)],[(221,912),(233,900),(248,903),(267,918),(281,924),(289,919),(299,921),(310,924),(318,931),(316,940),(304,947),(292,948),(283,958),(267,964),(245,964),(229,955),(221,940)]],kind='arms_book',note='Side book cover/spine retained; far hand belongs to book group, far upper arm is hidden.')
add('E','read',1,10,[915,935],None,None,[[(925,903),(955,880),(966,883),(976,873),(990,881),(1006,890),(990,922),(975,942),(947,958),(923,956)],[(852,911),(865,901),(881,903),(895,917),(906,914),(920,891),(929,887),(942,890),(950,898),(951,906),(940,914),(927,919),(921,934),(909,951),(896,960),(875,966),(859,958),(851,943)]],kind='arms_book')

# Back three-quarter: hand and sleeve emerge from the right shoulder.
add('NE','wave',0,0,[291,202],[311,231],[318,207],[[(278,191),(292,184),(305,191),(310,199),(311,188),(319,184),(326,189),(332,200),(332,213),(327,224),(323,238),(311,247),(296,245),(285,235),(278,220),(274,205)]])
add('NE','wave',1,1,[585,190],[616,174],[649,133],[[(567,183),(583,172),(604,160),(620,143),(626,133),(633,128),(634,111),(630,99),(633,92),(638,96),(640,87),(646,84),(651,91),(653,87),(659,90),(660,99),(666,94),(672,100),(668,113),(662,127),(657,136),(658,150),(651,167),(637,181),(618,195),(600,208),(580,220),(571,220),(566,205)]])
add('NE','wave',2,2,[899,190],[934,170],[972,145],[[(883,180),(898,171),(921,156),(948,145),(955,135),(961,123),(959,112),(965,109),(970,118),(975,101),(981,99),(985,107),(981,121),(989,105),(995,107),(996,113),(989,127),(999,119),(1004,124),(1003,132),(991,142),(979,147),(980,159),(971,176),(949,188),(919,206),(900,218),(887,216),(882,200)]])
add('NE','reach',0,4,[290,557],[313,581],[320,550],[[(277,545),(293,537),(307,544),(313,552),(312,538),(319,531),(327,535),(335,545),(336,557),(330,570),(330,580),(320,591),(307,597),(294,592),(282,580),(276,563)]])
add('NE','reach',1,5,[583,553],[618,564],[661,541],[[(568,545),(583,536),(601,539),(621,544),(638,540),(648,540),(654,529),(664,518),(674,516),(679,520),(674,528),(686,527),(693,532),(694,538),(687,546),(672,551),(661,551),(658,563),(646,575),(631,580),(611,579),(590,573),(573,563)]])
add('NE','reach',2,6,[897,548],[935,547],[987,529],[[(883,536),(898,528),(918,529),(945,522),(975,520),(984,522),(991,512),(1001,503),(1008,505),(1010,512),(1005,519),(1020,517),(1031,521),(1033,528),(1026,536),(1011,542),(990,541),(985,553),(968,562),(937,564),(912,565),(894,562),(881,551)]])
add('NE','read',0,8,[307,921],None,None,[[(304,880),(319,867),(335,869),(351,866),(363,872),(359,891),(347,923),(333,934),(312,931)],[(278,900),(290,890),(302,899),(313,910),(323,904),(332,906),(343,913),(342,926),(334,934),(331,944),(317,954),(300,954),(285,945),(276,929)]],kind='arms_book',note='Back-oblique sleeve plus only the actually visible book region; canonical head/body must occlude the upper-left boundary.')
add('NE','read',1,10,[922,921],None,None,[[(926,883),(941,872),(960,867),(975,868),(980,877),(968,911),(953,934),(932,933),(919,917)],[(919,880),(928,875),(938,881),(942,889),(937,897),(926,897)],[(886,902),(898,894),(911,901),(925,912),(937,905),(947,909),(954,919),(952,930),(944,937),(939,947),(924,954),(910,954),(895,947),(885,931)]],kind='arms_book')

# Straight back: reach is mostly hidden. Read keeps only arms and book-edge islands.
add('N','wave',0,1,[588,199],[605,214],[597,181],[[(578,187),(586,181),(583,174),(580,169),(585,164),(594,162),(605,165),(614,174),(617,183),(613,191),(621,202),(624,215),(617,225),(604,230),(590,228),(579,219),(574,204)]])
add('N','wave',1,2,[953,188],[982,170],[1006,134],[[(938,178),(954,164),(974,149),(985,137),(988,129),(987,117),(985,103),(990,96),(995,103),(999,87),(1005,83),(1010,87),(1007,104),(1017,85),(1023,86),(1026,91),(1018,109),(1030,98),(1036,100),(1037,107),(1027,119),(1039,112),(1044,117),(1039,125),(1025,135),(1013,140),(1011,152),(1001,168),(985,184),(966,199),(948,213),(937,209),(933,194)]])
add('N','reach',0,5,[587,548],[598,561],[588,531],[[(577,537),(579,528),(578,523),(584,518),(593,518),(603,523),(608,531),(607,539),(613,549),(613,561),(605,570),(592,576),(578,573),(571,563),(571,548)]],note='Forward reach is strongly foreshortened; hand mostly occluded by body/head.')
add('N','reach',1,6,[949,548],[960,567],[951,533],[[(937,536),(941,528),(949,522),(956,525),(964,535),(965,545),(974,554),(979,568),(972,578),(959,583),(946,581),(935,573),(929,559),(931,546)]],note='Invisible front hand is not invented; use torso/head depth masking.')
add('N','read',0,8,[166,920],None,None,[[(91,869),(101,862),(116,871),(128,881),(119,900),(110,902),(101,889)],[(202,883),(218,868),(232,864),(240,868),(237,889),(225,901),(215,899)],[(100,899),(116,899),(124,914),(120,935),(110,948),(95,953),(84,944),(80,932),(83,918)],[(219,900),(232,903),(245,915),(251,931),(248,942),(237,950),(226,948),(216,936),(212,922)]],kind='arms_book',note='Disjoint visible islands. Backpack/torso/head must remain in front of these book-edge islands.')
add('N','read',1,10,[894,919],None,None,[[(817,869),(827,863),(840,870),(853,881),(846,900),(831,899),(824,887)],[(937,861),(952,853),(970,849),(988,857),(988,869),(974,886),(955,895),(941,886)],[(825,900),(837,899),(848,912),(845,933),(834,949),(820,953),(809,945),(805,930),(811,913)],[(958,885),(965,868),(975,859),(985,861),(994,868),(999,881),(997,895),(1002,907),(999,922),(990,933),(976,938),(962,934),(950,922),(944,907),(946,894)]],kind='arms_book',note='Raised page-turn hand is part of the same source group; book center stays hidden.')

# Running sleeves are candidates as rigid pose attachments, not an approved full cycle.
add('E','run',0,0,[131,217],[91,246],[94,274],[[(119,204),(133,201),(145,208),(145,223),(135,237),(119,248),(111,264),(110,275),(105,286),(95,294),(83,293),(73,285),(70,274),(76,264),(76,251),(82,235),(99,219)]],source='run_E.png',figure_height=386,head_width=218,note='Back swing bent elbow; source atlas full cycle was not approved.')
add('E','run',1,6,[762,635],[753,667],[806,660],[[(747,623),(762,615),(777,618),(787,632),(787,644),(800,645),(804,639),(815,639),(826,645),(830,656),(831,668),(824,676),(812,679),(799,674),(789,682),(770,687),(750,684),(736,675),(731,661),(735,640)]],source='run_E.png',figure_height=386,head_width=218,note='Forward swing bent elbow; source frame 6 is the only clear opposite near-arm family.')
add('S','run',0,0,[137,199],[126,214],[121,226],[[(125,187),(139,183),(150,190),(150,203),(141,216),(134,219),(130,228),(124,235),(115,238),(108,232),(106,224),(111,215),(111,206),(115,195)]],source='run_S.png',figure_height=350,head_width=202,note='Screen-left arm rearward/shortened projected pose.')
add('S','run',1,4,[140,561],[132,577],[161,573],[[(127,547),(142,541),(153,550),(155,560),(164,559),(174,563),(179,570),(176,580),(167,585),(154,584),(147,590),(132,591),(119,585),(112,574),(113,561),(119,552)]],source='run_S.png',figure_height=350,head_width=202,note='Screen-left arm forward; front view can mirror this attachment for other arm with correct depth.')
add('SE','run',0,2,[845,207],[816,231],[810,253],[[(831,194),(845,187),(857,191),(865,202),(865,217),(854,230),(831,239),(828,250),(821,262),(812,271),(802,270),(793,264),(789,255),(793,245),(800,237),(798,228),(804,213),(817,201)]],source='run_SE.png',figure_height=350,head_width=206,note='Near arm back swing.')
add('SE','run',1,4,[171,559],[164,589],[222,583],[[(155,548),(170,540),(185,545),(197,559),(207,566),(220,564),(232,568),(241,577),(242,588),(237,597),(224,601),(211,597),(201,603),(183,608),(162,605),(143,595),(132,579),(130,565),(138,554)]],source='run_SE.png',figure_height=350,head_width=206,note='Near arm forward swing; far arm remains behind canonical torso.')
add('NE','run',0,0,[236,207],[251,239],[275,229],[[(221,196),(234,188),(246,193),(256,208),(261,218),(269,216),(279,218),(287,227),(287,238),(279,245),(267,245),(260,251),(247,256),(234,254),(222,245),(215,229),(214,213)]],source='run_NE.png',figure_height=356,head_width=200,note='Forward/tucked near sleeve only. Atlas contains no reliable back-swing counterpart; do not label this back swing.')
add('NE','run',1,3,[1322,194],[1342,222],[1369,200],[[(1307,182),(1322,178),(1336,185),(1346,196),(1357,193),(1361,185),(1369,183),(1378,190),(1382,200),(1379,211),(1373,216),(1370,226),(1359,236),(1343,240),(1328,235),(1314,225),(1307,209)]],source='run_NE.png',figure_height=356,head_width=200,note='Forward/extended near sleeve only. Missing back-swing counterpart is explicitly reported.')
add('N','run',0,3,[1273,173],[1292,189],[1302,202],[[(1262,158),(1276,155),(1291,162),(1303,173),(1311,186),(1308,197),(1315,201),(1316,209),(1309,217),(1301,220),(1291,214),(1286,205),(1278,201),(1267,190),(1260,176)]],source='run_N.png',figure_height=345,head_width=180,note='Screen-right back swing, palm mostly edge-on.')
add('N','run',1,0,[295,177],[307,193],[309,204],[[(284,162),(294,161),(307,168),(317,182),(322,194),(319,204),(310,209),(299,207),(291,198),(285,184)]],source='run_N.png',figure_height=345,head_width=180,note='Screen-right forward swing: hand genuinely hidden, sleeve only.')

# A low-amplitude, continuous E trailing leg. Frame 1 avoids the hand that
# occludes the hip in frame 0. Parent may use one rigid leg or these overlapping
# thigh/shin/shoe source pieces. No missing pixels are synthesized.
E_FAR_LEG=[(443,310),(467,308),(484,320),(483,335),(473,346),(467,357),(464,374),(474,387),(479,398),(474,408),(464,412),(446,410),(424,402),(407,392),(398,380),(401,369),(411,362),(422,358),(428,345),(429,332),(435,320)]
for kind,pivot,clip in [('far_leg',[463,323],None),('far_thigh',[463,323],[390,303,490,354]),('far_shin',[451,350],None),('far_shoe',[438,375],[390,362,490,416])]:
 add('E','walk',0,1,pivot,[451,350],[438,375],[E_FAR_LEG],kind=kind,source='walk_E.png',figure_height=410,head_width=221,
  note='Continuous low-amplitude rear leg from side walk frame 1; upper root is naturally occluded under torso. Overlap thigh/shin/shoe by source bands, do not stretch anatomy.')
 SPECS[-1].update(hip=[463,323],knee=[451,350],ankle=[438,375],clip=clip,
  zeroAnchorOverride={'far_leg':[172,455],'far_thigh':[172,455],'far_shin':[160,525],'far_shoe':[158,575]}[kind])
 if kind=='far_shin':SPECS[-1]['polygons']=[[(437,338),(475,337),(473,352),(465,367),(458,377),(446,376),(432,370),(427,361),(432,349)]]

def build():
 metadata={'version':1,'coordinateSpace':'source-atlas-pixels','zeroAnchors':ZERO_ANCHORS,'parts':[],
  'policy':'Source RGB untouched. Alpha-only hand-traced polygon extraction. No mesh deformation, no invented hidden limb.',
  'anchorCalibration':'Zero anchors are manually measured sleeve roots/chest centers; parent renderer must check registration against zero image.'}
 checks=[]
 for spec in SPECS:
  source=BASE/spec['source']
  im=Image.open(source).convert('RGBA')
  allpts=[p for polygon in spec['polygons'] for p in polygon]
  x0=max(0,math.floor(min(p[0] for p in allpts))-3); y0=max(0,math.floor(min(p[1] for p in allpts))-3)
  x1=min(im.width,math.ceil(max(p[0] for p in allpts))+4);y1=min(im.height,math.ceil(max(p[1] for p in allpts))+4)
  mask=Image.new('L',((x1-x0)*4,(y1-y0)*4));dr=ImageDraw.Draw(mask)
  for polygon in spec['polygons']:dr.polygon([((x-x0)*4,(y-y0)*4) for x,y in polygon],fill=255)
  mask=mask.resize((x1-x0,y1-y0),Image.Resampling.LANCZOS)
  if spec.get('clip'):
   clip=Image.new('L',mask.size);dc=ImageDraw.Draw(clip);a,b,c,e=spec['clip'];dc.rectangle((a-x0,b-y0,c-x0,e-y0),fill=255)
   mask=Image.fromarray(np.minimum(np.array(mask),np.array(clip)))
  src=np.array(im.crop((x0,y0,x1,y1))); result=src.copy()
  result[:,:,3]=((src[:,:,3].astype(np.uint16)*np.array(mask).astype(np.uint16)+127)//255).astype(np.uint8)
  # Remove only orange strap pixels directly at the arm root. Straps belong to
  # canonical torso, not a moving sleeve. RGB is still copied, alpha alone changes.
  if spec['kind']=='near':
   yy,xx=np.indices(result.shape[:2]);px,py=spec['pivot'];rr=result[:,:,0].astype(float);gg=result[:,:,1].astype(float);bb=result[:,:,2].astype(float)
   root=((xx+x0-px)**2+(yy+y0-py)**2)<30**2
   orange=(rr>140)&(gg>45)&(gg<185)&(bb<90)&(rr>gg*1.5)&(gg>bb*2)
   result[:,:,3][root&orange]=0
  out=Image.fromarray(result);filename=spec['id']+'.png';out.save(OUT/filename)
  pivot=spec['pivot'];kind=spec['kind'];zeroKey='chest' if kind=='arms_book' else 'nearShoulder'
  item={k:v for k,v in spec.items() if k not in ['polygons','kind']}
  item.update(source='assets/hero-v7/'+spec['source'],file='assets/hero-v7/actions/'+filename,
   crop=[x0,y0,x1-x0,y1-y0],pivotLocal=[pivot[0]-x0,pivot[1]-y0],zeroAnchor=spec.get('zeroAnchorOverride',ZERO_ANCHORS[spec['view']][zeroKey]),
   visibility='visible',layer='front' if kind=='arms_book' and spec['view'] in ['S','SE','E'] else ('body-depth' if kind=='arms_book' else 'near'),
   attachmentType=kind,maskPolygons=spec['polygons'],zeroImageSize=list(Image.open(BASE/f"zero_{spec['view']}.png").size))
  if kind.startswith('far_'): item['layer']='far'
  metadata['parts'].append(item)
  checks.append({'id':spec['id'],'sourceRgbExact':bool(np.array_equal(src[:,:,:3],result[:,:,:3])),
   'visiblePixels':int((result[:,:,3]>40).sum()),'crop':item['crop'],'wholeCharacterExtracted':False})
 for view in ['E','NE']:
  for action in ['wave','reach','run']:
   metadata['parts'].append({'id':f'{view}_{action}_far_hidden','view':view,'action':action,'attachmentType':'far',
    'visibility':'hidden','file':None,'reason':'Far upper arm is occluded by torso at this camera angle; do not duplicate or invent a foreground arm.'})
 metadata['parts'].append({'id':'NE_run_back_missing','view':'NE','action':'run','attachmentType':'near',
  'visibility':'unavailable','file':None,'reason':'Run NE atlas offers only forward/tucked near elbows. Its two supplied sleeves are both forward-family poses, not a certified forward/back pair.'})
 (OUT/'metadata.json').write_text(json.dumps(metadata,ensure_ascii=False,indent=2),'utf-8')
 audit={'parts':checks,'allSourceRgbExact':all(x['sourceRgbExact'] for x in checks),'count':len(checks),
  'limitations':['Root seams are deliberately retained for overlap under canonical shoulder/torso; rigid registration must be checked by renderer.',
   'Back read groups are disjoint arm and book-edge islands; render at depth with canonical head/body occluding them.',
   'Generated source poses vary mildly in total scale; sourceFigureHeight and sourceHeadWidth are provided, never stretch one axis independently.']}
 (ROOT/'work/hero-v7/action-parts-audit.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2),'utf-8')
 columns=6;cw=240;ch=220;rows=math.ceil(len(SPECS)/columns)
 sheet=Image.new('RGB',(columns*cw,rows*ch),(235,241,237));d=ImageDraw.Draw(sheet)
 for i,spec in enumerate(SPECS):
  x=i%columns*cw;y=i//columns*ch
  for yy in range(y+28,y+ch-6,12):
   for xx in range(x+6,x+cw-6,12):
    if ((xx-x)//12+(yy-y)//12)%2==0:d.rectangle((xx,yy,xx+11,yy+11),fill=(218,228,223))
  im=Image.open(OUT/(spec['id']+'.png'));scale=min(1.6,(cw-30)/im.width,(ch-55)/im.height)
  resized=im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.LANCZOS)
  px=x+(cw-resized.width)//2;py=y+35+(ch-45-resized.height)//2;sheet.paste(resized,(px,py),resized)
  d.text((x+8,y+8),spec['id'],fill=(20,40,50))
  meta=metadata['parts'][i];ax=px+meta['pivotLocal'][0]*scale;ay=py+meta['pivotLocal'][1]*scale
  d.line((ax-5,ay,ax+5,ay),fill=(214,46,46),width=2);d.line((ax,ay-5,ax,ay+5),fill=(214,46,46),width=2)
 sheet.save(OUT/'contact-sheet.png')
 print(json.dumps({'parts':len(SPECS),'metadata':str(OUT/'metadata.json'),'allSourceRgbExact':audit['allSourceRgbExact']}))

if __name__=='__main__':build()
