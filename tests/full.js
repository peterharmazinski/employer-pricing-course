const run=require('./run'),W=ms=>new Promise(r=>setTimeout(r,ms));let fails=0,checks=0;const ok=(c,m)=>{checks++;if(!c){fails++;console.log('FAIL',m)}};
process.on('unhandledRejection',e=>{console.log('REJ',e);fails++});
(async()=>{
 const x=run();await W(40);const {w,d}=x,E=s=>w.eval(s);
 const L=E('UNITS.flatMap((u,i)=>u.L.map(l=>l))');console.log('units',E('UNITS.length'),'lessons',L.length,'questions',L.reduce((a,l)=>a+l.q.length+1,0));
 // content checks
 const nums=t=>[...String(t).replace(/<[^>]+>/g,'').matchAll(/(−|-)?\$?(\d[\d,]*\.?\d*)\s?(M|K)?/g)].map(m=>(m[1]?-1:1)*parseFloat(m[2].replace(/,/g,''))*({M:1e6,K:1e3}[m[3]]||1));
 const near=(v,a,t)=>Math.abs(v-a)<=Math.max(Math.abs(a)*t,1e-9)+(Math.abs(a)>=20?.5:t<.003?.0006:.005);
 const qtest=(q,id)=>{ if(q.o){ok(q.o.filter(o=>o[2]).length===1,id+' one right');ok(q.o.length>=3&&q.o.every(o=>o[1]&&o[0]),id+' whys');}
  else{ok(isFinite(q.num),id+' num');ok(nums(q.how).some(n=>near(n,q.num,q.tol??.004)||near(-n,q.num,.004)),id+' how lacks answer '+q.num+' :: '+q.how);(q.traps||[]).forEach(t=>ok(!near(t[0],q.num,q.tol??.004),id+' trap equals answer '+t[0]+' '+q.num));}};
 L.forEach(l=>{ok(l.try&&l.b.length&&l.q.length>=2,l.id+' shape');qtest(l.try,l.id+' try');l.q.forEach((q,i)=>qtest(q,l.id+'q'+i));ok(!/—/.test(JSON.stringify(l)),l.id+' em dash');});
 // links from terms & formulas
 for(const [k,g] of Object.entries(E('GL')))ok(L.some(l=>l.id===g[2]),'term lesson '+k+' '+g[2]);E('FML').forEach(f=>ok(L.some(l=>l.id===f[2]),'fml '+f[0]));E('DRILLS').forEach(z=>ok(L.some(l=>l.id===z.les),'drill '+z.id));
 const used=JSON.stringify(L.map(l=>l.b));for(const k in E('GL'))if(!used.includes('[['+k+'|'))console.log('note: term never linked in text',k);
 for(const k in E('W'))ok(used.includes('"w":"'+k+'"'),'widget unused '+k);
 if(process.argv[2]==='drills'){for(const z of require(run.D+'calc.js').DRILLS)for(let k=1;k<400;k++){const q=z.gen(require(run.D+'calc.js').C.rng(k*31));qtest({num:q.a,how:q.how,traps:q.traps,tol:q.tol},'drill '+z.id+' '+k)}console.log('drills checks',checks,'fails',fails);process.exit()}
 // every lesson: open, answer wrong then right, finish
 const type=(el,v)=>{el.value=v;};
 for(const l of L){await x.go(l.id);ok(d.querySelector('h1').textContent===l.t,l.id+' open');
  const t=d.querySelector('#try .opt');t.click();ok(!d.querySelector('#try .why').hidden,l.id+' try feedback');
  d.querySelectorAll('.wg').forEach(g=>{ok(g.querySelector('.out')&&g.querySelector('.out').textContent.length>10,l.id+' widget');g.querySelectorAll('input[type=range]').forEach(r=>{for(const v of [r.min,r.max]){r.value=v;r.dispatchEvent(new w.Event('input'));}});g.querySelectorAll('.seg button').forEach(b=>b.click());ok(!/NaN|undefined|Infinity/.test(g.innerHTML),l.id+' widget text');});
  ok(!/\[\[|undefined|NaN/.test(d.getElementById('app').innerHTML),l.id+' raw text');
  const host=[...d.querySelectorAll('#chk .q')];l.q.forEach((q,i)=>{const h=host[i];if(q.o){const bad=q.o.find(o=>!o[2]);const txt=s=>{const e=d.createElement('i');e.innerHTML=s;return e.textContent};[...h.querySelectorAll('.opt')].find(b=>b.textContent===txt(bad[0])).click();ok(/Not quite/.test(h.querySelector('.why').textContent),l.id+' wrong fb');[...h.querySelectorAll('.opt')].find(b=>b.textContent===txt(q.o.find(o=>o[2])[0])).click();ok(/Right/.test(h.querySelector('.why').textContent),l.id+' right fb')}
   else{const inp=h.querySelector('input'),f=h.querySelector('form'),sub=()=>f.dispatchEvent(new w.Event('submit',{cancelable:true}));if(q.traps&&q.traps[0]){type(inp,String(q.traps[0][0]));sub();ok(h.querySelector('.why').textContent.includes(q.traps[0][1].replace(/<[^>]+>/g,'').slice(0,20)),l.id+' trap text')}type(inp,String(+q.num.toFixed(Math.abs(q.num)<20?4:1)));sub();ok(/Right/.test(h.querySelector('.why').textContent),l.id+' num right '+q.num+' '+h.querySelector('.why').textContent)}});
  ok(/All questions/.test(d.getElementById('left').textContent),l.id+' all answered');d.getElementById('fin').click();await W(5);}
 ok(E('1')===1,'');let ls=JSON.parse(w.localStorage.getItem('epc1'));ok(Object.keys(ls.done).length===L.length,'done count '+Object.keys(ls.done).length);
 await x.go('learn');ok(/73 of 73/.test(d.body.textContent),'home count');ok(!d.querySelector('.wf .todo'),'map solid');
 // reload keeps progress
 const y=run({ls:JSON.stringify(ls)});await W(40);ok(/73 of 73/.test(y.d.body.textContent),'reload local');
 // review due after 2 days
 const old=JSON.parse(JSON.stringify(ls));for(const k in old.q)old.q[k].due-=3*864e5;const z=run({ls:JSON.stringify(old),hash:'practice'});await W(40);ok(!z.d.getElementById('due').hidden,'due badge');await z.go('practice-review');let n=0;for(let i=0;i<10;i++){const q=z.d.querySelector('#one .q');ok(!!q,'review q');const o=[...q.querySelectorAll('.opt')];if(o.length)for(const b of o){if(!z.d.getElementById('nx').hidden)break;if(!b.disabled)b.click()}else{q.querySelector('input').value='1';q.querySelector('form').dispatchEvent(new z.w.Event('submit',{cancelable:true}));q.querySelector('.why button').click()}ok(!z.d.getElementById('nx').hidden,'next shown');z.d.getElementById('nx').click();n++}ok(/of 10 right/.test(z.d.querySelector('h1').textContent),'review end');
 // runnable SQL: example shown, run, every thing to try, edit, bad SQL, markup in results, engine that will not load
 {const LO=E('LAB_OUT'),LB=E('LAB'),txt=e=>e.textContent,fmt=v=>v==null?'NULL':typeof v==='number'&&!Number.isInteger(v)?String(+v.toFixed(4)):String(v),rows=()=>[...d.querySelectorAll('.res tbody tr')].map(r=>[...r.cells].map(txt)),same=(id,k)=>JSON.stringify(rows())===JSON.stringify(LO[id][k].r.map(r=>r.map(fmt)));
  const u=run();await W(40);await u.go('u4-5');u.d.querySelector('[data-a=run]').click();await W(5);u.d.head.querySelector('script[src^=sqljs]').dispatchEvent(new u.w.Event('error'));await W(10);ok(/did not load/.test(txt(u.d.querySelector('.res')))&&u.d.querySelectorAll('.res tbody tr').length===2,'no engine keeps the example');
  const eng=require(run.D+'sqljs-1.17.0.js');w.initSqlJs=eng;
  for(const id in LB){await x.go(id);const g=d.querySelector('.sqlab');ok(/Example output/.test(txt(g.querySelector('.res')))&&same(id,0),id+' example');g.querySelector('[data-a=run]').click();await W(60);ok(/Result/.test(txt(g.querySelector('.res')))&&same(id,0),id+' run');
   const bs=g.querySelectorAll('[data-k]');ok(bs.length===LB[id].alt.length,id+' alts');for(let k=1;k<=bs.length;k++){bs[k-1].click();await W(30);ok(same(id,k)&&txt(g.querySelector('.res')).includes(LB[id].alt[k-1].say),id+' alt '+k);ok(!g.querySelector('[data-a=reset]').hidden,id+' reset shows')}
   g.querySelector('[data-a=reset]').click();ok(same(id,0)&&g.querySelector('[data-a=reset]').hidden&&!g.querySelector('mark'),id+' reset');}
  await x.go('u2-6');const g=d.querySelector('.sqlab'),ta=g.querySelector('textarea'),put=async v=>{if(ta.hidden)g.querySelector('[data-a=edit]').click();ta.value=v;ta.dispatchEvent(new w.Event('input',{bubbles:true}));g.querySelector('[data-a=run]').click();await W(30);return txt(g.querySelector('.res'))};
  ok(/did not run/.test(await put('SELEC 1')),'bad sql');ok(/matched nothing/.test(await put('SELECT * FROM calendar WHERE 1=0')),'empty');await put("SELECT '<img src=x onerror=1>' AS \"<b>\", DATE '2026-01-02' AS d, 'DATE ''x''' AS t");ok(!g.querySelector('.res img,.res th b')&&rows()[0][1]==='2026-01-02'&&rows()[0][2]==="DATE 'x'",'escaped '+JSON.stringify(rows()));
  ok(/more not shown/.test(await put('WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n) SELECT i FROM n')),'endless rows stop');ok(/no table/.test(await put('DELETE FROM calendar')),'delete');ok(/8 rows/.test((await put(E("UNITS[1].L[5].b.find(b=>b.lab).sql")))),'tables are fresh each run');
  await x.go('u4-5');const pi=d.querySelector('[data-p=pooling_point]');pi.value='$1';pi.value='100,000';pi.dispatchEvent(new w.Event('input',{bubbles:true}));d.querySelector('[data-a=run]').click();await W(30);ok(same('u4-5',2),'typed value');await x.go('u2-6');await x.go('u4-5');await W(40);ok(same('u4-5',2),'edits kept while moving around');}
 // lookup search
 await x.go('lookup');const f=d.getElementById('find');for(const [s,m] of [['ibnr','IBNR'],['credib','Credibility'],['pcori','PCORI'],['zzz','Nothing']]){f.value=s;f.dispatchEvent(new w.Event('input'));const vis=[...d.querySelectorAll('[data-s]')].filter(e=>!e.hidden);ok(s==='zzz'?!vis.length:vis.some(v=>v.textContent.includes(m)),'search '+s)}
 // term sheet
 await x.go('u5-2');d.querySelector('.term').click();ok(!d.getElementById('shade').hidden,'sheet');d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape'}));ok(d.getElementById('shade').hidden,'sheet closed');
 // capstone, several seeds
 for(const seed of [0,1,2,3,17,444]){const s=JSON.parse(JSON.stringify(ls));s.cap=seed?{seed,step:0,first:{},t:Date.now()}:null;const c=run({ls:JSON.stringify(s),hash:'capstone'});await W(30);if(!seed)c.d.getElementById('cs').click();const a=c.w.eval(`CAP.solve(CAP.make(${seed}))`);
  for(let i=0;i<12;i++){ok(c.d.getElementById('stp').textContent.startsWith(`Step ${i+1} of 12`),'cap step '+i+' '+c.d.getElementById('stp').textContent);const q=c.d.querySelector('#cq .q'),nx=c.d.getElementById('cn');ok(nx.hidden,'cap gate');
   if(!q){for(const b of c.d.querySelectorAll('#ch .opt')){b.click();ok(c.d.querySelectorAll('#ch .why').length===1,'choice')} }
   else if(q.querySelector('.opt')){for(const b of q.querySelectorAll('.opt'))if(nx.hidden)b.click()}
   else{q.querySelector('input').value='3';q.querySelector('form').dispatchEvent(new c.w.Event('submit',{cancelable:true}));q.querySelector('.why button').click();ok(!/NaN|undefined/.test(q.textContent),'cap text');}
   ok(!nx.hidden,'cap next '+i);if(i===5){const st=c.w.localStorage.getItem('epc1');const r=run({ls:st,hash:'capstone'});await W(20);ok(/Step 6/.test(r.d.getElementById('stp').textContent),'cap resume')}nx.click();}
  ok(/Your quote/.test(c.d.getElementById('stp').textContent),'cap end');ok(!/NaN|undefined/.test(c.d.body.innerHTML.replace(/<script[\s\S]*?<\/script>/g,'')),'cap clean');c.errs.forEach(e=>ok(0,e));c.d.getElementById('ag').click();ok(/Step 1/.test(c.d.getElementById('stp').textContent),'again');}
 x.errs.concat(y.errs,z.errs).forEach(e=>ok(0,e));
 // cloud store: save, reload on another device, merge, offline
 const mk=(store,o={})=>win=>({use:async n=>{await W(5);if(n==='user')return{id:async()=>'u_1'};return{doc:p=>({onSnapshot(cb){store.subs.push([win,cb]);setTimeout(()=>cb({exists:!!store.v,data:()=>store.v&&Object.freeze(JSON.parse(store.v)),metadata:{fromCache:true,hasPendingWrites:false}}),3);setTimeout(()=>cb({exists:!!store.v,data:()=>store.v&&Object.freeze(JSON.parse(store.v)),metadata:{fromCache:false,hasPendingWrites:false}}),30)},async set(v){if(o.fail)throw{code:'invalid_argument'};store.n++;store.path=p;store.v=JSON.stringify(v);await W(5);store.subs.forEach(s=>s[1]({exists:true,data:()=>JSON.parse(store.v),metadata:{fromCache:false,hasPendingWrites:false}}))}})}}});
 const S={v:null,n:0,subs:[]};const p=run({claude:mk(S)});await W(120);ok(p.d.getElementById('save').textContent==='Saved','cloud status '+p.d.getElementById('save').textContent);const n0=S.n;await p.go('u1-1');p.d.getElementById('fin').click();await W(1500);ok(S.v&&JSON.parse(S.v).done['u1-1'],'cloud saved');ok(S.path==='data/users/u_1/progress','path');const n1=S.n;await W(1500);ok(S.n===n1,'no write loop '+n1+' '+S.n);
 const q=run({claude:mk(S)});await W(150);ok(/finished 1 of 73/.test(q.d.body.textContent),'second device sees it');await q.go('u1-2');q.d.getElementById('fin').click();await W(1200);await p.go('learn');ok(/finished 2 of 73/.test(p.d.body.textContent),'first device sees second');
 q.d.defaultView.location.hash='progress';await W(30);q.d.getElementById('wipe').click();q.d.getElementById('wy').click();await W(1200);ok(!Object.keys(JSON.parse(S.v).done).length,'erase stays erased '+S.v.slice(0,80));
 const S2={v:null,n:0,subs:[]};const r=run({claude:mk(S2,{fail:1})});await W(120);await r.go('u1-1');r.d.getElementById('fin').click();await W(900);ok(/this device/.test(r.d.getElementById('save').textContent),'write refused msg '+r.d.getElementById('save').textContent);
 console.log('writes',n0,n1,'checks',checks,'fails',fails);process.exit()})()
