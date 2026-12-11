"""Register V17 NPC walk cycles. Requires Pillow, NumPy and opencv-python-headless.

Coordinates are in the 256 x 384 source plates, measured before mirroring.
The neck marks register each neck to its own standing collar. The hair floor
protects low braids, ribbons and earrings that cross the horizontal chin line.
"""
import cv2
import argparse
import hashlib
import json
import re
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'assets/v17/chars'
RAW = ROOT / 'work/npc-walks-v17-raw'
TRACED_VIEWS = ('S', 'SE', 'E', 'N')
VIEWS = ('S', 'SE', 'E', 'NE', 'N')
PHASES = ('walk', 'down', 'pass', 'up')
STEP = re.compile(rf'({"|".join(VIEWS)})_({"|".join(PHASES)})([12])')
# One (neck x, chin/nape y) per standing, left-contact and right-contact plate.
MARKS = {
    'guyan': [
        ((131,170),(131,177),(131,176)), ((139,167),(140,177),(142,177)),
        ((139,168),(129,175),(132,175)), ((128,169),(132,181),(130,181))],
    'linche': [
        ((131,171),(144,184),(145,184)), ((153,169),(153,182),(159,182)),
        ((157,169),(146,182),(149,182)), ((129,173),(137,185),(133,185))],
    'xiaolan': [
        ((128,169),(137,180),(134,180)), ((149,167),(144,178),(154,181)),
        ((153,168),(149,183),(149,183)), ((128,173),(132,180),(127,180))],
    'xiaomai': [
        ((131,180),(133,191),(133,191)), ((146,180),(147,186),(155,189)),
        ((145,178),(144,189),(145,189)), ((128,175),(132,180),(131,180))],
    'ahe': [
        ((131,166),(139,167),(137,167)), ((147,165),(146,165),(151,166)),
        ((146,165),(146,174),(145,174)), ((129,166),(136,158),(131,158))],
    'suke': [
        ((129,166),(137,174),(136,173)), ((146,165),(145,173),(150,173)),
        ((154,165),(145,174),(147,173)), ((128,166),(132,154),(132,155))],
    'xuan': [
        ((132,168),(140,173),(140,173)), ((145,166),(143,171),(147,171)),
        ((144,166),(138,170),(142,170)), ((128,180),(138,172),(133,172))],
    'atuo': [
        ((129,174),(135,181),(135,181)), ((143,174),(140,183),(143,181)),
        ((140,173),(141,183),(141,181)), ((128,169),(131,157),(131,157))],
}
HERO_MARKS = {
    'S': ((128,216),(130,216),(129,216)), 'SE': ((143,217),(146,219),(145,219)),
    'E': ((153,217),(152,221),(152,221)), 'NE': ((148,216),(146,220),(146,220)),
    'N': ((128,209),(130,211),(129,211)),
}


def read(path):
    with Image.open(path) as im:
        if im.size != (256, 384):
            raise ValueError(f'Invalid plate dimensions: {path}')
        return im.convert('RGBA')


def read_raw(path, idle):
    with Image.open(path) as source:
        raw = source.convert('RGBA')
    if raw.size == idle.size:
        return raw
    # Place larger transparent exports on the registration canvas without
    # stretching them. The neck and planted foot are registered independently.
    bounds = raw.getchannel('A').getbbox()
    if not bounds:
        raise ValueError(f'Empty plate: {path}')
    cropped = raw.crop(bounds)
    left, top, right, bottom = idle.getchannel('A').getbbox()
    scale = min((bottom-top)/cropped.height, idle.width/cropped.width)
    resized = cropped.resize((round(cropped.width*scale), round(cropped.height*scale)), Image.Resampling.LANCZOS)
    plate = Image.new('RGBA', idle.size)
    x = max(0, min(idle.width-resized.width, (left+right-resized.width)//2))
    plate.paste(resized, (x, bottom-resized.height))
    return plate


def raw_inputs():
    hash_file = RAW / 'sha256.json'
    hashes = json.loads(hash_file.read_text()) if hash_file.exists() else {}
    for path in sorted(RAW.glob('*/*.png')):
        match = STEP.fullmatch(path.stem)
        if not match:
            continue
        name = path.relative_to(RAW)
        expected = hashes.get(name.as_posix())
        if expected and hashlib.sha256(path.read_bytes()).hexdigest() != expected:
            raise ValueError(f'Changed original: {name}')
        if not (ART / name.parent / (match[1] + '.png')).is_file():
            print(f'Skipping {name}: awaiting canonical {match[1]}.png')
            continue
        yield name, match[1], match[2], int(match[3])


def head(im, neck):
    y = neck[1]
    yy, xx = np.nonzero(np.asarray(im)[:y+1,:,3] >= 128)
    return int(xx.max()-xx.min()+1), int(y-yy.min()), int(yy.min())


WAIST = {
'guyan':[((130,232),(131,244),(130,244)),((147,233),(145,247),(149,241)),((149,235),(142,244),(140,240)),((128,229),(133,239),(128,238))],
'linche':[((131,231),(141,242),(139,242)),((152,235),(151,246),(155,243)),((155,237),(149,247),(151,244)),((129,234),(139,250),(130,247))],
'xiaolan':[((129,225),(137,235),(133,235)),((152,230),(149,249),(152,238)),((149,235),(144,246),(144,237)),((128,238),(133,248),(128,247))],
'xiaomai':[((131,241),(134,249),(133,248)),((149,244),(148,250),(151,251)),((148,244),(141,253),(142,250)),((128,247),(132,249),(131,247))],
'ahe':[((132,232),(141,231),(139,229)),((145,231),(145,233),(148,229)),((139,238),(135,243),(133,240)),((130,227),(135,219),(130,213))],
'suke':[((129,251),(138,251),(136,248)),((145,250),(143,250),(148,248)),((143,249),(141,254),(143,249)),((128,252),(134,225),(130,225))],
'xuan':[((131,229),(139,225),(138,225)),((149,234),(148,229),(151,229)),((148,236),(145,232),(145,231)),((127,228),(133,215),(131,215))],
'atuo':[((129,245),(135,251),(134,250)),((140,250),(143,255),(140,250)),((133,251),(139,257),(137,252)),((129,267),(135,248),(131,247))],
}
# Curves on the scanned plates, in native pixels. The three entries are
# independently traced; in particular an occluded braid can change sides.
# They seed an edge-aware matte in a narrow collar band.
CONTOURS = {
 'linche': [
  [[(86,184),(97,178),(106,164),(129,171),(154,164),(165,181),(172,181)],
   [(65,216),(88,213),(101,193),(118,183),(130,180),(148,184),(164,180),(180,194),(192,184)],
   [(69,216),(89,212),(104,193),(119,181),(144,184),(165,179),(181,195),(194,183)]],
  [[(82,204),(103,202),(111,185),(120,168),(146,167),(160,170),(179,172),(194,181)],
   [(63,216),(98,217),(110,200),(118,179),(137,176),(149,185),(169,184),(188,181),(195,191)],
   [(75,216),(96,217),(110,205),(124,190),(128,178),(143,176),(160,184),(178,184),(191,182),(200,191)]],
  [[(75,205),(105,204),(110,183),(123,168),(144,164),(157,169),(196,171)],
   [(55,220),(78,220),(96,204),(111,180),(128,177),(147,182),(181,183)],
   [(60,220),(80,219),(99,205),(115,180),(130,177),(150,183),(184,183)]],
  [[(85,182),(94,180),(106,171),(118,170),(124,179),(118,195),(126,206),(144,205),(153,190),(163,178),(175,178)],
   [(73,193),(94,195),(112,184),(126,179),(135,188),(128,207),(136,219),(155,218),(168,202),(178,187),(187,185)],
   [(74,193),(89,193),(106,183),(120,179),(131,188),(120,206),(129,219),(149,218),(160,203),(170,189),(182,185)]]],
 'ahe': [
  [[(72,188),(91,182),(104,170),(119,163),(133,166),(147,162),(153,185),(157,218),(166,229),(179,222),(183,207)],
   [(72,190),(89,187),(108,175),(124,164),(141,167),(151,163),(163,185),(172,218),(184,228),(196,220),(200,203)],
   [(74,190),(93,186),(112,174),(124,164),(138,167),(152,164),(165,192),(175,196),(184,198),(198,202)]],
  [[(71,189),(98,185),(105,169),(119,167),(134,163),(153,165),(164,171),(171,199),(177,229),(190,225),(199,209)],
   [(75,191),(91,187),(105,173),(122,166),(141,165),(150,167),(159,171),(165,205),(173,229),(184,224),(192,207)],
   [(77,191),(93,188),(106,174),(125,167),(144,166),(154,168),(163,171),(170,194),(178,196),(191,199)]],
  [[(66,237),(88,237),(99,216),(102,194),(111,176),(125,165),(136,162),(152,169),(183,166)],
   [(26,256),(51,257),(70,227),(72,209),(88,193),(96,180),(114,173),(128,169),(146,180),(179,175)],
   [(30,253),(54,253),(73,225),(74,210),(88,194),(94,181),(115,173),(129,170),(149,182),(179,175)]],
  [[(59,235),(83,233),(95,211),(107,191),(116,171),(130,166),(155,165),(166,167),(179,189),(190,188)],
   [(59,225),(76,222),(89,204),(104,184),(111,168),(134,158),(155,160),(167,157),(180,180),(188,178)],
   [(59,216),(79,214),(93,195),(106,176),(113,164),(132,158),(151,160),(162,158),(175,179),(185,177)]]],
}


# Rows beneath the jaw at which neck paint or an uninterrupted lock crosses
# from standing to contact. Order matches TRACED_VIEWS; coordinates precede mirroring.
COLLAR_DEPTH = {
    'guyan': (3, 3, 3, 3), 'linche': (3, 3, 3, 8),
    'xiaolan': (6, 6, 5, 4), 'xiaomai': (3, 3, 3, 4),
    'ahe': (8, 8, 3, 3), 'suke': (2, 2, 3, 4),
    'xuan': (4, 4, 4, 4), 'atuo': (2, 3, 3, 4),
}
X = np.arange(256)
Y = np.arange(384)
YY, XX = np.indices((384, 256))


def registered_axes(idle, raw, marks, phase, waist, overlap=0):
    (nx, ny), (rx, ry) = marks[0], marks[phase]
    iw, ih, _ = head(idle, marks[0])
    rw, rh, _ = head(raw, marks[phase])
    scale = np.clip((iw/rw + ih/rh)/2, .76, 1.12)
    collar = ny - overlap
    # Preserve the size of the jacket and the boot; distribute the difference
    # in collar-to-sole length through the trouser leg.
    target_sole, source_sole = sole(idle), sole(raw)
    ankle = min(317, source_sole - max(1, round((source_sole-waist)*.20)))
    belt = collar + (waist - ry)*scale
    xs = rx + (X - nx)/scale
    ys = np.interp(Y, [collar, belt, target_sole-(source_sole-ankle)*scale, target_sole],
                   [ry, waist, ankle, source_sole])
    ys[:collar] = ry + (Y[:collar] - collar)/scale
    ys[target_sole+1:] = source_sole + (Y[target_sole+1:] - target_sole)/scale
    return xs, ys


def collar_correspondence(upper, lower, base):
    # Monotone colour registration along the collar. Ordering prevents a
    # shoulder crossing the neck when hair or an arm obscures one endpoint.
    delta = np.abs(upper[:, None] - lower[None, :]).mean(axis=(2, 3))
    cost = delta + .03*(X[None, :] - base[:, None])**2
    score = np.full((257, 257), 1e8)
    score[0, 0] = 0
    parent = np.zeros((256, 256), np.int8)
    for diagonal in range(511):
        i = np.arange(max(0, diagonal-255), min(255, diagonal)+1)
        j = diagonal-i
        choices = np.stack([score[i,j], score[i,j+1]+7, score[i+1,j]+7])
        step = choices.argmin(axis=0)
        score[i+1,j+1] = cost[i,j] + choices[step, np.arange(len(step))]
        parent[i,j] = step
    i = j = 255
    ref, src = [], []
    while i >= 0 and j >= 0:
        ref.append(i)
        src.append(j)
        step = parent[i,j]
        i -= step != 2
        j -= step != 1
    match = np.bincount(ref, weights=src)/np.bincount(ref)
    shift = cv2.GaussianBlur((match-base)[None,:], (0,0), 2.4).ravel()
    return base + np.clip(shift, -12, 12)


def cross_collar(idle, raw, marks, phase, waist, depth):
    xs, ys = registered_axes(idle, raw, marks, phase, waist)
    upper, lower = (np.asarray(im.convert('RGBa')) for im in (idle, raw))
    dest = marks[0][1]+depth
    source = marks[phase][1]+depth
    rows = np.array([-3,-1,0,1,3,6])
    def strip(pixels, y):
        return pixels[y+rows].transpose(1,0,2).astype(float)
    match = collar_correspondence(strip(upper,dest), strip(lower,source), xs)
    offset = YY-dest
    blend = np.clip(offset/40, 0, 1)
    blend = blend*blend*(3-2*blend)
    mapx = xs + (match-xs)*(1-blend)
    mapy = ys[:,None] + (source-ys[dest])*(1-blend)
    body = cv2.remap(lower, mapx.astype('float32'), mapy.astype('float32'), cv2.INTER_CUBIC)
    weight = np.clip((offset+1)/4,0,1)[:,:,None]
    mixed = np.rint(upper*(1-weight) + body*weight).astype('uint8')
    result = np.array(Image.fromarray(mixed,'RGBa').convert('RGBA'))
    result[:dest] = np.asarray(idle)[:dest]
    return Image.fromarray(result)


def outline(actor, vi, phase):
    if actor != 'xuan':
        return sorted(CONTOURS[actor][vi][phase])
    x, y = MARKS[actor][vi][phase]
    if vi == 3:
        return [(x-48,y-7),(x-22,y-5),(x,y),(x+20,y-4),(x+50,y-7)]
    ear = ([95,96,97], [116,112,115], [136,127,129])[vi][phase]
    points = [(ear-15,y+6),(ear-6,y+10),(ear-3,y+17),(ear+4,y+17),
              (ear+7,y+3),(x,y),(x+28,y+1)]
    if vi == 0:
        points.extend([(165,y+9),(174,y+11)])
    return sorted(points)


def hair_matte(im, points):
    curve = np.interp(X, *zip(*points))
    pixels = np.asarray(im)
    mask = np.where(YY<curve,cv2.GC_PR_FGD,cv2.GC_PR_BGD).astype('uint8')
    mask[YY<curve-7] = cv2.GC_FGD
    mask[(YY>curve+7) | (pixels[:,:,3]==0)] = cv2.GC_BGD
    cv2.setRNGSeed(17)
    cv2.grabCut(pixels[:,:,:3].copy(), mask, None, None, None, 4, cv2.GC_INIT_WITH_MASK)
    return (mask & 1).astype('uint8')


def overlap_hair(actor, vi, phase, idle, raw, marks, waist, raw_outline=None):
    nx, ny = marks[0]
    # Remove the complete original head in source coordinates, including fine
    # disconnected outline fragments. The swinging arms stay on this layer.
    body = np.array(raw)
    raw_mask = hair_matte(raw, raw_outline or outline(actor, vi, phase))
    body[cv2.dilate(raw_mask, np.ones((5,5),np.uint8)) != 0] = 0
    _, labels, stats, _ = cv2.connectedComponentsWithStats((body[:,:,3]>16).astype('uint8'))
    main_body = (labels == 1+stats[1:,4].argmax()).astype('uint8')
    body[cv2.dilate(main_body,np.ones((3,3),np.uint8)) == 0] = 0
    xs, ys = registered_axes(idle, raw, marks, phase, waist, overlap=2)
    mapx, mapy = np.meshgrid(xs.astype('float32'),ys.astype('float32'))
    sampled = cv2.remap(np.asarray(Image.fromarray(body).convert('RGBa')), mapx, mapy, cv2.INTER_CUBIC)
    lower = Image.fromarray(sampled,'RGBa').convert('RGBA')

    points = outline(actor, vi, 0)
    floor = np.interp(X,*zip(*points)) if actor != 'xuan' else ny
    mask = hair_matte(idle, points)
    keep = (YY <= np.maximum(ny+1, floor+2)) | (cv2.dilate(mask,np.ones((5,5),np.uint8)) != 0)
    if actor == 'linche' and vi in (1,2):
        # The clear space between the ponytail and the shoulder must not
        # carry a slice of the standing epaulette into the swinging sleeve.
        neck_edge = [(94,205),(101,198),(106,191),(111,180),(115,166),
                     (122,166),(134,166),(147,171),(178,172),(200,183)]
        if vi == 2:
            neck_edge = [(88,209),(102,199),(110,186),(116,166),(135,166),
                         (149,169),(171,171),(184,174)]
        keep = YY <= np.interp(X,*zip(*neck_edge))
    upper = np.array(idle)
    upper[~keep] = 0
    backing = np.array(idle)
    backing[~((abs(XX-nx)<22) & (YY<ny+14) & ~keep)] = 0
    result = Image.fromarray(backing)
    result.alpha_composite(lower)
    result.alpha_composite(Image.fromarray(upper))
    return result


def key_fringe(pixels):
    red, green, blue, alpha = pixels.astype(int).transpose(2,0,1)
    # Only the exterior can contain the peeled background. An interior iris
    # or neon accessory may legitimately be green and partly translucent.
    exterior = (alpha<8).astype('uint8')
    cv2.floodFill(exterior,None,(0,0),2)
    edge = cv2.dilate((exterior==2).astype('uint8'),np.ones((5,5),np.uint8)) != 0
    green_key = (green>red+65) & (green>blue+65)
    magenta_key = (red>green+90) & (blue>green+90)
    return (alpha>0) & edge & (green_key | magenta_key)


def despill(im):
    pixels = np.array(im)
    fringe = key_fringe(pixels)
    if fringe.any():
        # Change the fringe colour without eroding a single coverage pixel.
        # The nearest opaque non-key colour follows the local hair/coat ink.
        red, green, blue = pixels[:,:,:3].astype(int).transpose(2,0,1)
        green_key = (green>red+65) & (green>blue+65)
        pink_key = (red>green+90) & (blue>green+90)
        clean = (pixels[:,:,3]>180) & ~green_key & ~pink_key
        _, labels = cv2.distanceTransformWithLabels((~clean).astype('uint8'),
                            cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
        pixels[fringe,:3] = pixels[clean,:3][labels[fringe]-1]
    return Image.fromarray(pixels)


def uses_hair_matte(actor, vi):
    return (actor == 'linche' and vi < 3) or (actor == 'ahe' and vi >= 2) or actor == 'xuan'


def normalize(actor, vi, phase, idle, raw):
    marks = MARKS[actor][vi]
    waist = WAIST[actor][vi][phase][1]
    # The forward braid stays behind the raised fist on the second contact.
    # Crossing it at its root retains the original hand/hair occlusion.
    if uses_hair_matte(actor, vi):
        result = overlap_hair(actor, vi, phase, idle, raw, marks, waist)
    else:
        result = cross_collar(idle, raw, marks, phase, waist, COLLAR_DEPTH[actor][vi])
    return despill(result)


def sole(im):
    return int(np.nonzero(np.asarray(im)[:,:,3]>=128)[0].max())


def standing_neck(actor, view, idle, reference_face):
    if actor in MARKS and view in TRACED_VIEWS:
        return MARKS[actor][TRACED_VIEWS.index(view)][0]
    # Locate the nape of a new plate from its silhouette. A known rear view
    # gives a character-specific crown-to-nape proportion for the NE painting.
    alpha = np.asarray(idle)[:, :, 3] >= 128
    rows = np.flatnonzero(alpha.any(axis=1))
    fraction = .40
    if view == 'NE' and actor in MARKS and (ART/actor/'N.png').is_file():
        rear = read(ART/actor/'N.png')
        _, height, crown = head(rear, MARKS[actor][TRACED_VIEWS.index('N')][0])
        fraction = height / (sole(rear) - crown)
    expected = round(rows[0] + fraction * (rows[-1] - rows[0]))
    if reference_face:
        mouth = reference_face['mouth']
        expected = max(expected, mouth['y'] + mouth['h'] + 7)
    band = np.arange(expected - 5, expected + 9)
    if reference_face:
        band = band[band > mouth['y'] + mouth['h'] + 3]
    y = int(band[np.argmin(alpha[band].sum(axis=1) + .8 * abs(band - expected))])
    return int(np.median(np.flatnonzero(alpha[y]))), y


def match_head(idle, raw, neck):
    # Register the full hair/face template, including alpha so transparent
    # export colours don't move the match. Test several painted head sizes.
    upper = np.asarray(idle.convert('RGBa'))[:neck[1]+1]
    ys, xs = np.nonzero(upper[:, :, 3] >= 128)
    left, top = int(xs.min()), int(ys.min())
    template = upper[top:, left:xs.max()+1]
    source = np.asarray(raw.convert('RGBa'))[:int(raw.height * .75)]
    best_score = -np.inf
    for scale in np.arange(.70, 1.51, .025):
        patch = cv2.resize(template, None, fx=scale, fy=scale, interpolation=cv2.INTER_LINEAR)
        if patch.shape[0] > source.shape[0] or patch.shape[1] > source.shape[1]:
            continue
        scores = cv2.matchTemplate(source, patch, cv2.TM_CCOEFF_NORMED)
        _, score, _, (x, y) = cv2.minMaxLoc(scores)
        if score > best_score:
            best_score = score
            best_scale = scale
            best_neck = (round(x + (neck[0]-left)*scale), round(y + (neck[1]-top)*scale))
    return best_neck, best_scale


def lock_sole(im, target, neck_y):
    # A resampled antialiased toe can cross 50% coverage one row later.
    # Translate the complete boot by that residual and absorb it in the shin.
    shift = sole(im) - target
    if not shift:
        return im
    knee = (neck_y + target) // 2
    boot = target - (target - knee) // 3
    result = Image.new('RGBA', im.size)
    result.paste(im.crop((0, 0, im.width, knee)))
    shin = im.crop((0, knee, im.width, boot + shift))
    result.paste(shin.resize((im.width, boot-knee), Image.Resampling.BICUBIC), (0, knee))
    result.paste(im.crop((0, boot + shift, im.width, im.height)), (0, boot))
    return result


def register_new_pose(actor, view, idle, raw, neck):
    # Already aligned exports can keep every painted hair/shoulder overlap.
    y = neck[1] + 1
    if np.array_equal(np.asarray(idle)[:y], np.asarray(raw)[:y]) and sole(idle) == sole(raw):
        return despill(raw)
    raw_neck, scale = match_head(idle, raw, neck)
    marks = (neck, raw_neck)
    waist = round(raw_neck[1] + (sole(raw) - raw_neck[1]) * .35)
    vi = TRACED_VIEWS.index(view) if view in TRACED_VIEWS else None
    if actor in MARKS and vi is not None and uses_hair_matte(actor, vi):
        source_outline = [(round(raw_neck[0] + (x-neck[0])*scale),
                           round(raw_neck[1] + (y-neck[1])*scale))
                          for x,y in outline(actor, vi, 0)]
        im = overlap_hair(actor, vi, 1, idle, raw, marks, waist, source_outline)
    else:
        im = cross_collar(idle, raw, marks, 1, waist, 3)
    return despill(lock_sole(im, sole(idle), neck[1]))


def connected_collar(im, neck):
    alpha = np.asarray(im)[:,:,3]
    _, labels, stats, _ = cv2.connectedComponentsWithStats((alpha>=128).astype('uint8'))
    body = labels == 1+stats[1:,4].argmax()
    x, y = neck
    return body[y-10:y+12,x-5:x+5].any(axis=1).all() and body[sole(im)].any()


def fill_key_holes(im, neck):
    # A dark translucent outline is paint. Repair only small enclosed gaps
    # with a transparent core and leave the canonical head and exterior alone.
    pixels = np.array(im)
    alpha = pixels[:, :, 3]
    _, labels, stats, _ = cv2.connectedComponentsWithStats((alpha < 128).astype('uint8'))
    x, y, w, h, area = stats.T
    small = ((x > 0) & (y > neck[1]) & (x+w < im.width) & (y+h < im.height)
             & (area <= 32) & (np.minimum(w,h) <= 3) & (np.maximum(w,h) <= 16))
    holes = small[labels] & np.isin(labels, np.unique(labels[alpha < 8]))
    if not holes.any():
        return im
    # Extend adjacent opaque ink into the slit without blending in key RGB.
    ink = alpha >= 192
    _, nearest = cv2.distanceTransformWithLabels((~ink).astype('uint8'), cv2.DIST_L2, 5,
                                                 labelType=cv2.DIST_LABEL_PIXEL)
    pixels[holes] = pixels[ink][nearest[holes]-1]
    return Image.fromarray(pixels)


def landmark_shift(idle, contact, reference_face):
    # An independent local pixel-template measurement on each visible eye.
    def gray(im):
        return cv2.cvtColor(np.asarray(im),cv2.COLOR_RGBA2GRAY)
    base, step = gray(idle), gray(contact)
    shifts = []
    for eye in reference_face['eyes']:
        x,y,w,h = (eye[k] for k in ('x','y','w','h'))
        template = base[y:y+h,x:x+w]
        window = step[y-16:y+h+16,x-16:x+w+16]
        corr = cv2.matchTemplate(window,template,cv2.TM_CCOEFF_NORMED)
        _, _, _, (_, dy) = cv2.minMaxLoc(corr)
        shifts.append(dy-16)
    return shifts


def errors(idle, im, idle_neck, neck, face):
    iw, ih, top = head(idle, idle_neck)
    w, h, crown = head(im, neck)
    feet = sole(im) - sole(idle)
    shifts = landmark_shift(idle, im, face) if face else [crown - top]
    return abs(w / iw - 1), abs(h / ih - 1), max(abs(dy - feet) for dy in shifts)


def audit_hero(manifest):
    rows = []
    for view, marks in HERO_MARKS.items():
        idle = read(ART/'hero'/(view + '.png'))
        face = manifest['hero']['faces'].get(view)
        for phase in (1, 2):
            pose = f'{view}_walk{phase}'
            im = read(ART/'hero'/(pose + '.png'))
            w, h, jump = errors(idle, im, marks[0], marks[phase], face)
            if max(w,h) > .03 or jump > 3:
                raise ValueError(f'hero/{pose}: width {w:.3%}, height {h:.3%}, vertical jump {jump}')
            rows.append((w,h,jump))
    return rows


def proof_sheet(path, plates):
    # Each row shows one available view, with the standing plate for comparison.
    kinds = [''] + [f'_{phase}{side}' for side in (1, 2) for phase in PHASES]
    width, height = 256, 410
    sheet = Image.new('RGB', (len(kinds)*width, max(1,len(plates))*height), '#293749')
    draw = ImageDraw.Draw(sheet)
    for i, ((actor,view), neck) in enumerate(plates.items()):
        idle = read(ART/actor/(view + '.png'))
        _, _, crown = head(idle, neck)
        for j, suffix in enumerate(kinds):
            pose = view + suffix
            file = ART/actor/(pose + '.png')
            if not file.exists():
                continue
            im = read(file)
            x, y = j*width, i*height
            draw.text((x+6,y+5), actor+' / '+pose, fill='white', font_size=14)
            sheet.paste(im, (x,y+25), im)
            for level,color in [(crown,'#8ce0ee'),(neck[1],'#efc98b'),(sole(idle),'#90d7ad')]:
                for start in range(0,width,10):
                    draw.line((x+start,y+25+level,x+start+3,y+25+level),fill=color)
    path.parent.mkdir(parents=True,exist_ok=True)
    sheet.save(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true',help='Compare the installed plates against a fresh rebuild')
    parser.add_argument('--sheet',type=Path,help='Write the full native-resolution alignment sheet')
    args = parser.parse_args()
    manifest = json.loads((ART/'manifest.json').read_text())
    results = {'original NPC': [], 'normalized NPC': [], 'hero': audit_hero(manifest)}
    plates, updates = {}, {}
    for name, view, kind, phase in raw_inputs():
        actor = name.parent.name
        if actor == 'hero':
            continue
        idle = read(ART/actor/(view + '.png'))
        raw = read_raw(RAW/name, idle)
        face = manifest.get(actor, {}).get('faces', {}).get(view)
        neck = standing_neck(actor, view, idle, face)
        if actor in MARKS and view in TRACED_VIEWS and kind == 'walk':
            vi = TRACED_VIEWS.index(view)
            im = normalize(actor, vi, phase, idle, raw)
            raw_neck = MARKS[actor][vi][phase]
            results['original NPC'].append(errors(idle, raw, neck, raw_neck, face))
        else:
            im = register_new_pose(actor, view, idle, raw, neck)
        im = fill_key_holes(im, neck)
        w, h, jump = errors(idle, im, neck, neck, face)
        if w or h or jump or sole(im) != sole(idle):
            raise ValueError(f'{name}: width {w:.3%}, height {h:.3%}, vertical jump {jump}, sole {sole(im)-sole(idle):+d}')
        if not connected_collar(im, neck) or key_fringe(np.asarray(im)).any():
            raise ValueError(f'{name}: disconnected collar/sole or residual key fringe')
        results['normalized NPC'].append((w, h, jump))
        plates[actor,view] = neck
        if not (ART/name).exists() or not np.array_equal(im, read(ART/name)):
            if args.check:
                raise ValueError(f'Outdated plate: {name}')
            updates[ART/name] = im
    # Validate the whole batch before replacing any installed frame.
    for path, im in updates.items():
        im.save(path)
    for group, rows in results.items():
        w,h,jump = np.max(rows,axis=0) if rows else (0,0,0)
        print(f'{group}: {len(rows)} frames, max width {w:.4%}, height {h:.4%}, vertical jump {jump:g} px')
    if args.sheet:
        proof_sheet(args.sheet, plates)


if __name__ == '__main__':
    main()
