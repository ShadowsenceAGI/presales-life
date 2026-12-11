"""Rebuild the eight-way filmstrip from the real 75 px browser renderer."""
import base64
import io
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

from PIL import Image
from playwright.sync_api import Error as PlaywrightError, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'assets' / 'hero-lab-atlas'
ACTIONS = ('walk', 'run', 'wave', 'reach')
TILE = {'width': 92, 'height': 96, 'rootX': 46, 'rootY': 84, 'framesPerSheet': 24}


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def main():
    OUTPUT.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=OUTPUT) as staging, ThreadingHTTPServer(
        ('127.0.0.1', 0), partial(QuietHandler, directory=str(ROOT))
    ) as server, sync_playwright() as pw:
        output = Path(staging)
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            try:
                browser = pw.chromium.launch(channel='chrome', headless=True)
            except PlaywrightError:
                browser = pw.chromium.launch(channel='msedge', headless=True)
            page = browser.new_page(reduced_motion='reduce')
            page.goto(f'http://127.0.0.1:{server.server_port}/hero-lab.html')
            page.wait_for_selector('body[data-ready=true]', timeout=120000)
            fingerprint = page.evaluate('HeroRig.renderFingerprint')
            if not fingerprint:
                raise RuntimeError('Missing renderer fingerprint. Build hero V15 first.')
            meta = dict(fingerprint=fingerprint, **TILE, actions={})
            for action in ACTIONS:
                clip = page.evaluate("""action => {
                    const period = HeroRig.actionPeriod(action);
                    return {period,frames:Math.ceil(period*60-1e-7)};
                }""", action)
                meta['actions'][action] = clip
                for start in range(0, clip['frames'], TILE['framesPerSheet']):
                    remaining = min(TILE['framesPerSheet'], clip['frames']-start)
                    data = page.evaluate("""({action,start,remaining,width,height,rootX,rootY}) => {
                        const canvas = document.createElement('canvas'), dirs=HeroLabPreview.directions;
                        canvas.width=width * dirs.length;
                        canvas.height=height*remaining;
                        const ctx=canvas.getContext('2d');
                        for(let i=0;i<remaining;i++) {
                            for(let j=0;j<dirs.length;j++) {
                                HeroLabPreview.drawSample(ctx,j*width+rootX,i*height+rootY,
                                    75,dirs[j],false,(start+i)/60,action);
                            }
                        }
                        return canvas.toDataURL('image/png').split(',')[1];
                    }""", dict(action=action, start=start, remaining=remaining, **TILE))
                    with Image.open(io.BytesIO(base64.b64decode(data))) as image:
                        for row in range(remaining):
                            for col in range(8):
                                left, top = col*TILE['width'], row*TILE['height']
                                mask = image.crop((left, top, left+TILE['width'], top+TILE['height'])).getchannel('A')
                                bounds = mask.getbbox()
                                if not bounds or min(bounds[:2]) <= 0 or bounds[2] >= TILE['width'] or bounds[3] >= TILE['height']:
                                    raise ValueError(f'Clipped frame {action} {start+row} direction {col}: {bounds}')
                        image.save(output / f"{action}-{start//TILE['framesPerSheet']}.webp",
                                   format='WEBP', lossless=True, method=3, exact=True)
                print(f"{action}: {clip['frames']} x 8 directions", flush=True)
            browser.close()
        finally:
            server.shutdown()
            thread.join()
        (output/'atlas.js').write_text(
            'window.HERO_LAB_ATLAS = ' + json.dumps(meta,separators=(',',':')) + ';\n',
            encoding='utf-8'
        )
        # Write the index after every sheet is safely encoded.
        for asset in output.glob('*.webp'):
            asset.replace(OUTPUT / asset.name)
        (output/'atlas.js').replace(OUTPUT/'atlas.js')
        print('Verified', fingerprint, flush=True)


if __name__ == '__main__':
    main()
