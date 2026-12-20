// One content-derived revision for every script in each delivery. This also
// invalidates scripts cached before the preview server adopted no-cache.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const files=fs.readdirSync(root).filter(f=>f.endsWith('.html'));
const sources=new Set();
for(const f of files)for(const m of fs.readFileSync(path.join(root,f),'utf8').matchAll(/(?:src|href)="([^"?]+\.(?:js|css))(?:\?[^\"]*)?"/g))sources.add(m[1]);
const hash=crypto.createHash('sha256');
for(const f of [...sources].sort()){hash.update(f);hash.update(fs.readFileSync(path.join(root,f)));}
const revision='motion-'+hash.digest('hex').slice(0,12),check=process.argv.includes('--check');
const characterManifest='assets/v17/chars/manifest.json';
const hasCharacters=fs.existsSync(path.join(root,characterManifest));
for(const f of files){
 const file=path.join(root,f),old=fs.readFileSync(file,'utf8');
 const marker=hasCharacters&&['index.html','life.html','motion-preview.html'].includes(f)?` data-v17-char-manifest="${characterManifest}"`:'';
 const next=old.replace(/(src|href)="([^"?]+\.(?:js|css))(?:\?[^\"]*)?"/g,(_,attr,src)=>`${attr}="${src}?v=${revision}"`)
  .replace(/<body\b([^>]*)>/,(_,attrs)=>`<body${attrs.replace(/\s+data-(?:preview-build|v17-char-manifest)="[^"]*"/g,'')} data-preview-build="${revision}"${marker}>`);
 if(check&&old!==next)throw new Error(`Stale script revision in ${f}; run node source/stamp-assets.mjs`);
 if(!check)fs.writeFileSync(file,next);
}
console.log(JSON.stringify({revision,pages:files,scriptCount:sources.size,mode:check?'verified':'updated'}));
