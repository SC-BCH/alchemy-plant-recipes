(()=>{
'use strict'
const $=s=>document.querySelector(s), factory=!!$('#equipment')
const en=()=>document.documentElement.lang==='en'
const t=(a,b)=>en()?b:a
const bar=document.createElement('div')
bar.style.cssText='text-align:right;margin:8px 0'
const button=document.createElement('button')
bar.append(button)
$('.booknav').after(bar)
function update(){
 bar.hidden=factory&&location.hash==='#hub'
 button.textContent=t('画像保存','Save image')+' ▾'
}
update()
window.addEventListener('hashchange',update)
new MutationObserver(update).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
const box=document.createElement('dialog')
box.style.cssText='width:min(92vw,660px);max-height:88vh;background:#fff1d6;color:#203449;border:2px solid #a47945;border-radius:10px;padding:16px;z-index:9999'
document.body.append(box)
let lastSave=0
function pngName(section,mode){
 lastSave=Math.max(Date.now(),lastSave+1)
 const d=new Date(lastSave)
 const pad=n=>String(n).padStart(2,'0')
 const date=String(d.getFullYear())+pad(d.getMonth()+1)+pad(d.getDate())
 const time=[d.getHours(),d.getMinutes(),d.getSeconds()].map(pad).join('')
 return ['BCH',section,mode,date,time,String(d.getMilliseconds()).padStart(3,'0')].join('-')+'.png'
}
function exportSection(eq){
 if(!factory)return $('#target')?'Alchemy':'Shipping'
 if(eq){
  const mode=$('#machineMode').selectedIndex
  return 'Equipment-'+(['Products','Inputs'][mode]||($('#installView').value==='zero'?'Uninstalled':'All'))
 }
 const index=Array.from($('#tabs').children).findIndex(b=>b.classList.contains('on'))
 return 'Production-'+(['Sales','Materials','Catalysts','Ingots','Liquids-Steam','Relics','Finances','Purchases'][index]||'Overview')
}
let url,job=0
function clear(){
 if(url)URL.revokeObjectURL(url)
 url=null
}
box.onclose=()=>{job++;clear()}
button.onclick=()=>{
 box.innerHTML='<div style="display:flex;gap:6px;flex-wrap:wrap"><button></button><button></button><button></button><button style="margin-left:auto"></button></div><p role="status"></p><a style="display:none;background:#30567b;color:white;padding:9px 14px;border-radius:6px"></a><div style="max-height:52vh;overflow:auto;margin-top:12px"></div>'
 const [full,post,detail,close]=box.querySelectorAll('button'), status=box.querySelector('p'), link=box.querySelector('a'), preview=box.lastElementChild
 full.textContent=t('全体保存','Full page')
 const ledger=factory&&location.hash!=='#equipment'
 post.textContent=factory?t('一覧保存','List'):t('投稿用保存','For sharing')
 detail.textContent=t('詳細保存','Detail')
 detail.hidden=!ledger||!$('#detail svg')||!$('#items tr.sel')
 close.textContent=t('閉じる','Close')
 close.onclick=()=>box.close()
 status.textContent=factory&&detail.hidden?t('一覧は経過日数とセーブ名を隠します。','List hides game dates and save names.'):factory?t('一覧は全行、詳細は選択した品目とグラフを保存します。どちらも経過日数とセーブ名を隠します。','List includes all filtered rows. Detail shows the selected item and chart. Both hide game dates and save names.'):t('投稿用は経過日数とセーブ名を隠します。','Sharing hides game dates and save names.')
 box.showModal()
 full.onclick=()=>render('full')
 post.onclick=()=>render(factory?'list':'share')
 detail.onclick=()=>render('detail')
 async function render(mode){
 const share=mode!=='full',single=mode==='detail'
 const id=++job
 clear()
 preview.replaceChildren()
 link.style.display='none'
 full.disabled=detail.disabled=post.disabled=true
 status.textContent=t('画像を作成中…','Rendering…')
 try{
 const eq=factory&&location.hash==='#equipment', root=$(eq?'#equipment':'main')
 if(!root?.getClientRects().length)throw Error('empty')
 if(eq&&!root.querySelector('#machineList details')){status.textContent=t('設備の集計完了後、表示対象を選んでください。','Wait for equipment data and select matching entries.');return}
 const section=exportSection(eq)
 const title=eq?t('設備台帳','Equipment'):factory?t('生産台帳','Production'):$('#target')?t('錬金','Alchemy'):t('出荷','Shipping')
 const estimated=single?1200:Math.max(root.scrollHeight,($('#items')?.childElementCount||0)*48,1200)
 const canvas=await html2canvas(root,{
 backgroundColor:'#f5e4c4',windowWidth:single?800:share?960:1220,scrollY:0,scrollX:0,
 scale:Math.min(2,Math.sqrt(13500000/(1220*estimated)),15000/estimated),
 logging:false,ignoreElements:e=>e===box||e===bar||e.tagName==='IFRAME',
 onclone(doc,node){
 const all=s=>Array.from(node.querySelectorAll(s))
 const remove=s=>all(s).forEach(e=>e.remove())
 for(const d of all('details:not([open])')){
 const summary=d.querySelector('summary')
 if(summary)d.replaceChildren(summary)
 else d.remove()
 }
 remove('#machineStatus,#machineFile,#machineArtButton,#machineCoverage,#forgetEq,#csv,input[type=file]')
 if(share&&factory){
 node.querySelector('#day')?.parentElement.remove()
 remove('#metricNote,#query,#machineQuery,#info,#status')
 const range=node.querySelector('#cards')?.firstElementChild?.firstElementChild
 const finance=node.querySelector('svg text[y="248"]')
 if(finance){
 node.querySelector('#detail h2').textContent=doc.querySelector('#period').selectedOptions[0].text+' (G)'
 const cells=all('#items tr td:first-child')
 cells.forEach((e,i)=>e.textContent=String(cells.length-i))
 }else if(range)range.textContent=doc.querySelector('#period')?.selectedOptions[0]?.text||''
 all('svg text').filter(e=>/日|day/i.test(e.textContent)||e.getAttribute('y')==='248').forEach((e,i)=>e.textContent=i?t('終了','End'):t('開始','Start'))
 all('svg text').forEach(e=>e.setAttribute('fill','#37475b'))
 all('svg title').forEach(e=>e.remove())
 }
 const h=doc.createElement('div')
 h.style.cssText='background:#293f59;color:#fff2ce;font:bold 21px sans-serif;padding:14px 18px;border-radius:6px;margin-bottom:14px;grid-column:1/-1'
 h.textContent='BCH   /   Alchemy Factory    ·    '+title
 if(share&&factory){
 if(eq){
 const list=node.querySelector('#machineList')
 const label=all('#eqModes .on,#eqFilter .on').filter(b=>b.getClientRects().length).map(b=>b.textContent)
 h.textContent+='    ·    '+label.join(' / ')
 node.replaceChildren(list)
 }else{
 const table=node.querySelector('.scroll'),cards=node.querySelector('#cards')
 const rows=all('#items tr'),period=node.querySelector('#period').selectedOptions[0].text
 h.textContent+='    ·    '+node.querySelector('#tabs .on').textContent+'    /    '+period
 for(const b of all('#head button'))b.replaceWith(b.textContent)
 if(single){
 const selected=node.querySelector('#items tr.sel')
 if(!selected)throw Error('No selection')
 node.querySelector('#items').replaceChildren(selected)
 const graph=node.querySelector('#detail')
 graph.style.cssText='padding:18px;margin-top:12px;background:#fff3dc;border-radius:8px'
 const chart=graph.querySelector('svg#chart,svg[viewBox*="420"]')
 if(chart){
 chart.setAttribute('viewBox','0 0 430 230')
 chart.style.cssText='display:block;width:100%!important;max-width:none!important;height:auto!important;aspect-ratio:430/230;margin:8px auto'
 }
 node.replaceChildren(table,graph)
 }else{
 rows.forEach(r=>r.classList.remove('sel'))
 for(const value of cards.querySelectorAll('strong'))value.style.cssText='font-size:20px!important;font-weight:800;color:#174775'
 node.replaceChildren(cards,table)
 }
 table.style.cssText='width:100%;max-height:none!important;overflow:visible!important;padding:0'
 for(const cell of all('td,th'))cell.style.cssText+=';font-size:'+(single||rows.length<=12?16:14)+'px!important;padding:10px 8px!important;white-space:normal!important'
 }
 }
 node.prepend(h)
 node.style.cssText+=';display:block!important;max-width:none!important;width:auto!important;padding:18px!important;background:#f5e4c4!important;height:auto!important'
 for(const e of all('*')){
 const css=doc.defaultView.getComputedStyle(e)
 if(css.position==='sticky')e.style.setProperty('position','static','important')
 if(/auto|scroll/.test(css.overflowY)||e.matches('.scroll')){
 e.style.cssText+=';max-height:none!important;height:auto!important;overflow:visible!important'
 }
 }

 }
 })
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
 canvas.width=0
 if(!blob)throw Error('PNG')
 if(id!==job)return
 link.href=url=URL.createObjectURL(blob)
 link.download=pngName(section,mode)
 link.onclick=()=>{link.download=pngName(section,mode)}
 link.textContent=t('PNGを保存','Download PNG')
 link.style.display='inline-block'
 const img=new Image()
 img.src=url
 await img.decode()
 if(id!==job)return
 img.style.cssText='width:100%;height:auto;display:block'
 preview.append(img)
 preview.scrollTop=0
 status.textContent=share?t('投稿用 · 公開前に内容をご確認ください','Sharing · Check before posting'):t('全体 · ゲーム内の日付が含まれる場合があります','Full page · May include game dates')
 }catch(e){
 console.error(e)
 status.textContent=t('画像を作成できません。データを読み込み、表示件数を減らして再試行してください。','Could not render. Load data or filter the list and try again.')
 }finally{full.disabled=detail.disabled=post.disabled=false}
 }
}
})()
