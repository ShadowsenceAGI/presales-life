"""Exercise an extracted Xingxun Life Street package with an isolated Chrome profile."""

import argparse
import collections
import contextlib
import functools
import hashlib
import ipaddress
import json
import os
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import time
from urllib.parse import quote, unquote, urljoin, urlsplit
from urllib.request import build_opener, ProxyHandler

from playwright.sync_api import sync_playwright


PAGES = {
    'index.html': '#loading.done',
    'life.html': '#life-loading[hidden]',
    'hero-lab.html': '#hero-stage[data-ready=true]',
    'npc-lab.html': '#npc-stage[data-ready=true]',
    'cast-b-lab.html': 'body[data-ready=true]',
    'character-lab.html': '#lab-stage[data-ready=true]',
    '步态校准.html': '#after[data-motion]',
}
HERE = Path(__file__).resolve().parent


def require(condition, message):
    if not condition:
        raise AssertionError(message)


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


@contextlib.contextmanager
def source_url(target):
    if urlsplit(target).scheme in ('http', 'https'):
        parsed = urlsplit(target)
        host = parsed.hostname
        require(host == 'localhost' or ipaddress.ip_address(host).is_loopback, 'URL must be loopback')
        require(not parsed.username and not parsed.password, 'Use the package URL without credentials')
        base = target.rstrip('/') + '/'
        if parsed.path.lower().endswith('.html'):
            base = urljoin(target, '.')
        yield base
        return
    root = Path(target).resolve(strict=True)
    require((root / 'index.html').is_file(), 'Point to the extracted project root')
    with ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(QuietHandler, directory=str(root))) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{server.server_address[1]}/'
        finally:
            server.shutdown()
            thread.join()


def origin(url):
    p = urlsplit(url)
    return p.scheme, p.hostname, p.port or (443 if p.scheme == 'https' else 80)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def check_served_tree(base, root):
    direct = build_opener(ProxyHandler({}))
    files = list(PAGES) + ['assets/manifest.js', 'source/rig.js', 'assets/hero-lab-atlas/atlas.js']
    hashes = {}
    for file in files:
        with direct.open(urljoin(base, quote(file)), timeout=20) as response:
            require(origin(response.url) == origin(base), 'Unexpected server redirection')
            served = digest(response.read())
        if root:
            require(served == digest((root / file).read_bytes()), f'Server differs from extracted {file}')
        hashes[file] = served
    return hashes


def work_street(page, out):
    rooms = page.locator('.map-room')
    require(rooms.count() == 6, 'Expected six buildings')
    page.screenshot(path=out / '01-星讯未来街.jpg', quality=87)
    rooms.first.click()
    stations = page.locator('#station-list [data-station]')
    require(stations.count() == 7, 'First building should have seven workstations')
    station = stations.nth(1)
    station_id = station.get_attribute('data-station')
    station.click()
    page.wait_for_function("""id => {const s=window.IndoorPreview.state;
         return !s.map && s.station===id && s.interaction.phase==='ready'}""", arg=station_id, timeout=90000)
    status = page.locator('#route-status').inner_text()
    require('互动完成' in status, status)
    page.screenshot(path=out / '02-室内工位.jpg', quality=87)
    return {'buildings': 6, 'firstRoomStations': stations.count(), 'station': station_id, 'result': status}


def life_street(page, _out):
    coins = page.locator('#coin-count')
    old_count = int(page.locator('#bag-count').inner_text())
    require(coins.inner_text() == '160', 'Clean profile initial balance differs')
    page.locator('[data-act="go"][data-id="gacha"]').click()
    page.wait_for_function("document.querySelector('#life-stage').dataset.phase==='ready'", timeout=90000)
    minimize = page.locator('.scene-dialogue__minimize')
    if minimize.is_visible():
        minimize.click()
    page.locator('[data-act="gacha"]').click()
    page.wait_for_function("""old=>document.querySelector('#coin-count').textContent==='140'
        && +document.querySelector('#bag-count').textContent===old+1""", arg=old_count)
    page.reload(wait_until='domcontentloaded')
    page.locator(PAGES['life.html']).wait_for(state='attached')
    require(coins.inner_text() == '140' and int(page.locator('#bag-count').inner_text()) == old_count+1,
            'Local save did not survive a reload')
    return {'initialCoins':160,'coinsAfterGachaAndReload':140,'bagQuantityChange':1,'saveReloaded':True}


def hero_lab(page, out):
    require(page.evaluate('HeroRig.version.startsWith("16.") && HeroRig.renderFingerprint === HERO_LAB_ATLAS.fingerprint'),
            'Action lab is not using the V16 rig and its matching atlas')
    actions = page.locator('#action-choices button')
    directions = page.locator('#direction-choices button')
    require(actions.count() == 7 and directions.count() == 8, 'Action or direction controls missing')
    for i in range(actions.count()):
        button = actions.nth(i)
        key = button.get_attribute('data-action')
        button.click()
        page.wait_for_function('k=>JSON.parse(document.body.dataset.state).action===k', arg=key)
    for i in range(directions.count()):
        button = directions.nth(i)
        key = button.get_attribute('data-direction')
        button.click()
        page.wait_for_function('d=>JSON.parse(document.body.dataset.state).direction===d', arg=key)
    page.locator('#action-choices [data-action="carry"]').click()
    page.locator('#direction-choices [data-direction="SE"]').click()
    page.locator('#step-button').click()
    page.screenshot(path=out / '03-主角动作台.jpg', quality=87)
    return page.evaluate("""() => ({actions:7,directions:8,version:HeroRig.version,
        fingerprint:HeroRig.renderFingerprint,action:JSON.parse(document.body.dataset.state).action,
        direction:JSON.parse(document.body.dataset.state).direction})""")


def character_lab(page, _out):
    # The gallery has lazy images and an optional video below its first screen.
    # Check actual media sources as well as the interactive stage.
    files = page.locator('img[src],video[src],video source[src]').evaluate_all(
        "els=>els.map(e=>e.src).filter(s=>s && new URL(s).protocol!=='data:')")
    for url in set(files):
        resp = page.request.head(url, fail_on_status_code=True, timeout=12000, max_redirects=0)
        require(resp.ok, 'Optional gallery resource unavailable')
        resp.dispose()
    return {'castChoices':page.locator('#cast-choices button').count(),'linkedGalleryMedia':len(set(files))}


def locomotion_lab(page, _out):
    page.locator('[data-dir="NW"]').click()
    page.locator('[data-gait="walk"]').click()
    page.wait_for_function("document.querySelector('#new-metrics').textContent.includes('走路')")
    return {'heading':'NW','gait':'walk','meters':page.locator('#new-metrics').inner_text()}


CHECKS = {'index.html':work_street,'life.html':life_street,'hero-lab.html':hero_lab,
          'character-lab.html':character_lab,'步态校准.html':locomotion_lab}


def run(base, args, report):
    root = Path(args.expected_root).resolve(strict=True) if args.expected_root else None
    report['serverMatchesSHA256'] = check_served_tree(base,root)
    allowed = origin(base)
    seen, per_page = set(), collections.Counter()
    current = ['']
    def block_outside(route):
        req = route.request
        if urlsplit(req.url).scheme in ('data','blob','about'):
            route.continue_()
        elif origin(req.url) != allowed:
            report['blockedOutsideOrigin'].append(req.url)
            route.abort()
        else:
            seen.add(unquote(urlsplit(req.url).path))
            per_page[current[0]] += 1
            route.continue_()
    def strict_ws(ws):
        report['blockedOutsideOrigin'].append(ws.url)
        ws.close(code=1000,reason='Offline game audit')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.browser,headless=True,
            args=['--disable-background-networking','--disable-background-timer-throttling','--no-proxy-server',
                  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'])
        report['browser'] = browser.version
        ctx = browser.new_context(viewport={'width':1440,'height':900},locale='zh-CN',
                                  service_workers='block',reduced_motion='no-preference')
        ctx.route('**/*', block_outside)
        ctx.route_web_socket('**/*',strict_ws)
        for name, ready in PAGES.items():
            current[0] = name
            start = time.monotonic()
            page = ctx.new_page()
            page.set_default_timeout(80000)
            closing = [False]
            def failed(req):
                failure = req.failure or ''
                if 'ERR_ABORTED' in failure and (closing[0] or req.resource_type=='media'):
                    report['intentionalCancellations'].append({'page':name,'src':unquote(urlsplit(req.url).path)})
                    return
                report['requestFailures'].append({'page':name,'url':req.url,'reason':failure})
            def response(resp):
                if resp.status>=400:
                    report['httpErrors'].append({'page':name,'status':resp.status,'url':resp.url})
            page.on('pageerror', lambda e: report['scriptErrors'].append({'page':name,'error':str(e)}))
            page.on('requestfailed',failed)
            page.on('response',response)
            try:
                page.goto(urljoin(base,quote(name)),wait_until='domcontentloaded')
                page.locator(ready).wait_for(state='attached',timeout=90000)
                if name=='character-lab.html':
                    urls=page.locator('img[src],video[src],video source[src]').evaluate_all('els=>els.map(e=>e.src)')
                    require(all(urlsplit(u).scheme in ('data','blob') or origin(u)==allowed for u in urls),
                            'Gallery requested external media')
                details=CHECKS[name](page,args.output) if name in CHECKS else {'ready':True}
                report['pages'][name]={'title':page.title(),'result':details,
                    'requests':per_page[name],'elapsedSeconds':round(time.monotonic()-start,2)}
                print(f'PASS {name}',flush=True)
            except Exception:
                page.screenshot(path=args.output/'出错页面.jpg',quality=80,timeout=5000)
                raise
            finally:
                closing[0]=True
                page.close()
        ctx.close()
        browser.close()
    report['distinctLocalUrls'] = len(seen)
    require(not any(report[k] for k in ('blockedOutsideOrigin','requestFailures','httpErrors','scriptErrors')),
            'Unexpected network or script errors; see report')


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('target',help='Loopback HTTP origin with optional base directory, or a local project folder')
    ap.add_argument('--expected-root',help='Also compare served HTML, manifest and rig to this extracted folder')
    ap.add_argument('--output',type=Path,default=HERE/'results')
    ap.add_argument('--browser',default='chrome',choices=('chrome','msedge','chromium'))
    args=ap.parse_args()
    args.output.mkdir(exist_ok=True,parents=True)
    report={'success':False,'pages':{},'blockedOutsideOrigin':[],'requestFailures':[],
            'httpErrors':[],'scriptErrors':[],'intentionalCancellations':[]}
    try:
        with source_url(args.target) as base:
            report['testedUrl']=base
            run(base,args,report)
        report['success']=True
    except Exception as exc:
        report['exception']=str(exc)
        raise
    finally:
        (args.output/'离线运行验收.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')


if __name__=='__main__':
    main()
