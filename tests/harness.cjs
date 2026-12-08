// Isolated audit harness. Original HTML is read-only. This is NOT a browser.
// DOM, audio, timers and drawing are minimal test doubles; game functions stay intact.
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const SOURCE = path.resolve(process.env.SKIRETRO_SOURCE || path.join(__dirname, '../www/index.html'));
const html = fs.readFileSync(SOURCE, 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function makeHarness(options={}) {
  const listeners = new Map(), elements = new Map(), storage = new Map(Object.entries(options.storage || {}));
  const counts = {reads:0,writes:0,draws:0};
  let seed = options.seed ?? 123456, timerId=0, clock=0;
  const timers = new Map();
  const random = () => { seed=(1664525*seed+1013904223)>>>0; return seed/4294967296; };
  const ctx = new Proxy({
    measureText(text){return {width:String(text).length*6,actualBoundingBoxAscent:8,actualBoundingBoxDescent:2};},
    createLinearGradient(){return {addColorStop(){}};},
    createRadialGradient(){return {addColorStop(){}};},
    createPattern(){return {};},
    getImageData(){return {data:new Uint8ClampedArray(4)};},
  },{get(target,key){if (key in target) return target[key]; return (...args)=>{counts.draws++;};}});
  class Element {
    constructor(id='', tag='div') {
      this.id=id; this.tagName=tag.toUpperCase(); this.style={setProperty(){}}; this.attributes={}; this.dataset={}; this.events={};
      this.textContent=''; this.value=''; this.children=[]; this._html=''; this.width=480;this.height=320;this.disabled=false;
      this.parentNode=null;
      const classes=new Set(); this.classList={add(...x){x.forEach(s=>classes.add(s));},remove(...x){x.forEach(s=>classes.delete(s));},contains(x){return classes.has(x);},toggle(x,b){b=b??!classes.has(x);b?classes.add(x):classes.delete(x);return b;},toString(){return [...classes].join(' ');}};
    }
    get parentElement(){return {getBoundingClientRect:()=>({x:0,y:0,left:0,top:0,width:options.width||948,height:options.height||600})};}
    get isConnected(){return this===document.body || Boolean(this.parentNode && this.parentNode.isConnected);}
    getBoundingClientRect(){return {x:0,y:0,left:0,top:0,width:this.id==='miniMapCanvas'?196:options.width||948,height:this.id==='miniMapCanvas'?176:options.height||600};}
    getContext(){return ctx;}
    addEventListener(type,fn){(this.events[type]??=[]).push(fn);}
    removeEventListener(type,fn){this.events[type]=(this.events[type]||[]).filter(f=>f!==fn);}
    emit(type,event={}){const e={target:this,currentTarget:this,preventDefault(){this.defaultPrevented=true;},stopPropagation(){},...event};for(const fn of [...(this.events[type]||[])])fn(e);return e;}
    click(){if(!this.disabled)this.emit('click');}
    setAttribute(k,v){this.attributes[k]=String(v);if(k==='class'){this.classList.add(...String(v).split(/\s+/));}if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=String(v);if(k==='value')this.value=String(v);}
    getAttribute(k){return this.attributes[k]??null;}
    appendChild(el){
      if(el.parentNode)el.parentNode.children=el.parentNode.children.filter(child=>child!==el);
      this.children.push(el);el.parentNode=this;
      const register=node=>{if(node.id)elements.set(node.id,node);node.children.forEach(register);};
      register(el);return el;
    }
    append(...els){els.forEach(el=>this.appendChild(el));}
    replaceChildren(...els){
      const unregister=node=>{if(node.id&&elements.get(node.id)===node)elements.delete(node.id);node.children.forEach(unregister);};
      this.children.forEach(el=>{el.parentNode=null;unregister(el);});this.children=[];
      this.append(...els);
    }
    remove(){}
    focus(){document.activeElement=this;}
    setPointerCapture(){}
    releasePointerCapture(){}
    hasPointerCapture(){return true;}
    closest(selector){return selector[0]==='.'&&this.classList.contains(selector.slice(1).split('.')[0])?this:null;}
    set innerHTML(value){this._html=String(value);for(const el of this.children){el.parentNode=null;if(el.id&&elements.get(el.id)===el)elements.delete(el.id);}this.children=[];parse(this._html,this);}
    get innerHTML(){return this._html;}
    querySelectorAll(selector){return select(selector,this.children);}
    querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
  }
  function parse(text,parent) {
    for (const m of text.matchAll(/<([a-zA-Z][\w-]*)\b([^>]*)>/g)) {
      const el=new Element('',m[1]);
      for(const a of m[2].matchAll(/([\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g))el.setAttribute(a[1],a[2]??a[3]??'');
      if(el.attributes.id){el.id=el.attributes.id;elements.set(el.id,el);}
      if('disabled' in el.attributes)el.disabled=true;
      el.parentNode=parent;
      parent?.children.push(el);
    }
  }
  function select(selector,arr=[...elements.values()]){
    if(selector.includes(',')){
      const selectors=selector.split(',').map(s=>s.trim());
      return arr.filter(el=>selectors.some(part=>select(part,[el]).length));
    }
    const attribute=selector.match(/\[([\w-]+)(?:="([^"]*)")?\]/);
    if(attribute){
      const tag=selector.slice(0,attribute.index);
      return arr.filter(el=>(!tag||el.tagName.toLowerCase()===tag)&&Object.hasOwn(el.attributes,attribute[1])&&(attribute[2]===undefined||el.attributes[attribute[1]]===attribute[2]));
    }
    const not=selector.match(/:not\(\.([\w-]+)\)/)?.[1];
    const base=selector.replace(/:not\([^)]*\)/g,'');
    return arr.filter(el=> (!not||!el.classList.contains(not)) && (base[0]==='.'?base.slice(1).split('.').every(c=>el.classList.contains(c)):base[0]==='#'?el.id===base.slice(1):el.tagName.toLowerCase()===base));
  }
  const document={
    body:new Element('body','body'), hidden:false, activeElement:null,
    getElementById(id){return elements.get(id)||null;},
    createElement(tag){return new Element('',tag);}, createDocumentFragment(){return new Element('','fragment');},
    querySelectorAll:select,
    addEventListener(type,fn){(listeners.get('doc:'+type)||listeners.set('doc:'+type,[]).get('doc:'+type)).push(fn);}
  };
  parse(html.slice(0,html.indexOf('<script>')),document.body);
  const window={document,devicePixelRatio:options.dpr||1,innerWidth:options.width||948,innerHeight:options.height||600,
    addEventListener(type,fn){(listeners.get(type)||listeners.set(type,[]).get(type)).push(fn);},
    removeEventListener(type,fn){listeners.set(type,(listeners.get(type)||[]).filter(f=>f!==fn));},
    matchMedia(query){return {matches:Boolean(query.includes('prefers-reduced-motion')&&options.reducedMotion),addEventListener(){}};}
  };
  if(options.audioContext)window.AudioContext=options.audioContext;
  const localStorage={
    getItem(k){counts.reads++;if(options.storageReadError)throw new Error('Storage access denied');return storage.get(k)??null;},
    setItem(k,v){counts.writes++;if(options.storageWriteError)throw new Error('Quota exceeded');storage.set(k,String(v));},
    removeItem(k){storage.delete(k);}
  };
  const math=Object.create(Math);math.random=random;
  const sandbox={__audit:null,window,document,localStorage,navigator:{maxTouchPoints:0,vibrate(){}},location:{protocol:'file:'},console,Math:math,
    performance:{now:()=>clock},
    setTimeout(fn,delay=0){const id=++timerId;timers.set(id,{fn,delay,due:clock+delay,repeat:false});return id;},
    clearTimeout(id){timers.delete(id);},
    setInterval(fn,delay=0){const id=++timerId;timers.set(id,{fn,delay,due:clock+delay,repeat:true});return id;},
    clearInterval(id){timers.delete(id);},
    requestAnimationFrame(){return ++timerId;},cancelAnimationFrame(){},Uint8ClampedArray,
    getComputedStyle(){return {width:'196px',height:'176px'};}
  };
  const functions=[...script.matchAll(/^  function (\w+)\(/gm)].map(m=>m[1]);
  const exports=`\n__audit = {${functions.join(',')}, keys, RESORT_CONFIGS, ANGLE_PROFILES, BACKPACK_ITEMS, get state(){return state;}, set state(v){state=v;}, get selectedGameMode(){return selectedGameMode;}, set selectedGameMode(v){selectedGameMode=v;}, get selectedResort(){return selectedResort;}, set selectedResort(v){selectedResort=v;}, get viewW(){return viewW;},get viewH(){return viewH;}};\n`;
  const code=script.replace(/\}\)\(\);\s*$/,exports+'})();');
  vm.createContext(sandbox);
  vm.runInContext(code,sandbox,{filename:SOURCE,lineOffset:1129,timeout:30000});
  function dispatch(type,extra={}){const e={code:'',repeat:false,target:document.body,preventDefault(){this.defaultPrevented=true;},stopPropagation(){},...extra};for(const fn of listeners.get(type)||[])fn(e);return e;}
  function advance(ms){clock+=ms;}
  function runTimers(){for(const [id,timer] of [...timers])if(timer.due<=clock&&timers.has(id)){if(timer.repeat)timer.due=clock+timer.delay;else timers.delete(id);timer.fn();}}
  return {api:sandbox.__audit,document,elements,storage,counts,dispatch,ctx,sandbox,advance,runTimers,listeners};
}
module.exports={makeHarness,SOURCE};
if(require.main===module){const h=makeHarness();console.log(JSON.stringify({boot:'PASS',mode:h.api.state.mode,resorts:Object.keys(h.api.RESORT_CONFIGS),functions:Object.keys(h.api).length,storageReads:h.counts.reads}));}
