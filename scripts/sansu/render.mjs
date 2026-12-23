// scene.html을 한 프레임씩 그려 무손실 mkv 조각으로 저장한다.
// node render.mjs 이름 폭 높이 밤(0|1)   — render.sh가 네 벌을 한꺼번에 부른다
import http from 'node:http';import {readFileSync,globSync} from 'node:fs';import {createRequire} from 'node:module';import {spawn} from 'node:child_process';
const {chromium}=createRequire(import.meta.url)('playwright-core');const D=import.meta.dirname;
const [n,w,h,d]=process.argv.slice(2);const FPS=24,LEN=20,N=FPS*LEN,PARTS=3;
const s=http.createServer((q,r)=>{try{const f=q.url.split('?')[0].slice(1);r.setHeader('content-type',f.endsWith('html')?'text/html':'image/png');r.end(readFileSync(D+'/'+f))}catch{r.statusCode=404;r.end()}}).listen(0,'127.0.0.1');await new Promise(r=>s.on('listening',r));const port=s.address().port;
const exe=globSync(process.env.HOME+'/Library/Caches/ms-playwright/chromium-1247/**/Google Chrome for Testing').filter(p=>p.includes('MacOS'))[0];
await Promise.all([...Array(PARTS).keys()].map(async k=>{const b=await chromium.launch({executablePath:exe,headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});const p=await b.newPage();await p.goto(`http://127.0.0.1:${port}/scene.html?w=${w}&h=${h}&dark=${d}&len=${LEN}`);await p.waitForFunction('window.ready');
 const f=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',FPS,'-c:v','png','-i','-','-c:v','libx264rgb','-qp','0','-preset','ultrafast',`${D}/raw_${n}_${k}.mkv`],{stdio:['pipe','inherit','inherit']});const done=new Promise(r=>f.on('close',r));
 for(let i=Math.round(N*k/PARTS);i<Math.round(N*(k+1)/PARTS);i++){const x=Buffer.from(await p.evaluate(t=>grab(t),i/FPS),'base64');if(!f.stdin.write(x))await new Promise(r=>f.stdin.once('drain',r))}f.stdin.end();await done;await b.close()}));s.close();
