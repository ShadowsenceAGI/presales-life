from pathlib import Path
import hashlib,json,zipfile
root=Path(__file__).resolve().parents[1]
target=root.parent/(root.name+'_完整设计与源码.zip')
exclude={'work/routes.before.json','work/finalize.mjs','work/preview-routes-before-v2.json','work/preview-routes-before-v3.json','work/preview-routes-before-v4.json'}
paths=sorted(p for p in root.rglob('*') if p.is_file() and p.relative_to(root).as_posix() not in exclude and not any(x in p.parts for x in ['node_modules','.git','__pycache__']) and not p.relative_to(root).as_posix().startswith('assets/rooms/') and p.name not in ['SHA256清单.json','package-verification.json'])
manifest=[{'path':p.relative_to(root).as_posix(),'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in paths]
(root/'SHA256清单.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
    for p in paths+[root/'SHA256清单.json']: z.write(p,(Path(root.name)/p.relative_to(root)).as_posix())
with zipfile.ZipFile(target) as z:
    assert z.testzip() is None
    for m in manifest: assert hashlib.sha256(z.read(root.name+'/'+m['path'])).hexdigest()==m['sha256']
result={'files':len(manifest)+1,'zip':str(target),'bytes':target.stat().st_size,'sha256':hashlib.sha256(target.read_bytes()).hexdigest(),'integrity':'All archive entries verified against source SHA-256'}
(root/'work/qa/package-verification.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(result,ensure_ascii=False))
