// 단추를 무작위로 눌러 오류를 찾는다. node test/monkey.js 8301 11 1180 820 (포트, 씨앗, 너비, 높이). 40초 걸린다
const { chromium } = require('playwright'), { server, attach } = require('./mock.js');
const [,, port, seed, W, H] = process.argv.map(Number);let s=seed;const rnd=()=>(s=(s*1103515245+12345)&0x7fffffff)/0x7fffffff;
const st=[];(async()=>{await new Promise(r=>server.listen(port,r));const b=await chromium.launch(),c=await b.newContext({viewport:{width:W,height:H},hasTouch:true}),p=await attach(c);p.setDefaultTimeout(1500);p.on('pageerror',e=>st.push(e.stack));await p.goto(`http://localhost:${port}/`);await p.waitForTimeout(800);
c.on('page',q=>q.close().catch(()=>{}));p.on('dialog',d=>d.dismiss());
await p.evaluate(async()=>{const d=await PDFLib.PDFDocument.create(),f=await d.embedFont('Helvetica');for(let i=0;i<4;i++){const g=d.addPage([595,842]);for(let j=0;j<24;j++)g.drawText(`Page ${i+1}, line ${j+1}: the amplification efficiency was measured`,{x:60,y:760-j*24,size:12,font:f});}const B=(await d.save()).slice().buffer;
for(const[k,n]of[['paper',3],['book',1],['exam',1],['score',1]])for(let i=0;i<n;i++){const it=newItem(k,{title:k+i});it.bib.authors=['Kim, A'];it.bib.year='202'+i;Store.putItem(it);await Store.putPDF(it,B.slice(0));}
for(const[id,name,ro]of[['cm','회의록','meet'],['cw','업무일지','work']])Store.putItem({id,kind:'cat',at:1,name,ic:'people',f:[['fl','흐름',ro,ro]],p:[],fn:{}});
for(const k of['study','cm','cw']){const it=newItem(k,{title:'n '+k});it.blanks=[{id:uid(),after:'',w:595,h:842},{id:uid(),after:'',w:595,h:842,k:'text'}];it.f={fl:'## a\n- [ ] 할 일 @2026-12-30'};Store.putItem(it);}Lib.render();});
const log=[],end=Date.now()+38000;let n=0,seen=0,wide=new Set();
while(Date.now()<end){n++;const x=rnd();let a='';try{
 if(x<.72){const r=await p.evaluate(v=>{const top=[...document.querySelectorAll('dialog[open]')].at(-1),m=[...document.querySelectorAll('.menu')].at(-1),root=(m&&v[1]<.8)?m:top||document;const l=[...root.querySelectorAll('button,[role=switch],select')].filter(e=>{const r=e.getBoundingClientRect();if(!r.width||e.disabled||r.right<0||r.bottom<0||r.left>innerWidth||r.top>innerHeight)return 0;const h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return h&&(e.contains(h)||h.contains(e));});const e=l[Math.floor(v[0]*l.length)];if(!e)return null;const r=e.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2,(e.getAttribute('aria-label')||e.textContent||e.id||e.className).slice(0,30)];},[rnd(),rnd()]);if(r){a='누름 '+r[2];await p.mouse.click(r[0],r[1]);}}
 else if(x<.86){const q=[rnd()*W,H*.2+rnd()*H*.7,rnd()*W,H*.2+rnd()*H*.7];a='끌기';await p.mouse.move(q[0],q[1]);await p.mouse.down();await p.mouse.move(q[2],q[3],{steps:4});await p.mouse.up();}
 else if(x<.93){a='글';await p.keyboard.type('가a ');if(rnd()<.4)await p.keyboard.press('Enter');}
 else if(x<.96){a='Esc';await p.keyboard.press('Escape');}
 else if(x<.98){a='회전';const v=p.viewportSize();await p.setViewportSize({width:v.height,height:v.width});}
 else{a='열기';await p.evaluate(v=>{if(document.querySelector('dialog[open]'))return;const l=Store.live().filter(i=>TYPES[i.kind]);return App.open(l[Math.floor(v*l.length)]);},rnd());}
 }catch(e){a+=' !'+String(e.message).slice(0,80);}
 log.push(a);await p.waitForTimeout(25);const w=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth).catch(()=>0);if(w>0&&!wide.has(w)){wide.add(w);console.log('가로 넘침',w,log.slice(-4).join(' > '));}
 while(p.errors.length>seen){console.log('오류',p.errors[seen++].slice(0,300),(st.shift()||'').split('\n').slice(1,6).map(x=>x.trim().replace(/http:..localhost:\d+./,'')).join(' | '),'\n   ',log.slice(-7).join(' > '));}}
console.log(`씨앗 ${seed} ${W}x${H}: ${n}번, 오류 ${seen}개`);await b.close();process.exit(0);})();
