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
function archive(files){
 const parts=[],central=[]
 let offset=0
 function header(size,...fields){
  const b=new Uint8Array(size),v=new DataView(b.buffer)
  for(const [at,value,width] of fields)width===2?v.setUint16(at,value,true):v.setUint32(at,value,true)
  return b
 }
 for(const [name,bytes] of files){
  const n=new TextEncoder().encode(name)
  let crc=-1
  for(const x of bytes){crc^=x;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  const fields=[[4,20,2],[6,2048,2],[12,33,2],[14,~crc],[18,bytes.length],[22,bytes.length],[26,n.length,2]]
  parts.push(header(30,[0,0x04034b50],...fields),n,bytes)
  central.push(header(46,[0,0x02014b50],[4,20,2],...fields.map(([i,...v])=>[i+2,...v]),[42,offset]),n)
  offset+=30+n.length+bytes.length
 }
 return new Blob([...parts,...central,header(22,[0,0x06054b50],[8,files.length,2],[10,files.length,2],[12,central.reduce((s,b)=>s+b.length,0)],[16,offset])],{type:'application/zip'})
}
function groups(eq,all){
 const sets=[]
 function capture(label,rows,root,eq){
  if(!rows.length)return
  const copy=root.cloneNode(false)
  if(eq)copy.append(root.querySelector('#machineList').cloneNode(false))
  else{
   const shell=root.querySelector('.scroll').cloneNode(false),table=root.querySelector('#items').closest('table').cloneNode(false)
   table.append(root.querySelector('#head').cloneNode(true),root.querySelector('#items').cloneNode(false))
   shell.append(table);copy.append(shell)
  }
  const list=copy.querySelector(eq?'#machineList':'#items')
  const count=rows.reduce((a,x)=>a+Number((x.querySelector('strong')?.textContent||'').replace(/[^0-9]/g,'')),0)
  list.replaceChildren(...rows.map(r=>r.cloneNode(true)))
  sets.push({label,copy,eq,count,size:rows.length})
 }
 if(eq){
  const mode=$('#machineMode').selectedIndex,items=[...document.querySelectorAll('#machineList details')]
  const title=$('#machineMode').selectedOptions[0].textContent
  if(mode!==2){
   const labels=en()?['General goods','Decor & gems','Potions','Drinks','Other materials','Seeds','Ingots','Catalysts','Liquids & steam','Relics']:['雑貨','装飾・宝石','ポーション','飲料','その他素材','種','インゴット','触媒','液体・蒸気','聖遺物']
   labels.forEach((name,i)=>capture(title+' · '+name,items.filter(r=>window.exportProductGroup(r.dataset.key)===i),$('#equipment'),true))
  }
  else for(const [i,rule] of window.exportGroups.entries()){
   capture(rule[en()?2:1],items.filter(r=>window.exportGroups.findIndex(([re])=>re.test(r.dataset.key))===i),$('#equipment'),true)
  }
 }else{
  const take=()=>capture($('#tabs .on').textContent+($('#metricView [data-view=eff][aria-pressed=true]')&&!$('#metricView').hidden?t(' · 生産効率　達成率＝実績÷理論値（需要・在庫で変動）',' · Efficiency · Actual / capacity (varies with demand and stock)'):''),[...document.querySelectorAll('#items tr')],$('main'),false)
  if(all)window.exportLedgers(take)
  else take()
 }
 return sets
}
let url,job=0
function clear(){
 for(const img of box.querySelectorAll("img"))URL.revokeObjectURL(img.src)
 if(url)URL.revokeObjectURL(url)
 url=null
}
box.onclose=()=>{job++;clear()}
button.onclick=()=>{
 clear()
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
 if(factory&&['#equipment','#ledger'].includes(location.hash)){
  const eq=location.hash==='#equipment',picker=document.createElement('select'),batch=document.createElement('button')
  const split=eq
  picker.add(new Option(split?t('全カテゴリ','All categories'):t('表示中の一覧','Current list'),'all'))
  if(split)for(const g of groups(true,false))picker.add(new Option(g.label,g.label))
  picker.setAttribute('aria-label',t('保存カテゴリ','Export category'))
  const tools=document.createElement('div')
  tools.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin-top:12px'
  tools.append(picker,batch);box.firstElementChild.after(tools)
  batch.textContent=t('投稿用保存','Share cards')
  if(!eq){
   if($('#tabs').children[6].classList.contains('on'))picker.remove(0)
   picker.add(new Option(t('カテゴリ別一括（収支を除く）','All categories except finance'),'batch'))
  }
  if(eq&&picker.options.length===1)picker.hidden=true
  batch.onclick=async()=>{
   const id=++job,files=[]
   clear();preview.replaceChildren();link.style.display='none'
   const controls=[full,post,detail,batch,picker]
   controls.forEach(c=>c.disabled=true)
   try{
    const sets=groups(eq,picker.value==='batch').filter(g=>!split||picker.value==='all'||picker.value===g.label)
    const period=eq?'':$('#period').selectedOptions[0].textContent
    for(const g of sets){
     const limit=eq?24:16,pages=Math.ceil(g.size/limit)
     for(let page=0;page<pages;page++){
      if(id!==job)return
      status.textContent=t('作成中 ','Rendering ')+g.label+' '+(page+1)+' / '+pages
      const part=g.copy.cloneNode(true)
      const list=part.querySelector(eq?'#machineList':'#items')
      list.replaceChildren(...Array.from(list.children).slice(page*limit,(page+1)*limit))
      const header=document.createElement('div')
      header.style.cssText='background:#293f59;color:#fff2ce;font:bold 23px sans-serif;padding:16px;border-radius:6px;margin-bottom:12px'
      header.textContent='BCH / Alchemy Factory · '+g.label+'　'+(eq?g.size+t('種類　計 ',' types · ')+g.count.toLocaleString()+t('基',' units'):period+' · '+g.size+t('品目',' items'))+(pages>1?'　'+(page+1)+' / '+pages:'')
      if(eq){
       list.style.cssText='display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px'
       for(const d of list.children){
        const s=d.querySelector('summary')
        d.replaceChildren(s);d.open=false
        s.style.cssText='display:flex!important;align-items:center;gap:8px;font-size:19px!important;min-height:48px;overflow-wrap:anywhere'
        s.querySelector('strong').textContent=s.querySelector('strong').textContent.replace(/件$/,t('基',' units'))
        s.querySelector('strong').style.cssText='margin-left:auto;white-space:nowrap;font-size:20px!important'
       }
       part.replaceChildren(header,list)
      }else{
       const table=part.querySelector('.scroll')
       table.style.cssText='max-height:none!important;overflow:visible!important;width:100%'
       for(const b of table.querySelectorAll('button'))b.replaceWith(b.textContent)
       for(const r of list.children)r.classList.remove('sel')
       for(const c of table.querySelectorAll('td,th'))c.style.cssText+=';font-size:18px!important;padding:12px 6px!important;white-space:normal!important;position:static!important'
       part.replaceChildren(header,table)
      }
      for(const img of part.querySelectorAll('img,[data-art]'))img.style.cssText+=';width:38px!important;height:38px!important;object-fit:contain'
      const source=$(eq?'#equipment':'main')
      const canvas=await html2canvas(source,{scale:1.5,windowWidth:1080,logging:false,backgroundColor:'#f5e4c4',ignoreElements:e=>document.body.contains(e)&&!e.contains(source),onclone(doc,node){
       for(const style of document.body.querySelectorAll('style'))doc.head.append(style.cloneNode(true))
       node.replaceChildren(...part.children)
       const ready=Array.from(node.querySelectorAll("img"),img=>img.decode().catch(()=>{}))
       node.style.cssText='display:block!important;width:1000px!important;box-sizing:border-box!important;max-width:none!important;padding:18px!important;background:#f5e4c4!important;height:auto!important'
       return Promise.all(ready)
      }})
      if(id!==job)return
      const blob=await new Promise(ok=>canvas.toBlob(ok))
      canvas.width=0
      if(!blob)throw Error('PNG')
      if(id!==job)return
      const name=pngName(g.label.replace(/[\\/:*?"<>|]/g,'-'),'p'+(page+1))
      files.push([name,new Uint8Array(await blob.arrayBuffer())])
      if(id!==job)return
      const img=new Image()
      img.src=URL.createObjectURL(blob);img.style.width='100%';img.alt=g.label
      preview.append(img)
     }
    }
    if(!files.length){status.textContent=t('保存対象がありません','No matching rows');return}
    link.href=url=URL.createObjectURL(files.length===1?new Blob([files[0][1]],{type:'image/png'}):archive(files))
    link.download=files.length===1?files[0][0]:pngName(eq?'Equipment':'Production','categories').replace('.png','.zip')
    link.onclick=null;link.textContent=files.length===1?t('PNGを保存','Save PNG'):t('ZIPを保存','Save ZIP')
    link.style.display='inline-block';status.textContent=files.length+t('枚 · 内容を確認してください',' images · Review before sharing')
    preview.scrollTop=0
   }catch(e){console.error(e);status.textContent=t('画像作成に失敗しました','Rendering failed')}
   finally{controls.forEach(c=>c.disabled=false)}
  }
  for(const c of [full,post,detail])c.addEventListener('click',()=>{batch.disabled=true;const timer=setInterval(()=>{if(!full.disabled){batch.disabled=false;clearInterval(timer)}},150)})
 }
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
 logging:false,ignoreElements:e=>e===box||e===bar||e.tagName==='IFRAME'||(factory&&e.id===(eq?'items':'machineList')),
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
 if(!node.querySelector('#metricView').hidden&&node.querySelector('[data-view=eff][aria-pressed=true]'))h.textContent+=t(' · 生産効率　達成率＝実績÷理論値（需要・在庫で変動）',' · Efficiency · Actual / capacity (varies with demand and stock)')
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
