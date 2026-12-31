// One recipe per material. Merge demand before rounding batches.
(()=>{
const slot=document.createElement('section')
slot.id='productionPlan'
document.body.append(slot)
const root=document.createElement('div');slot.attachShadow({mode:'open'}).append(root)
const nav=document.querySelector('.booknav'),link=nav.querySelector('[href="#plan"]')
const en=()=>document.documentElement.lang==='en'
const t=(ja,us)=>en()?us:ja
const {byId,findRecipes}=RecipeEngine
const {cycleSeconds,factorySpeed}=MachinePlanner
const names=id=>en()?id:byId.get(id)?.name||id
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const num=x=>x==null?'—':x.toLocaleString(en()?'en-US':'ja-JP',{maximumFractionDigits:3})
const machine=r=>r.mode?(r.mode==='normal'?t('錬金釜','Cauldron'):t('上位錬金釜','Advanced Cauldron')):en()?r.machine:r.machineName||r.machine
const inputText=(r,b=1)=>r.inputs.map(i=>esc(names(i.id))+' × '+num(i.quantity*b)).join(' ＋ ')
const cache=new Map()
const plantRoutes=mode=>RecipeEngine.buildRoutes(mode)
function options(id){
 if(!cache.has(id)){
 const base=RECIPE_DATA.recipes.filter(r=>r.output===id&&!r.virtual&&r.inputs.length&&r.quantity>0&&!r.inputs.some(i=>i.id===id))
 const alchemy=['normal','advanced'].flatMap(mode=>findRecipes(id,{mode,limit:10000}).recipes)
 for(const mode of ['normal','advanced']){
  const r=plantRoutes(mode).get(id)?.recipe
  if(r?.mode&&!alchemy.some(a=>a.id===r.id))alchemy.unshift(r)
 }
 cache.set(id,base.concat(alchemy))
 }
 return cache.get(id)
}
const products=RECIPE_DATA.items.filter(i=>!i.virtual&&(RECIPE_DATA.recipes.some(r=>r.output===i.id&&!r.virtual&&r.inputs.length)||i.target!=null))
let target='Mars',qty=200,mins=24,level=0,mode='base',focus=target,choices=new Map(),page=0,filter='all',notice=''
const limits=new Map()
function capacity(plan){
 const rows=plan.rows
 const key=(x,k)=>JSON.stringify([target,x.id,k,k==='units'?x.r.id:''])
 const field=(x,k)=>'<input data-limit="'+esc(key(x,k))+'" aria-label="'+esc(names(x.id)+' '+(k==='units'?t('台数','machines'):t('供給上限','supply cap'))) +'" type="number" min="0" max="9007199254740991" step="1" placeholder="'+(k==='units'?num(x.count):num(x.amount))+'" value="'+(limits.get(key(x,k))??'')+'">'
 const caps=new Map()
 let missing=false
 const body=rows.map(x=>{
  let cap=limits.get(key(x,'supply'))??x.amount
  if(x.r){
   if(!x.time)missing=true
   else cap=Math.min(cap,(limits.get(key(x,'units'))??x.count??0)*Math.floor(mins*60/x.time+1e-9)*x.r.quantity)
  }
  caps.set(x.id,cap)
  const ok=!x.r||x.time
  return '<tr><td>'+ (x.depth+1)+' · '+esc(names(x.id))+'</td><td>'+num(x.amount)+'</td><td>'+(x.r?field(x,'units'):'—')+'</td><td>'+field(x,'supply')+'</td><td class="'+(cap<x.amount?'note':'')+'">'+(ok?percent(cap,x.amount):'—')+'</td><td>'+(ok?num(x.amount-cap):'—')+'</td></tr>'
 }).join('')
 function percent(a,b){return num(Math.floor(10000*a/b)/100)+'%'}
 // All consumers precede their ingredients. Combine shared demand before rounding.
 function fits(n){
  const need=new Map([[target,n]])
  for(const x of rows){
   const amount=need.get(x.id)||0
   if(amount>caps.get(x.id))return false
   if(x.r){
    const batches=Math.ceil(amount/x.r.quantity-1e-9)
    for(const i of x.r.inputs)need.set(i.id,(need.get(i.id)||0)+batches*i.quantity)
   }
  }
  return true
 }
 let lo=0,hi=qty
 while(lo<hi){
  const mid=Math.ceil((hi+lo)/2)
  if(fits(mid))lo=mid
  else hi=mid-1
 }
 const short=rows.filter(x=>caps.get(x.id)<x.amount)
 const result=plan.pending||missing?t('未選択工程または処理時間不明のため未確定','Pending steps or missing cycle times'):esc(names(target))+' '+num(lo)+' / '+num(qty)+'　'+percent(lo,qty)
 return '<section id="capacity"><h3>'+t('工程別の充足率と最終生産量','Step coverage and final output')+'</h3><div class="stat">'+result+'</div>'+
 (short.length?'<p class="note">'+t('不足工程　','Shortfalls ')+short.map(x=>esc(names(x.id))).join(' / ')+'</p>':'')+
 '<small>'+t('期間内の稼働台数・供給上限を入力。空欄は必要量を満たす前提。各行はその工程単独の充足率。最終量は全工程の制約と完成バッチを考慮し目標まで。立ち上げ・搬送待ちは除外。','Enter machine counts and period supply caps. Blanks assume sufficient capacity. Rows show local coverage. Final output accounts for all limits and whole batches up to target. No startup or transport delays.')+'</small>'+
 table([t('工程','Step'),t('必要量','Need'),t('稼働台数','Machines'),t('供給上限','Supply cap'),t('充足率','Coverage'),t('不足量','Short')],body)+btn(t('上限と台数をリセット','Clear limits'),'clearLimits')+'</section>'
}
function calc(picks){
 const order=[],seen=new Set(),active=new Set(),depth=new Map([[target,0]])
 function visit(id){
  if(active.has(id))throw Error('cycle')
  if(seen.has(id))return
  active.add(id)
  const r=picks.get(id)
  if(r)for(const i of r.inputs)visit(i.id)
  active.delete(id);seen.add(id);order.push(id)
 }
 visit(target)
 const need=new Map([[target,qty]]),rows=[],devices=new Map()
 let unknown=0,pending=0,total=0
 for(const id of order.reverse()){
  const amount=need.get(id),r=picks.get(id)
  const row={id,amount,r,depth:depth.get(id)}
  if(r){
   const b=Math.ceil(amount/r.quantity-1e-9),sec=cycleSeconds(r)
   Object.assign(row,{b,extra:b*r.quantity-amount})
   if(sec){
    const time=sec/factorySpeed(level),cycles=Math.floor(mins*60/time+1e-9)
    Object.assign(row,{time,rate:60*r.quantity/time,count:cycles?Math.ceil(b/cycles):null})
   }
   if(row.count){
    total+=row.count
    const k=machine(r)
    devices.set(k,(devices.get(k)||0)+row.count)
   }else unknown++
   for(const i of r.inputs){
    const n=(need.get(i.id)||0)+i.quantity*b
    if(!Number.isFinite(n)||n>Number.MAX_SAFE_INTEGER)throw Error('size')
    need.set(i.id,n);depth.set(i.id,Math.max(depth.get(i.id)||0,row.depth+1))
   }
  }else if(!picks.has(id)&&options(id).length)pending++
  rows.push(row)
 }
 return {rows:rows.sort((a,b)=>a.depth-b.depth),devices,total,pending,unknown}
}
const style=`<style>
:host{display:block;color:#193452;font:14px/1.55 system-ui,sans-serif}
*{box-sizing:border-box}h2,h3,p{margin:0 0 8px}h2{font-size:21px}h3{font-size:16px}
section,details{background:#fff2d4;border:1px solid #bb9056;border-radius:8px;padding:14px;margin:10px 0}
.flex{display:flex;flex-wrap:wrap;gap:8px;align-items:end}
label,small{font-size:12px;display:block}button,input,select{font:inherit;color:inherit;background:#fff8e8;border:1px solid #b18853;padding:7px;border-radius:5px;max-width:100%}
select,input{display:block}input{width:98px}button,summary,select{cursor:pointer}button{background:linear-gradient(#ffe7b6,#dab684)}
button:hover,button.on{background:#345a83;color:#fff2b7}button:disabled{opacity:.5;cursor:default}
.grid{display:grid;grid-template-columns:27% 1fr;gap:10px}.grid section{min-width:0}
.line{text-align:left;width:100%;margin:3px 0}.scroll{overflow:auto}table{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}
th,td{padding:8px 6px;text-align:right;border-bottom:1px solid #dbbb8c}th{background:#e9c996;white-space:nowrap}td:first-child,th:first-child{text-align:left}td:first-child{min-width:145px}td:last-child button{white-space:nowrap}tr.sel{background:#d3e7db}
b{font-weight:700}.note{color:#91400c}summary{font-weight:bold}.stat{background:#274d74;color:#fff3cc;padding:10px;border-radius:6px;margin-top:10px}
@media(max-width:760px){.grid{display:block}.steps{max-height:185px;overflow:auto}section{padding:10px}table{font-size:12px}}
</style>`
const btn=(text,action,on=false)=>'<button data-a="'+action+'" class="'+(on?'on':'')+'">'+text+'</button>'
const opt=(id,text,v)=>'<option value="'+esc(id)+'" '+(id===v?'selected':'')+'>'+esc(text)+'</option>'
const table=(head,body)=>'<div class="scroll"><table><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>'
const storeKey='bch.plan.1'
try{
 const saved=JSON.parse(sessionStorage.getItem(storeKey))
 if(saved&&products.some(i=>i.id===saved.target)&&Number.isInteger(saved.qty)&&saved.qty>=1&&saved.qty<=1e9&&saved.mins>=0.1&&saved.mins<=1440&&Number.isInteger(saved.level)&&saved.level>=0&&saved.level<=99){
  const chosen=new Map()
  for(const [id,key] of saved.picks){
   if(!byId.has(id))continue
   const match=key===null?null:options(id).find(r=>r.id===key)
   if(match!==undefined)chosen.set(id,match)
  }
  target=focus=saved.target;qty=saved.qty;mins=saved.mins;level=saved.level
  mode=saved.mode==='base'?'base':saved.mode==='sav'&&window.planLevel===level?'sav':'custom'
  choices=chosen;calc(choices)
 }
}catch{choices.clear()}
const rates=new Map()
try{
 for(const [k,v] of JSON.parse(sessionStorage.getItem('bch.rates')||'[]')){
  if(typeof k==='string'&&Number.isFinite(v)&&v>=0&&v<=1e9)rates.set(k,v)
 }
}catch{}
function resources(rows,pending,preview=false){
 const totals=[0,0,0],missing=[0,0,0],known=[0,0,0]
 const labels=[t('熱量／回','Heat/batch'),t('蒸気／回','Steam/batch'),t('単価（銅）','Copper/unit')]
 const body=rows.map((x,i)=>{
  if(pending(x))return ''
  const cells=labels.map((label,n)=>{
   if(!!x.r===(n===2))return '<td>—</td>'
   const key=n+'|'+(x.r?.id??x.id)
   const ref=n===2?window.planPrices?.get(x.id):undefined
   const v=rates.get(key)??ref
   const amount=x.b??x.amount
   if(v==null)missing[n]++
   else{known[n]++;totals[n]+=v*amount}
   if(preview)return ''
   return '<td><input aria-label="'+esc(names(x.id)+' '+label)+'" type="number" step="any" min="0" max="1000000000" data-rate="'+esc(key)+'" placeholder="'+(ref??'—')+'" value="'+(rates.get(key)??'')+'"><small>'+num(v==null?null:v*amount)+'</small></td>'
  }).join('')
  return '<tr><td>'+esc(names(x.id))+' × '+num(x.b??x.amount)+'</td>'+cells+'</tr>'
 }).join('')
 if(!body)return ''
 const info=[t('熱量','Heat'),t('蒸気','Steam'),t('購入費（銅）','Cost (copper)')].map((s,n)=>s+' '+num(known[n]?totals[n]:null)+(missing[n]?t(' 未入力 ',' missing ')+missing[n]:'')).join(' ／ ')
 if(preview)return info
 return '<details id="resources" '+(root.querySelector('#resources')?.open?'open':'')+'><summary>'+t('資源と費用の小計','Resource subtotals')+'　'+info+'</summary><p>'+t('選択済み製法の1回分の消費量を入力。別途用意する素材は全量購入として購入品台帳の参考単価を使用。自給分は単価0を入力。空欄で初期値に戻ります。未選択工程・不明分は小計から除外。','Enter consumption per batch. External inputs use ledger prices where available. Enter 0 for own stock. Clear to restore defaults. Pending steps and unknown values are excluded.')+'</p>'+table([t('工程 × 回数／素材 × 数量','Step × batches / input × qty'),...labels],body)+'</details>'
}
let quick=false,units=1,previous=null
function viaPlants(mode){
 const routes=plantRoutes(mode),branch=new Map(),picks=new Map(choices)
 function expand(id){
  if(branch.has(id))return
  const route=routes.get(id)
  if(!route)throw Error('missing')
  const r=route.recipe?options(id).find(a=>a.id===route.recipe.id):null
  if(r===undefined)throw Error('missing')
  branch.set(id,r);picks.set(id,r)
  if(r)for(const i of r.inputs)expand(i.id)
 }
 try{
  expand(focus)
  if(!Array.from(branch.values()).some(r=>r?.mode))return null
  const plan=calc(picks)
  return {picks,plan,branch}
 }catch{return null}
}
function routeCards(routes){
 return routes.map(({result,index})=>{
  const {plan,branch}=result,part=plan.rows.filter(x=>branch.has(x.id))
  const pots=part.filter(x=>x.r?.mode)
  const title=index?t('上位錬金釜経由','Advanced cauldron route'):t('錬金釜経由','Cauldron route')
  return '<section><b>'+title+' → '+esc(machine(part.find(x=>x.id===focus).r))+' → '+esc(names(focus))+'</b><p>'+pots.map(x=>esc(names(x.id))+' × '+num(x.amount)).join(' ／ ')+'</p><small>'+t('計画全体の設備小計 ','Plan machines ')+num(plan.total)+t(' 台　台数未確定 ',' · unknown ')+plan.unknown+t('　未選択 ',' · pending ')+plan.pending+'</small>'+
  btn(t('この経路を工程設計に反映','Use route in plan'),'route'+index)+
  '<details><summary>'+t('材料と工程をたどる','Trace ingredients')+'</summary>'+part.map(x=>'<p><b>'+esc(names(x.id))+' × '+num(x.amount)+'</b> '+(x.r?esc(machine(x.r))+' × '+num(x.count)+'<small>← '+inputText(x.r,x.b)+'</small>':t('植物','Plant'))+'</p>').join('')+'</details></section>'
 }).join('')
}
function calculator(visible,paths){
 const buttons=['all','standard','alchemy'].map((k,i)=>btn([t('すべて','All'),t('通常','Standard'),t('錬金釜','Cauldron')][i],k,k===filter)).join('')
 const body=visible.slice(page*6,page*6+6).map(({r,i})=>{
  const base=cycleSeconds(r),sec=base?base/factorySpeed(level):null
  const cycles=m=>sec?Math.floor(m*60/sec+1e-9):null
  const done=cycles(mins),output=sec?done*units*r.quantity:null
  const required=done?Math.ceil(Math.ceil(qty/r.quantity-1e-9)/done):null
  const gap=sec?output-qty:null
  const values=[num(sec),num(sec?60*units*r.quantity/sec:null),num(sec?cycles(24)*units*r.quantity:null),num(output),gap==null?'—':(gap>0?'+':'')+num(gap),sec&&!done?t('時間不足','Too short'):num(required)]
  let valid=true
  try{calc(new Map(choices).set(target,r))}catch{valid=false}
  return '<tr class="'+(choices.get(target)===r?'sel':'')+'"><td><b>'+esc(machine(r))+' × '+num(r.quantity)+t('個／回',' per batch')+'</b><small>'+inputText(r)+'</small></td>'+values.map(v=>'<td>'+v+'</td>').join('')+'<td>'+(valid?btn(t('設計に反映','Use in plan'),'pick'+i):'—')+'</td></tr>'
 }).join('')
 return '<section><div class="flex"><label>'+t('稼働台数','Machines running')+'<input type="number" min="1" max="1000000" id="units" value="'+units+'"></label>'+buttons+'</div>'+paths+'<p>'+t('各製法を同じ台数で比較。必要台数は目標数量と稼働時間から逆算します。','Compare equal machine counts. Required machines use your target and duration.')+'</p>'+
 (paths&&!body?'':body?table([t('設備・材料／回','Machine · inputs/batch'),t('秒／回','s/batch'),t('毎分','Per min'),t('ゲーム日','Per day'),t('期間生産','Output'),t('過不足','Balance'),t('必要台数','Required'),''],body):t('該当する製法はありません。','No matching recipes.'))+
 (visible.length>6?'<div class="flex">'+btn('‹','prev')+(page+1)+' / '+Math.ceil(visible.length/6)+btn('›','next')+'</div>':'')+
 '<small>'+t('毎分は連続稼働の平均。ゲーム日と期間生産は完了した回数のみ集計。材料が常時届く前提で、この工程だけを計算します。「設計に反映」で品目・条件・製法を適用。「工程設計」で元の設計に戻ります。','Per minute is a steady rate. Day and period count completed batches only. Assumes uninterrupted supply for this step. Use in plan applies the target, settings and recipe. Plan restores the prior design.')+'</small></section>'
}
function render(){
 const sav=window.planLevel
 if(mode==='sav'&&sav==null)mode='base'
 if(mode!=='custom')level=mode==='sav'?sav:0
 const plan=calc(choices),rows=plan.rows
 if(!quick)try{sessionStorage.setItem(storeKey,JSON.stringify({target,qty,mins,level,mode,picks:[...choices].map(([id,r])=>[id,r?.id??null])}))}catch{}
 const pending=x=>!choices.has(x.id)&&options(x.id).length
 if(!rows.some(x=>x.id===focus))focus=target
 let row=rows.find(x=>x.id===focus)
 const opts=options(focus),visible=opts.map((r,i)=>({r,i})).filter(({r})=>filter==='all'||(filter==='alchemy')===!!(r.mode||r.machine.includes('Cauldron')))
 const routes=filter==='standard'?[]:['normal','advanced'].map((mode,index)=>({index,result:viaPlants(mode)})).filter(x=>x.result)
 const paths=routes.length&&(filter==='alchemy'||(!row.r&&!quick))?'<div><small>'+t('植物からの経路例。適用するとこの品目と共通素材を含む下位工程の製法を置き換えます。','Sample routes from plants. Applying replaces this step and upstream recipes, including shared inputs.')+'</small>'+routeCards(routes)+'</div>':''
 page=Math.min(page,Math.max(0,Math.ceil(visible.length/6)-1))
 const controls='<section><h2>'+t('生産設計','Production planning')+'</h2><p>'+btn(t('工程設計','Plan'),'design',!quick)+btn(t('専用計算機','Calculator'),'quick',quick)+'</p><div class="flex">'+
 '<label>'+t('① 作りたい品目','① Product')+'<select id="product">'+products.slice().sort((a,b)=>names(a.id).localeCompare(names(b.id),en()?'en':'ja')).map(i=>opt(i.id,names(i.id),target)).join('')+'</select></label>'+
 '<label>'+t('目標数量','Quantity')+'<input id="qty" type="number" min="1" max="1000000000" value="'+qty+'"></label>'+
 '<label>'+t('稼働時間（実分）','Minutes')+'<input id="minutes" type="number" min="0.1" max="1440" step="any" value="'+mins+'"></label>'+
 '<label>'+t('工場効率','Factory efficiency')+'<select id="mode">'+opt('base',t('初期 Lv.0','Base Lv.0'),mode)+(sav==null?'':opt('sav',t('SAV 推定 Lv.','Save est. Lv.')+sav,mode))+opt('custom',t('任意','Custom'),mode)+'</select></label>'+
 '<label>Lv.<input id="lv" type="number" min="0" max="99" value="'+level+'" '+(mode==='custom'?'':'disabled')+'></label>'+(quick?'':btn(t('設計をリセット','Reset routes'),'reset'))+'</div>'+
 '<div class="stat">'+esc(names(target))+'　'+num(qty)+' / '+num(mins)+t('分',' min')+'　｜　'+num(qty/mins)+t(' / 分',' / min')+'　｜　'+t('速度','Speed ')+num(factorySpeed(level)*100)+'%　｜　'+num(mins/24)+t(' ゲーム日',' game days')+'</div>'+
 '<small>'+t('1ゲーム日＝24分。設計はこのタブ内に保存されます。','One game day = 24 min. This tab remembers your plan.')+(sav==null?t(' 工場効率は総合でSAVを読み込むと選べます。',' Load a save in Home to use its efficiency.'):'')+'</small></section>'
 const previewText=r=>{const picks=new Map(choices).set(focus,r),test=calc(picks);return resources(test.rows,x=>!picks.has(x.id)&&options(x.id).length,true)+t(' ／ 未選択 ',' / pending ')+test.pending}
 let body=''
 for(const {r,i} of visible.slice(page*6,page*6+6)){
  let test,reason=''
  try{test=calc(new Map(choices).set(focus,r))}catch(e){reason=e.message==='cycle'?t('循環','Cycle'):t('数量超過','Too large')}
  const x=test?.rows.find(v=>v.id===focus)
  body+='<tr class="'+(row.r===r?'sel':'')+'"><td><b>'+esc(machine(r))+'</b><small>'+inputText(r)+'</small><small>'+t('熱量参考値 ','Heat ref. ')+num(r.heat)+'</small>'+(test?'<small data-preview="'+i+'">'+previewText(r)+'</small>':'')+'</td><td>'+num(x?.time)+'</td><td>'+num(r.quantity)+'</td><td>'+num(x?.rate)+'</td><td><b>'+(test&&!x.count&&x.time?t('時間不足','Too short'):num(x?.count))+'</b></td><td>'+(test?btn(row.r===r?t('選択中','Chosen'):t('選択','Choose'),'pick'+i,row.r===r):reason)+'</td></tr>'
 }
 const steps='<section><h3>'+t('② 工程を選ぶ','② Select step')+'</h3><div class="steps">'+rows.map((x,i)=>'<button class="line '+(x.id===focus?'on':'')+'" data-a="row'+i+'">'+(x.depth+1)+'　<b>'+esc(names(x.id))+'</b> × '+num(x.amount)+'<small>'+(x.r?esc(machine(x.r))+' × '+num(x.count):pending(x)?t('製法を選択','Choose recipe'):t('別途用意','Supply separately'))+'</small></button>').join('')+'</div></section>'
 const links=row.r?'<b>'+t('必要素材をたどる','Trace inputs')+'</b><div class="flex">'+row.r.inputs.map(i=>btn('↳ '+esc(names(i.id))+' × '+num(i.quantity*row.b),'row'+rows.findIndex(x=>x.id===i.id))).join('')+'</div>':''
 const methods='<section><h3>'+t('③ 製法を比較','③ Compare recipes')+'　'+esc(names(focus))+' × '+num(row.amount)+'</h3>'+
 '<div class="flex">'+['all','standard','alchemy'].map((k,i)=>btn([t('すべて','All'),t('通常','Standard'),t('錬金釜','Cauldron')][i],k,k===filter)).join('')+(focus===target?'':btn(t('別途用意','Supply separately'),'supply',choices.get(focus)===null))+'</div>'+
 links+paths+(paths&&!body?'':body?table([t('設備・材料／回','Machine · inputs/batch'),t('秒／回','s/batch'),t('生成量','Yield'),t('1台の毎分量','Units/min each'),t('台数','Units'),''],body):'<p>'+t('該当する製法はありません。','No matching recipes.')+'</p>')+
 (visible.length>6?'<div class="flex">'+btn('‹','prev')+(page+1)+' / '+Math.ceil(visible.length/6)+btn('›','next')+'</div>':'')+
 '<small>'+t('候補の小計はその製法を選んだ場合の計画全体。熱量参考値は単位未確認のため小計に含めません。錬金釜の配合検索は植物とその派生素材が対象です。','Subtotals cover the plan with each candidate. Heat reference units unverified, excluded from totals. Cauldron search covers plants and their derivatives.')+'</small>'+
 (row.r?'<section><b>'+esc(machine(row.r))+' × '+num(row.count)+'</b>　'+num(row.b)+t('回処理 ／ 余り ',' batches · surplus ')+num(row.extra)+'<p>'+inputText(row.r,row.b)+'</p>'+
 (row.count?t('設備の平均稼働率 ','Average utilization ')+num(row.b*row.time/(mins*60*row.count)*100)+'%':row.time?t('時間内に1回も完了しません。稼働時間を延ばしてください。','Increase the duration to complete a batch.'):t('処理時間が不明です。','Cycle time unavailable.'))+'</section>':'')+
 '<small class="note">'+t('台数は期限内に完了できる回数で計算。時間不足の場合は稼働時間を延ばしてください。','Counts use whole cycles completed within the deadline. Extend the duration for short runs.')+'</small></section>'
 const list=Array.from(plan.devices,([k,v])=>esc(k)+' × '+num(v)).join('　／　')
 const raw=rows.filter(x=>!x.r&&!pending(x)).map(x=>esc(names(x.id))+' × '+num(x.amount)).join('　／　')
 const next=rows.find(x=>pending(x)&&x.id!==focus)
 root.innerHTML=quick?style+controls+calculator(visible,paths):style+controls+'<section><div class="flex"><b>'+t('設備小計 ','Machines ')+num(plan.total)+t(' 台　未選択 ',' · pending ')+plan.pending+t(' 工程　台数未確定 ',' · unknown ')+plan.unknown+'</b>'+(next?btn(t('次の未選択工程へ →','Next open step →'),'row'+rows.indexOf(next)):'')+'</div></section>'+
 '<div class="grid">'+steps+methods+'</div><section><h3>'+t('④ 建設前の集計','④ Build summary')+'</h3><b>'+t('必要設備','Machines')+'</b><p>'+(list||'—')+'</p><b>'+t('別途用意する素材','External inputs')+'</b><p>'+(raw||'—')+'</p>'+
 capacity(plan)+resources(rows,pending)+
 table([t('工程','Product'),t('必要量','Demand'),t('実行回数','Batches'),t('設備','Machine'),t('台数','Count')],rows.map(x=>'<tr><td>'+esc(names(x.id))+'</td><td>'+num(x.amount)+'</td><td>'+num(x.b)+'</td><td>'+(x.r?esc(machine(x.r)):pending(x)?t('未選択','Pending'):t('別途用意','External'))+'</td><td>'+num(x.count)+'</td></tr>').join(''))+
 '<small>'+t('各工程に材料が常時届く前提の理論値。共通素材は合算し、設備は工程ごとに専用とします。工場効率のみ補正。立ち上げ、搬送、燃料、蒸気、副産物の再利用は含みません。','Theoretical values with continuous supply. Shared inputs are combined. Dedicated machines per step. Only factory efficiency is applied. Startup, logistics, fuel, steam and by-product reuse excluded.')+'</small></section>'
 root.onclick=e=>{
  const a=e.target.closest('button')?.dataset.a
  if(!a)return
  if(a==='quick'&&!quick){
   previous={target,focus,choices,qty,mins,mode,level,page,filter}
   quick=true;focus=target;filter='all';page=0
  }
  if(a==='design'&&quick){
   ;({target,focus,choices,qty,mins,mode,level,page,filter}=previous)
   quick=false;previous=null
  }
  if(a.startsWith('route')){
   const result=routes.find(v=>v.index===+a.slice(5)).result
   choices=result.picks;quick=false;previous=null;page=0
   filter='all'
  }
  if(a.startsWith('row')){focus=rows[+a.slice(3)].id;page=0;filter='all'}
  if(a.startsWith('pick')){choices.set(focus,opts[+a.slice(4)]);quick=false}
  if(a==='supply')choices.set(focus,null)
  if(a==='reset'||a==='clearLimits')limits.clear()
  if(a==='reset'){choices.clear();focus=target;page=0;filter='all'}
  if(['standard','alchemy','all'].includes(a)){filter=a;page=0}
  if(a==='prev')page=Math.max(0,page-1)
  if(a==='next')page++
  render()
 }
 root.onchange=e=>{
  const el=e.target
  if(el.dataset.limit){
   if(!el.checkValidity()){el.reportValidity();return}
   if(el.value==='')limits.delete(el.dataset.limit)
   else limits.set(el.dataset.limit,+el.value)
   const panel=root.querySelector('#capacity'),copy=document.createElement('div')
   copy.innerHTML=capacity(plan)
   panel.querySelector('.stat').textContent=copy.querySelector('.stat').textContent
   panel.querySelector('p')?.remove()
   const note=copy.querySelector('p')
   if(note)panel.querySelector('.stat').after(note)
   panel.querySelectorAll('tbody tr').forEach((r,i)=>{
    const other=copy.querySelectorAll('tbody tr')[i]
    for(const k of [4,5])r.cells[k].outerHTML=other.cells[k].outerHTML
   })
   return
  }
  if(el.dataset.rate){
   if(!el.checkValidity()){el.reportValidity();return}
   if(el.value==='')rates.delete(el.dataset.rate)
   else rates.set(el.dataset.rate,+el.value)
   try{sessionStorage.setItem('bch.rates',JSON.stringify([...rates]))}catch{}
   const panel=root.querySelector('#resources')
   const left=panel.querySelector('.scroll').scrollLeft
   const copy=document.createElement('div')
   copy.innerHTML=resources(rows,pending)
   panel.querySelector('summary').textContent=copy.querySelector('summary').textContent
   panel.querySelectorAll('small').forEach((s,i)=>s.textContent=copy.querySelectorAll('small')[i].textContent)
   root.querySelectorAll('[data-preview]').forEach(s=>s.textContent=previewText(opts[+s.dataset.preview]))
   root.querySelector('#resources .scroll').scrollLeft=left
   return
  }
  if(el.type==='number'&&(!el.value||!el.checkValidity())){el.reportValidity();return}
  if(el.id==='product'){target=focus=el.value;choices=quick&&target===previous.target?previous.choices:new Map();filter='all';page=0}
  if(el.id==='units')units=+el.value
  if(el.id==='mode')mode=el.value
  const old=[qty,mins,level]
  if(el.id==='qty')qty=+el.value
  if(el.id==='minutes')mins=+el.value
  if(el.id==='lv')level=+el.value
  try{render()}catch(err){[qty,mins,level]=old;render();alert(t('数量を小さくしてください。','Reduce the quantity.'))}
 }
}
function sync(){
 const active=location.hash==='#plan'
 document.body.classList.toggle('planning',active)
 if(active){
 nav.querySelectorAll('a').forEach(a=>a.removeAttribute('aria-current'))
 link.setAttribute('aria-current','page')
 document.title=t('BCH | 生産設計','BCH | Production planning')
 render()
 }
}
window.addEventListener('hashchange',sync)
window.addEventListener('planSkill',sync)
nav.addEventListener('click',()=>queueMicrotask(sync))
new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
sync()
})()
