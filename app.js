/* Tio Urso Studio Alpha 1.1.12 — mapeamento externo das mangas, preservando edicao independente das cinco areas. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const PRODUCTS = {
  caneca:{name:'Caneca tradicional',w:210,h:97},
  chopp:{name:'Caneca de chopp',w:205,h:145},
  squeeze:{name:'Squeeze 600 ml',w:240,h:150},
  camiseta:{name:'Camiseta',w:210,h:297},
  azulejo20:{name:'Azulejo 20 × 20 cm',w:200,h:200},
  azulejo15:{name:'Azulejo 15 × 15 cm',w:150,h:150},
  azulejo10:{name:'Azulejo 10 × 10 cm',w:100,h:100}
};
const SHIRT_AREAS = {
  frente:{name:'Camiseta · Frente',w:210,h:297,label:'Frente · A4'},
  costas:{name:'Camiseta · Costas',w:210,h:297,label:'Costas · A4'},
  peito:{name:'Camiseta · Peito',w:120,h:120,label:'Peito · 12 × 12 cm'},
  manga_d:{name:'Camiseta · Braço direito',w:90,h:90,label:'Braço direito · 9 × 9 cm'},
  manga_e:{name:'Camiseta · Braço esquerdo',w:90,h:90,label:'Braço esquerdo · 9 × 9 cm'}
};
const art = $('artCanvas'), ctx = art.getContext('2d');
const mock = $('mockCanvas'), mctx = mock.getContext('2d');
const mockSceneCanvas=$('mockSceneCanvas');
const sceneControl=$('sceneControl');
const sceneSelect=$('mockSceneChoice');
const sceneMenuTrigger=$('sceneMenuTrigger');
const sceneMenu=$('sceneMenu');
const sceneTriggerLabel=$('sceneTriggerLabel');
const sceneImagePicker=$('sceneImagePicker');
const mock3dCanvas=$('mock3dCanvas');
const mockStage=$('mockStage');
const mock3d=window.createTioMock3D ? window.createTioMock3D(mock3dCanvas) : null;
window.addEventListener('tio-meshy-ready',()=>{
 if(['caneca','camiseta'].includes(state.product))renderMockup();
});
window.addEventListener('tio-meshy-failed',()=>{
 console.warn('O modelo Meshy não carregou. Mantendo a prévia ilustrativa.');
});
const rotaryProducts=new Set(['caneca','chopp','squeeze','camiseta']);
let state = {product:'caneca',bg:'#ffffff',items:[],selected:null,customFonts:{},mugFinishColor:'#ffffff',mockSceneChoice:'madeira',mockSceneImage:null,mockTableStyle:'madeira',shirtZone:'frente',shirtDesigns:{},shirtColor:'#ffffff',shirtTrimColor:'#d9dee4',shirtCollarColor:'#d9dee4'};
let customSceneImage=null;
const imageCache = new Map();
// Histórico limitado; imagens mantêm a mesma referência de data URI (sem codificar de novo).
// Cada área da camiseta tem suas próprias camadas; só a área ativa usa state.items.
const SHIRT_ZONE_IDS=Object.keys(SHIRT_AREAS);
const productSelectBaseHTML=$('product').innerHTML;
let shirtPickerMode=false;
function syncProductSelector(){
 const picker=$('product');
 const isShirt=state.product==='camiseta';
 if(isShirt&&!shirtPickerMode){
  picker.replaceChildren();
  for(const [id,area] of Object.entries(SHIRT_AREAS)){
   const opt=document.createElement('option');
   opt.value='shirt:'+id;opt.textContent=area.name+' · '+area.w+' × '+area.h+' mm';
   picker.append(opt);
  }
  shirtPickerMode=true;
 }else if(!isShirt&&shirtPickerMode){
  picker.innerHTML=productSelectBaseHTML;
  shirtPickerMode=false;
 }
 picker.value=isShirt?'shirt:'+state.shirtZone:state.product;
 const mugOption=picker.querySelector('option[value="caneca"]');if(mugOption)mugOption.textContent=state.product==='caneca'&&state.mugMode==='360'?'Caneca tradicional 360° · 27 × 9,7 cm':'Caneca tradicional · 21 × 9,7 cm';
}

function cloneShirtDesigns(data=state.shirtDesigns){
 const out={};
 for(const zone of SHIRT_ZONE_IDS){
  const items=data?.[zone]?.items;
  if(Array.isArray(items))out[zone]={items:items.slice(0,150).map(it=>({...it})),bg:data[zone].bg||'#ffffff'};
 }
 return out;
}
function snapshotShirtDesigns(){
 const designs=cloneShirtDesigns();
 if(state.product==='camiseta')designs[state.shirtZone]={items:state.items.map(it=>({...it})),bg:state.bg};
 return designs;
}
function storeActiveShirtArea(){
 if(state.product!=='camiseta')return;
 state.shirtDesigns=state.shirtDesigns||{};
 state.shirtDesigns[state.shirtZone]={items:state.items.map(it=>({...it})),bg:state.bg};
}
function allProjectImageItems(project){
 const images=[...(project.items||[])];
 for(const entry of Object.values(project.mugDesigns||{}))if(Array.isArray(entry?.items))images.push(...entry.items);
 for(const entry of Object.values(project.shirtDesigns||{}))if(Array.isArray(entry?.items))images.push(...entry.items);
 return images.filter(it=>it.kind==='image'&&it.src);
}
function restoreShirtDesignsAfterLoad(data){
 loadMugFields(data);
 // Projetos 360 antigos usavam 230 mm; preserva dimensões e centralização dos elementos.
 if(state.product==='caneca'&&state.mugMode==='360'&&Number(data.mugWrapWidth)!==270){const f=230/270;const migrate=items=>{for(const it of items||[]){it.x=500+(it.x-500)*f;it.y*=f;it.scale=(it.scale||1)*f;}};if(mugZone()==='corpo')migrate(state.items);migrate(state.mugDesigns?.corpo?.items);}
 state.shirtDesigns=cloneShirtDesigns(data.shirtDesigns||{});
 if(state.product==='camiseta'){
  // Compatibilidade com arquivos antigos: a arte em items pertence à área selecionada.
  state.shirtDesigns[state.shirtZone]={items:state.items.map(it=>({...it})),bg:state.bg};
 }
}
function projectForSave(){return {...state,...mugFields(),shirtDesigns:snapshotShirtDesigns(),selected:null};}
const MAX_HISTORY=70;
let history=[],historyCursor=-1,lastHistoryKey=null,lastHistoryAt=0;
let lastLayerSignature='';
function snapshotProject(){
 return {...mugFields(),mugFinishColor:state.mugFinishColor,items:state.items.map(it=>({...it})),selected:state.selected,product:state.product,
 bg:state.bg,shirtZone:state.shirtZone,shirtDesigns:snapshotShirtDesigns(),shirtColor:state.shirtColor,
 shirtTrimColor:state.shirtTrimColor,shirtCollarColor:state.shirtCollarColor};
}
function snapshotSignature(snapshot){
 // A fonte (src) da imagem é imutável. Basta o id para identificar essa imagem.
 const compact=snapshot.items.map(({src,...it})=>it);
 const zones=Object.fromEntries(Object.entries(snapshot.shirtDesigns||{}).map(([zone,data])=>[zone,data.items.map(({src,...it})=>it)]));
 return JSON.stringify([snapshot.product,snapshot.bg,snapshot.shirtZone,snapshot.shirtColor,
 snapshot.shirtTrimColor,snapshot.shirtCollarColor,compact,zones,snapshot.mugMode,snapshot.mugHandle,snapshot.mugZone,snapshot.mugHandleW,snapshot.mugHandleH,snapshot.mugDesigns,snapshot.mugBodyMode,snapshot.mugBodyColor,snapshot.mugStripeColor,snapshot.mugStripeHeight,snapshot.mugFinishColor]);
}
function updateHistoryUI(){
 const previous=historyCursor>0,following=historyCursor>=0&&historyCursor<history.length-1;
 $('undoBtn').disabled=!previous;$('redoBtn').disabled=!following;
 $('historyStatus').textContent=previous||following
  ?`${historyCursor} para desfazer · ${history.length-1-historyCursor} para refazer`
  :'Tudo em ordem · sem alterações pendentes';
}
function resetHistory(){
 const shot=snapshotProject();history=[{shot,signature:snapshotSignature(shot)}];historyCursor=0;
 lastHistoryKey=null;lastHistoryAt=0;updateHistoryUI();
}
function recordHistory(key=null){
 if(historyCursor<0){resetHistory();return;}
 const shot=snapshotProject(),signature=snapshotSignature(shot);
 if(signature===history[historyCursor].signature)return;
 const now=performance.now();
 if(key&&lastHistoryKey===key&&now-lastHistoryAt<900&&historyCursor===history.length-1&&history.length>1){
  history[historyCursor]={shot,signature};
 }else{
  history=history.slice(0,historyCursor+1);history.push({shot,signature});
  if(history.length>MAX_HISTORY)history.shift();
  historyCursor=history.length-1;
 }
 lastHistoryKey=key;lastHistoryAt=now;updateHistoryUI();
}
function restoreHistory(){
 const shot=history[historyCursor]?.shot;if(!shot)return;
 state.items=shot.items.map(it=>({...it}));state.selected=shot.selected;
 state.product=shot.product;loadMugFields(shot);setMugFinish(shot.mugFinishColor||'#ffffff',false);syncMugBodyControls();state.bg=shot.bg;state.shirtZone=shot.shirtZone;
 state.shirtDesigns=cloneShirtDesigns(shot.shirtDesigns||{});
 state.shirtColor=shot.shirtColor;state.shirtTrimColor=shot.shirtTrimColor;
 state.shirtCollarColor=shot.shirtCollarColor;
 if(!state.items.some(it=>it.id===state.selected))state.selected=null;
 for(const it of allProjectImageItems(state)){
  if(!imageCache.has(it.id))decodeImage(it.src).then(img=>{imageCache.set(it.id,img);render();}).catch(()=>{});
 }
 drag=null;activeGuides=null;
 $('product').value=state.product;$('backgroundColor').value=state.bg;
 $('bgColorSample').style.backgroundColor=state.bg;
 updateMeasurements();lastLayerSignature='';render();
 if($('view-mockup').classList.contains('active'))renderMockup();
 updateHistoryUI();
}
function undo(){if(historyCursor<=0)return;historyCursor--;lastHistoryKey=null;restoreHistory();toast('Alteração desfeita.');}
function redo(){if(historyCursor>=history.length-1)return;historyCursor++;lastHistoryKey=null;restoreHistory();toast('Alteração refeita.');}
$('undoBtn').addEventListener('click',undo);
$('redoBtn').addEventListener('click',redo);
document.addEventListener('keydown',event=>{
 const editing=event.target.closest('input, textarea, select, [contenteditable="true"]');
 if(editing||!(event.ctrlKey||event.metaKey)||event.altKey)return;
 const k=event.key.toLowerCase();
 if(k==='z'){event.preventDefault();if(event.shiftKey)redo();else undo();}
 else if(k==='y'){event.preventDefault();redo();}
});

let drag = null, activeGuides = null, toastHandle = null, seq = 0, previewQueued=false;
const fontSelector=$('fontFamily');
const exportChoice=$('exportOrientation');
const exportPreview=$('exportPreview');
const money = value => Number(value || 0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const mmtoPx = (mm,dpi=300) => Math.round(mm/25.4*dpi);
const shirtArea = () => SHIRT_AREAS[state.shirtZone] || SHIRT_AREAS.frente;
const isMug=()=>['caneca','chopp'].includes(state.product);
const mugZone=()=>state.mugZone||'corpo';
const mugArea=()=>({w:state.mugHandleW||80,h:state.mugHandleH||15});
const product = () => state.product==='camiseta' ? shirtArea() : isMug()&&mugZone()==='asa'?mugArea():state.product==='caneca'&&state.mugMode==='360'?{...PRODUCTS.caneca,w:270}:PRODUCTS[state.product];
function mugSnapshot(){const d=structuredClone(state.mugDesigns||{});if(isMug())d[mugZone()]={items:state.items.map(it=>({...it})),bg:state.bg};return d;}
function mugBodyFields(d=state){return {mugBodyMode:['original','colorido','tarja'].includes(d.mugBodyMode)?d.mugBodyMode:'original',mugBodyColor:/^#[0-9a-f]{6}$/i.test(d.mugBodyColor)?d.mugBodyColor:'#ffffff',mugStripeColor:/^#[0-9a-f]{6}$/i.test(d.mugStripeColor)?d.mugStripeColor:'#ffffff',mugStripeHeight:Math.max(45,Math.min(100,Number(d.mugStripeHeight)||80))};}
function mugFields(){return {...mugBodyFields(),mugMode:state.mugMode||'convencional',mugWrapWidth:270,mugHandle:!!state.mugHandle,mugZone:mugZone(),mugHandleW:state.mugHandleW||80,mugHandleH:state.mugHandleH||15,mugDesigns:mugSnapshot()};}
function loadMugFields(d){Object.assign(state,{...mugBodyFields(d),mugMode:d.mugMode==='360'?'360':'convencional',mugHandle:!!d.mugHandle,mugZone:d.mugZone==='asa'&&d.mugHandle?'asa':'corpo',mugHandleW:Number(d.mugHandleW)||80,mugHandleH:Number(d.mugHandleH)||15,mugDesigns:structuredClone(d.mugDesigns||{})});}
function switchMugZone(zone){if(!isMug()||zone===mugZone()||(zone==='asa'&&!state.mugHandle))return;state.mugDesigns=mugSnapshot();state.mugZone=zone;const d=state.mugDesigns[zone];state.items=d?.items?.map(it=>({...it}))||[];state.bg=d?.bg||'#ffffff';state.selected=null;drag=null;activeGuides=null;$('backgroundColor').value=state.bg;$('bgColorSample').style.backgroundColor=state.bg;lastLayerSignature='';updateMeasurements();render();recordHistory();}
function moveMugLayer(){const it=selected();if(!isMug()||!state.mugHandle||!it||it.locked)return;const zone=mugZone()==='asa'?'corpo':'asa',oldW=product().w,moved={...it};state.items=state.items.filter(x=>x.id!==it.id);state.mugDesigns=mugSnapshot();state.mugZone=zone;const d=state.mugDesigns[zone];state.items=d?.items?.map(x=>({...x}))||[];state.bg=d?.bg||'#ffffff';moved.scale=(moved.scale||1)*oldW/product().w;const b=boundsHalfSize(moved);moved.scale*=Math.min(1,450/Math.max(1,b.hx),artH()*.45/Math.max(1,b.hy));moved.x=500;moved.y=artH()/2;state.items.push(moved);state.selected=moved.id;$('backgroundColor').value=state.bg;$('bgColorSample').style.backgroundColor=state.bg;lastLayerSignature='';updateMeasurements();render();recordHistory();toast('Camada transferida para '+zone+'.');}
function mugPanel(){let p=$('mugSurfacePanel');if(!p){p=document.createElement('div');p.id='mugSurfacePanel';p.style.cssText='display:grid;gap:5px;padding:6px;background:#102b42;color:white;border-radius:8px;flex-shrink:0';p.innerHTML='<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><span id="mugModeLabel"></span><label><input type="checkbox" id="mugHandle"> Personalizar asa</label></div><div id="mugHandleControls" style="display:flex;gap:5px;align-items:center;flex-wrap:wrap"><button type="button" id="mugAsa">Asa</button><input aria-label="Largura da asa em mm" id="mugW" type="number" min="5" max="300" style="width:65px"><span>×</span><input aria-label="Altura da asa em mm" id="mugH" type="number" min="5" max="300" style="width:65px"><span>mm</span></div><button type="button" id="mugCorpo">Arte geral</button><canvas id="mugOtherPreview" style="max-height:65px;max-width:100%;object-fit:contain;justify-self:center;background:white"></canvas>';const wrap=$('artCanvasWrap');wrap.parentNode.insertBefore(p,wrap);$('mugHandle').onchange=e=>{if(!e.target.checked)switchMugZone('corpo');state.mugHandle=e.target.checked;render();recordHistory()};$('mugAsa').onclick=()=>switchMugZone('asa');$('mugCorpo').onclick=()=>switchMugZone('corpo');$('mugOtherPreview').onclick=()=>switchMugZone(mugZone()==='asa'?'corpo':'asa');for(const [id,key] of [['mugW','mugHandleW'],['mugH','mugHandleH']])$(id).onchange=e=>{const v=Number(e.target.value);if(v>=5&&v<=300){state[key]=v;updateMeasurements();render();recordHistory()}else render()};}
p.style.display=isMug()?'grid':'none';if(!isMug())return;$('mugModeLabel').textContent=state.mugMode==='360'?'Caneca 360°':'Convencional';$('mugHandle').checked=!!state.mugHandle;$('mugHandleControls').style.display=state.mugHandle?'flex':'none';$('mugCorpo').textContent=mugZone()==='corpo'?'✓ Arte geral':'Editar arte geral';$('mugAsa').textContent=mugZone()==='asa'?'✓ Asa':'Editar asa';$('mugW').value=mugArea().w;$('mugH').value=mugArea().h;const c=$('mugOtherPreview');c.style.display=state.mugHandle?'block':'none';if(state.mugHandle){const z=mugZone()==='asa'?'corpo':'asa',a=z==='asa'?mugArea():state.product==='caneca'&&state.mugMode==='360'?{w:270,h:97}:PRODUCTS[state.product],d=state.mugDesigns?.[z];c.width=500;c.height=Math.max(1,Math.round(500*a.h/a.w));const g=c.getContext('2d');g.fillStyle=d?.bg||'#ffffff';g.fillRect(0,0,c.width,c.height);g.scale(.5,.5);for(const it of d?.items||[])if(!it.hidden)drawElement(g,it,false);c.title='Toque para editar '+z;}}

const artH = () => Math.round(1000 * product().h/product().w);
function toast(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(toastHandle);toastHandle=setTimeout(()=>el.classList.remove('show'),3300);}
function updateMeasurements(){const p=product();$('dims').textContent=`${p.w} × ${p.h} mm`;$('exportSize').textContent=`${p.w} × ${p.h} mm`;$('exportPixels').textContent=`${mmtoPx(p.w)} × ${mmtoPx(p.h)} px`;}
function updateProductSpecificUI(){
 syncProductSelector();
 mugPanel();
 const shirtCard=$('shirtOptionsCard');
 const isShirt=state.product==='camiseta';
 if(shirtCard)shirtCard.hidden=!isShirt;
 if(isShirt){
  $('shirtZone').value=state.shirtZone;
  const designs=snapshotShirtDesigns();
  let filled=0;
  document.querySelectorAll('[data-shirt-area]').forEach(button=>{
   const zone=button.dataset.shirtArea;
   const active=zone===state.shirtZone;
   const count=designs[zone]?.items?.length||0;
   if(count)filled++;
   button.setAttribute('aria-pressed',String(active));
   button.classList.toggle('has-art',count>0);
   button.title=`${SHIRT_AREAS[zone].label} — ${count} camada(s)`;
  });
  $('shirtAreasStatus').textContent=`${filled} de 5 áreas com arte · Editando: ${SHIRT_AREAS[state.shirtZone].label}`;
  $('shirtColor').value=state.shirtColor;
  $('shirtTrimColor').value=state.shirtTrimColor;
  $('shirtCollarColor').value=state.shirtCollarColor;
  ['shirtColor','shirtTrimColor','shirtCollarColor'].forEach(refreshColorTrigger);
 }
}
function canvasFont(it){const family=String(it.font||'Arial').replace(/[\"\\]/g,'');return `bold ${it.fontSize||65}px \"${family}\"`;}
function itemDimensions(it,cache=imageCache){
 if(it.kind==='text'){const size=it.fontSize||65;ctx.save();ctx.font=canvasFont(it);const w=ctx.measureText(it.text||' ').width;ctx.restore();return {w:Math.max(w,20),h:size*1.18};}
 const img=cache.get(it.id);return {w:it.baseW||330,h:it.baseH||(img?330*img.naturalHeight/img.naturalWidth:200)};
}
function drawElement(g,it,selection=false,cache=imageCache){
 const {w,h}=itemDimensions(it,cache);g.save();g.globalAlpha=Math.max(0,Math.min(1,Number(it.opacity ?? 1)));g.translate(it.x,it.y);g.rotate((it.rotation||0)*Math.PI/180);g.scale(it.scale||1,it.scale||1);
 if(it.kind==='text'){
  const size=it.fontSize||65;
  g.font=canvasFont(it);g.textBaseline='middle';g.textAlign='center';
  if(it.twoTone){const fill=g.createLinearGradient(0,-size*.6,0,size*.6);fill.addColorStop(0,it.color||'#123b62');fill.addColorStop(1,it.color2||'#00d3e7');g.fillStyle=fill;}
  else g.fillStyle=it.color||'#123b62';
  g.lineJoin='round';
  if((it.outlineSize||0)>0){g.strokeStyle=it.outlineColor||'#ffffff';g.lineWidth=(it.outlineSize||0)*2;g.strokeText(it.text||' ',0,0);}
  if((it.shadowBlur||0)>0){g.shadowColor=it.shadowColor||'#293f4b';g.shadowBlur=it.shadowBlur||0;g.shadowOffsetX=4;g.shadowOffsetY=4;}
  g.fillText(it.text||' ',0,0);
}
 else{const img=cache.get(it.id);if(img?.complete&&img.naturalWidth)g.drawImage(img,-w/2,-h/2,w,h);}
 // A borda de seleção agora é um overlay HTML com alças, nunca vai para PNG/MP4.
 g.restore();
}
function paintSurface(target,selection=false){
 const H=artH();target.canvas.width=1000;target.canvas.height=H;
 target.fillStyle=state.bg;target.fillRect(0,0,1000,H);
 for(const it of state.items)if(!it.hidden)drawElement(target,it,selection&&it.id===state.selected);
}
// Guias são pintadas somente no canvas do editor e NUNCA no mockup ou no PNG/PDF.
function drawGuideLine(type,coord,vertical){
 const H=artH(),color=type==='center'?'#00a8d6':'#e13e52';
 ctx.save();ctx.strokeStyle='#ffffff';ctx.lineWidth=6;ctx.setLineDash([]);
 ctx.beginPath();if(vertical){ctx.moveTo(Math.max(3,Math.min(997,coord)),0);ctx.lineTo(Math.max(3,Math.min(997,coord)),H);}else{ctx.moveTo(0,Math.max(3,Math.min(H-3,coord)));ctx.lineTo(1000,Math.max(3,Math.min(H-3,coord)));}ctx.stroke();
 ctx.strokeStyle=color;ctx.lineWidth=3;ctx.setLineDash(type==='center'?[14,8]:[9,5]);ctx.stroke();ctx.setLineDash([]);
 const label=type==='center'?'CENTRO':'LIMITE';ctx.font='bold 19px Arial';ctx.textBaseline='middle';ctx.textAlign='left';
 const tx=vertical?Math.min(Math.max(coord+7,6),1000-106):11;
 const ty=vertical?34:Math.min(Math.max(coord-30,24),H-24);
 ctx.fillStyle=color;ctx.fillRect(tx,ty-12,100,27);ctx.fillStyle='#ffffff';ctx.fillText(label,tx+7,ty+1);
 ctx.restore();
}
function drawSmartGuides(){
 if(!activeGuides||!$('smartGuidesToggle').checked)return;
 for(const guide of activeGuides.x||[])drawGuideLine(guide.type,guide.line,true);
 for(const guide of activeGuides.y||[])drawGuideLine(guide.type,guide.line,false);
}
// Alpha 1.1.3: toolbar contextual e alças posicionadas sobre o canvas.
function updateSelectionOverlay(){
 const it=selected();
 const toolbar=$('quickLayerTools'),overlay=$('selectionOverlay'),outline=$('selectionOutline');
 if(toolbar.hidden!==!it)toolbar.hidden=!it;
 const hideOverlay=!it||!!it.hidden||!!it.locked;if(overlay.hidden!==hideOverlay)overlay.hidden=hideOverlay;
 if(!it){$('quickOpacityPanel').hidden=true;$('quickOpacity').setAttribute('aria-expanded','false');return;}
 $('quickLock').setAttribute('aria-pressed',String(!!it.locked));
 $('quickLock').setAttribute('aria-label',it.locked?'Desbloquear camada':'Bloquear camada');
 $('quickLockIcon').textContent=it.locked?'🔒':'🔓';
 $('quickLockLabel').textContent=it.locked?'Destravar':'Travar';
 $('quickDuplicate').disabled=state.items.length>=150;
 const opacity=Math.round(100*Math.max(0,Math.min(1,Number(it.opacity??1))));
 if(document.activeElement!==$('quickOpacityRange'))$('quickOpacityRange').value=String(opacity);
 $('quickOpacityValue').textContent=opacity+'%';
 $('quickOpacityRange').disabled=!!it.locked;
 $('quickToggleVisibility').textContent=it.hidden?'◉ Mostrar camada':'◌ Ocultar camada';
 const rect=art.getBoundingClientRect();
 if(!rect.width||!rect.height)return;
 const {w,h}=itemDimensions(it);
 outline.style.left=(it.x*rect.width/1000)+'px';
 outline.style.top=(it.y*rect.height/artH())+'px';
 outline.style.width=(w*(it.scale||1)*rect.width/1000)+'px';
 outline.style.height=(h*(it.scale||1)*rect.height/artH())+'px';
 outline.style.transform=`translate(-50%,-50%) rotate(${it.rotation||0}deg)`;
 // Indicador exclusivamente visual do editor, independente da rotação da alça.
 let angleLabel=$('selectionAngleLabel');
 if(!angleLabel){
   angleLabel=document.createElement('span');angleLabel.id='selectionAngleLabel';
   angleLabel.style.cssText='position:absolute;z-index:5;pointer-events:none;white-space:nowrap;transform:translateX(-50%);background:#0b2036;color:#63e3eb;border:1px solid #63e3eb;border-radius:8px;padding:4px 8px;font:bold 13px system-ui;line-height:18px;box-shadow:0 2px 6px #0003';
   overlay.append(angleLabel);
 }
 const raw=Number(it.rotation)||0;
 const angle=((raw%360)+360)%360;
 const shown=(Math.round(angle*10)/10)%360;
 angleLabel.textContent=String(shown).replace('.',',')+'°';
 const radians=raw*Math.PI/180;
 const halfW=w*(it.scale||1)*rect.width/2000;
 const halfH=h*(it.scale||1)*rect.height/(2*artH());
 const extentY=Math.abs(Math.sin(radians))*halfW+Math.abs(Math.cos(radians))*halfH;
 const cx=it.x*rect.width/1000,cy=it.y*rect.height/artH();
 angleLabel.style.left=Math.max(30,Math.min(rect.width-30,cx))+'px';
 angleLabel.style.top=Math.max(0,Math.min(rect.height-28,cy-extentY-34))+'px';
}
$('quickDuplicate').addEventListener('click',duplicateLayer);
$('quickDelete').addEventListener('click',deleteLayer);
$('quickLock').addEventListener('click',()=>{
 const it=selected();if(!it)return;it.locked=!it.locked;
 render();recordHistory();
});
$('quickOpacity').addEventListener('click',()=>{
 const panel=$('quickOpacityPanel');panel.hidden=!panel.hidden;
 $('quickOpacity').setAttribute('aria-expanded',String(!panel.hidden));
});
$('quickOpacityRange').addEventListener('input',e=>{
 const it=selected();if(!it||it.locked)return;
 it.opacity=Number(e.target.value)/100;
 render();recordHistory('opacity:'+it.id);
});
$('quickOpacityRange').addEventListener('change',()=>{lastHistoryKey=null;});
$('quickToggleVisibility').addEventListener('click',()=>{
 const it=selected();if(!it)return;it.hidden=!it.hidden;
 render();recordHistory();
});
let manualHandleGesture=null;
const handleSigns={tl:[-1,-1],tr:[1,-1],bl:[-1,1],br:[1,1]};
const inverseRotation=(dx,dy,rotation)=>{
 const c=Math.cos(rotation),s=Math.sin(rotation);
 return {x:dx*c+dy*s,y:-dx*s+dy*c};
};
$('selectionOverlay').addEventListener('pointerdown',event=>{
 const handle=event.target.closest('[data-edit-handle]');if(!handle)return;
 const it=selected();if(!it||it.hidden||it.locked)return;
 if(event.pointerType==='mouse'&&event.button!==0)return;
 event.preventDefault();event.stopPropagation();
 const kind=handle.dataset.editHandle;
 const rotation=(it.rotation||0)*Math.PI/180,scale=it.scale||1;
 const {w,h}=itemDimensions(it);
 const g={id:it.id,pointerId:event.pointerId,kind,rotation,startRotation:it.rotation||0,lastPointerAngle:0,totalAngle:0,w,h,startScale:scale,startX:it.x,startY:it.y,changed:false};
 if(kind==='rotate')g.lastPointerAngle=Math.atan2(pointerCoord(event).y-it.y,pointerCoord(event).x-it.x);
 else{
   const [sx,sy]=handleSigns[kind],c=Math.cos(rotation),s=Math.sin(rotation);
   g.sx=sx;g.sy=sy;
   g.anchorX=it.x+(c*(-sx*w/2)-s*(-sy*h/2))*scale;
   g.anchorY=it.y+(s*(-sx*w/2)+c*(-sy*h/2))*scale;
 }
 manualHandleGesture=g;
 try{handle.setPointerCapture(event.pointerId);}catch(_){ }
});
$('selectionOverlay').addEventListener('pointermove',event=>{
 const g=manualHandleGesture;if(!g||g.pointerId!==event.pointerId)return;
 const it=selected();if(!it||it.id!==g.id)return;
 event.preventDefault();event.stopPropagation();
 const pt=pointerCoord(event);
 if(g.kind==='rotate'){
   const a=Math.atan2(pt.y-g.startY,pt.x-g.startX);
   g.totalAngle+=Math.atan2(Math.sin(a-g.lastPointerAngle),Math.cos(a-g.lastPointerAngle));
   g.lastPointerAngle=a;
   it.rotation=g.startRotation+g.totalAngle*180/Math.PI;
 }else{
   const local=inverseRotation(pt.x-g.anchorX,pt.y-g.anchorY,g.rotation);
   const wanted=(local.x*g.sx*g.w+local.y*g.sy*g.h)/(g.w*g.w+g.h*g.h);
   const scale=Math.max(.1,Math.min(8,wanted));
   const c=Math.cos(g.rotation),s=Math.sin(g.rotation);
   it.scale=scale;
   it.x=g.anchorX+(c*g.sx*g.w/2-s*g.sy*g.h/2)*scale;
   it.y=g.anchorY+(s*g.sx*g.w/2+c*g.sy*g.h/2)*scale;
 }
 g.changed=true;updateLimitGuides(it);render();
});
function endManualHandleGesture(event){
 const g=manualHandleGesture;if(!g||g.pointerId!==event.pointerId)return;
 event.preventDefault();event.stopPropagation();
 manualHandleGesture=null;activeGuides=null;
 if(g.changed)recordHistory();
 render();
}
['pointerup','pointercancel','lostpointercapture'].forEach(type=>$('selectionOverlay').addEventListener(type,endManualHandleGesture));
window.addEventListener('resize',()=>{if($('view-editor').classList.contains('active'))updateSelectionOverlay();});

function render(){shirtArtworksCache=null;paintSurface(ctx,false);drawSmartGuides();updateControls();renderLayers();updateProductSpecificUI();queueExportPreview();updateSelectionOverlay();window.dispatchEvent(new Event('tio-editor-render'));}
function selected(){return state.items.find(it=>it.id===state.selected);}
function layerName(it){return it.label || (it.kind==='text'?(it.text?.trim()||'Texto sem conteúdo').slice(0,46):'Imagem '+it.id);}
function renderLayers(){
 const layers=$('layersList');if(!layers)return;
 const signature=state.items.map(it=>[it.id,it.kind,layerName(it),!!it.hidden,!!it.locked,Math.round(100*(it.opacity??1))].join(':')).join('|')+'|'+state.selected;
 const current=selected(),idx=state.items.findIndex(it=>it.id===state.selected);
 $('layerTotal').textContent=state.items.length===1?'1 camada':state.items.length+' camadas';
 $('layerMoveUp').disabled=!current||idx===state.items.length-1;
 $('layerMoveDown').disabled=!current||idx<=0;
 $('layerRename').disabled=!current;
 if(signature===lastLayerSignature)return;
 lastLayerSignature=signature;layers.replaceChildren();
 if(!state.items.length){const empty=document.createElement('p');empty.className='layers-empty';empty.textContent='Sua arte ainda está vazia. Adicione texto ou imagem para criar uma camada.';layers.append(empty);return;}
 for(let i=state.items.length-1;i>=0;i--){
  const it=state.items[i],row=document.createElement('div');row.className='layer-row';
  if(it.id===state.selected)row.classList.add('is-selected');
  if(it.hidden)row.classList.add('is-hidden');
  if(it.locked)row.classList.add('is-locked');
  const select=document.createElement('button');select.type='button';select.className='layer-select';
  select.dataset.layerAction='select';select.dataset.layerId=it.id;
  select.setAttribute('aria-pressed',String(it.id===state.selected));
  const mini=document.createElement('span');mini.className='layer-thumb';
  if(it.kind==='image'){
   const pic=document.createElement('img');pic.src=it.src;pic.alt='';pic.loading='lazy';mini.append(pic);
  }else mini.textContent='T';
  const description=document.createElement('span');description.className='layer-description';
  const title=document.createElement('strong');title.textContent=layerName(it);
  const sub=document.createElement('small');sub.textContent=[it.kind==='image'?'Imagem':'Texto',it.locked?'Bloqueada':null,it.hidden?'Oculta':null,(it.opacity??1)<1?Math.round((it.opacity??1)*100)+'%':null].filter(Boolean).join(' · ');
  description.append(title,sub);select.append(mini,description);
  const eye=document.createElement('button');eye.className='layer-icon';eye.type='button';
  eye.dataset.layerAction='visibility';eye.dataset.layerId=it.id;
  eye.textContent=it.hidden?'◌':'◉';eye.title=it.hidden?'Mostrar camada':'Ocultar camada';eye.setAttribute('aria-label',eye.title);eye.setAttribute('aria-pressed',String(!it.hidden));
  const lock=document.createElement('button');lock.className='layer-icon';lock.type='button';
  lock.dataset.layerAction='lock';lock.dataset.layerId=it.id;lock.textContent=it.locked?'🔒':'🔓';
  lock.title=it.locked?'Desbloquear camada':'Bloquear camada';lock.setAttribute('aria-label',lock.title);lock.setAttribute('aria-pressed',String(it.locked));
  row.append(select);layers.append(row);
 }
}
function reorderLayer(delta){
 const i=state.items.findIndex(it=>it.id===state.selected),j=i+delta;
 if(i<0||j<0||j>=state.items.length)return;
 [state.items[i],state.items[j]]=[state.items[j],state.items[i]];
 render();recordHistory();
}
function deleteLayer(){
 if(!selected()){toast('Selecione uma camada primeiro.');return;}
 state.items=state.items.filter(it=>it.id!==state.selected);state.selected=null;
 render();recordHistory();toast('Camada excluída.');
}
function duplicateLayer(){
 const it=selected();if(!it)return;
 if(state.items.length>=150){toast('Limite de 150 camadas atingido.');return;}
 const index=state.items.findIndex(item=>item.id===it.id);
 const copy={...it,id:'e'+(++seq),x:it.x+24,y:it.y+24,locked:false,hidden:false};
 if(it.label)copy.label=it.label+' (cópia)';
 state.items.splice(index+1,0,copy);
 if(copy.kind==='image'){
  const img=imageCache.get(it.id);
  if(img)imageCache.set(copy.id,img);
  else decodeImage(copy.src).then(loaded=>{imageCache.set(copy.id,loaded);render();}).catch(()=>{});
 }
 state.selected=copy.id;render();recordHistory();toast('Camada duplicada.');
}
$('layersList').addEventListener('click',ev=>{
 const target=ev.target.closest('[data-layer-action]');if(!target)return;
 const id=target.dataset.layerId,it=state.items.find(item=>item.id===id);if(!it)return;
 const action=target.dataset.layerAction;
 if(action==='select'){state.selected=id;render();return;}
 if(action==='visibility')it.hidden=!it.hidden;
 if(action==='lock')it.locked=!it.locked;
 render();recordHistory();
});
$('layerMoveUp').addEventListener('click',()=>reorderLayer(1));
$('layerMoveDown').addEventListener('click',()=>reorderLayer(-1));
$('layerRename').addEventListener('click',()=>{
 const it=selected();if(!it)return;
 const label=window.prompt('Nome desta camada:',layerName(it));
 if(label===null)return;
 if(!label.trim()){toast('Informe um nome para a camada.');return;}
 it.label=label.trim().slice(0,70);render();recordHistory();
});

function updateControls(){
 const it=selected();$('selectionControls').hidden=!it||it.kind!=='text';if(!it)return;
 $('selectionControls').classList.toggle('layer-locked',!!it.locked);
 $('selectionControls').querySelectorAll('input,select,button').forEach(el=>{el.disabled=!!it.locked;});
 $('textControls').hidden=it.kind!=='text';$('textEffects').hidden=it.kind!=='text';$('colorControl').hidden=it.kind!=='text';$('fontFamily').parentElement.hidden=it.kind!=='text';
 if(it.kind==='text'){$('textValue').value=it.text;$('textColor').value=it.color;$('fontFamily').value=it.font||'Arial';updateFontSample(it.font||'Arial');$('textColorSample').style.backgroundColor=it.color||'#123b62';$('fontSelectedName').textContent=state.customFonts[it.font]?.label||fontLibrary[it.font]?.label||it.font||'Arial';$('fontSelectedName').style.fontFamily=`"${String(it.font||'Arial').replace(/["\\]/g,'')}",sans-serif`;}
 if(it.kind==='text'){
  $('twoToneToggle').checked=!!it.twoTone;$('textColor2').value=it.color2||'#00d3e7';
  $('outlineColor').value=it.outlineColor||'#ffffff';$('outlineSize').value=it.outlineSize||0;
  $('outlineSizeValue').textContent=it.outlineSize||0;
  $('textShadow').value=it.shadowBlur||0;$('textShadowValue').textContent=it.shadowBlur||0;
  $('shadowColor').value=it.shadowColor||'#293f4b';
 }
}
function createText(){openTextComposer(false);}
function openTextComposer(edit=false){
 if($('newTextDialog'))return;
 const original=edit?selected():null;
 if(edit&&(!original||original.kind!=='text'||original.locked)){toast('Selecione um texto desbloqueado.');return;}
 if(!edit&&state.items.length>=150){toast('Limite de 150 camadas atingido.');return;}
 const draft={kind:'text',text:'',color:'#123b62',font:'Arial',fontSize:64,twoTone:false,color2:'#00d3e7',outlineSize:0,outlineColor:'#ffffff',shadowBlur:0,shadowColor:'#293f4b',...original};
 const d=document.createElement('dialog');d.id='newTextDialog';d.setAttribute('aria-labelledby','newTextTitle');
 d.innerHTML='<form id="newTextForm"><div class="draft-head"><h2 id="newTextTitle"></h2><p>Prepare o texto e confira a prévia antes de confirmar.</p></div><div class="draft-scroll"><label for="newTextDraft">Texto</label><input id="newTextDraft" type="text" maxlength="120" placeholder="Escreva aqui..." autocomplete="off" required><canvas id="draftTextPreview" width="720" height="180" aria-label="Prévia do texto"></canvas><label for="draftChooseFont">Fonte</label><select id="draftFont" hidden></select><button id="draftChooseFont" type="button" aria-expanded="false"><span id="draftSelectedFont"></span><span>Explorar fontes ›</span></button><section id="draftFontGalleryPanel" hidden aria-label="Galeria de fontes"><div class="draft-font-tabs"><button type="button" data-draft-font-category="Convencionais">Convencionais</button><button type="button" data-draft-font-category="Divertidas">Divertidas</button><button type="button" data-draft-font-category="Formais">Formais</button><button type="button" data-draft-font-category="Minhas fontes">Minhas fontes</button></div><input id="draftFontSearch" type="search" placeholder="Buscar fonte pelo nome..." aria-label="Buscar fontes"><div id="draftFontGallery"></div><button id="draftImportFont" type="button">＋ Importar fontes TTF/OTF</button><small id="draftFontStatus" aria-live="polite"></small></section><div class="draft-grid"><label>Cor do texto<input id="draftColor" type="color"></label><label class="draft-check"><input id="draftGradient" type="checkbox"> Duas cores / degradê</label><label>Segunda cor<input id="draftColor2" type="color"></label><label>Cor do contorno<input id="draftOutlineColor" type="color"></label><label>Espessura do contorno <output id="draftOutlineValue"></output><input id="draftOutline" type="range" min="0" max="20" step="1"></label><label>Cor da sombra<input id="draftShadowColor" type="color"></label><label>Desfoque da sombra <output id="draftShadowValue"></output><input id="draftShadow" type="range" min="0" max="22" step="1"></label></div></div><div class="new-text-actions"><button id="cancelNewText" type="button">Cancelar</button><button id="insertNewText" type="submit">Inserir na arte</button></div></form>';
 document.body.append(d);
 const field=$('newTextDraft'),insert=$('insertNewText'),form=$('newTextForm'),font=$('draftFont'),picker=$('fontPicker');
 const anchor=document.createComment('fontPicker');picker.before(anchor);d.append(picker);
 $('newTextTitle').textContent=edit?'Editar texto':'Adicionar texto';insert.textContent=edit?'Aplicar alterações':'Inserir na arte';
 field.value=draft.text||'';
 $('draftColor').value=draft.color||'#123b62';$('draftGradient').checked=!!draft.twoTone;$('draftColor2').value=draft.color2||'#00d3e7';
 $('draftOutlineColor').value=draft.outlineColor||'#ffffff';$('draftOutline').value=draft.outlineSize||0;$('draftShadowColor').value=draft.shadowColor||'#293f4b';$('draftShadow').value=draft.shadowBlur||0;
 let draftCategory='Convencionais';
 const fontPanel=$('draftFontGalleryPanel'),fontButton=$('draftChooseFont'),fontSearch=$('draftFontSearch');
 function updateFontChoices(){const value=font.value||draft.font||'Arial';font.replaceChildren(...[...fontSelector.options].map(o=>new Option(o.text,o.value)));font.value=value;if(!font.value)font.value='Arial';}
 function paintFontCards(){
  const chosen=$('draftSelectedFont');chosen.textContent=font.selectedOptions[0]?.text||'Arial';chosen.style.fontFamily=font.value;
  if(fontPanel.hidden)return;
  const list=$('draftFontGallery');list.replaceChildren();
  const query=fontSearch.value.trim().toLocaleLowerCase('pt-BR');
  for(const tab of fontPanel.querySelectorAll('[data-draft-font-category]'))tab.setAttribute('aria-pressed',String(tab.dataset.draftFontCategory===draftCategory));
  for(const option of fontSelector.options){
   if(fontGroup(option)!==draftCategory||!option.text.toLocaleLowerCase('pt-BR').includes(query))continue;
   const card=document.createElement('button');card.type='button';card.className='draft-font-card';card.setAttribute('aria-pressed',String(option.value===font.value));
   const sample=document.createElement('span');sample.className='draft-font-sample';sample.textContent=field.value.trim()||'Tio Urso';sample.style.fontFamily=option.value;
   const label=document.createElement('span');label.className='draft-font-name';label.textContent=option.text;
   card.append(sample,label);card.onclick=()=>{font.value=option.value;preview();fontPanel.hidden=true;fontButton.setAttribute('aria-expanded','false');document.fonts?.load(canvasFont(draft)).then(preview).catch(()=>{});};list.append(card);
  }
  if(!list.children.length){const note=document.createElement('p');note.textContent=draftCategory==='Minhas fontes'?'Nenhuma fonte importada encontrada.':'Nenhuma fonte encontrada.';list.append(note);}
 }
 fontButton.onclick=()=>{fontPanel.hidden=!fontPanel.hidden;fontButton.setAttribute('aria-expanded',String(!fontPanel.hidden));if(!fontPanel.hidden){const opt=[...fontSelector.options].find(o=>o.value===font.value);draftCategory=opt?fontGroup(opt):'Convencionais';fontSearch.value='';paintFontCards();}};
 fontPanel.querySelectorAll('[data-draft-font-category]').forEach(tab=>tab.onclick=()=>{draftCategory=tab.dataset.draftFontCategory;fontSearch.value='';paintFontCards();});
 fontSearch.addEventListener('input',ev=>{ev.stopPropagation();paintFontCards();});
 function readDraft(){Object.assign(draft,{text:field.value,font:font.value||'Arial',color:$('draftColor').value,twoTone:$('draftGradient').checked,color2:$('draftColor2').value,outlineColor:$('draftOutlineColor').value,outlineSize:+$('draftOutline').value,shadowColor:$('draftShadowColor').value,shadowBlur:+$('draftShadow').value});}
 function preview(){
  if(!d.isConnected)return;
  readDraft();paintFontCards();insert.disabled=!draft.text.trim();$('draftColor2').disabled=!draft.twoTone;$('draftOutlineValue').textContent=draft.outlineSize;$('draftShadowValue').textContent=draft.shadowBlur;
  const c=$('draftTextPreview'),g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);g.fillStyle=state.bg||'#ffffff';g.fillRect(0,0,c.width,c.height);
  const it={...draft,text:draft.text||'Prévia do texto',x:c.width/2,y:c.height/2,rotation:0,scale:1,opacity:1,hidden:false};
  const b=boundsHalfSize(it);it.scale=Math.min(1,320/Math.max(1,b.hx+it.outlineSize+it.shadowBlur),70/Math.max(1,b.hy+it.outlineSize+it.shadowBlur));drawElement(g,it,false);
 }
 function onFonts(){updateFontChoices();if(!fontPanel.hidden&&fontImportBusy)draftCategory='Minhas fontes';preview();}
 function close(){window.removeEventListener('tio-font-options',onFonts);anchor.replaceWith(picker);if(d.open)d.close();d.remove();}
 updateFontChoices();preview();window.addEventListener('tio-font-options',onFonts);
 $('draftImportFont').addEventListener('click',()=>picker.click());
 form.addEventListener('input',preview);
 font.addEventListener('change',()=>{preview();document.fonts?.load(canvasFont(draft)).then(preview).catch(()=>{});});
 $('cancelNewText').addEventListener('click',close);d.addEventListener('cancel',ev=>{ev.preventDefault();close();});
 form.addEventListener('submit',ev=>{
  ev.preventDefault();readDraft();const value=draft.text.trim();if(!value)return;
  if(edit&&(!state.items.includes(original)||original.locked)){close();toast('O texto não está mais disponível.');return;}
  if(!edit&&state.items.length>=150){close();toast('Limite de 150 camadas atingido.');return;}
  if(fontLibrary[draft.font])state.customFonts[draft.font]={...fontLibrary[draft.font]};
  if(edit){Object.assign(original,{...draft,text:value});state.selected=original.id;}
  else{const it={...draft,id:'e'+(++seq),text:value,x:500,y:artH()/2,scale:1,rotation:0};const b=boundsHalfSize(it);it.scale*=Math.min(1,450/Math.max(1,b.hx),artH()*.45/Math.max(1,b.hy));state.items.push(it);state.selected=it.id;}
  close();render();recordHistory();toast(edit?'Texto atualizado.':'Texto inserido na arte.');
 });
 try{d.showModal();}catch(e){close();toast('Não foi possível abrir o editor de texto.');}
}
window.tioEditText=()=>openTextComposer(true);
window.tioSelected=selected;
window.tioProduct=()=>state.product;
window.tioRefreshSelection=updateSelectionOverlay;
async function loadFileAsImage(file){
 if(!file||!file.type.startsWith('image/'))throw new Error('Selecione uma imagem PNG ou JPG.');
 if(file.size>25*1024*1024)throw new Error('Imagem muito grande. Escolha arquivo de até 25 MB.');
 const src=await new Promise((resolve,reject)=>{const rd=new FileReader();rd.onload=()=>resolve(rd.result);rd.onerror=()=>reject(new Error('Falha na leitura da imagem.'));rd.readAsDataURL(file);});
 const img=await decodeImage(src);
 // Reduz uma imagem grande mantendo transparência PNG quando pertinente.
 const max=1700,ratio=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
 if(ratio>=1)return src;
 const c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*ratio);c.height=Math.round(img.naturalHeight*ratio);c.getContext('2d').drawImage(img,0,0,c.width,c.height);
 return c.toDataURL(file.type==='image/png'?'image/png':'image/jpeg',.88);
}
function decodeImage(src){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('Imagem inválida ou incompatível.'));img.src=src;});}
async function setCustomSceneFromFile(file){
 if(!file)return false;
 const src=await loadFileAsImage(file);
 const img=await decodeImage(src);
 state.mockSceneImage=src;
 customSceneImage=img;
 state.mockSceneChoice='imagem';
 sceneSelect.value='imagem';
 updateSceneMenuUI();
 return true;
}
function openScenePicker(){
 if(!sceneImagePicker)return;
 try{
   if(typeof sceneImagePicker.showPicker==='function'){
     sceneImagePicker.showPicker();
     return;
   }
 }catch(_error){}
 sceneImagePicker.click();
}
async function addImage(file){if(!file)return;try{const src=await loadFileAsImage(file),img=await decodeImage(src);const w=Math.min(480,img.naturalWidth),h=w*img.naturalHeight/img.naturalWidth;const it={id:'e'+(++seq),kind:'image',src,baseW:w,baseH:h,x:500,y:artH()/2,scale:1,rotation:0};imageCache.set(it.id,img);state.items.push(it);state.selected=it.id;render();recordHistory();toast('Imagem adicionada! Arraste para mover.');}catch(e){toast(e.message);}}
function setProduct(key){
 if(!PRODUCTS[key]||state.product===key)return;
 if(isMug()&&mugZone()==='asa')switchMugZone('corpo');
 const wasShirt=state.product==='camiseta';
 if(wasShirt)storeActiveShirtArea();
 const oldH=artH(),prevRatio=state.items.map(it=>it.y/oldH);
 state.product=key;
 if(key==='camiseta'){
  const first=state.shirtDesigns?.[state.shirtZone];
  if(first){state.items=first.items.map(it=>({...it}));state.bg=first.bg||'#ffffff';state.selected=null;}
  else state.items.forEach((it,i)=>it.y=prevRatio[i]*artH());
  mockAngle=({frente:0,costas:180,peito:0,manga_d:65,manga_e:-65})[state.shirtZone]??0;
 }else state.items.forEach((it,i)=>it.y=prevRatio[i]*artH());
 lastLayerSignature='';updateMeasurements();render();recordHistory();
 if(document.getElementById('view-mockup')?.classList.contains('active'))renderMockup();
}
function setShirtZone(zone){
 if(state.product!=='camiseta'||!SHIRT_AREAS[zone]||zone===state.shirtZone)return;
 storeActiveShirtArea();
 state.shirtZone=zone;
 const next=state.shirtDesigns[zone];
 state.items=next?.items?.map(it=>({...it}))||[];
 state.bg=next?.bg||'#ffffff';state.selected=null;
 $('backgroundColor').value=state.bg;$('bgColorSample').style.backgroundColor=state.bg;
 mockAngle=({frente:0,costas:180,peito:0,manga_d:65,manga_e:-65})[zone]??0;
 lastLayerSignature='';updateMeasurements();render();recordHistory();
 if(document.getElementById('view-mockup')?.classList.contains('active'))renderMockup();
}
function pointerCoord(ev){const r=art.getBoundingClientRect();return {x:(ev.clientX-r.left)/r.width*1000,y:(ev.clientY-r.top)/r.height*artH()};}
function itemAt(pt){for(let i=state.items.length-1;i>=0;i--){const it=state.items[i];if(it.hidden||it.locked)continue;const {w,h}=itemDimensions(it),r=-(it.rotation||0)*Math.PI/180,dx=pt.x-it.x,dy=pt.y-it.y,s=it.scale||1;const lx=(dx*Math.cos(r)-dy*Math.sin(r))/s,ly=(dx*Math.sin(r)+dy*Math.cos(r))/s;const rect=art.getBoundingClientRect(),pad=(it.kind==='text'?10:6)*1000/Math.max(1,rect.width)/s;if(Math.abs(lx)<=w/2+pad&&Math.abs(ly)<=h/2+pad)return it;}return null;}
// Referências do Canva: centro da página e as quatro bordas da arte.
// O cálculo usa o retângulo delimitador visível, inclusive quando a imagem está rotacionada.
function boundsHalfSize(it){
 const {w,h}=itemDimensions(it),r=(it.rotation||0)*Math.PI/180,s=it.scale||1;
 return {hx:(Math.abs(w*Math.cos(r))+Math.abs(h*Math.sin(r)))*s/2,
         hy:(Math.abs(w*Math.sin(r))+Math.abs(h*Math.cos(r)))*s/2};
}
function pickGuide(center,half,canvasSize,tolerance){
 const candidates=[{delta:canvasSize/2-center,line:canvasSize/2,type:'center'}];
 // Se o elemento é maior que a arte, não tentamos encaixá-lo nas duas bordas.
 if(half*2<=canvasSize){
  candidates.push({delta:half-center,line:0,type:'edge'});
  candidates.push({delta:canvasSize-half-center,line:canvasSize,type:'edge'});
 }
 const found=candidates.filter(c=>Math.abs(c.delta)<=tolerance).sort((a,b)=>Math.abs(a.delta)-Math.abs(b.delta))[0];
 return found||null;
}
function snapDraggedItem(it){
 activeGuides=null;if(!$('smartGuidesToggle').checked)return;
 const box=art.getBoundingClientRect(),{hx,hy}=boundsHalfSize(it);
 // Distância de encaixe ~9 pixels físicos da interface, adaptada ao zoom da prévia.
 const tx=9*1000/Math.max(box.width,1),ty=9*artH()/Math.max(box.height,1);
 const x=pickGuide(it.x,hx,1000,tx),y=pickGuide(it.y,hy,artH(),ty);
 if(x)it.x+=x.delta;
 if(y)it.y+=y.delta;
 updateLimitGuides(it,x,y);
}
function updateLimitGuides(it,x=null,y=null){
 activeGuides=null;if(!$('smartGuidesToggle').checked)return;
 const {hx,hy}=boundsHalfSize(it),H=artH();
 const rect=art.getBoundingClientRect(),tx=2*1000/Math.max(rect.width,1),ty=2*H/Math.max(rect.height,1);
 const xs=[],ys=[];
 if(it.x-hx<=tx)xs.push({type:'edge',line:0});
 if(it.x+hx>=1000-tx)xs.push({type:'edge',line:1000});
 if(it.y-hy<=ty)ys.push({type:'edge',line:0});
 if(it.y+hy>=H-ty)ys.push({type:'edge',line:H});
 if(!xs.length&&x)xs.push(x);
 if(!ys.length&&y)ys.push(y);
 activeGuides={x:xs,y:ys};
}
// Alpha 1.0.1: gestos restritos ao canvas de edição. O mockup tem controles próprios.
// Mantém o histórico em UM passo ao final de cada movimento, inclusive pinças longas.
const artPointers=new Map();
let artGesture=null, artGestureChanged=false;
const gestureDistance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
const gestureAngle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const gestureMidpoint=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
function getFirstTwoArtPointers(){return [...artPointers.values()].slice(0,2);}
function startPinchOnArt(){
 const it=selected();
 if(!it||it.hidden||it.locked||artPointers.size<2){artGesture=null;drag=null;activeGuides=null;return;}
 const [a,b]=getFirstTwoArtPointers();
 artGesture={mode:'pinch',id:it.id,scale:it.scale||1,rotation:it.rotation||0,
   x:it.x,y:it.y,mid:gestureMidpoint(a,b),distance:Math.max(1,gestureDistance(a,b)),
   lastAngle:gestureAngle(a,b),totalAngle:0};
 drag=null;activeGuides=null;
}
function finishArtGesture(){
 if(artGestureChanged)recordHistory();
 artGestureChanged=false;artGesture=null;drag=null;activeGuides=null;
 render();
}
art.addEventListener('pointerdown',ev=>{
 if(ev.pointerType==='mouse'&&ev.button!==0)return;
 if(artPointers.size>=2)return;
 ev.preventDefault();
 const pt=pointerCoord(ev);
 artPointers.set(ev.pointerId,pt);
 try{art.setPointerCapture(ev.pointerId);}catch(_){}
 if(artPointers.size===1){
   artGestureChanged=false;
   const hit=itemAt(pt);
   state.selected=hit?hit.id:null;
   const it=selected();
   artGesture={mode:hit&&!hit.locked?'drag':'pending',id:it?.id||null,
     pointerId:ev.pointerId,startPt:pt,startX:it?.x||0,startY:it?.y||0,
     blankTap:!hit,moved:false};
 }else if(artPointers.size===2){
   // O segundo dedo pode começar em qualquer ponto do canvas, não fora dele.
   if(!selected()){
     const hit=itemAt(pt);if(hit)state.selected=hit.id;
   }
   startPinchOnArt();
 }
 activeGuides=null;render();
});
art.addEventListener('pointermove',ev=>{
 if(!artPointers.has(ev.pointerId))return;
 if(ev.pointerType==='mouse'&&ev.buttons===0)return;
 ev.preventDefault();
 const pt=pointerCoord(ev);artPointers.set(ev.pointerId,pt);
 const g=artGesture,it=selected();
 if(!g||!it||it.hidden||it.locked||it.id!==g.id)return;
 if(artPointers.size>=2 && g.mode==='pinch'){
   const [a,b]=getFirstTwoArtPointers();
   const dist=Math.max(1,gestureDistance(a,b));
   const angle=gestureAngle(a,b);
   // Acumula diferenças angulares curtas: girar além de 180° não causa salto.
   g.totalAngle+=Math.atan2(Math.sin(angle-g.lastAngle),Math.cos(angle-g.lastAngle));
   g.lastAngle=angle;
   const nextScale=Math.max(.1,Math.min(8,g.scale*(dist/g.distance)));
   const factor=nextScale/g.scale,mid=gestureMidpoint(a,b);
   const dx=g.x-g.mid.x,dy=g.y-g.mid.y;
   const c=Math.cos(g.totalAngle),s=Math.sin(g.totalAngle);
   // Mantém o ponto entre os dedos como âncora, incluindo deslocamento simultâneo.
   it.scale=nextScale;
   it.rotation=g.rotation+g.totalAngle*180/Math.PI;
   it.x=mid.x+factor*(c*dx-s*dy);
   it.y=mid.y+factor*(s*dx+c*dy);
   artGestureChanged=true;
   updateLimitGuides(it);drag=null;render();return;
 }
 if(artPointers.size===1 && g.mode==='drag' && g.pointerId===ev.pointerId){
   const dx=pt.x-g.startPt.x,dy=pt.y-g.startPt.y;
   const rect=art.getBoundingClientRect();
   if(!g.moved&&Math.hypot(dx*rect.width/1000,dy*rect.height/artH())<8)return;
   if(!g.moved){g.startPt=pt;g.startX=it.x;g.startY=it.y;g.moved=true;return;}
   it.x=g.startX+dx;it.y=g.startY+dy;
   g.moved=true;artGestureChanged=true;
   drag={id:it.id,pointerId:ev.pointerId};
   snapDraggedItem(it);render();
 }
});
function releaseArtPointer(ev){
 if(!artPointers.has(ev.pointerId))return;
 ev.preventDefault();
 artPointers.delete(ev.pointerId);
 if(artPointers.size===1){
   const [remainingId,pt]=[...artPointers.entries()][0],it=selected();
   // Soltando um dos dedos, o outro pode continuar arrastando sem salto.
   artGesture=it&&!it.locked&&!it.hidden
     ?{mode:'drag',id:it.id,pointerId:remainingId,startPt:pt,startX:it.x,startY:it.y,blankTap:false,moved:false}
     :null;
   activeGuides=null;drag=null;render();
 }else if(artPointers.size===0){
   const target=$('mugOtherPreview'),rect=target?.getBoundingClientRect(),it=selected();
   if(ev.type==='pointerup'&&artGestureChanged&&artGesture?.mode==='drag'&&it){
     const ar=art.getBoundingClientRect(),over=rect&&rect.width&&rect.height&&ev.clientY>=rect.top-12&&ev.clientY<=rect.bottom+12&&ev.clientX>=rect.left-12&&ev.clientX<=rect.right+12;
     if(isMug()&&state.mugHandle&&over){moveMugLayer();finishArtGesture();return;}
     it.x=Math.max(0,Math.min(1000,it.x));it.y=Math.max(0,Math.min(artH(),it.y));
   }
   const deselect=artGesture?.blankTap&&!artGestureChanged;
   if(deselect)state.selected=null;
   finishArtGesture();
 }
}
art.addEventListener('pointerup',releaseArtPointer);
art.addEventListener('pointercancel',releaseArtPointer);
art.addEventListener('lostpointercapture',releaseArtPointer);
$('smartGuidesToggle').addEventListener('change',()=>{activeGuides=null;render();});
function compactAngle(value){const raw=String(value).trim().replace(',','.');if(!raw||!Number.isFinite(Number(raw)))return;changeItem(it=>it.rotation=((Number(raw)%360)+360)%360,'rotation');toast('Ângulo aplicado.');}
window.tioApplyAngle=compactAngle;
window.tioMoveMugLayer=moveMugLayer;
window.tioDeselect=()=>{state.selected=null;activeGuides=null;render();};
function changeItem(fn,key='item'){const it=selected();if(!it||it.locked)return;fn(it);render();recordHistory(key+':'+it.id);}
$('addText').addEventListener('click',createText);$('addImage').addEventListener('click',()=>$('imagePicker').click());
$('imagePicker').addEventListener('change',async ev=>{await addImage(ev.target.files[0]);ev.target.value='';});
$('textValue').addEventListener('input',ev=>changeItem(it=>{it.text=ev.target.value;},'text'));
$('textColor').addEventListener('input',ev=>changeItem(it=>{it.color=ev.target.value;},'textColor'));
function updateFontSample(family){$('fontSample').style.fontFamily=`"${String(family).replace(/["\\]/g,'')}", sans-serif`;}
async function requestFontLoad(family){
 try{if(document.fonts&&family){await document.fonts.load(`bold 64px "${String(family).replace(/["\\]/g,'')}"`);render();}}catch(_){render();}
}
const fontLibrary=Object.create(null);
let fontDBPromise;
function openFontDB(){
 if(!fontDBPromise)fontDBPromise=new Promise((resolve,reject)=>{
  const req=indexedDB.open('tio-urso-studio-fonts',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('fonts',{keyPath:'family'});
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 }).catch(err=>{fontDBPromise=null;throw err;});
 return fontDBPromise;
}
async function fontDBRead(){const db=await openFontDB();return new Promise((resolve,reject)=>{const req=db.transaction('fonts','readonly').objectStore('fonts').getAll();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function fontDBPut(entry){const db=await openFontDB();return new Promise((resolve,reject)=>{const tx=db.transaction('fonts','readwrite');tx.objectStore('fonts').put(entry);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
async function loadFontLibrary(){
 try{for(const entry of await fontDBRead()){if(!/^TUS_[a-z0-9]+$/i.test(entry.family)||!entry.src)continue;try{await loadCustomFont(entry.family,entry.src);fontLibrary[entry.family]={label:entry.label,src:entry.src};}catch(_){}}
 refreshFontOptions();if(!$('fontOverlay').hidden)fontGalleryRender();
 }catch(err){console.warn('Biblioteca de fontes:',err);}
}
function refreshFontOptions(){
 for(const opt of [...fontSelector.options])if(opt.dataset.custom)opt.remove();
 for(const [family,info] of Object.entries({...fontLibrary,...state.customFonts})){
  const opt=new Option('★ '+info.label,family);opt.dataset.custom='1';fontSelector.add(opt);
 }
 window.dispatchEvent(new Event('tio-font-options'));
}
async function readAsDataUrl(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Não foi possível ler a fonte.'));reader.readAsDataURL(file);});}
async function loadCustomFont(family,src){
 if(!('FontFace' in window))throw new Error('O navegador não suporta importação de fontes.');
 const fontFace=new FontFace(family,`url("${src}")`);
 await fontFace.load();document.fonts.add(fontFace);
}
$('importFont').addEventListener('click',()=>$('fontPicker').click());
let fontImportBusy=false;
$('fontPicker').addEventListener('change',async ev=>{
 const files=[...ev.target.files];ev.target.value='';if(!files.length||fontImportBusy)return;
 fontImportBusy=true;const action=$('fontImportAction');action.disabled=true;action.textContent='Importando…';
 let added=0,duplicates=0,failed=0;const errors=[];
 try{
  for(const file of files){
   try{
    if(!/\.(ttf|otf)$/i.test(file.name))throw new Error('Formato não suportado');
    if(file.size>2*1024*1024)throw new Error('Limite de 2 MB por fonte');
    const src=await readAsDataUrl(file);
    if(Object.values(fontLibrary).some(f=>f.src===src)){duplicates++;continue;}
    const family='TUS_'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);
    const label=file.name.replace(/\.(ttf|otf)$/i,'').slice(0,90);
    await loadCustomFont(family,src);await fontDBPut({family,label,src});fontLibrary[family]={label,src};added++;
   }catch(err){failed++;errors.push(file.name+': '+err.message);}
  }
  fontCategory='Minhas fontes';$('fontSearch').value='';document.querySelectorAll('.font-category').forEach(el=>el.classList.toggle('active',el.dataset.fontCategory===fontCategory));
  refreshFontOptions();fontGalleryRender();if($('draftFontStatus'))$('draftFontStatus').textContent=added+' importada(s) · '+duplicates+' repetida(s) · '+failed+' falha(s)';toast(added+' importada(s) · '+duplicates+' repetida(s) · '+failed+' falha(s)'+(failed?' — '+errors[0]:''));
 }finally{fontImportBusy=false;action.disabled=false;action.textContent='＋ Importar fontes TTF/OTF';}
});
$('fontFamily').addEventListener('change',ev=>{
 const family=ev.target.value;if(!selected()||selected().kind!=='text'||selected().locked)return;if(fontLibrary[family])state.customFonts[family]={...fontLibrary[family]};changeItem(it=>{it.font=family;},'font');
 updateFontSample(family);requestFontLoad(family);
});
$('twoToneToggle').addEventListener('change',ev=>changeItem(it=>{it.twoTone=ev.target.checked;},'twoTone'));
$('textColor2').addEventListener('input',ev=>changeItem(it=>{it.color2=ev.target.value;it.twoTone=true;}));
$('outlineColor').addEventListener('input',ev=>changeItem(it=>{it.outlineColor=ev.target.value;},'outlineColor'));
$('outlineSize').addEventListener('input',ev=>changeItem(it=>{it.outlineSize=+ev.target.value;},'outlineSize'));
$('textShadow').addEventListener('input',ev=>changeItem(it=>{it.shadowBlur=+ev.target.value;},'shadowBlur'));
$('shadowColor').addEventListener('input',ev=>changeItem(it=>{it.shadowColor=ev.target.value;},'shadowColor'));
$('backgroundColor').addEventListener('input',ev=>{state.bg=ev.target.value;$('bgColorSample').style.backgroundColor=state.bg;render();recordHistory('background');});
$('product').addEventListener('change',ev=>{
 const value=ev.target.value;
 if(value.startsWith('shirt:'))setShirtZone(value.slice(6));
 else setProduct(value);
});
$('shirtZone')?.addEventListener('change',ev=>setShirtZone(ev.target.value));
document.querySelectorAll('[data-shirt-area]').forEach(button=>button.addEventListener('click',()=>setShirtZone(button.dataset.shirtArea)));
$('shirtColor')?.addEventListener('input',ev=>{state.shirtColor=ev.target.value;refreshColorTrigger('shirtColor');renderMockup();recordHistory('shirtColor');});
$('shirtTrimColor')?.addEventListener('input',ev=>{state.shirtTrimColor=ev.target.value;refreshColorTrigger('shirtTrimColor');renderMockup();recordHistory('shirtTrimColor');});
$('shirtCollarColor')?.addEventListener('input',ev=>{state.shirtCollarColor=ev.target.value;refreshColorTrigger('shirtCollarColor');renderMockup();recordHistory('shirtCollarColor');});
function renderStudioView(name){document.querySelectorAll('.view').forEach(v=>v.classList.toggle('active',v.id==='view-'+name));document.querySelectorAll('.tab').forEach(t=>{t.classList.toggle('selected',t.dataset.view===name);t.setAttribute('aria-current',t.dataset.view===name?'page':'false');});if(name==='mockup'){ $('mockControls').hidden=!rotaryProducts.has(state.product);renderMockup();}if(name==='gallery')refreshGallery();if(name==='preco')calculate();if(name==='export')updateOrientationUI();window.scrollTo({top:0,behavior:'instant'});}
let studioView='home',studioDepth=0,studioExitAt=0;
const studioBackButton=document.getElementById('studioBack');
window.history.replaceState({studioGuard:true},'');
window.history.pushState({studioView:'home',depth:0},'');
function switchView(name){
 if(!document.getElementById('view-'+name))return;
 if(name!==studioView){studioDepth++;window.history.pushState({studioView:name,depth:studioDepth},'');studioView=name;}
 studioExitAt=0;renderStudioView(name);if(studioBackButton)studioBackButton.hidden=name==='home'&&studioDepth===0;
}
function studioGoBack(){window.history.back();}
studioBackButton?.addEventListener('click',studioGoBack);
window.addEventListener('popstate',event=>{
 const entry=event.state;
 if(entry?.studioView){
  studioView=entry.studioView;studioDepth=entry.depth||0;studioExitAt=0;
  renderStudioView(studioView);if(studioBackButton)studioBackButton.hidden=studioView==='home'&&studioDepth===0;return;
 }
 if(entry?.studioGuard){
  const now=Date.now();
  if(now-studioExitAt<2000){window.history.back();return;}
  studioExitAt=now;studioView='home';studioDepth=0;
  window.history.pushState({studioView:'home',depth:0},'');
  renderStudioView('home');if(studioBackButton)studioBackButton.hidden=true;
  toast('Pressione novamente para sair');
 }
});

document.querySelectorAll('.tab').forEach(t=>t.addEventListener('click',()=>switchView(t.dataset.view)));
$('backToEditor').addEventListener('click',()=>switchView('editor'));
document.querySelectorAll('[data-goto]').forEach(btn=>btn.addEventListener('click',()=>switchView(btn.dataset.goto)));
document.querySelectorAll('[data-product]').forEach(btn=>btn.addEventListener('click',()=>{$('product').value=btn.dataset.product;setProduct(btn.dataset.product);switchView('editor');}));
function artworkCanvas(w,h,mirror=false,transparentBg=false){
 const off=document.createElement('canvas');off.width=w;off.height=h;const g=off.getContext('2d');
 g.save();
 if(mirror){g.translate(w,0);g.scale(-1,1);}
 g.scale(w/1000,h/artH());
 if(!transparentBg){g.fillStyle=state.bg;g.fillRect(0,0,1000,artH());}
 for(const it of state.items)if(!it.hidden)drawElement(g,it,false);
 g.restore();
 return off;
}
// Todas as cinco artes são renderizadas separadas, sempre transparentes no mockup.
let shirtArtworksCache=null;
function zoneArtworkCanvas(zone){
 const zoneInfo=SHIRT_AREAS[zone];
 const w=720,h=Math.max(1,Math.round(w*zoneInfo.h/zoneInfo.w));
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const g=canvas.getContext('2d');
 const items=zone===state.shirtZone?state.items:(state.shirtDesigns?.[zone]?.items||[]);
 g.scale(w/1000,h/(1000*zoneInfo.h/zoneInfo.w));
 for(const it of items)if(!it.hidden)drawElement(g,it,false);
 return canvas;
}
function allShirtArtworks(){
 if(!shirtArtworksCache)shirtArtworksCache=Object.fromEntries(SHIRT_ZONE_IDS.map(zone=>[zone,zoneArtworkCanvas(zone)]));
 return shirtArtworksCache;
}
// Simulação 2D de uma estampa em uma superfície cilíndrica, não geometria 3D real.
// Alpha 0.4: prévia 2D de canecas com curvatura por coluna e vista parcial ajustável.
let mockAngle=0;
let mockZoom=100;
function stageGradient(g){
 const wall=g.createLinearGradient(0,0,0,660);
 wall.addColorStop(0,'#eff6fa');wall.addColorStop(.58,'#edf4f8');wall.addColorStop(.78,'#e6eef4');wall.addColorStop(1,'#d7e4ec');
 g.fillStyle=wall;g.fillRect(0,0,1100,660);
 const table=g.createLinearGradient(0,455,0,660);
 table.addColorStop(0,'#d6c4ad');table.addColorStop(.18,'#cfb696');table.addColorStop(.55,'#b88f66');table.addColorStop(1,'#9a6f49');
 g.fillStyle=table;g.fillRect(0,468,1100,192);
 g.fillStyle='rgba(255,255,255,.22)';
 for(let i=0;i<7;i++){g.fillRect(0,484+i*22,1100,2);}
 const shine=g.createLinearGradient(0,438,0,500);shine.addColorStop(0,'rgba(255,255,255,.34)');shine.addColorStop(1,'rgba(255,255,255,0)');
 g.fillStyle=shine;g.fillRect(0,430,1100,74);
 g.fillStyle='rgba(78,58,40,.17)';g.beginPath();g.ellipse(550,532,325,26,0,0,Math.PI*2);g.fill();
 g.fillStyle='rgba(66,53,39,.08)';g.beginPath();g.ellipse(550,532,256,13,0,0,Math.PI*2);g.fill();
}
function drawWrappedTexture(g,source,left,right,top,bottom,angle,fullWrap=false){
 // Image width covers approx. 275° of cup circumference with an unprintable handle gap.
 // Clip and warp the source as if wrapped around an illustrated cylinder.
 const width=right-left,spread=(fullWrap?360:275)*Math.PI/180,shift=angle*Math.PI/180;
 const sxHalf=(source.width-1),cy=(top+bottom)/2;
 for(let x=Math.floor(left);x<right;x+=1){
   const u=Math.max(-.996,Math.min(.996, (x-left)/width*2-1));
   const theta=Math.asin(u);
   let printable=(theta+shift)/spread+.5;if(fullWrap)printable=((printable%1)+1)%1;
   if(printable<0||printable>1)continue;
   const sx=Math.min(sxHalf,Math.max(0,Math.round(printable*sxHalf)));
   const curve=(1-Math.sqrt(Math.max(0,1-u*u)));
   const yt=top+curve*16;
   const yb=bottom-curve*11;
   g.drawImage(source,sx,0,1,source.height,x,yt,1.8,yb-yt);
 }
}

// Cenário atrás do modelo 3D, sem interferir na geometria nem na estampa.
// Cenário 3D: a fotografia personalizada cobre somente a parede ao fundo.
// A superfície da mesa é uma camada independente, nunca retirada por "Escolher imagem".
if(!window.paintTioScene){
 window.paintTioScene = function(canvas, mode, customImg, tableStyle='madeira'){
  const g=canvas.getContext('2d'), W=canvas.width,H=canvas.height;
  const lineY=H*.72;
  g.clearRect(0,0,W,H);
  const custom=mode==='imagem'&&customImg?.complete&&customImg.naturalWidth>0;
  if(custom){
   const iw=customImg.naturalWidth,ih=customImg.naturalHeight;
   // Crop tipo "cover" SOMENTE na área da parede, sem substituir a mesa.
   const factor=Math.max(W/iw,lineY/ih),w=iw*factor,h=ih*factor;
   g.drawImage(customImg,(W-w)/2,(lineY-h)/2,w,h);
   g.fillStyle='rgba(255,255,255,.08)';g.fillRect(0,0,W,lineY);
  }else if(mode==='limpo'){
   g.fillStyle='#edf4f8';g.fillRect(0,0,W,H);return;
  }else{
   const light=mode==='clara'||(mode==='imagem'&&tableStyle==='clara');
   const wall=g.createLinearGradient(0,0,0,lineY);
   wall.addColorStop(0,light?'#f5f7f9':'#eef5ef');wall.addColorStop(1,light?'#e2edf1':'#d9e7dc');
   g.fillStyle=wall;g.fillRect(0,0,W,lineY);
  }
  // "Escolher imagem" conserva a última mesa escolhida (madeira ou clara).
  const light=mode==='clara'||(mode==='imagem'&&tableStyle==='clara');
  const table=g.createLinearGradient(0,lineY,0,H);
  table.addColorStop(0,light?'#f6f2ed':'#a9744c');
  table.addColorStop(1,light?'#e9ded0':'#71462e');
  g.fillStyle=table;g.fillRect(0,lineY,W,H-lineY);
  g.fillStyle=light?'rgba(182,157,141,.19)':'rgba(64,38,24,.25)';
  g.fillRect(0,lineY,W,3);
  for(let k=0;k<10;k++){
   const y=lineY+10+k*21;
   g.fillStyle=light?'rgba(171,153,141,.09)':'rgba(54,28,16,.13)';
   g.fillRect(0,y,W,1.4);
  }
 };
}


function shadeColor(hex,amount){
 const value=String(hex||'#ffffff').replace('#','');
 if(!/^[0-9a-fA-F]{6}$/.test(value))return hex;
 const clamp=v=>Math.max(0,Math.min(255,v));
 const num=parseInt(value,16);
 const r=clamp((num>>16)+amount),g=clamp(((num>>8)&255)+amount),b=clamp((num&255)+amount);
 return '#'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join('');
}

function drawShirtSilhouette(g,backView=false){
 // Camiseta raglan ilustrativa, com volume, costuras e mangas arredondadas.
 // O modelo Meshy permanece no pacote como referência para evolução 3D.
 const shirt=state.shirtColor||'#ffffff';
 const trim=state.shirtTrimColor||'#d9dee4';
 const collar=state.shirtCollarColor||trim;
 const fabric=g.createLinearGradient(418,0,686,0);
 fabric.addColorStop(0,shadeColor(shirt,-25));
 fabric.addColorStop(.18,shadeColor(shirt,-8));
 fabric.addColorStop(.48,shadeColor(shirt,8));
 fabric.addColorStop(.8,shirt);
 fabric.addColorStop(1,shadeColor(shirt,-29));
 const sleeve=g.createLinearGradient(300,190,818,350);
 sleeve.addColorStop(0,shadeColor(trim,-24));
 sleeve.addColorStop(.24,shadeColor(trim,7));
 sleeve.addColorStop(.65,trim);
 sleeve.addColorStop(1,shadeColor(trim,-24));
 g.save();
 g.shadowColor='rgba(15,35,48,.26)';g.shadowBlur=21;g.shadowOffsetY=14;
 // Parte central arredondada, levemente trapezoidal.
 g.beginPath();
 g.moveTo(453,174);g.quadraticCurveTo(551,146,649,174);
 g.bezierCurveTo(682,218,679,270,678,331);
 g.lineTo(681,560);g.quadraticCurveTo(554,580,420,560);
 g.lineTo(422,331);g.bezierCurveTo(422,269,420,216,453,174);
 g.closePath();g.fillStyle=fabric;g.fill();
 // Mangas raglan: recorte curvo sem pontas retas artificiais.
 g.beginPath();
 g.moveTo(453,174);g.quadraticCurveTo(420,184,377,203);
 g.quadraticCurveTo(321,231,292,289);
 g.quadraticCurveTo(286,308,299,315);
 g.quadraticCurveTo(333,335,366,343);
 g.quadraticCurveTo(396,302,432,248);
 g.quadraticCurveTo(453,211,470,193);g.closePath();
 g.fillStyle=sleeve;g.fill();
 g.beginPath();
 g.moveTo(649,174);g.quadraticCurveTo(682,184,725,203);
 g.quadraticCurveTo(781,231,810,289);
 g.quadraticCurveTo(816,308,803,315);
 g.quadraticCurveTo(769,335,736,343);
 g.quadraticCurveTo(706,302,670,248);
 g.quadraticCurveTo(649,211,632,193);g.closePath();
 g.fillStyle=sleeve;g.fill();
 g.restore();
 // Gola fechada e curva: sem arco suspenso acima do tecido.
 g.save();
 g.fillStyle=shadeColor(collar,-10);
 g.beginPath();g.moveTo(492,166);g.quadraticCurveTo(551,215,610,166);
 g.quadraticCurveTo(594,151,580,148);g.quadraticCurveTo(551,168,523,148);
 g.quadraticCurveTo(505,152,492,166);g.fill();
 g.lineWidth=5;g.strokeStyle=shadeColor(collar,12);
 g.beginPath();g.moveTo(492,166);g.quadraticCurveTo(551,215,610,166);g.stroke();
 // Costuras: pouca opacidade para a textura não parecer um desenho rígido.
 g.strokeStyle='rgba(20,36,49,.22)';g.lineWidth=2.5;g.lineCap='round';
 g.beginPath();g.moveTo(454,174);g.bezierCurveTo(471,191,495,222,513,252);g.stroke();
 g.beginPath();g.moveTo(648,174);g.bezierCurveTo(631,191,607,222,589,252);g.stroke();
 g.strokeStyle='rgba(255,255,255,.3)';g.lineWidth=3;
 g.beginPath();g.moveTo(304,311);g.quadraticCurveTo(334,328,361,337);g.stroke();
 g.beginPath();g.moveTo(798,311);g.quadraticCurveTo(768,328,741,337);g.stroke();
 // Dobras suaves no corpo e bainha.
 const fold=g.createLinearGradient(436,260,476,260);
 fold.addColorStop(0,'rgba(0,0,0,.09)');fold.addColorStop(1,'rgba(0,0,0,0)');
 g.fillStyle=fold;g.fillRect(428,263,52,293);
 const foldR=g.createLinearGradient(626,250,677,250);
 foldR.addColorStop(0,'rgba(0,0,0,0)');foldR.addColorStop(1,'rgba(0,0,0,.12)');
 g.fillStyle=foldR;g.fillRect(626,263,52,293);
 g.lineWidth=2.4;g.strokeStyle='rgba(20,36,49,.2)';
 g.beginPath();g.moveTo(429,548);g.quadraticCurveTo(552,566,675,548);g.stroke();
 g.strokeStyle='rgba(255,255,255,.21)';
 g.beginPath();g.moveTo(432,554);g.quadraticCurveTo(552,571,673,554);g.stroke();
 if(backView){
  g.strokeStyle='rgba(20,36,49,.09)';g.lineWidth=1.5;
  g.beginPath();g.moveTo(551,210);g.lineTo(551,550);g.stroke();
 }
 g.restore();
}
function drawShirtArtwork(g,source,zone){
 // Dimensão de impressão em mm continua controlada pelo editor, aqui apenas
 // representamos cada tamanho físico em proporção reduzida à peça.
 const areas={
  frente:{x:483,y:225,w:136,h:192,back:false},
  costas:{x:483,y:215,w:136,h:192,back:true},
  peito:{x:576,y:246,w:65,h:65,back:false},
  manga_d:{x:322,y:247,w:49,h:49,back:false},
  manga_e:{x:731,y:247,w:49,h:49,back:false}
 };
 const cfg=areas[zone]||areas.frente;
 drawShirtSilhouette(g,cfg.back);
 g.save();
 // Sem quadrado branco: arte do canvas com alpha preservado e sem contorno.
 g.drawImage(source,cfg.x,cfg.y,cfg.w,cfg.h);
 g.restore();
}

function mugArtworkCanvas(zone,finishPreview=false){
 const a=zone==='asa'?mugArea():state.product==='caneca'&&state.mugMode==='360'?{w:270,h:97}:PRODUCTS[state.product];
 const c=document.createElement('canvas');c.width=1000;c.height=Math.max(1,Math.round(1000*a.h/a.w));const g=c.getContext('2d');
 const d=zone===mugZone()?{items:state.items,bg:state.bg}:state.mugDesigns?.[zone];
 if(zone==='corpo'){const mode=finishPreview&&state.product==='caneca'?mugBodyFields().mugBodyMode:'original';if(mode!=='colorido'){g.fillStyle=mode==='tarja'?mugBodyFields().mugStripeColor:d?.bg||'#fff';g.fillRect(0,0,c.width,c.height);}}
 for(const it of d?.items||[])if(!it.hidden)drawElement(g,it,false);
 return c;
}
function renderMockup(){
 const label=$('mockRotateLabel');if(label)label.textContent=state.product==='camiseta'?'Arraste a camiseta com o dedo ou use o controle para girar':'Arraste o produto com o dedo ou use o controle para girar';
 const finishControls=$('mugFinishControl');
 syncMugBodyControls();
 if(finishControls)finishControls.hidden=state.product!=='caneca';
 const three=rotaryProducts.has(state.product)&&mock3d?.supported;
 mock3dCanvas.hidden=!three;mock.hidden=three;mockSceneCanvas.hidden=!three;
 $('mockTypeTag').textContent=three?'3D MESHY BETA':'2D';
 if(three){
   let drawn=false;
   try{
     drawn=mock3d.render(state.product,isMug()?mugArtworkCanvas('corpo',true):artworkCanvas(1000,artH(),false,state.product==='camiseta'),mockAngle,state.mugFinishColor,state.product==='camiseta'?{zone:state.shirtZone,bodyColor:state.shirtColor,trimColor:state.shirtTrimColor,collarColor:state.shirtCollarColor,artworks:allShirtArtworks()}:isMug()?{...mugBodyFields(),fullWrap:state.product==='caneca'&&state.mugMode==='360',handleArt:state.mugHandle?mugArtworkCanvas('asa'):null}:null)!==false;
   }catch(err){
     console.error('Falha no mockup 3D, usando prévia de segurança:',err);
   }
   if(drawn){window.paintTioScene?.(mockSceneCanvas,state.mockSceneChoice,customSceneImage,state.mockTableStyle);return;}
   // O modo 3D não deve esconder o produto se houver uma falha gráfica.
   mock3dCanvas.hidden=true;mockSceneCanvas.hidden=true;mock.hidden=false;
   $('mockTypeTag').textContent='PRÉVIA 2D';
 }

 const W=1100,H=660,g=mctx;
 g.clearRect(0,0,W,H);
 // A prévia 2D usa a mesma parede + mesa da prévia WebGL.
 // A escolha de foto não elimina a mesa em aparelhos sem WebGL.
 if(window.paintTioScene)window.paintTioScene(mock,state.mockSceneChoice,customSceneImage,state.mockTableStyle);
 else stageGradient(g);
 const source=isMug()?mugArtworkCanvas('corpo',true):artworkCanvas(1000,artH(),false,state.product==='camiseta');
 if(state.product==='camiseta'){
   drawShirtArtwork(g,source,state.shirtZone);
   return;
 }
 if(state.product.startsWith('azulejo')){
   // Peças planas: área integral da estampa, sem adaptação de caneca.
   g.save();g.shadowColor='rgba(25,52,69,.25)';g.shadowBlur=29;g.shadowOffsetY=19;
   g.fillStyle='#d7e2e9';roundPath(g,318,94,465,466,12);g.fill();g.restore();
   g.save();roundPath(g,327,102,445,446,6);g.clip();g.fillStyle='#fff';g.fillRect(327,102,445,446);g.drawImage(source,327,102,445,446);g.restore();
   g.strokeStyle='rgba(255,255,255,.9)';g.lineWidth=10;roundPath(g,327,102,445,446,6);g.stroke();return;
 }
 if(state.product==='squeeze'){
   // Squeeze: tampa atrás, corpo arredondado com iluminação lateral.
   g.save();g.fillStyle='#233846';roundPath(g,428,72,244,93,21);g.fill();g.fillStyle='#415563';roundPath(g,447,143,206,63,13);g.fill();g.restore();
   const metal=g.createLinearGradient(412,0,688,0);
   metal.addColorStop(0,'#93acba');metal.addColorStop(.19,'#f8fcff');metal.addColorStop(.55,'#fff');metal.addColorStop(.86,'#e7f1f4');metal.addColorStop(1,'#8ba4b5');
   g.fillStyle=metal;roundPath(g,411,192,278,350,30);g.fill();
   g.save();roundPath(g,419,207,262,323,18);g.clip();
   drawWrappedTexture(g,source,420,681,211,523,mockAngle);
   const shade=g.createLinearGradient(420,0,680,0);
   shade.addColorStop(0,'rgba(21,40,55,.33)');shade.addColorStop(.12,'rgba(24,42,51,.12)');shade.addColorStop(.33,'rgba(255,255,255,.13)');shade.addColorStop(.62,'rgba(255,255,255,.04)');shade.addColorStop(.9,'rgba(28,47,57,.09)');shade.addColorStop(1,'rgba(16,44,56,.4)');
   g.fillStyle=shade;g.fillRect(419,205,264,330);g.restore();
   g.strokeStyle='rgba(235,250,255,.8)';g.lineWidth=6;g.beginPath();g.moveTo(427,208);g.lineTo(427,530);g.stroke();
   return;
 }
 // Caneca (chopp/caneca tradicional): alça atrás do corpo e cilindro levemente afunilado.
 const isChopp=state.product==='chopp',body=mugBodyFields(),customBody=!isChopp&&body.mugBodyMode!=='original';
 const top=isChopp?138:173,bottom=isChopp?554:538;
 const radians=mockAngle*Math.PI/180;
 // Fallback sem WebGL: alça e estampa se movem em conjunto para indicar rotação.
 // Em aparelhos compatíveis, o modelo WebGL acima usa geometria 3D verdadeira.
 const handleX=546+195*Math.sin(radians);
 const frontHandle=Math.cos(radians)<-.25;
 function drawFallbackHandle(){
  const xr=Math.max(34,56+70*Math.abs(Math.sin(radians))),yc=362;
  g.save();g.shadowColor='rgba(25,57,83,.17)';g.shadowBlur=12;
  g.lineWidth=34;g.lineCap='round';g.strokeStyle='#95adbb';g.beginPath();g.ellipse(handleX,yc,xr,128,0,0,Math.PI*2);g.stroke();g.restore();
  g.strokeStyle=isChopp?'#fbfdff':state.mugFinishColor;g.lineWidth=24;g.lineCap='round';g.beginPath();g.ellipse(handleX,yc,xr*.82,111,0,0,Math.PI*2);g.stroke();
 }
 if(!frontHandle)drawFallbackHandle();
 const left=304,right=789;
 const bodyGrad=g.createLinearGradient(left,0,right,0);
 bodyGrad.addColorStop(0,'#b3c5d1');bodyGrad.addColorStop(.14,'#f7fcff');bodyGrad.addColorStop(.5,'#fff');bodyGrad.addColorStop(.84,'#f4f9fc');bodyGrad.addColorStop(1,'#95adbb');
 g.beginPath();g.moveTo(left,top+11);g.bezierCurveTo(430,top-12,670,top-15,right,top+12);
 g.lineTo(right-14,bottom-8);g.bezierCurveTo(672,bottom+28,422,bottom+28,left+14,bottom-8);g.closePath();
 g.fillStyle=customBody?body.mugBodyColor:bodyGrad;g.fill();
 g.save();g.clip();
 // Estampa dentro de área útil: sem cobrir bordas e sem inverter texto.
 const stripeInset=customBody&&body.mugBodyMode==='tarja'?(bottom-top-26)*(1-body.mugStripeHeight/100)/2:0;
 const printTop=top+14+stripeInset,printBottom=bottom-12-stripeInset;
 drawWrappedTexture(g,source,left+14,right-14,printTop,printBottom,mockAngle,state.product==='caneca'&&state.mugMode==='360');
 const shadow=g.createLinearGradient(left,0,right,0);
 shadow.addColorStop(0,'rgba(14,46,67,.46)');shadow.addColorStop(.08,'rgba(14,46,67,.20)');
 shadow.addColorStop(.26,'rgba(255,255,255,.05)');shadow.addColorStop(.49,'rgba(255,255,255,.15)');
 shadow.addColorStop(.72,'rgba(0,0,0,.01)');shadow.addColorStop(.91,'rgba(31,51,63,.17)');shadow.addColorStop(1,'rgba(18,46,64,.47)');
 g.fillStyle=shadow;g.fillRect(left,top-2,right-left,bottom-top+42);
 g.restore();
 // Glossy ceramic rim: opening and edges.
 g.strokeStyle=isChopp?'#d6e3ea':state.mugFinishColor;g.lineWidth=13;g.beginPath();g.ellipse(546,top+12,245,29,0,0,Math.PI*2);g.stroke();
 g.strokeStyle='rgba(255,255,255,.95)';g.lineWidth=6;g.beginPath();g.ellipse(546,top+10,238,24,0,Math.PI*.08,Math.PI*.88);g.stroke();
 g.strokeStyle='rgba(83,118,138,.15)';g.lineWidth=3;g.beginPath();g.moveTo(left+15,bottom-7);g.quadraticCurveTo(545,bottom+31,right-15,bottom-7);g.stroke();
 if(frontHandle)drawFallbackHandle();
}
function roundPath(g,x,y,w,h,r){r=Math.min(r,w/2,h/2);g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}
function safeFilename(ext,mode=''){return 'tio-urso-'+state.product+'-'+new Date().toISOString().slice(0,10)+(mode?'-'+mode:'')+'.'+ext;}
function downloadBlob(blob,filename){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),45000);}
function toBlob(canvas,type='image/png',q=.94){return new Promise((res,rej)=>canvas.toBlob(blob=>blob?res(blob):rej(new Error('Falha ao gerar imagem.')),type,q));}
// Adiciona chunk PNG pHYs declarando ~300 DPI (11811 px/m) antes do primeiro IDAT.
function u32(bytes,i){return ((bytes[i]*0x1000000)+(bytes[i+1]<<16)+(bytes[i+2]<<8)+bytes[i+3])>>>0;}
function writeU32(bytes,i,num){bytes[i]=(num>>>24)&255;bytes[i+1]=(num>>>16)&255;bytes[i+2]=(num>>>8)&255;bytes[i+3]=num&255;}
function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let k=0;k<8;k++)c=(c&1)?(c>>>1)^0xedb88320:(c>>>1);}return(c^0xffffffff)>>>0;}
async function png300(blob){const raw=new Uint8Array(await blob.arrayBuffer());if(raw.length<33)return blob;
 // Sempre insere pHYs antes do primeiro IDAT, removendo chunk pHYs existente.
 const chunks=[raw.subarray(0,8)];let i=8,inserted=false;
 const payload=new Uint8Array(9);writeU32(payload,0,11811);writeU32(payload,4,11811);payload[8]=1;
 const chunk=new Uint8Array(4+4+9+4);writeU32(chunk,0,9);chunk.set([112,72,89,115],4);chunk.set(payload,8);writeU32(chunk,17,crc32(chunk.subarray(4,17)));
 while(i+12<=raw.length){const len=u32(raw,i),end=i+12+len;if(end>raw.length)break;const type=String.fromCharCode(...raw.subarray(i+4,i+8));if(!inserted&&type==='IDAT'){chunks.push(chunk);inserted=true;}if(type!=='pHYs')chunks.push(raw.subarray(i,end));i=end;}
 return new Blob(chunks,{type:'image/png'});
}
async function pngExport(){try{await ensureProjectFonts();const mode=exportChoice.value==='mirrored'?'espelhada':'normal';const c=artworkCanvas(mmtoPx(product().w),mmtoPx(product().h),mode==='espelhada');const blob=await png300(await toBlob(c));downloadBlob(blob,safeFilename('png',mode));toast('PNG '+mode+' gerado nas dimensões do produto.');}catch(e){toast('Falha ao exportar PNG: '+e.message);}}
// PDF simples: página do tamanho exato da estampa; sem biblioteca/CDN.
async function pdfExport(){try{
 await ensureProjectFonts();const mode=exportChoice.value==='mirrored'?'espelhada':'normal';
 const p=product(),c=artworkCanvas(mmtoPx(p.w),mmtoPx(p.h),mode==='espelhada');
 const jpeg=new Uint8Array(await (await toBlob(c,'image/jpeg',.96)).arrayBuffer());
 const enc=new TextEncoder(),sections=[];let bytes=0;
 function append(data){sections.push(data);bytes+=data.length;}
 function t(v){append(enc.encode(v));}
 t('%PDF-1.4\n');const offsets=[0];
 const obj=(id,fn)=>{offsets[id]=bytes;t(id+' 0 obj\n');fn();t('\nendobj\n');};
 const w=(p.w*72/25.4).toFixed(4),h=(p.h*72/25.4).toFixed(4);
 obj(1,()=>t('<< /Type /Catalog /Pages 2 0 R >>'));
 obj(2,()=>t('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'));
 obj(3,()=>t(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`));
 const commands=enc.encode(`q\n${w} 0 0 ${h} 0 0 cm\n/Im0 Do\nQ\n`);
 obj(4,()=>{t(`<< /Length ${commands.length} >>\nstream\n`);append(commands);t('endstream');});
 obj(5,()=>{t(`<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);append(jpeg);t('\nendstream');});
 const xref=bytes;t('xref\n0 6\n0000000000 65535 f \n');for(let i=1;i<=5;i++)t(String(offsets[i]).padStart(10,'0')+' 00000 n \n');t(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
 downloadBlob(new Blob(sections,{type:'application/pdf'}),safeFilename('pdf',mode));toast('PDF '+mode+' criado em tamanho real.');
 }catch(e){toast('Falha ao exportar PDF: '+e.message);}}
$('downloadPng').addEventListener('click',pngExport);$('downloadPdf').addEventListener('click',pdfExport);
const SCENE_NAMES={madeira:'Mesa de madeira',clara:'Mesa clara',limpo:'Fundo neutro',imagem:'Escolher imagem'};
function updateSceneMenuUI(){
 const mode=state.mockSceneChoice||'madeira';
 sceneSelect.value=mode;
 sceneTriggerLabel.textContent=SCENE_NAMES[mode]||SCENE_NAMES.madeira;
 sceneMenu.querySelectorAll('[data-scene-mode]').forEach(b=>b.classList.toggle('active',b.dataset.sceneMode===mode));
}
function closeSceneMenu(){
 sceneMenu.hidden=true;
 sceneMenuTrigger.setAttribute('aria-expanded','false');
}
sceneMenuTrigger.addEventListener('click',()=>{
 sceneMenu.hidden=!sceneMenu.hidden;
 sceneMenuTrigger.setAttribute('aria-expanded',String(!sceneMenu.hidden));
});
sceneMenu.querySelectorAll('[data-scene-mode]').forEach(b=>b.addEventListener('click',()=>{
 const mode=b.dataset.sceneMode;
 state.mockSceneChoice=mode;
 if(mode==='madeira'||mode==='clara')state.mockTableStyle=mode;
 updateSceneMenuUI();closeSceneMenu();renderMockup();
}));
// O label "Escolher imagem" abre o seletor de arquivos NATIVO no próprio toque.
// Evitamos o <select> nativo e chamadas atrasadas, que falhavam no Android.
sceneImagePicker.addEventListener('change',async ev=>{
 const file=ev.target.files?.[0];
 try{
   if(file){await setCustomSceneFromFile(file);toast('Imagem de fundo carregada! A mesa foi preservada.');}
 }catch(error){toast('Falha ao carregar o fundo: '+error.message);}
 finally{ev.target.value='';closeSceneMenu();updateSceneMenuUI();renderMockup();}
});
document.addEventListener('click',event=>{
 if(!sceneControl.contains(event.target))closeSceneMenu();
});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&!sceneMenu.hidden){closeSceneMenu();sceneMenuTrigger.focus();}
});
updateSceneMenuUI();
function syncMugBodyControls(){
 const f=mugBodyFields();const mode=$('mugBodyMode');if(!mode)return;$('mugBodyControl').hidden=state.product!=='caneca';
 mode.value=f.mugBodyMode;$('mugBodySettings').hidden=f.mugBodyMode==='original';$('mugStripeSettings').hidden=f.mugBodyMode!=='tarja';
 $('mugBodyColor').value=f.mugBodyColor;$('mugStripeColor').value=f.mugStripeColor;$('mugStripeHeight').value=String(f.mugStripeHeight);$('mugStripeHeightValue').textContent=f.mugStripeHeight+'%';
 refreshColorTrigger('mugBodyColor');refreshColorTrigger('mugStripeColor');
}
function chooseBlackStripe(refresh=true){Object.assign(state,{mugBodyMode:'tarja',mugBodyColor:'#111111',mugStripeColor:'#ffffff',mugStripeHeight:80});setMugFinish('#111111',false);syncMugBodyControls();if(refresh){renderMockup();recordHistory('mug-body');}}
$('mugBlackStripe')?.addEventListener('click',()=>chooseBlackStripe());
$('mugBodyMode')?.addEventListener('change',ev=>{state.mugBodyMode=ev.target.value;renderMockup();recordHistory('mug-body');});
for(const key of ['mugBodyColor','mugStripeColor','mugStripeHeight'])$(key)?.addEventListener('input',ev=>{state[key]=key==='mugStripeHeight'?Number(ev.target.value):ev.target.value;renderMockup();recordHistory('mug-body:'+key);});
const finishPicker=$('mugFinishColor');
const mugFinishChoices=document.querySelectorAll('[data-finish]');
function setMugFinish(hex,refresh=true){
 if(!/^#[0-9a-f]{6}$/i.test(String(hex)))hex='#ffffff';
 state.mugFinishColor=hex.toLowerCase();
 finishPicker.value=state.mugFinishColor;
 $('mugFinishSample').style.backgroundColor=state.mugFinishColor;
 mugFinishChoices.forEach(button=>button.classList.toggle('active',button.dataset.finish.toLowerCase()===state.mugFinishColor));
 refreshColorTrigger('mugFinishColor');
 if(refresh){renderMockup();recordHistory('mug-finish');}
}
finishPicker.addEventListener('input',event=>setMugFinish(event.target.value));
mugFinishChoices.forEach(button=>button.addEventListener('click',()=>setMugFinish(button.dataset.finish)));
setMugFinish(state.mugFinishColor,false);

$('exportMockup').addEventListener('click',async()=>{try{renderMockup();updateMockZoom(mockZoom);const output=composePortraitMockupCanvas();downloadBlob(await toBlob(output),safeFilename('png','mockup'));toast('Mockup PNG exportado.');}catch(e){toast(e.message);}});

// Alpha 1.1.3 — gravação MP4 H.264 local com WebCodecs e fallback MediaRecorder.
// Nunca renomear WebM para MP4: somente salvar contêineres MP4 reais.
function nextPaint(){return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));}
function setButtonBusy(button,busy,labelBusy='Processando…'){
 if(!button)return()=>{};
 const original=button.dataset.originalLabel||button.innerHTML;
 button.dataset.originalLabel=original;button.disabled=!!busy;
 button.innerHTML=busy?labelBusy:original;
 return ()=>setButtonBusy(button,false,labelBusy);
}
const MP4_SETTINGS={width:720,height:1280,fps:24,duration:30,bitrate:3800000};
const MP4_DURATIONS=[6,12,20,30,33];
function mp4Duration(){const value=Number($('mp4Duration')?.value);return MP4_DURATIONS.includes(value)?value:MP4_SETTINGS.duration;}
function syncMp4Duration(){const duration=mp4Duration();$('mp4ExportHint').textContent=`Vídeo MP4 360° · ${duration} segundos por volta · 24 FPS · H.264 (depende do navegador).`;try{localStorage.setItem('tioMp4Duration',String(duration));}catch(_){} }
try{const saved=Number(localStorage.getItem('tioMp4Duration'));if(MP4_DURATIONS.includes(saved))$('mp4Duration').value=String(saved);}catch(_){}
$('mp4Duration')?.addEventListener('change',syncMp4Duration);syncMp4Duration();
function mp4RecorderType(){
 if(typeof MediaRecorder==='undefined'||typeof MediaRecorder.isTypeSupported!=='function')return null;
 return ['video/mp4;codecs="avc1.42E01F"','video/mp4;codecs="avc1.42001F"','video/mp4;codecs=h264','video/mp4']
  .find(type=>MediaRecorder.isTypeSupported(type))||null;
}
async function mp4EncoderConfig(){
 if(typeof VideoEncoder==='undefined'||typeof VideoFrame==='undefined'||!window.TioMp4VideoMuxer)return null;
 for(const codec of ['avc1.42E01F','avc1.4D401F']){
  const config={codec,width:MP4_SETTINGS.width,height:MP4_SETTINGS.height,bitrate:MP4_SETTINGS.bitrate,framerate:MP4_SETTINGS.fps,latencyMode:'realtime',avc:{format:'avc'}};
  try{if((await VideoEncoder.isConfigSupported(config)).supported)return config;}catch(_){}
 }
 return null;
}
function paintMp4Frame(canvas,g,startAngle,progress){
 // Desenha o mockup já renderizado; só a posição do produto varia.
 const angle=startAngle+360*progress;
 updateMockAngle(angle);
 const image=composeMp4PortraitCanvas(MP4_SETTINGS.width,MP4_SETTINGS.height);
 g.clearRect(0,0,canvas.width,canvas.height);
 g.drawImage(image,0,0,canvas.width,canvas.height);
}
async function encodeMp4WithWebCodecs(config,button,startAngle,duration){
 const {width,height,fps}=MP4_SETTINGS;
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 const g=canvas.getContext('2d',{alpha:false});
 if(!g)throw new Error('Não foi possível preparar o vídeo.');
 const muxer=new window.TioMp4VideoMuxer({width,height,fps});
 let encoderError=null;
 const encoder=new VideoEncoder({
  output:(chunk,metadata)=>muxer.add(chunk,metadata),
  error:(e)=>{encoderError=e;}
 });
 try{
  encoder.configure(config);
  const count=fps*duration;
  for(let i=0;i<count;i++){
   if(encoderError)throw encoderError;
   paintMp4Frame(canvas,g,startAngle,i/Math.max(1,count-1));
   await nextPaint();
   const frame=new VideoFrame(canvas,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});
   try{encoder.encode(frame,{keyFrame:i%48===0});}finally{frame.close();}
   if(encoder.encodeQueueSize>8)await encoder.flush();
   if(i%6===0)button.textContent=`Gerando MP4… ${Math.round(100*i/count)}%`;
  }
  button.textContent='Finalizando MP4…';
  await encoder.flush();
  if(encoderError)throw encoderError;
  return muxer.finalize();
 }finally{try{encoder.close();}catch(_){}}
}
async function encodeMp4WithMediaRecorder(mimeType,button,startAngle,duration){
 const {width,height,bitrate}=MP4_SETTINGS;
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 const g=canvas.getContext('2d',{alpha:false});
 if(!g||!canvas.captureStream)throw new Error('Gravação de canvas não disponível.');
 paintMp4Frame(canvas,g,startAngle,0);
 const stream=canvas.captureStream(MP4_SETTINGS.fps);
 const parts=[];let recorder;
 try{recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:bitrate});}
 catch(error){stream.getTracks().forEach(t=>t.stop());throw error;}
 try{
  const finished=new Promise((resolve,reject)=>{
   recorder.ondataavailable=e=>{if(e.data&&e.data.size)parts.push(e.data);};
   recorder.onerror=e=>reject(e.error||new Error('Erro ao gravar MP4.'));
   recorder.onstop=()=>resolve(new Blob(parts,{type:recorder.mimeType||'video/mp4'}));
  });
  recorder.start(500);
  const started=performance.now(),length=duration*1000;
  await new Promise((resolve,reject)=>{
   function tick(now){
    if(recorder.state==='inactive'){reject(new Error('A gravação foi interrompida.'));return;}
    const elapsed=Math.min(length,now-started),position=elapsed/length;
    paintMp4Frame(canvas,g,startAngle,position);
    if(Math.round(elapsed)%350<18)button.textContent=`Gravando MP4… ${Math.min(99,Math.round(position*100))}%`;
    if(elapsed<length)requestAnimationFrame(tick);else resolve();
   }requestAnimationFrame(tick);
  });
  recorder.stop();
  const blob=await finished;
  if(!blob.size)throw new Error('O vídeo foi gerado vazio.');
  return blob;
 }finally{
  if(recorder.state!=='inactive')try{recorder.stop();}catch(_){}
  stream.getTracks().forEach(track=>track.stop());
 }
}
async function exportMockupMp4(){
 const button=$('exportMockupMp4');
 if(button.disabled)return;
 if(!rotaryProducts.has(state.product)){toast('MP4 360° disponível para canecas, squeeze e camiseta.');return;}
 const release=setButtonBusy(button,true,'Verificando MP4…'),previousAngle=mockAngle,duration=mp4Duration();
 // Canecas sempre começam pela asa; outros produtos preservam o ângulo escolhido.
 const startAngle=['caneca','chopp'].includes(state.product)?180:previousAngle;
 const durationPicker=$('mp4Duration');durationPicker.disabled=true;
 try{
  const config=await mp4EncoderConfig(),type=mp4RecorderType();
  if(!config&&!type)throw new Error('Seu navegador não oferece H.264/MP4. Atualize o Chrome ou tente em outro dispositivo.');
  const blob=config?await encodeMp4WithWebCodecs(config,button,startAngle,duration):await encodeMp4WithMediaRecorder(type,button,startAngle,duration);
  if(blob.size<2000)throw new Error('O arquivo MP4 parece incompleto.');
  downloadBlob(blob,safeFilename('mp4','mockup-360'));
  toast('MP4 360° salvo! Qualidade superior ao GIF.');
 }catch(error){
  console.error('Falha na exportação MP4:',error);
  toast('Falha ao exportar MP4: '+error.message);
 }finally{durationPicker.disabled=false;updateMockAngle(previousAngle);release();}
}
$('exportMockupMp4')?.addEventListener('click',exportMockupMp4);
$('clearArtwork')?.addEventListener('click',async()=>{
 if(!state.items.length){toast('Nenhuma arte para excluir.');return;}
 if(!await studioConfirm('Limpar a arte?','Todos os elementos do projeto atual serão removidos.','Limpar arte',true))return;
 state.items=[];state.selected=null;drag=null;activeGuides=null;lastLayerSignature='';
 render();
 if($('view-mockup').classList.contains('active'))renderMockup();
 recordHistory('clearArtwork');
 toast('Arte excluída do projeto.');
});
// Cada produto tem sua ficha de precificação independente, salva neste navegador.
const PRICE_INPUTS=['productCost','printingCost','extraCost','margin','salePriceOverride'];
const PRICING_STORAGE_KEY='tioUrsoPricingByProductV109';
let pricingBook={};let pricingProduct=null;let updatingPriceFields=false;
try{const stored=JSON.parse(localStorage.getItem(PRICING_STORAGE_KEY)||'{}');if(stored&&typeof stored==='object'&&!Array.isArray(stored))pricingBook=stored;}catch(_){pricingBook={};}
function pricingDraft(){return Object.fromEntries(PRICE_INPUTS.map(id=>[id,$(id).value]));}
function saveCurrentPricing(){
 if(!pricingProduct||updatingPriceFields)return;
 pricingBook[pricingProduct]=pricingDraft();
 try{localStorage.setItem(PRICING_STORAGE_KEY,JSON.stringify(pricingBook));}catch(_){}
}
function syncPricingProduct(){
 const key=state.product;
 if(pricingProduct===key)return;
 saveCurrentPricing();
 pricingProduct=key;
 const saved=pricingBook[key]||{};
 updatingPriceFields=true;
 for(const id of PRICE_INPUTS){
  const value=saved[id];
  $(id).value=(value!==undefined&&value!==null)?String(value):(id==='margin'?'100':'');
 }
 updatingPriceFields=false;
 $('pricingProductName').textContent=PRODUCTS[key]?.name||product().name;
}
function calculate(){
 syncPricingProduct();
 const enteredCosts=['productCost','printingCost','extraCost'].some(id=>$(id).value.trim()!=='');
 const c=['productCost','printingCost','extraCost'].reduce((a,id)=>a+Math.max(0,Number($(id).value)||0),0);
 const rate=Math.max(0,Number($('margin').value)||0);
 const custom=$('salePriceOverride').value.trim();
 const explicit=custom!==''&&Number.isFinite(Number(custom))&&Number(custom)>=0;
 const price=explicit?Number(custom):enteredCosts?c*(1+rate/100):null;
 const lucro=price===null?0:price-c;
 $('pricingResultTitle').textContent=explicit?'Seu preço de venda':'Preço calculado';
 $('salePrice').textContent=price===null?'R$ —':money(price);
 $('priceExplanation').textContent=price===null
  ?'Informe os custos ou um preço de venda para este produto.'
  :enteredCosts?`Custo ${money(c)} · ${lucro>=0?'Lucro':'Diferença'} ${money(lucro)}`
   :'Preço escolhido manualmente, sem custos informados.';
 return {c,lucro,price,product:PRODUCTS[state.product]?.name||product().name};
}
PRICE_INPUTS.forEach(id=>$(id).addEventListener('input',()=>{saveCurrentPricing();calculate();}));
$('copyPrice').addEventListener('click',async()=>{
 const p=calculate();
 if(p.price===null){toast('Preencha o preço de venda ou os custos antes de copiar.');return;}
 const msg=`Orçamento Tio Urso Studio\nProduto: ${p.product}\nPreço de venda: ${money(p.price)}`;
 try{await navigator.clipboard.writeText(msg);toast('Orçamento copiado.');}
 catch(e){window.prompt('Copie seu orçamento:',msg);}
});
$('saveProject').addEventListener('click',()=>{const backup={version:1,...projectForSave()};const blob=new Blob([JSON.stringify(backup,null,2)],{type:'application/json'});downloadBlob(blob,safeFilename('json'));toast('Projeto salvo em arquivo JSON.');});
$('openProject').addEventListener('click',()=>$('projectPicker').click());
$('projectPicker').addEventListener('change',async ev=>{const file=ev.target.files[0];if(!file)return;try{if(file.size>30*1024*1024)throw new Error('Arquivo muito grande.');const data=JSON.parse(await file.text());if(data.version!==1||!PRODUCTS[data.product]||!Array.isArray(data.items)||data.items.length>150)throw new Error('Projeto incompatível.');const imgEntries=allProjectImageItems(data);const pairs=await Promise.all(imgEntries.map(async it=>[it.id,await decodeImage(it.src)]));state={product:data.product,bg:/^#[0-9a-f]{6}$/i.test(data.bg)?data.bg:'#ffffff',items:data.items,selected:null,customFonts:{},mugFinishColor:/^#[0-9a-f]{6}$/i.test(data.mugFinishColor)?data.mugFinishColor:'#ffffff',mockSceneChoice:['madeira','clara','limpo','imagem'].includes(data.mockSceneChoice)?data.mockSceneChoice:'madeira',mockSceneImage:typeof data.mockSceneImage==='string'?data.mockSceneImage:null,mockTableStyle:data.mockTableStyle==='clara'?'clara':'madeira',shirtZone:SHIRT_AREAS[data.shirtZone]?data.shirtZone:'frente',shirtColor:/^#[0-9a-f]{6}$/i.test(data.shirtColor)?data.shirtColor:'#ffffff',shirtTrimColor:/^#[0-9a-f]{6}$/i.test(data.shirtTrimColor)?data.shirtTrimColor:'#d9dee4',shirtCollarColor:/^#[0-9a-f]{6}$/i.test(data.shirtCollarColor)?data.shirtCollarColor:(/^#[0-9a-f]{6}$/i.test(data.shirtTrimColor)?data.shirtTrimColor:'#d9dee4')};
 restoreShirtDesignsAfterLoad(data);
 customSceneImage=state.mockSceneImage?await decodeImage(state.mockSceneImage).catch(()=>null):null;
 updateSceneMenuUI();
 setMugFinish(state.mugFinishColor,false);
 for(const [family,info] of Object.entries(data.customFonts||{})){
  if(!/^TUS_[a-z0-9]+$/i.test(family)||typeof info?.src!=='string'||info.src.length>4000000)continue;
  try{await loadCustomFont(family,info.src);state.customFonts[family]={label:String(info.label||'Fonte personalizada').slice(0,90),src:info.src};}catch(_){}
 }
 activeGalleryId=null;
 refreshFontOptions();imageCache.clear();lastLayerSignature='';for(const [id,img] of pairs)imageCache.set(id,img);seq=Date.now();$('product').value=state.product;$('backgroundColor').value=state.bg;$('bgColorSample').style.backgroundColor=state.bg;updateMeasurements();render();resetHistory();toast('Projeto carregado.');}catch(e){toast('Erro ao abrir projeto: '+e.message);}finally{ev.target.value='';}});
// ALPHA 1.0.6 — Galeria real, local, por categoria. Não há projetos fictícios.
const GALLERY_CATEGORIES={caneca:'Caneca de café',chopp:'Caneca de chopp',camiseta:'Camiseta',squeeze:'Squeeze',azulejo:'Azulejo'};
let currentGalleryFilter='all';
let galleryDbPromise=null;
let galleryRefreshToken=0, gallerySaving=false, activeGalleryId=null;
function galleryName(e){return e.name||galleryCategoryLabel(e.product);}
function galleryNameDialog(title,value,existing=false){return new Promise(resolve=>{const d=document.createElement('dialog');d.id='studioActionConfirm';d.style.cssText='width:min(85vw,380px);box-sizing:border-box;border:1px solid #28556b;border-radius:24px;padding:24px;background:#0b2036;color:white;font:15px system-ui;text-align:center';d.innerHTML='<style>#studioActionConfirm::backdrop{background:#061426b8;backdrop-filter:blur(4px)}</style><img src="mascote-header.png" alt="" width="64"><p style="color:#63e3eb">TIO URSO STUDIO</p><h2></h2><form><label for="galleryNameInput">Nome da arte</label><input id="galleryNameInput" maxlength="100" required style="box-sizing:border-box;width:100%;padding:12px;margin:12px 0;border-radius:10px;color:#10283b;background:white"><div style="display:grid;gap:8px"><button type="submit" style="padding:12px;background:#63e3eb;color:#0b2036;border:0;border-radius:10px;font-weight:bold"></button><button type="button" data-copy style="padding:12px;border-radius:10px">Salvar como cópia</button><button type="button" data-cancel style="padding:12px;border-radius:10px">Cancelar</button></div></form>';d.querySelector('h2').textContent=title;const input=d.querySelector('input');input.value=value;const submit=d.querySelector('[type=submit]');submit.textContent=existing?'Atualizar arte':'Salvar';const copy=d.querySelector('[data-copy]');copy.hidden=!existing;const finish=v=>{d.remove();resolve(v)};const choose=mode=>{const name=input.value.trim();if(!name){input.focus();return;}finish({name,mode})};d.querySelector('form').onsubmit=e=>{e.preventDefault();choose('save')};copy.onclick=()=>choose('copy');d.querySelector('[data-cancel]').onclick=()=>finish(null);d.oncancel=e=>{e.preventDefault();finish(null)};document.body.append(d);try{d.showModal()}catch(e){finish(null)}});}
function studioConfirm(title,message,action='Confirmar',danger=false){
 return new Promise(resolve=>{
  if(document.getElementById('studioActionConfirm')){resolve(false);return;}
  const d=document.createElement('dialog');d.id='studioActionConfirm';
  d.style.cssText='box-sizing:border-box;width:min(90vw,400px);max-height:85dvh;overflow:auto;border:1px solid #28556b;border-radius:24px;padding:24px;background:#0b2036;color:#f4fbff;box-shadow:0 20px 70px #0007;font:15px system-ui;text-align:center';
  d.innerHTML='<style>#studioActionConfirm::backdrop{background:#061426b8;backdrop-filter:blur(4px)}</style><img src="mascote-header.png" alt="" style="width:64px;height:64px;object-fit:contain"><p style="color:#63e3eb;font-weight:700;letter-spacing:1px">TIO URSO STUDIO</p><h2 id="studioActionTitle" style="font-size:23px"></h2><p id="studioActionMessage" style="color:#c7d7e5;line-height:1.5"></p><div style="display:flex;gap:10px;margin-top:24px"><button type="button" data-cancel style="flex:1;padding:14px;border:1px solid #52677a;border-radius:12px;background:transparent;color:white">Cancelar</button><button type="button" data-confirm style="flex:1;padding:14px;border:0;border-radius:12px;font-weight:700"></button></div>';
  d.setAttribute('aria-labelledby','studioActionTitle');d.setAttribute('aria-describedby','studioActionMessage');
  d.querySelector('h2').textContent=title;d.querySelector('#studioActionMessage').textContent=message;
  const yes=d.querySelector('[data-confirm]'),no=d.querySelector('[data-cancel]');yes.textContent=action;yes.style.background=danger?'#b83248':'#63e3eb';yes.style.color=danger?'white':'#0b2036';
  const finish=value=>{d.remove();resolve(value);};yes.onclick=()=>finish(true);no.onclick=()=>finish(false);d.addEventListener('cancel',e=>{e.preventDefault();finish(false);});document.body.append(d);try{d.showModal();no.focus();}catch(e){finish(false);}
 });
}
function galleryCategoryForProduct(key){return String(key||'').startsWith('azulejo')?'azulejo':key;}
function openGalleryDb(){
 if(galleryDbPromise)return galleryDbPromise;
 galleryDbPromise=new Promise((resolve,reject)=>{
  if(!('indexedDB' in window)){reject(new Error('Armazenamento do navegador indisponível.'));return;}
  const request=indexedDB.open('TioUrsoStudioGallery',1);
  request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains('projects'))db.createObjectStore('projects',{keyPath:'id'});};
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error||new Error('Não foi possível acessar a galeria.'));
 });
 return galleryDbPromise.catch(error=>{galleryDbPromise=null;throw error;});
}
async function galleryPut(entry){
 const db=await openGalleryDb();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('projects','readwrite');
  tx.objectStore('projects').put(entry);
  tx.oncomplete=resolve;
  tx.onerror=()=>reject(tx.error||new Error('Não foi possível salvar na galeria.'));
  tx.onabort=()=>reject(tx.error||new Error('Falha ao gravar na galeria.'));
 });
}
async function galleryDelete(id){
 const db=await openGalleryDb();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('projects','readwrite');tx.objectStore('projects').delete(id);
  tx.oncomplete=resolve;
  tx.onerror=()=>reject(tx.error||new Error('Falha ao excluir projeto.'));
 });
}
async function galleryGetAll(){
 const db=await openGalleryDb();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('projects','readonly');const req=tx.objectStore('projects').getAll();
  req.onsuccess=()=>resolve(req.result.sort((a,b)=>(b.savedAt||0)-(a.savedAt||0)));
  req.onerror=()=>reject(req.error||new Error('Falha ao carregar projetos.'));
 });
}
function galleryCategoryLabel(productKey){return GALLERY_CATEGORIES[galleryCategoryForProduct(productKey)]||'Arte';}
async function gallerySaveCurrent(){
 if(gallerySaving)return;
 gallerySaving=true;$('saveGalleryProject').disabled=true;
 try{
  const designs=state.product==='camiseta'?snapshotShirtDesigns():{};
  const anyArtwork=Object.values(state.mugDesigns||{}).some(z=>z?.items?.length)||state.items.length>0 || Object.values(designs).some(area=>area?.items?.length);
  if(!anyArtwork&&!await studioConfirm('Arte em branco','Deseja guardar esta arte mesmo sem elementos?','Guardar'))return;
  const category=galleryCategoryForProduct(state.product);
  let thumb;
  if(state.product==='camiseta'){
    const zone=state.items.length?state.shirtZone:(SHIRT_ZONE_IDS.find(z=>designs[z]?.items?.length)||state.shirtZone);
    const src=zoneArtworkCanvas(zone),t=document.createElement('canvas');
    t.width=380;t.height=Math.max(1,Math.round(380*src.height/src.width));
    const g=t.getContext('2d');g.fillStyle='#ffffff';g.fillRect(0,0,t.width,t.height);g.drawImage(src,0,0,t.width,t.height);
    thumb=t.toDataURL('image/webp',.78);
  }else thumb=artworkCanvas(380,Math.max(1,Math.round(380*product().h/product().w)),false,false).toDataURL('image/webp',.78);
  const previous=(await galleryGetAll()).find(e=>e.id===activeGalleryId);
  const choice=await galleryNameDialog(previous?'Salvar alterações':'Guardar na galeria',previous?galleryName(previous):galleryCategoryLabel(state.product),!!previous);
  if(!choice)return;
  const now=Date.now();
  const id=(previous&&choice.mode==='save')?previous.id:window.crypto?.randomUUID?.()||`gallery-${now}-${Math.floor(Math.random()*99999)}`;
  const project={version:1,...projectForSave(),customFonts:{...state.customFonts}};
  await galleryPut({id,name:choice.name,product:state.product,category,savedAt:now,thumbnail:thumb,project});
  activeGalleryId=id;
  toast(`${galleryCategoryLabel(state.product)} guardada na galeria!`);
  await refreshGallery();
 }catch(e){toast('Não foi possível guardar: '+e.message);}finally{gallerySaving=false;$('saveGalleryProject').disabled=false;}
}
async function galleryRestore(entry){
 if(hasCurrentProject()&&!await studioConfirm('Abrir esta arte?','O projeto atual será substituído. Salve-o primeiro se desejar mantê-lo.','Abrir arte'))return;
 try{
  const data=entry.project;
  if(data.version!==1||!PRODUCTS[data.product]||!Array.isArray(data.items))throw new Error('Projeto incompatível.');
  const imgEntries=allProjectImageItems(data);
  const pairs=await Promise.all(imgEntries.map(async it=>[it.id,await decodeImage(it.src)]));
  state={product:data.product,bg:/^#[0-9a-f]{6}$/i.test(data.bg)?data.bg:'#ffffff',items:data.items.map(it=>({...it})),selected:null,customFonts:{},mugFinishColor:/^#[0-9a-f]{6}$/i.test(data.mugFinishColor)?data.mugFinishColor:'#ffffff',mockSceneChoice:['madeira','clara','limpo','imagem'].includes(data.mockSceneChoice)?data.mockSceneChoice:'madeira',mockSceneImage:typeof data.mockSceneImage==='string'?data.mockSceneImage:null,mockTableStyle:data.mockTableStyle==='clara'?'clara':'madeira',shirtZone:SHIRT_AREAS[data.shirtZone]?data.shirtZone:'frente',shirtColor:/^#[0-9a-f]{6}$/i.test(data.shirtColor)?data.shirtColor:'#ffffff',shirtTrimColor:/^#[0-9a-f]{6}$/i.test(data.shirtTrimColor)?data.shirtTrimColor:'#d9dee4',shirtCollarColor:/^#[0-9a-f]{6}$/i.test(data.shirtCollarColor)?data.shirtCollarColor:(/^#[0-9a-f]{6}$/i.test(data.shirtTrimColor)?data.shirtTrimColor:'#d9dee4')};
  restoreShirtDesignsAfterLoad(data);
 customSceneImage=state.mockSceneImage?await decodeImage(state.mockSceneImage).catch(()=>null):null;
  updateSceneMenuUI();setMugFinish(state.mugFinishColor,false);
  for(const [family,info] of Object.entries(data.customFonts||{})){
   if(!/^TUS_[a-z0-9]+$/i.test(family)||typeof info?.src!=='string'||info.src.length>4000000)continue;
   try{await loadCustomFont(family,info.src);state.customFonts[family]={label:String(info.label||'Fonte personalizada').slice(0,90),src:info.src};}catch(_){}
  }
  refreshFontOptions();imageCache.clear();lastLayerSignature='';
  for(const [id,img] of pairs)imageCache.set(id,img);
  seq=Date.now();$('product').value=state.product;$('backgroundColor').value=state.bg;$('bgColorSample').style.backgroundColor=state.bg;
  updateMeasurements();render();resetHistory();activeGalleryId=entry.id;switchView('editor');toast('Arte aberta da galeria.');
 }catch(e){toast('Falha ao abrir arte: '+e.message);}
}

 // Exportação da galeria: não altera o editor, nem os projetos salvos.
 function galleryExportAreas(data){
  const active={items:data.items||[],bg:data.bg||'#ffffff'};
  if(data.product==='camiseta'){
   const zone=SHIRT_AREAS[data.shirtZone]?data.shirtZone:'frente';
   return Object.entries(SHIRT_AREAS).map(([key,size])=>({key,size,design:key===zone?active:data.shirtDesigns?.[key]})).filter(a=>a.design?.items?.length||a.key===zone);
  }
  if(['caneca','chopp'].includes(data.product)){
   const zone=data.mugZone==='asa'&&data.mugHandle?'asa':'corpo';
   const keys=data.mugHandle?['corpo','asa']:['corpo'];
   return keys.map(key=>{
    const size=key==='asa'?{w:Number(data.mugHandleW)||80,h:Number(data.mugHandleH)||15}:data.product==='caneca'&&data.mugMode==='360'?{w:270,h:97}:PRODUCTS[data.product];
    let design=key===zone?active:data.mugDesigns?.[key]||{items:[],bg:'#ffffff'};
    if(key==='corpo'&&data.product==='caneca'&&data.mugMode==='360'&&Number(data.mugWrapWidth)!==270){
     const f=230/270;design={...design,items:design.items.map(it=>({...it,x:500+(it.x-500)*f,y:it.y*f,scale:(it.scale||1)*f}))};
    }
    return {key,size,design};
   }).filter(a=>a.design.items.length||a.key===zone);
  }
  return [{key:'arte',size:PRODUCTS[data.product],design:active}];
 }
 function galleryExportName(entry){return (galleryName(entry).normalize('NFC').replace(/[^\p{L}\p{N} _-]/gu,'-').trim().slice(0,90)||'projeto');}
 async function galleryArtworkFile(area,data,base,mirror){
  const {size,design,key}=area;
  if(!size||!Number.isFinite(size.w)||!Number.isFinite(size.h)||size.w<=0||size.h<=0)throw new Error('Dimensões inválidas.');
  const items=design.items.filter(it=>!it.hidden);
  const fonts=[...new Set(items.filter(it=>it.kind==='text').map(it=>it.font||'Arial'))];
  for(const family of fonts){
   const info=data.customFonts?.[family];
   if(/^TUS_[a-z0-9]+$/i.test(family)&&typeof info?.src==='string'&&info.src.length<=4000000){
    if(!document.fonts?.check(canvasFont({font:family})))await loadCustomFont(family,info.src);
    else if(![...document.fonts].some(f=>f.family===family&&f.status==='loaded'))await loadCustomFont(family,info.src);
   }
  }
  if(document.fonts)await Promise.race([Promise.all(fonts.map(font=>document.fonts.load(canvasFont({font})).catch(()=>[]))),new Promise(r=>setTimeout(r,6500))]);
  const cache=new Map(await Promise.all(items.filter(it=>it.kind==='image').map(async it=>[it.id,await decodeImage(it.src)])));
  const c=document.createElement('canvas');c.width=mmtoPx(size.w);c.height=mmtoPx(size.h);
  const g=c.getContext('2d'),h=Math.round(1000*size.h/size.w);
  if(mirror){g.translate(c.width,0);g.scale(-1,1);}
  g.scale(c.width/1000,c.height/h);
  g.fillStyle=design.bg||'#ffffff';g.fillRect(0,0,1000,h);
  for(const it of items)drawElement(g,it,false,cache);
  const blob=await png300(await toBlob(c));
  return {name:base+'-'+key+(mirror?'-espelhada':'')+'.png',blob};
 }
 async function galleryOriginalFile(it,base,i){
  const img=await decodeImage(it.src);
  const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;c.getContext('2d').drawImage(img,0,0);
  return {name:base+'-imagem-'+(i+1)+'.png',blob:await toBlob(c)};
 }
 // ZIP sem dependências: arquivos PNG já são comprimidos.
 async function galleryZip(files){
  const enc=new TextEncoder(),parts=[],central=[];let offset=0,centralSize=0;
  for(const file of files){
   const name=enc.encode(file.name),bytes=new Uint8Array(await file.blob.arrayBuffer()),crc=crc32(bytes);
   const local=new Uint8Array(30+name.length),v=new DataView(local.buffer);
   v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint16(12,33,true);v.setUint32(14,crc,true);v.setUint32(18,bytes.length,true);v.setUint32(22,bytes.length,true);v.setUint16(26,name.length,true);local.set(name,30);
   const cd=new Uint8Array(46+name.length),d=new DataView(cd.buffer);
   d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x800,true);d.setUint16(14,33,true);d.setUint32(16,crc,true);d.setUint32(20,bytes.length,true);d.setUint32(24,bytes.length,true);d.setUint16(28,name.length,true);d.setUint32(42,offset,true);cd.set(name,46);
   parts.push(local,bytes);central.push(cd);centralSize+=cd.length;offset+=local.length+bytes.length;
  }
  const end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,centralSize,true);e.setUint32(16,offset,true);
  return new Blob([...parts,...central,end],{type:'application/zip'});
 }
 function galleryDownloadDialog(entry){
  if(document.getElementById('studioActionConfirm'))return;
  const data=entry.project;
  if(!data||!PRODUCTS[data.product]){toast('Projeto incompatível.');return;}
  const areas=galleryExportAreas(data),seen=new Set(),images=[];
  for(const a of areas)for(const it of a.design.items||[])if(it.kind==='image'&&it.src&&!seen.has(it.id)){seen.add(it.id);images.push(it);}
  const d=document.createElement('dialog');d.id='studioActionConfirm';
  d.style.cssText='box-sizing:border-box;width:min(90vw,400px);max-height:85dvh;overflow:auto;border:1px solid #28556b;border-radius:24px;padding:20px;background:#0b2036;color:#f4fbff;font:15px system-ui;text-align:center';
  d.innerHTML='<style>#studioActionConfirm::backdrop{background:#061426b8;backdrop-filter:blur(4px)}</style><h2>Baixar projeto</h2><p data-name></p><label style="display:flex;gap:8px;align-items:center;justify-content:center;margin:14px 0"><input type="checkbox" data-mirror> Espelhar arte completa</label><div data-options style="display:grid;gap:8px"></div><p style="font-size:12px;color:#c7d7e5">Arte completa em 300 DPI. Imagens individuais são as imagens salvas, sem edição do projeto.</p><button type="button" data-close style="padding:12px;border-radius:10px;width:100%">Fechar</button>';
  d.querySelector('[data-name]').textContent=galleryName(entry);
  const options=d.querySelector('[data-options]'),base=galleryExportName(entry);
  let busy=false;
  const add=(label,make,zipName,thumb)=>{
   const b=document.createElement('button');b.type='button';b.style.cssText='display:flex;align-items:center;justify-content:center;gap:10px;padding:12px;border:0;border-radius:10px;background:#eef7fa;color:#15546a;font-weight:700';
   if(thumb){const img=document.createElement('img');img.src=thumb;img.alt='';img.style.cssText='width:48px;height:40px;object-fit:contain;background:white;border-radius:4px';b.append(img);}
   b.append(document.createTextNode(label));options.append(b);
   b.onclick=async()=>{if(busy)return;busy=true;const buttons=[...d.querySelectorAll('button')];buttons.forEach(x=>x.disabled=true);
    try{const files=await make(d.querySelector('[data-mirror]').checked);if(!files.length)throw new Error('Nenhuma imagem disponível.');
     if(zipName)downloadBlob(await galleryZip(files),base+'-'+zipName+'.zip');else downloadBlob(files[0].blob,files[0].name);
     toast('Download preparado.');
    }catch(e){toast('Falha ao baixar: '+e.message);}
    finally{busy=false;buttons.forEach(x=>x.disabled=false);}
   };
  };
  const complete=async mirror=>{const files=[];for(const a of areas)files.push(await galleryArtworkFile(a,data,base,mirror));return files;};
  const originals=async()=>{const files=[];for(let i=0;i<images.length;i++)files.push(await galleryOriginalFile(images[i],base,i));return files;};
  add('Baixar tudo (ZIP)',async mirror=>[...await complete(mirror),...await originals()],'completo');
  add('Arte completa (PNG'+(areas.length>1?' em ZIP':'')+')',complete,areas.length>1?'artes':null);
  if(images.length>1)add('Todas as imagens (ZIP)',originals,'imagens');
  images.forEach((it,i)=>add('Imagem '+(i+1)+' (PNG)',async()=>[await galleryOriginalFile(it,base,i)],null,it.src));
  d.querySelector('[data-close]').onclick=()=>{if(!busy)d.remove()};d.oncancel=e=>{e.preventDefault();if(!busy)d.remove()};document.body.append(d);try{d.showModal()}catch(e){d.remove();}
 }

function addGalleryCard(entry){
 const card=document.createElement('article');card.className='gallery-saved-card';
 const preview=document.createElement('button');preview.className='gallery-card-preview';preview.type='button';preview.setAttribute('aria-label','Abrir '+galleryCategoryLabel(entry.product));
 const img=document.createElement('img');img.alt='Miniatura de '+galleryCategoryLabel(entry.product);img.loading='lazy';img.src=entry.thumbnail||'';preview.appendChild(img);
 preview.addEventListener('click',()=>galleryRestore(entry));
 const footer=document.createElement('div');footer.className='gallery-card-footer';
 const label=document.createElement('strong');label.textContent=galleryName(entry);label.style.overflowWrap='anywhere';
 const actions=document.createElement('div');actions.className='gallery-card-actions';
 const open=document.createElement('button');open.type='button';open.textContent='Abrir';open.setAttribute('aria-label','Abrir '+label.textContent);open.addEventListener('click',()=>galleryRestore(entry));
 const remove=document.createElement('button');remove.type='button';remove.textContent='Excluir';remove.className='delete';remove.setAttribute('aria-label','Excluir '+label.textContent);
 remove.addEventListener('click',async()=>{
  if(!await studioConfirm('Excluir esta arte?','Esta arte será removida da galeria. Esta ação não poderá ser desfeita.','Excluir arte',true))return;
  try{await galleryDelete(entry.id);if(activeGalleryId===entry.id)activeGalleryId=null;await refreshGallery();toast('Arte excluída da galeria.');}catch(e){toast('Falha ao excluir: '+e.message);}
 });
 const rename=document.createElement('button');rename.type='button';rename.textContent='Renomear';rename.style.cssText='width:100%;margin-top:8px;padding:10px;border:1px solid #c7dce3;border-radius:12px;background:#eef7fa;color:#15546a;font-weight:700';rename.onclick=async()=>{const choice=await galleryNameDialog('Renomear arte',galleryName(entry));if(!choice)return;try{const latest=(await galleryGetAll()).find(e=>e.id===entry.id);if(!latest)return;await galleryPut({...latest,name:choice.name});await refreshGallery();toast('Arte renomeada.');}catch(e){toast('Falha ao renomear: '+e.message)}};actions.append(open,remove);const download=document.createElement('button');download.type='button';download.textContent='Baixar';download.style.cssText=rename.style.cssText;download.onclick=()=>galleryDownloadDialog(entry);footer.append(label,actions,rename,download);card.append(preview,footer);
 return card;
}
async function refreshGallery(){
 const grid=$('gallerySavedGrid');const empty=$('galleryEmpty');
 if(!grid||!empty)return;
 const token=++galleryRefreshToken;empty.hidden=true;
 document.querySelectorAll('[data-gallery-filter]').forEach(el=>el.classList.toggle('active',el.dataset.galleryFilter===currentGalleryFilter));
 try{
  const items=await galleryGetAll();
  if(token!==galleryRefreshToken)return;
  grid.replaceChildren();
  const filtered=items.filter(item=>currentGalleryFilter==='all'||item.category===currentGalleryFilter);
  filtered.forEach(entry=>grid.appendChild(addGalleryCard(entry)));
  empty.hidden=filtered.length!==0;
 }catch(e){if(token!==galleryRefreshToken)return;grid.replaceChildren();empty.hidden=false;empty.querySelector('p').textContent='O armazenamento do navegador não está disponível. Continue usando o botão Salvar projeto para baixar um arquivo JSON.';}
}
function showGallery(category='all'){
 currentGalleryFilter=category;
 switchView('gallery');
}
$('saveGalleryProject').addEventListener('click',gallerySaveCurrent);
$('galleryShowAll').addEventListener('click',()=>showGallery());
$('galleryBackHome').addEventListener('click',()=>switchView('home'));
$('galleryGoEditor').addEventListener('click',()=>switchView('editor'));
document.querySelectorAll('[data-gallery-category]').forEach(button=>button.addEventListener('click',()=>showGallery(button.dataset.galleryCategory)));
document.querySelectorAll('[data-gallery-filter]').forEach(button=>button.addEventListener('click',()=>{currentGalleryFilter=button.dataset.galleryFilter;refreshGallery();}));
// Fim da galeria ALPHA 1.0.6.

// A navegação pelo rodapé "Início" não altera o projeto.
// O comando "Novo projeto" mantém a confirmação de segurança e, em seguida, abre o seletor visual do produto.
const newProjectOverlay=$('newProjectOverlay');
const newProjectDialog=newProjectOverlay.querySelector('.new-project-dialog');
const newProjectCancel=$('newProjectCancel');
const newProjectConfirm=$('newProjectConfirm');
const projectChoiceOverlay=$('projectChoiceOverlay');
const projectChoiceDialog=$('projectChoiceOverlay').querySelector('.project-choice-dialog');
const projectChoiceGrid=$('projectChoiceGrid');
const projectChoiceTitle=$('projectChoiceTitle');
const projectChoiceDescription=$('projectChoiceDescription');
const projectChoiceOverline=$('projectChoiceOverline');
const projectChoiceBack=$('projectChoiceBack');
const projectChoiceCancel=$('projectChoiceCancel');
let newProjectSource=null;
let projectChoiceStep='root';
let projectChoiceReturnView='home';
const PROJECT_CHOICE_STEPS={
 root:{title:'O que vamos criar hoje?',description:'Escolha o produto para abrir um projeto novo no Tio Urso Studio.',items:[
  {key:'caneca',label:'Caneca',detail:'Tradicional ou chopp',icon:'☕',photo:'produto-caneca.webp',tone:'is-purple',arrow:'→'},
  {key:'camiseta',label:'Camiseta',detail:'Frente, costas e mangas',icon:'👕',photo:'produto-camiseta.webp',tone:'is-blue',arrow:'↗'},
  {key:'squeeze',label:'Squeeze',detail:'Modelo 600 ml',icon:'⚗',photo:'produto-squeeze.webp',tone:'is-orange',arrow:'↗'},
  {key:'azulejo',label:'Azulejo',detail:'20×20, 15×15 ou 10×10',icon:'▦',photo:'produto-azulejo.webp',tone:'is-green',arrow:'→'}
 ]},
 caneca:{title:'Qual caneca você quer criar?',description:'Escolha o modelo de caneca para montar a arte.',overline:'CANECAS',parent:'root',items:[
  {product:'caneca',label:'Caneca tradicional',detail:'Medida 21 × 9,7 cm',icon:'☕',photo:'produto-caneca.webp',tone:'is-purple',arrow:'✓'},
  {product:'chopp',label:'Caneca de chopp',detail:'Medida 20,5 × 14,5 cm',icon:'🍺',photo:'produto-chopp.webp?v=1170',tone:'is-teal',arrow:'✓'},
  {product:'caneca',format:'360',label:'Caneca tradicional 360°',detail:'Medida 27 × 9,7 cm',icon:'☕',photo:'produto-caneca.webp',tone:'is-blue',arrow:'✓'},
  {product:'caneca',format:'tarja',label:'Caneca preta com tarja branca',detail:'Área de arte inicial 21 × 9,7 cm · confira a tarja',icon:'☕',tone:'is-slate',arrow:'✓'}
 ]},
 azulejo:{title:'Qual tamanho de azulejo?',description:'Selecione a medida do azulejo para começar o layout.',overline:'AZULEJOS',parent:'root',items:[
  {product:'azulejo20',label:'20 × 20 cm',detail:'Área quadrada maior',icon:'▦',photo:'produto-azulejo.webp',tone:'is-green',arrow:'✓'},
  {product:'azulejo15',label:'15 × 15 cm',detail:'Formato intermediário',icon:'▦',photo:'produto-azulejo.webp',tone:'is-amber',arrow:'✓'},
  {product:'azulejo10',label:'10 × 10 cm',detail:'Compacto e prático',icon:'▦',photo:'produto-azulejo.webp',tone:'is-red',arrow:'✓'}
 ]}
};
function activeViewKey(){return document.querySelector('.view.active')?.id?.replace('view-','')||'home';}
function hasCurrentProject(){
 return mugBodyFields().mugBodyMode!=='original' || !!state.mugHandle || state.mugMode==='360' || Object.values(state.mugDesigns||{}).some(z=>z?.items?.length) || state.items.length>0 || Object.values(state.shirtDesigns||{}).some(z=>z?.items?.length) || state.product!=='caneca' || state.bg.toLowerCase()!=='#ffffff'
  || state.shirtZone!=='frente' || state.shirtColor.toLowerCase()!=='#ffffff'
  || state.shirtTrimColor.toLowerCase()!=='#d9dee4' || state.shirtCollarColor.toLowerCase()!=='#d9dee4'
  || state.mugFinishColor.toLowerCase()!=='#ffffff' || state.mockSceneChoice!=='madeira'
  || Boolean(state.mockSceneImage) || Object.keys(state.customFonts||{}).length>0;
}
function setBlankProject(productKey='caneca'){
 activeGalleryId=null;
 loadMugFields({});
 state.product=PRODUCTS[productKey]?productKey:'caneca';
 state.items=[];state.selected=null;state.bg='#ffffff';
 state.shirtZone='frente';state.shirtDesigns={};state.shirtColor='#ffffff';state.shirtTrimColor='#d9dee4';state.shirtCollarColor='#d9dee4';
 state.mugFinishColor='#ffffff';state.mockSceneChoice='madeira';state.mockSceneImage=null;
 state.mockTableStyle='madeira';state.customFonts={};customSceneImage=null;refreshFontOptions();
 imageCache.clear();drag=null;activeGuides=null;lastLayerSignature='';
 $('product').value=state.product;$('backgroundColor').value='#ffffff';
 $('bgColorSample').style.backgroundColor='#ffffff';
 setMugFinish('#ffffff',false);updateSceneMenuUI();updateMeasurements();updateProductSpecificUI();
 updateMockAngle(state.product==='camiseta'?0:0);updateMockZoom(100);
 render();resetHistory();
 if($('view-mockup').classList.contains('active'))renderMockup();
}
function startNewProject(productKey){
 closeProjectChoiceDialog(false);
 closeNewProjectDialog(false);
 setBlankProject(productKey);
 switchView('editor');
 toast(`Novo projeto: ${PRODUCTS[productKey]?.name||'Projeto'}.`);
}
function closeNewProjectDialog(restoreFocus=true){
 newProjectOverlay.hidden=true;
 document.body.classList.remove('new-project-dialog-open');
 if(restoreFocus&&newProjectSource?.isConnected)newProjectSource.focus();
}
// Cancelar nunca altera elementos, cores, histórico ou seleção: apenas retorna ao Editor.
function cancelNewProjectDialog(){
 closeNewProjectDialog(false);
 switchView('editor');
 document.querySelector('.tab[data-view="editor"]')?.focus({preventScroll:true});
}
function renderProjectChoiceStep(step='root'){
 const config=PROJECT_CHOICE_STEPS[step]||PROJECT_CHOICE_STEPS.root;
 projectChoiceStep=step;
 projectChoiceTitle.textContent=config.title;
 projectChoiceDescription.textContent=config.description;
 projectChoiceOverline.textContent=config.overline||'NOVO PROJETO';
 projectChoiceBack.hidden=!config.parent;
 projectChoiceGrid.innerHTML='';
 config.items.forEach(item=>{
  const btn=document.createElement('button');
  btn.type='button';
  btn.className=`project-choice-card ${item.tone||'is-slate'}`;
  btn.classList.toggle('has-product-photo',!!item.photo);
  const img=item.photo?`<span class="choice-photo"><img src="${item.photo}" alt="" loading="eager" draggable="false"></span>`:`<span class="choice-icon" aria-hidden="true">${item.icon||'✦'}</span>`;
  btn.innerHTML=`${img}<strong>${item.label}</strong><small>${item.detail||''}</small><span class="choice-arrow" aria-hidden="true">${item.arrow||'↗'}</span>`;
  btn.addEventListener('click',()=>{
   if(item.key==='caneca')renderProjectChoiceStep('caneca');
   else if(item.key==='azulejo')renderProjectChoiceStep('azulejo');
   else if(item.product==='caneca'&&item.format==='tarja'){startNewProject('caneca');chooseBlackStripe(false);render();resetHistory();}
   else if(item.product==='caneca'&&item.format==='360'){startNewProject('caneca');state.mugMode='360';updateMeasurements();render();resetHistory();}
   else if(item.product)startNewProject(item.product);
   else if(item.key)startNewProject(item.key);
  });
  projectChoiceGrid.appendChild(btn);
 });
}
function openProjectChoiceDialog(step='root'){
 projectChoiceReturnView=activeViewKey();
 renderProjectChoiceStep(step);
 projectChoiceOverlay.hidden=false;
 document.body.classList.add('project-choice-open');
 projectChoiceDialog.focus();
}
function closeProjectChoiceDialog(restoreFocus=true){
 projectChoiceOverlay.hidden=true;
 document.body.classList.remove('project-choice-open');
 renderProjectChoiceStep('root');
 if(restoreFocus&&newProjectSource?.isConnected)newProjectSource.focus();
}
function cancelProjectChoiceDialog(){
 closeProjectChoiceDialog(false);
 switchView(projectChoiceReturnView||'home');
}
function askForNewProject(event){
 newProjectSource=event?.currentTarget || document.activeElement;
 projectChoiceReturnView=activeViewKey();
 if(!hasCurrentProject()){openProjectChoiceDialog('root');return;}
 newProjectOverlay.hidden=false;
 document.body.classList.add('new-project-dialog-open');
 newProjectCancel.focus();
}
$('newProjectHome').addEventListener('click',askForNewProject);
$('resetProject').addEventListener('click',askForNewProject);
newProjectCancel.addEventListener('click',cancelNewProjectDialog);
newProjectConfirm.addEventListener('click',()=>{closeNewProjectDialog(false);openProjectChoiceDialog('root');});
newProjectOverlay.addEventListener('click',event=>{if(event.target===newProjectOverlay)cancelNewProjectDialog();});
newProjectOverlay.addEventListener('keydown',event=>{
 if(event.key==='Escape'){event.preventDefault();cancelNewProjectDialog();return;}
 if(event.key==='Tab'){
  const first=newProjectCancel,last=newProjectConfirm;
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
 }
});
projectChoiceBack.addEventListener('click',()=>{const parent=PROJECT_CHOICE_STEPS[projectChoiceStep]?.parent||'root';renderProjectChoiceStep(parent);});
projectChoiceCancel.addEventListener('click',cancelProjectChoiceDialog);
projectChoiceOverlay.addEventListener('click',event=>{if(event.target===projectChoiceOverlay)cancelProjectChoiceDialog();});
projectChoiceOverlay.addEventListener('keydown',event=>{
 if(event.key==='Escape'){event.preventDefault();cancelProjectChoiceDialog();return;}
 if(event.key==='Tab'){
  const focusables=[projectChoiceBack.hidden?null:projectChoiceBack,...projectChoiceGrid.querySelectorAll('button'),projectChoiceCancel].filter(Boolean);
  if(!focusables.length)return;
  const first=focusables[0],last=focusables[focusables.length-1];
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
 }
});
// Orientação explícita para a impressão e prévia fiel à exportação.
function renderExportPreview(){
 if(!exportPreview)return;
 const width=620,height=Math.max(1,Math.round(width*product().h/product().w));
 const p=artworkCanvas(width,height,exportChoice.value==='mirrored');
 exportPreview.width=width;exportPreview.height=height;
 const g=exportPreview.getContext('2d');g.drawImage(p,0,0);
}
function queueExportPreview(){
 if(previewQueued)return;previewQueued=true;
 requestAnimationFrame(()=>{previewQueued=false;renderExportPreview();});
}
function updateOrientationUI(){
 const mirrored=exportChoice.value==='mirrored',box=$('orientationHelp');
 $('orientationTitle').textContent=mirrored?'Exportação ESPELHADA':'Exportação NORMAL';
 $('orientationDescription').textContent=mirrored?'O arquivo será invertido horizontalmente para transferência. Use somente quando seu processo de impressão exigir; não espelhe duas vezes.':'O arquivo mantém o texto legível. Ideal para cliente, conferência e fluxos nos quais o espelhamento já é feito pela impressão.';
 box.classList.toggle('mirrored',mirrored);document.querySelectorAll('[data-orient]').forEach(btn=>{btn.classList.toggle('active',btn.dataset.orient===exportChoice.value);btn.setAttribute('aria-pressed',btn.dataset.orient===exportChoice.value?'true':'false');});$('previewMode').textContent=mirrored?'ESPELHADA':'NORMAL';$('previewMode').classList.toggle('mirrored',mirrored);queueExportPreview();
}
exportChoice.addEventListener('change',updateOrientationUI);
document.querySelectorAll('[data-orient]').forEach(btn=>btn.addEventListener('click',()=>{exportChoice.value=btn.dataset.orient;updateOrientationUI();}));
// Fontes online podem demorar a carregar. Aguarda antes de salvar, para evitar troca de aparência no PNG/PDF.
async function ensureProjectFonts(){
 if(!document.fonts)return;
 const families=[...new Set(state.items.filter(it=>it.kind==='text').map(it=>it.font||'Arial'))];
 await Promise.race([Promise.all(families.map(f=>document.fonts.load(`bold 65px "${String(f).replace(/["\\]/g,'')}"`).catch(()=>[]))),new Promise(resolve=>setTimeout(resolve,6500))]);
}
document.fonts?.ready?.then(()=>{render();}).catch(()=>{});

// Alpha 0.4: galeria de fontes feita para toque, sem depender do seletor nativo Android.
const fontCategories = {
 'Arial':'Fortes','Georgia':'Elegantes','Verdana':'Fortes','Impact':'Fortes','Trebuchet MS':'Fortes',
 'Courier New':'Fortes','Times New Roman':'Elegantes','Anton':'Fortes','Bebas Neue':'Fortes',
 'Oswald':'Fortes','Montserrat':'Fortes','Poppins':'Divertidas','Righteous':'Divertidas',
 'Bangers':'Divertidas','Lobster':'Manuscritas','Pacifico':'Manuscritas','Dancing Script':'Manuscritas',
 'Great Vibes':'Elegantes','Permanent Marker':'Divertidas','Cinzel':'Elegantes',
 'Playfair Display':'Elegantes','Fredoka':'Divertidas','Satisfy':'Manuscritas',
 'Kalam':'Manuscritas','Abril Fatface':'Elegantes','Russo One':'Fortes','Caveat':'Manuscritas',
 'Indie Flower':'Manuscritas'
};
function fontGroup(option){if(option.dataset.custom)return 'Minhas fontes';if(['Arial','Georgia','Verdana','Impact','Trebuchet MS','Courier New','Times New Roman','Anton','Bebas Neue','Oswald','Montserrat'].includes(option.value))return 'Convencionais';return fontCategories[option.value]==='Elegantes'?'Formais':'Divertidas';}
let fontCategory='Convencionais';
const overlays=['fontOverlay','colorOverlay'];
function closeSheet(){overlays.forEach(id=>$(id).hidden=true);document.body.style.overflow='';}
function openSheet(id){closeSheet();$(id).hidden=false;document.body.style.overflow='hidden';}
document.querySelectorAll('[data-close-sheet]').forEach(btn=>btn.addEventListener('click',closeSheet));
overlays.forEach(id=>$(id).addEventListener('click',event=>{if(event.target===$(id))closeSheet();}));
document.addEventListener('keydown',event=>{if(event.key==='Escape')closeSheet();});
function fontList(){const query=$('fontSearch').value.trim().toLocaleLowerCase('pt-BR');return [...fontSelector.options].filter(opt=>fontGroup(opt)===fontCategory&&opt.text.toLocaleLowerCase('pt-BR').includes(query));}
function fontGalleryRender(){
 const box=$('fontGallery');box.replaceChildren();const list=fontList();
 if(!list.length){const msg=document.createElement('p');msg.textContent='Nenhuma fonte encontrada.';box.append(msg);return;}
 for(const option of list){
   const name=option.value;
   const btn=document.createElement('button');btn.type='button';btn.className='font-option'+(selected()?.font===name?' active':'');
   const sample=document.createElement('span');sample.className='font-title';sample.textContent='Tio Urso';sample.style.fontFamily=`"${String(name).replace(/["\\]/g,'')}",sans-serif`;
   const label=document.createElement('span');label.className='font-caption';label.textContent=state.customFonts[name]?.label||fontLibrary[name]?.label||name;
   btn.append(sample,label);btn.addEventListener('click',()=>{
     fontSelector.value=name;fontSelector.dispatchEvent(new Event('change',{bubbles:true}));closeSheet();toast('Fonte: '+label.textContent);
   });box.append(btn);
 }
}
$('chooseFont').addEventListener('click',()=>{if(!selected()||selected().kind!=='text'){toast('Selecione um texto primeiro.');return;}fontCategory='Convencionais';$('fontSearch').value='';document.querySelectorAll('.font-category').forEach(el=>el.classList.toggle('active',el.dataset.fontCategory===fontCategory));fontGalleryRender();openSheet('fontOverlay');});
$('fontSearch').addEventListener('input',fontGalleryRender);
document.querySelectorAll('.font-category').forEach(btn=>btn.addEventListener('click',()=>{fontCategory=btn.dataset.fontCategory;document.querySelectorAll('.font-category').forEach(b=>b.classList.toggle('active',b===btn));fontGalleryRender();}));
$('fontImportAction').addEventListener('click',()=>{$('fontPicker').click();});
loadFontLibrary();

// Alpha 0.9.8 — seletor de cores próprio, consistente no Android e no desktop.
// Usa os mesmos inputs ocultos e eventos do projeto 0.9.7: não altera modelos 3D.
const predefinedColors = [
 '#FFFFFF','#F3F4F6','#C7CDD4','#808080','#374151','#000000','#7F1D1D','#AA1111',
 '#FF0000','#F43F5E','#FF7E8A','#FF9E00','#FFCF00','#FFF500','#A7E300','#51B749',
 '#00C853','#00BFA5','#00FFFF','#00A6BF','#0088EF','#0041FF','#13267D','#5420A6',
 '#9600D4','#ED00DB','#FC70C6','#CF7D44','#7B4B2B','#E9BE9B','#FEDFBA','#C6A5FF',
 '#FCE7F3','#E4F4FF','#BAE6FD','#A7F3D0','#FFEDD5','#FDF2B8','#123B62','#0B2136',
 '#EC4899','#BE185D','#14B8A6','#0E7490','#65A30D','#B45309','#9333EA','#1D4ED8'
];
let colorTarget='textColor', chosenColor='#FF0000', originalColor='#FF0000';
let hue=0, saturation=100, brightness=100;
const validHex=s=>/^#[0-9A-F]{6}$/i.test(s);
let recentColors=[];
try{const saved=JSON.parse(localStorage.getItem('tuStudioRecentColors')||'[]');if(Array.isArray(saved))recentColors=saved.filter(validHex).slice(0,12).map(s=>s.toUpperCase());}catch(_){}
const targetNames={textColor:'Cor do texto',backgroundColor:'Fundo da estampa',shirtColor:'Cor da camiseta',shirtTrimColor:'Cor das mangas',shirtCollarColor:'Cor da gola',mugFinishColor:'Alça e interior da caneca',mugBodyColor:'Cor do corpo da caneca',mugStripeColor:'Cor da tarja',textColor2:'Segunda cor do texto',outlineColor:'Cor do contorno',shadowColor:'Cor da sombra'};
function rgbFromHex(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));}
function rgbToHex(r,g,b){return '#'+[r,g,b].map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('').toUpperCase();}
function rgbToHsv(r,g,b){r/=255;g/=255;b/=255;const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo;let h=0;if(d){switch(hi){case r:h=((g-b)/d)%6;break;case g:h=(b-r)/d+2;break;default:h=(r-g)/d+4;}h*=60;}return [(h+360)%360,hi===0?0:d/hi*100,hi*100];}
function hsvToRgb(h,s,v){s/=100;v/=100;const c=v*s,x=c*(1-Math.abs((h/60)%2-1)),m=v-c;let a;if(h<60)a=[c,x,0];else if(h<120)a=[x,c,0];else if(h<180)a=[0,c,x];else if(h<240)a=[0,x,c];else if(h<300)a=[x,0,c];else a=[c,0,x];return a.map(n=>(n+m)*255);}
function refreshColorTrigger(id){
 const input=$(id);if(!input)return;
 const color=/^#[0-9a-f]{6}$/i.test(input.value)?input.value.toUpperCase():'#FFFFFF';
 document.querySelectorAll('[data-color-sample="'+id+'"],[data-color-code="'+id+'"]').forEach(el=>{
   if(el.hasAttribute('data-color-sample'))el.style.backgroundColor=color;
   else el.textContent=color;
 });
}
function refreshColorTriggers(){document.querySelectorAll('[data-color-target]').forEach(el=>refreshColorTrigger(el.dataset.colorTarget));}
function makeSwatch(color,container){
 const btn=document.createElement('button');btn.type='button';btn.className='swatch';btn.dataset.swatchColor=color.toUpperCase();btn.style.backgroundColor=color;
 btn.title=color;btn.setAttribute('aria-label','Escolher cor '+color);
 btn.addEventListener('click',()=>setChosenColor(color));container.append(btn);
}
function swatchesRender(){
 const grid=$('colorSwatches'),recent=$('recentSwatches');grid.replaceChildren();recent.replaceChildren();
 predefinedColors.forEach(c=>makeSwatch(c,grid));
 (recentColors.length?recentColors:[chosenColor]).forEach(c=>makeSwatch(c,recent));
 markSelectedSwatch();
}
function markSelectedSwatch(){document.querySelectorAll('#colorOverlay .swatch').forEach(el=>el.classList.toggle('active',el.dataset.swatchColor===chosenColor));}
function syncChosenColor(fromHex=false){
 chosenColor=rgbToHex(...hsvToRgb(hue,saturation,brightness));
 if(!fromHex)$('hexColor').value=chosenColor;
 const [r,g,b]=rgbFromHex(chosenColor);
 $('colorR').value=r;$('colorG').value=g;$('colorB').value=b;
 $('colorSvPlane').style.setProperty('--chosen-hue',`hsl(${Math.round(hue)},100%,50%)`);
 $('colorSvCursor').style.left=saturation+'%';$('colorSvCursor').style.top=(100-brightness)+'%';
 $('colorHue').value=String(Math.round(hue));$('colorHueValue').textContent=Math.round(hue)+'°';
 $('selectedColorChip').style.backgroundColor=chosenColor;$('selectedColorLabel').textContent=chosenColor;
 $('colorSvPlane').setAttribute('aria-label',`Saturação ${Math.round(saturation)}%, brilho ${Math.round(brightness)}%. Arraste ou use setas para ajustar`);
 markSelectedSwatch();
}
function setChosenColor(hex){
 if(!validHex(hex))return;
 const [h,s,v]=rgbToHsv(...rgbFromHex(hex));
 // Manter matiz previamente escolhida quando a cor é branca/cinza/preta.
 if(s>.05)hue=h;saturation=s;brightness=v;
 syncChosenColor();
}
function showColor(target){
 if(!(target in targetNames))return;
 if(target==='textColor' && selected()?.kind!=='text')return;
 colorTarget=target;
 chosenColor=($(target)?.value||'#FFFFFF').toUpperCase();originalColor=chosenColor;
 $('colorTargetLabel').textContent=targetNames[target];
 $('originalColorChip').style.backgroundColor=originalColor;
 setChosenColor(chosenColor);
 swatchesRender();openSheet('colorOverlay');
}
document.querySelectorAll('[data-color-target]').forEach(btn=>btn.addEventListener('click',()=>showColor(btn.dataset.colorTarget)));
$('chooseTextColor').addEventListener('click',()=>showColor('textColor'));
$('chooseBgColor').addEventListener('click',()=>showColor('backgroundColor'));
$('cancelColor').addEventListener('click',closeSheet);
$('colorHue').addEventListener('input',ev=>{hue=Number(ev.target.value);syncChosenColor();});
const svPlane=$('colorSvPlane');
function pickSV(event){
 const rect=svPlane.getBoundingClientRect();if(!rect.width||!rect.height)return;
 saturation=Math.round(Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width))*1000)/10;
 brightness=Math.round((1-Math.max(0,Math.min(1,(event.clientY-rect.top)/rect.height)))*1000)/10;
 syncChosenColor();
}
svPlane.addEventListener('pointerdown',event=>{if(event.button!==0&&event.pointerType==='mouse')return;svPlane.setPointerCapture(event.pointerId);pickSV(event);event.preventDefault();});
svPlane.addEventListener('pointermove',event=>{if(svPlane.hasPointerCapture(event.pointerId)){pickSV(event);event.preventDefault();}});
svPlane.addEventListener('keydown',event=>{
 const step=event.shiftKey?10:2;
 if(event.key==='ArrowLeft')saturation=Math.max(0,saturation-step);
 else if(event.key==='ArrowRight')saturation=Math.min(100,saturation+step);
 else if(event.key==='ArrowUp')brightness=Math.min(100,brightness+step);
 else if(event.key==='ArrowDown')brightness=Math.max(0,brightness-step);
 else return;
 event.preventDefault();syncChosenColor();
});
$('hexColor').addEventListener('input',event=>{
 const entered=event.target.value.trim();const hex=(entered.startsWith('#')?entered:'#'+entered);
 if(validHex(hex))setChosenColor(hex);
});
for(const id of ['colorR','colorG','colorB'])$(id).addEventListener('input',()=>{
 const fields=['colorR','colorG','colorB'].map(key=>$(key));
 if(fields.some(el=>el.value.trim()===''||!Number.isFinite(Number(el.value))||Number(el.value)<0||Number(el.value)>255))return;
 setChosenColor(rgbToHex(...fields.map(el=>Number(el.value))));
});
$('applyColor').addEventListener('click',()=>{
 const value=$('hexColor').value.trim();const hex=(value.startsWith('#')?value:'#'+value).toUpperCase();
 if(!validHex(hex)){toast('Informe um HEX válido, como #0055FF');$('hexColor').focus();return;}
 const input=$(colorTarget);if(!input)return;
 chosenColor=hex;input.value=hex;
 input.dispatchEvent(new Event('input',{bubbles:true}));
 refreshColorTrigger(colorTarget);
 recentColors=[hex,...recentColors.filter(c=>c!==hex)].slice(0,12);
 try{localStorage.setItem('tuStudioRecentColors',JSON.stringify(recentColors));}catch(_){}
 closeSheet();toast('Cor aplicada: '+hex);
});
// Atualiza os botões dos efeitos após a alteração das propriedades do texto.
['textColor2','outlineColor','shadowColor'].forEach(id=>$(id).addEventListener('input',()=>refreshColorTrigger(id)));
refreshColorTriggers();

// Alpha 0.9.9 — giro contínuo (sem batente) e zoom por pinça na prévia.
// O ângulo é normalizado apenas para manter precisão no WebGL após muitas voltas.
// A interação segue livre: ao completar 360°, a próxima volta começa imediatamente.
const mockAngleInput=$('mockAngle');
const MIN_MOCK_ZOOM=55;
const MAX_MOCK_ZOOM=300;
function normalizeMockAngle(angle){
 const n=Number(angle);
 if(!Number.isFinite(n))return 0;
 let normalized=((n+180)%360+360)%360-180;
 if(normalized===-180 && n>0)normalized=180;
 return normalized;
}
function updateMockAngle(angle){
 mockAngle=normalizeMockAngle(angle);
 const display=Math.round(mockAngle);
 mockAngleInput.value=String(display);
 $('mockAngleLabel').textContent=display===0?'Frente • 0°':Math.abs(display)===180?'Trás • 180°':(display<0?'Esquerda':'Direita')+' • '+Math.abs(display)+'°';
 document.querySelectorAll('[data-mock-angle]').forEach(el=>{
   const target=Number(el.dataset.mockAngle);
   el.classList.toggle('active',Math.abs(normalizeMockAngle(mockAngle-target))<.6);
 });
 renderMockup();
}
function updateMockZoom(value){
 const input=$('mockZoom'),label=$('mockZoomLabel');
 const n=Number(value);
 mockZoom=Math.max(MIN_MOCK_ZOOM,Math.min(MAX_MOCK_ZOOM,Number.isFinite(n)?n:100));
 if(input)input.value=String(Math.round(mockZoom));
 if(label)label.textContent=Math.round(mockZoom)+'%';
 if(mockStage)mockStage.style.setProperty('--mock-scale',String(mockZoom/100));
}
function drawStageCover(g, layer, outW, outH){
 if(!layer || layer.hidden) return;
 const zoom=mockZoom/100;
 const baseScale=Math.min(outW/layer.width, outH/layer.height);
 const scale=baseScale*zoom;
 const drawW=layer.width*scale;
 const drawH=layer.height*scale;
 const dx=(outW-drawW)/2;
 const dy=(outH-drawH)/2;
 g.drawImage(layer, dx, dy, drawW, drawH);
}
// Exportacao MP4 independente da visualizacao interativa e do PNG.
// O cenario preenche o quadro; o produto preserva a proporcao e a rotacao 3D.
function composeMp4PortraitCanvas(outW,outH){
 const out=document.createElement('canvas');out.width=outW;out.height=outH;
 const g=out.getContext('2d');
 g.fillStyle=state.bg||'#ffffff';g.fillRect(0,0,outW,outH);
 const scene=mockSceneCanvas;
 if(scene&&!scene.hidden)window.paintTioScene(out,state.mockSceneChoice,customSceneImage,state.mockTableStyle);
 const product=!mock3dCanvas.hidden?mock3dCanvas:mock;
 if(product&&product.width&&product.height){
  const fit=Math.min(outW/product.width,outH/product.height);
  const factor=state.product==='camiseta'?2.55:1.85;
  const scale=fit*factor*Math.min(1.1,mockZoom/100);
  const w=product.width*scale,h=product.height*scale;
  const grounded=!scene.hidden&&state.mockSceneChoice!=='limpo'&&state.product!=='camiseta';
  const dy=(outH-h)/2+(grounded?outH*.12:0);
  if(grounded){
   g.save();g.translate(outW/2,outH*.5+outH*.12+h*.17);
   g.scale(1,.22);const shadow=g.createRadialGradient(0,0,0,0,0,outW*.24);
   shadow.addColorStop(0,'rgba(0,0,0,.22)');shadow.addColorStop(1,'rgba(0,0,0,0)');
   g.fillStyle=shadow;g.fillRect(-outW*.24,-outW*.24,outW*.48,outW*.48);g.restore();
  }
  g.drawImage(product,(outW-w)/2,dy,w,h);
 }
 return out;
}
function composePortraitMockupCanvas(outW=1080,outH=1920){
 if(!mock3dCanvas.hidden)return composeMp4PortraitCanvas(outW,outH);
 const out=document.createElement('canvas');out.width=outW;out.height=outH;
 const g=out.getContext('2d');
 g.fillStyle=state.bg||'#ffffff';g.fillRect(0,0,outW,outH);
 window.paintTioScene?.(out,state.mockSceneChoice,customSceneImage,state.mockTableStyle);
 if(state.product.startsWith('azulejo')){
  const w=outW*Math.min(.88,.80*mockZoom/100),x=(outW-w)/2;
  const y=outH*.68-w/2, inset=w*.019;
  g.save();g.shadowColor='rgba(25,52,69,.25)';g.shadowBlur=w*.045;g.shadowOffsetY=w*.025;
  g.fillStyle='#d7e2e9';roundPath(g,x,y,w,w,w*.026);g.fill();g.restore();
  g.save();roundPath(g,x+inset,y+inset,w-2*inset,w-2*inset,w*.013);g.clip();
  g.fillStyle='#fff';g.fillRect(x,y,w,w);
  g.drawImage(artworkCanvas(1000,artH(),false),x+inset,y+inset,w-2*inset,w-2*inset);g.restore();
  g.strokeStyle='rgba(255,255,255,.9)';g.lineWidth=w*.018;roundPath(g,x+inset,y+inset,w-2*inset,w-2*inset,w*.013);g.stroke();
 }else{
  // Fallback 2D: recorta apenas as laterais do palco, sem deformar.
  const scale=Math.min(outW*1.65/mock.width,outH/mock.height);
  const w=mock.width*scale,h=mock.height*scale;
  g.drawImage(mock,(outW-w)/2,(outH-h)/2,w,h);
 }
 return out;
}
mockAngleInput.addEventListener('input',e=>updateMockAngle(e.target.value));
const mockZoomInput=$('mockZoom');
mockZoomInput?.addEventListener('input',e=>updateMockZoom(e.target.value));
document.querySelectorAll('[data-zoom-step]').forEach(button=>button.addEventListener('click',()=>updateMockZoom(mockZoom+Number(button.dataset.zoomStep||0))));
$('mockZoomReset')?.addEventListener('click',()=>updateMockZoom(100));
mockStage?.addEventListener('wheel',ev=>{
 if(!ev.ctrlKey && Math.abs(ev.deltaY)<1)return;
 ev.preventDefault();
 updateMockZoom(mockZoom+(ev.deltaY<0?10:-10));
},{passive:false});

// Um dedo/mouse: rotação livre de 360° quantas vezes desejar.
// Dois dedos: escala proporcional à distância entre as pontas dos dedos.
// A captura no palco, em vez de apenas no canvas WebGL, também funciona
// com a prévia ilustrativa quando o dispositivo não suporta WebGL.
const mockPointers=new Map();
let pinchOriginDistance=0;
let pinchOriginZoom=100;
function pointerDistance(){
 const points=[...mockPointers.values()];
 if(points.length<2)return 0;
 return Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y);
}
function beginPinch(){
 pinchOriginDistance=Math.max(1,pointerDistance());
 pinchOriginZoom=mockZoom;
}
mockStage?.addEventListener('pointerdown',ev=>{
 if(ev.pointerType==='mouse' && ev.button!==0)return;
 if(mockPointers.size>=2)return;
 ev.preventDefault();
 mockPointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
 try{mockStage.setPointerCapture(ev.pointerId);}catch(_){}
 if(mockPointers.size===2)beginPinch();
 mockStage.classList.add('is-gesturing');
});
mockStage?.addEventListener('pointermove',ev=>{
 const previous=mockPointers.get(ev.pointerId);
 if(!previous)return;
 ev.preventDefault();
 mockPointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
 if(mockPointers.size>=2){
   const distance=pointerDistance();
   if(distance>0)updateMockZoom(pinchOriginZoom*(distance/pinchOriginDistance));
 }else if(rotaryProducts.has(state.product)){
   updateMockAngle(mockAngle+(ev.clientX-previous.x)*.7);
 }
});
function finishMockPointer(ev){
 if(!mockPointers.has(ev.pointerId))return;
 mockPointers.delete(ev.pointerId);
 // Se um dedo continuar apoiado, o próximo movimento já poderá girar.
 if(mockPointers.size===0)mockStage.classList.remove('is-gesturing');
 if(mockPointers.size===2)beginPinch();
}
for(const type of ['pointerup','pointercancel','lostpointercapture']){
 mockStage?.addEventListener(type,finishMockPointer);
}
document.querySelectorAll('[data-mock-angle]').forEach(button=>button.addEventListener('click',()=>updateMockAngle(button.dataset.mockAngle)));
updateMockZoom(100);
// Inicialização. Sem salvamento remoto nem coleta de dados.
updateMeasurements();updateProductSpecificUI();$('bgColorSample').style.backgroundColor=state.bg;updateSceneMenuUI();render();calculate();updateOrientationUI();
// O modo PWA completo será ativado quando os ícones, manifesto e SW estiverem publicados.
resetHistory();

})();
