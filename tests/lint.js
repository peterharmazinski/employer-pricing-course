// static checks for things that could break a narrow screen: long unbreakable words, wide tables, missing labels
const run=require('./run');(async()=>{const x=run();await new Promise(r=>setTimeout(r,40));const {w,d}=x;const ids=w.eval('UNITS.flatMap(u=>u.L.map(l=>l.id))').concat(['learn','practice','lookup','capstone','progress']);let long=new Set(),tw={};
for(const i of ids){await x.go(i);const app=d.getElementById('app');
 const tw2=d.createTreeWalker(app,4);let n;while(n=tw2.nextNode()){if(n.parentElement.closest('pre,svg'))continue;for(const s of n.textContent.split(/[\s\u200b]+/))if(s.length>26)long.add(i+': '+s)}
 app.querySelectorAll('table').forEach(t=>{const c=t.rows[0].cells.length;if(!t.closest('.scroll'))console.log('table not in scroll',i);if(c>3)tw[i]=c});
 app.querySelectorAll('input,textarea').forEach(e=>{if(!e.getAttribute('aria-label')&&!e.getAttribute('aria-labelledby')&&!d.querySelector(`label[for="${e.id}"]`))console.log('unlabelled',i,e.id)});
 app.querySelectorAll('button,a').forEach(e=>{if(!e.textContent.trim())console.log('empty control',i)});
 const idsS=[...app.querySelectorAll('[id]')].map(e=>e.id);const dup=idsS.filter((v,k)=>idsS.indexOf(v)!==k);if(dup.length)console.log('dup id',i,dup.slice(0,3));
 if(app.querySelectorAll('h1').length!==1)console.log('h1',i);
 app.querySelectorAll('svg').forEach(s=>{const W=+s.getAttribute('width');s.querySelectorAll('text').forEach(t=>{const l=t.textContent.length*7.2,X=+t.getAttribute('x'),a=t.getAttribute('text-anchor')||'start';const lo=a==='end'?X-l:a==='middle'?X-l/2:X,hi=lo+l;if(lo<-3||hi>W+3)console.log('svg label may clip',i,t.textContent,lo|0,hi|0,W)})});
}
console.log([...long],tw,x.errs);
// label widths in bar rows: value column 62px at 14px bold (~8.2px a character)
for(const i of ids){await x.go(i);d.querySelectorAll('.wf .v,.hb .v').forEach(v=>{if(v.textContent.length*8>66)console.log('value wide',i,v.textContent)})}
process.exit()})()
