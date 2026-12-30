// Renders the sample porch and the 40 test views. Needs: npm i --no-save three playwright-core, a server on port 8099, CHROME set to a Chrome binary.
import {chromium} from 'playwright-core';import fs from 'fs';
const b=await chromium.launch({executablePath:process.env.CHROME,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1200,height:1500}});p.on('console',m=>console.log(m.text()));p.on('pageerror',e=>console.log(e));
await p.goto('http://127.0.0.1:8099/tools/scene.html');await p.waitForFunction('window.ready',null,{timeout:60000});
const grab=async o=>{const t=await p.evaluate(o=>window.shot(o),o);const d=await p.evaluate(()=>document.querySelector('canvas').toDataURL('image/jpeg',.88));return{t,buf:Buffer.from(d.split(',')[1],'base64')}};
const out=new URL('../samples/', import.meta.url).pathname;const truth={};
const S={ 'step-1':{step:1,px:-6,ex:0,cam:[10,21,38],look:[-1,7,-6]}, 'step-2':{step:2,px:-3,ex:0,cam:[-11,27,30],look:[0,12,-14]} };
for(const k in S){const g=await grab(S[k]);fs.writeFileSync(out+k+'.jpg',g.buf);truth[k]=g.t}
fs.writeFileSync(out+'truth.json',JSON.stringify(truth,null,1));
let s=5;const R=()=>(s=(s*16807)%2147483647)/2147483647;const poses=[];
for(let i=0;i<40;i++){const step=1+i%2;const g=await p.evaluate(o=>window.shot(o),{step,px:-8+R()*10,ex:0,cam:[-26+R()*52,12+R()*30,26+R()*30],look:[-3+R()*6,(step===2?10:3)+R()*3,-6],roll:(R()-.5)*.25,fov:42+R()*24});poses.push(g)}
fs.writeFileSync(new URL('../test/poses.json', import.meta.url),JSON.stringify(poses));
await b.close();
