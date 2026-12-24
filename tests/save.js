// saving without Claude: reload, blocked storage, two tabs, backup and bring-in, bad input
const run=require('./run'),W=ms=>new Promise(r=>setTimeout(r,ms));let fails=0,checks=0;const ok=(c,m)=>{checks++;if(!c){fails++;console.log('FAIL',m)}};
const lab=x=>x.d.getElementById('save').textContent,fin=async(x,id)=>{await x.go(id);const q=x.d.querySelector('#chk .q .opt');if(q)q.click();x.d.getElementById('fin').click();await W(5)},get=x=>JSON.parse(x.w.localStorage.getItem('epc1'));
const pack=async x=>{await x.go('progress');x.d.getElementById('bk').click();await W(5);return x.d.getElementById('bkt').value};
const bring=async(x,t)=>{await x.go('progress');x.d.getElementById('in').value=t;x.d.getElementById('ing').click();await W(5);return x.d.getElementById('ins').textContent};
(async()=>{
 const a=run();await W(30);ok(lab(a)==='Saved on this device','label '+lab(a));await fin(a,'u1-1');await fin(a,'u1-2');await a.go('practice-pmpm');a.d.querySelector('#one input').value='1';a.d.querySelector('#one form').dispatchEvent(new a.w.Event('submit',{cancelable:true}));
 await a.go('capstone');a.d.getElementById('cs').click();a.d.querySelectorAll('#cq .opt').forEach(b=>{if(a.d.getElementById('cn').hidden)b.click()});a.d.getElementById('cn').click();
 const A=get(a);ok(Object.keys(A.done).length===2&&A.cap.step===1&&A.dr.pmpm.n===1,'saved state');
 // reload
 const b=run({ls:JSON.stringify(A)});await W(30);ok(/finished 2 of 73/.test(b.d.body.textContent),'reload');ok(lab(b)==='Saved on this device','reload label');
 // backup into an empty copy
 const code=await pack(a);ok(/^EPC1\./.test(code),'code');const c=run();await W(30);const msg=await bring(c,'Here it is:\n'+code.replace(/(.{60})/g,'$1\n')+'\nthanks');ok(/2 lessons finished/.test(msg),'bring '+msg);
 const C=get(c);for(const k of ['done','q','dr','cap'])ok(JSON.stringify(C[k])===JSON.stringify(A[k]),'same '+k+' '+JSON.stringify(C[k])+JSON.stringify(A[k]));
 // merge keeps both sides, and a second bring-in changes nothing
 const e=run();await W(30);await fin(e,'u2-1');await bring(e,code);ok(Object.keys(get(e).done).sort().join()==='u1-1,u1-2,u2-1','merge');const E1=JSON.stringify(get(e).done);await bring(e,code);ok(JSON.stringify(get(e).done)===E1,'twice');
 // erase, then restore from backup
 await e.go('progress');e.d.getElementById('wipe').click();e.d.getElementById('wy').click();ok(!Object.keys(get(e).done).length,'erased');await W(5);await bring(e,code);ok(Object.keys(get(e).done).length===2,'restored after erase');await fin(e,'u3-1');ok(Object.keys(get(e).done).length===3,'still saves after restore');
 // bad input
 const keep=JSON.stringify(get(e));for(const t of ['','hello',code.slice(0,-20),code.replace(/[A-Za-z](.{30})$/,'0$1'),'EPC1.4.1.e30=']){const m=await bring(e,t);ok(/Paste a backup first|not a complete/.test(m),'bad: '+m)}ok(JSON.stringify(get(e))===keep,'bad input changes nothing');
 const evil={q:{'u1-1q0':['<img src=x onerror=1>',1,1,1,1],'zz':[1,1,1,1,1]},d:{'u1-1':9e15,'nope':5},r:{pmpm:['<b>',1,1]},c:{seed:0,step:3,first:{'0':'<b>'},t:5,choice:'<b>'},l:'zz',lt:1},bb=Buffer.from(JSON.stringify(evil)).toString('base64');let h=7;for(const ch of bb)h=(h*31+ch.charCodeAt(0))>>>0;const v=run();await W(30);await bring(v,`EPC1.${bb.length}.${h.toString(36)}.${bb}`);const V=get(v);ok(!V.q['u1-1q0']&&!V.q.zz&&!V.done.nope&&!V.dr.pmpm&&V.done['u1-1']<=Date.now()&&V.cap.first[0]===true&&!V.cap.choice,'made-up values dropped '+JSON.stringify(V));
 // blocked storage
 const bl=run({init:w=>{w.Storage.prototype.setItem=()=>{throw new Error('blocked')};w.Storage.prototype.getItem=()=>{throw new Error('blocked')}}});await W(30);ok(/blocked/.test(lab(bl)),'blocked label '+lab(bl));await bl.go('u1-1');bl.d.getElementById('fin').click();await W(5);await bl.go('learn');ok(/finished 1 of 73/.test(bl.d.body.textContent)&&/blocked/.test(lab(bl)),'blocked still works in the visit');await bl.go('progress');ok(/lost when you close/.test(bl.d.body.textContent),'blocked text');
 // corrupt stored value
 const bad=run({ls:'{oops'});await W(30);ok(/73 short lessons/.test(bad.d.body.textContent),'corrupt start');
 // two tabs: the second tab saved something the first has not seen
 const t1=run();await W(30);await fin(t1,'u1-1');const s2=JSON.parse(t1.w.localStorage.getItem('epc1'));s2.done['u5-1']=Date.now();t1.w.localStorage.setItem('epc1',JSON.stringify(s2));await fin(t1,'u1-2');ok(Object.keys(get(t1).done).length===3,'two tabs');
 // old saved progress from the first version still loads
 const old=run({ls:JSON.stringify({cap:null,done:{},dr:{},last:'u1-1',lastT:1798124252166,q:{'u1-1q0':{b:1,due:1798264800000,n:1,r:1,t:1798124185616}},reset:0,v:1})});await W(30);ok(/Continue: /.test(old.d.body.textContent),'old progress');await old.go('progress');ok(/1 question answered/.test(old.d.body.textContent),'old count');
 [a,b,c,e,v,bl,bad,t1,old].forEach((x,i)=>x.errs.forEach(m=>ok(0,i+' '+m)));console.log('save checks',checks,'fails',fails);process.exit(fails?1:0)})();
