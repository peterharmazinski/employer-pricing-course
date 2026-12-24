const {JSDOM,VirtualConsole}=require('jsdom');const fs=require('fs'),path=require('path');
const D=path.join(__dirname,fs.existsSync(path.join(__dirname,'../docs/index.html'))?'../docs/':'../');
module.exports=function(o={}){const errs=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(e.message+' '+(e.detail&&e.detail.stack||'').split('\n').slice(0,3).join(' | ')));vc.on('error',(...a)=>errs.push(a.join(' ')));
let html=fs.readFileSync(D+'index.html','utf8').replace(/<script src="([^"?]+)(?:\?[^"]*)?"><\/script>/g,(_,f)=>fs.existsSync(D+f)?'<script>'+fs.readFileSync(D+f,'utf8')+'\n</script>':'').replace(/<link[^>]*>/g,'');
const dom=new JSDOM(html,{url:'https://example.test/'+(o.hash?'#'+o.hash:''),runScripts:'dangerously',virtualConsole:vc,pretendToBeVisual:true,beforeParse(w){w.scrollTo=()=>{};w.Element.prototype.scrollIntoView=()=>{};if(o.ls)w.localStorage.setItem('epc1',o.ls);if(o.claude)w.claude=o.claude(w);if(o.init)o.init(w)}});
return {dom,w:dom.window,d:dom.window.document,errs,go:async h=>{dom.window.location.hash=h;await new Promise(r=>setTimeout(r,25))}}}
module.exports.D=D;
