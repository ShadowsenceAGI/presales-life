"""Build an ordinary ZIP64 with per-file hashes from the editable project."""
import argparse
import hashlib
import os
from pathlib import Path
import zipfile

ROOT=Path(__file__).resolve().parents[1]
INDEX='tools/文件校验_SHA256.txt'
STORED={'.png','.jpg','.jpeg','.webp','.mp4','.webm','.ivf','.gif','.zip','.woff2'}

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('output',type=Path,help='包目录外的新 ZIP 文件')
    args=ap.parse_args()
    output=args.output.resolve()
    if output.is_relative_to(ROOT) or output.exists():
        ap.error('请指定工程目录外尚未存在的 ZIP 文件')
    files=sorted(p for p in ROOT.rglob('*') if p.is_file() and p.relative_to(ROOT).as_posix()!=INDEX
                 and '__pycache__' not in p.parts and p.suffix.lower()!='.pyc')
    output.parent.mkdir(parents=True,exist_ok=True)
    partial=output.with_suffix(output.suffix+'.partial')
    with partial.open('xb') as raw:
        try:
            with zipfile.ZipFile(raw,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=3,allowZip64=True) as archive:
                manifest=[]
                for p in files:
                    relative=p.relative_to(ROOT).as_posix()
                    name=ROOT.name+'/'+relative
                    digest=hashlib.sha256()
                    info=zipfile.ZipInfo.from_file(p,name,strict_timestamps=False)
                    info.compress_type=zipfile.ZIP_STORED if p.suffix.lower() in STORED else zipfile.ZIP_DEFLATED
                    if info.compress_type==zipfile.ZIP_DEFLATED:
                        info.compress_level=3
                    with p.open('rb') as src,archive.open(info,'w',force_zip64=info.file_size>=2**31-1) as dst:
                        while block:=src.read(1024*1024):
                            dst.write(block);digest.update(block)
                    manifest.append(digest.hexdigest()+'  '+relative+'\n')
                archive.writestr(ROOT.name+'/'+INDEX,''.join(manifest).encode('utf8'))
        except BaseException:
            raw.close()
            partial.unlink(missing_ok=True)
            raise
    os.rename(partial,output)
    print(f'{len(files)+1} files, {output.stat().st_size} bytes -> {output}',flush=True)
if __name__=='__main__':main()

