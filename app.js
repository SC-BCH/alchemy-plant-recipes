(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const data = window.RECIPE_DATA;
  const engine = window.RecipeEngine;
  const names = new Map(data.items.map(i => [i.id, i]));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const number = n => Number(n.toFixed(3)).toLocaleString('ja-JP');
  const machineNames = {'Cauldron':'錬金窯','Advanced Cauldron':'高性能錬金窯','Nursery':'苗床','Auto Nursery':'自動苗床','World Tree Nursery':'世界樹の苗床','Grinder':'研磨機','Enhanced Grinder':'高性能研磨機','Table Saw':'製材機','Processor':'加工機','Blender':'混合器','Advanced Blender':'高性能混合器','Assembler':'組立機','Advanced Assembler':'高性能組立機','Extractor':'抽出器','Thermal Extractor':'熱抽出器','Kiln':'焼成窯','Brew Barrel':'醸造樽','Alembic':'蒸留器','Shaper':'成形機','Refiner':'精製機'};
  const machine = s => machineNames[s] || s || '原料';
  const state = {view:'intermediate',standardIndex:0,mode:'normal',scope:'plants',target:'Iron Ingot',amount:1,limit:50,result:null,selected:0};
  const targets = data.items.filter(x => !x.virtual).sort((a,b) => a.tier-b.tier || (a.target||a.value||0)-(b.target||b.value||0));
  if (!targets.some(x=>x.id === state.target)) state.target = targets.find(x=>x.name.includes('生命'))?.id || targets[0].id;
  try { const saved = JSON.parse(localStorage.getItem('plant-recipes-v1') || 'null'); if(saved && targets.some(x=>x.id===saved.target)){state.target=saved.target;state.mode=saved.mode==='advanced'?'advanced':'normal';state.scope=['plants','derived','all'].includes(saved.scope)?saved.scope:'plants';} } catch {}
  const sharedParams=new URLSearchParams(location.search);
  if(targets.some(i=>i.id===sharedParams.get('target'))){state.target=sharedParams.get('target');state.view='intermediate';}
  const sharedAmount=Number(sharedParams.get('amount'));
  if(sharedParams.has('amount')&&Number.isInteger(sharedAmount)&&sharedAmount>=1&&sharedAmount<=1000000)state.amount=sharedAmount;
  const machineSettings={minutes:24,factoryLevel:0};
  try{const m=Number(localStorage.getItem('dispatch-production-minutes')),l=Number(localStorage.getItem('machine-factory-level'));if(m>=0.1&&m<=1440)machineSettings.minutes=m;if(Number.isInteger(l)&&l>=0&&l<=99)machineSettings.factoryLevel=l;}catch{}
  const sharedMinutes=Number(sharedParams.get('minutes')),sharedFactory=Number(sharedParams.get('factory'));
  if(sharedParams.has('minutes')&&sharedMinutes>=0.1&&sharedMinutes<=1440)machineSettings.minutes=sharedMinutes;
  if(sharedParams.has('factory')&&Number.isInteger(sharedFactory)&&sharedFactory>=0&&sharedFactory<=99)machineSettings.factoryLevel=sharedFactory;
  function save(){try{localStorage.setItem('plant-recipes-v1',JSON.stringify(state, (k,v)=>['result','plan','standardRecipes'].includes(k)?undefined:v));}catch{}}
  function options(){
    const q = $('search').value.trim().toLowerCase();
    const visible = targets.filter(i => `${i.name} ${i.id}`.toLowerCase().includes(q));
    $('target').innerHTML = visible.map(i=>`<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('');
    if(visible.some(i=>i.id===state.target)) $('target').value=state.target;
    else if(visible.length) state.target=visible[0].id;
    $('target').disabled=!visible.length;
    if(!visible.length){$('target-meta').textContent='一致する生成物がありません';$('recipes').innerHTML='<div class="empty"><h3>名前を変えて探してください</h3><p>日本語名・英語名で検索できます。</p></div>';$('result-title').textContent='検索結果なし';$('route').innerHTML='';$('count').textContent='';$('copy').hidden=true;$('more').hidden=true;state.plan=null;$('machine-estimate').innerHTML='';return;}
    refresh();
  }
  function refresh(){
    if($('target').disabled)return;
    const item=names.get(state.target);
    $('target-meta').textContent=`Tier ${item.tier}${item.target ? ` · 目標値 ${number(item.target)}` : " · 加工レシピから逆引き"}`;
    document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===state.mode)));
    $('scope').value=state.scope;
    $('scope-hint').textContent={plants:'植物を直接入れる配合を探します。',derived:'植物と、その通常加工品で配合を探します。',all:'鉱物など植物以外の材料も含めて探します。'}[state.scope];
    state.result=engine.findRecipes(state.target,{mode:state.mode,scope:state.scope,limit:state.limit});
    state.standardRecipes=data.recipes.filter(r=>r.output===state.target&&!r.virtual&&r.inputs.length&&!['Cauldron','Advanced Cauldron','Paradox Cauldron'].includes(r.machine)).map(r=>({...r,mode:state.mode}));
    state.standardRecipes.sort((a,b)=>Number(engine.plan(state.target,state.amount,b,{mode:state.mode}).complete)-Number(engine.plan(state.target,state.amount,a,{mode:state.mode}).complete)||a.inputs.length-b.inputs.length);
    state.standardIndex=0;
    state.selected=0;
    $('result-title').textContent=`${item.name}の${{intermediate:'中間材',kiln:'錬金窯の配合',standard:'通常加工レシピ'}[state.view]}`;
    $('scope-label').textContent={plants:'植物のみ',derived:'植物の加工品を含む',all:'すべての材料'}[state.scope];
    $('count').textContent=state.view==='kiln'?`${state.result.total.toLocaleString()}件の配合候補 · ${state.mode==='normal'?'通常の錬金窯':'高性能錬金窯'} · 同じ素材の重複可`:`${state.standardRecipes.length}件の通常加工レシピ · 到達判定に使う錬金窯：${state.mode==='normal'?'通常':'高性能'}`;
    syncView(); renderRecipes(); renderRoute(); save();
  }
  function syncView(){
    document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===state.view)));
    $('result-title').textContent=`${names.get(state.target).name}の${{intermediate:'中間材',kiln:'錬金窯の配合',standard:'通常加工レシピ'}[state.view]}`;
    if(state.view!=='kiln'){
      $('scope-label').textContent=state.view==='standard'?'設備で加工':'直前の材料を確認';
      $('count').textContent=state.view==='standard'?'通常の加工レシピをすべて表示します。材料名を押すと、その材料を逆引きできます。':'各加工レシピの直前の材料に、植物から到達できるかを確認します。';
    }
    $('scope').disabled=state.view!=='kiln';
    $('scope-hint').textContent=state.view==='kiln'?{plants:'植物を直接入れる配合を探します。',derived:'植物と、その通常加工品で配合を探します。',all:'鉱物など植物以外の材料も含めて探します。'}[state.scope]:'材料の範囲は「錬金窯の配合」表示に適用します。到達判定は植物からの全工程を探索します。';
  }
  function standardCards(){
    const recipes=state.standardRecipes;
    $('more').hidden=true;
    if(!recipes.length){$('recipes').innerHTML='<div class="empty"><h3>通常の加工レシピはありません</h3><p>「錬金窯の配合」で直接つくる方法を確認できます。</p><button class="secondary" data-open-kiln>錬金窯の配合を見る</button></div>';return;}
    $('recipes').innerHTML=recipes.map((r,index)=>{
      const batches=Math.ceil(state.amount/r.quantity-1e-10);
      const plan=engine.plan(state.target,state.amount,r,{mode:state.mode});
      return `<article class="standard-card ${index===state.standardIndex?'active':''}"><div class="recipe-head"><b>${esc(machine(r.machineName||r.machine))}</b><span>${r.seconds!=null?number(r.seconds)+'秒／回':''}</span></div><div class="formula">${r.inputs.map(i=>`<button class="material-link" data-material="${esc(i.id)}">${esc(names.get(i.id)?.name||i.id)} ×${number(i.quantity)}</button>`).join('<span> ＋ </span>')}<span class="process-equals"> → </span><strong>${esc(names.get(r.output)?.name||r.output)} ×${number(r.quantity)}</strong></div>${state.view==='intermediate'?`<p class="arrival ${plan.complete?'reachable':'unknown'}">${plan.complete?'植物から必要な中間材まで到達できます':'植物からの全材料の到達ルートは未確認です'}</p><ul class="input-checks">${r.inputs.map(i=>{const p=engine.plan(i.id,i.quantity*batches,null,{mode:state.mode});const can=p.complete;const n=names.get(i.id)?.name||i.id;return `<li><div><strong>${esc(n)} ×${number(i.quantity*batches)}</strong><span class="arrival ${can?'reachable':'unknown'}">${can?'植物から到達可':'探索範囲で未確認'}</span></div><button class="secondary" data-material="${esc(i.id)}">${esc(n)}を調べる</button></li>`;}).join('')}</ul>`:'<p class="hint">1回分の入出力です。生成物には同時にできる副産物が含まれる場合があります。</p>'}<button class="secondary show-standard" data-standard="${index}" aria-pressed="${index===state.standardIndex}">${state.view==='intermediate'?'この中間材を使う全ルート':'このレシピの作成ルート'}を表示</button></article>`;
    }).join('');
  }
  function renderRecipes(){
    if(state.view!=='kiln'){standardCards();return;}

    if(!state.result.recipes.length){$('recipes').innerHTML='<div class="empty"><h3>直接の配合候補はありません</h3><p>右の作成ルートで、植物の加工や中間生成物を使う方法を確認できます。材料の範囲や設備を変更すると、直接の配合が見つかる場合もあります。</p></div>';$('more').hidden=true;return;}
    $('more').hidden=state.result.recipes.length>=state.result.total;
    const result=state.result;
    $('recipes').innerHTML=result.recipes.map((r,index)=>`<button class="recipe ${index===state.selected?'selected':''}" data-recipe="${index}" aria-pressed="${index===state.selected}"><span class="recipe-head"><b>配合 ${index+1}</b><span>作成ルートを表示</span></span><span class="ingredients">${r.inputs.map(input=>`<span class="ingredient">${esc(names.get(input.id)?.name||input.id)}${input.quantity>1?` ×${number(input.quantity)}`:''}</span>`).join('<span class="plus">＋</span>')}</span><p class="recipe-foot">材料値 ${number(r.value)} · 生成数 ${number(r.quantity)}個／回</p></button>`).join('');
  }
  function nodeHTML(node,depth=0){
    if(depth>18)return '';
    const children=node.children || [];
    return `<div class="route-node"><strong>${esc(node.name || names.get(node.id)?.name || node.id)} <span>×${number(node.quantity)}</span></strong><small>${esc(node.machine?machine(node.machine):(names.get(node.id)?.plant?'栽培・採取する植物':'手配が必要な原料'))}${node.batches?` · ${number(node.batches)}回`:''}${node.status==='unresolved'?' · 作成ルート未確認':''}</small>${children.length?`<div class="route-children">${children.map(n=>nodeHTML(n,depth+1)).join('')}</div>`:''}</div>`;
  }
  function renderRoute(){
    const r=state.view==='kiln'?state.result?.recipes[state.selected]:state.standardRecipes?.[state.standardIndex];
    const plan=engine.plan(state.target,state.amount,r||null,{mode:state.mode});
    state.plan=plan;
    const rootSummary=plan.tree.children?.length?`<div class="final-step"><strong>最後の加工</strong><p>${plan.tree.children.map(n=>esc(n.name)+' ×'+number(n.quantity)).join(' ＋ ')} → ${esc(plan.tree.name)} ×${number(plan.tree.produced||plan.tree.quantity)}</p><span>${esc(plan.tree.machine||'')} · ${plan.complete?'必要な中間材は植物から作れます':'一部の原料ルートは未確認'}</span></div>`:'';
    $('route').innerHTML=rootSummary+(!r?'<p class="hint">植物から中間生成物を作るルートも探索しています。左の材料範囲は直接配合に適用します。</p>':'')+nodeHTML(plan.tree)+`<div class="shopping"><h3>必要な原料まとめ</h3><ul>${plan.leaves.map(i=>`<li><span>${esc(i.name||names.get(i.id)?.name||i.id)}${i.plant?'':' <small>補助原料</small>'}</span><b>×${number(i.quantity)}</b></li>`).join('')}</ul></div>`+(plan.warnings?.length?`<p class="hint">${plan.warnings.map(esc).join('<br>')}</p>`:'')+'<p class="hint">数量は製作回数を切り上げて計算。燃料・肥料・設備建設の材料は含みません。'+esc(plan.searchLimit||'')+'</p>';
    $('copy').hidden=false;renderMachineEstimate();
  }
  function renderMachineEstimate(){
    if(!state.plan)return;
    const e=MachinePlanner.estimate(state.plan,machineSettings);
    const final=e.rows.filter(r=>r.final),ceil=n=>Math.ceil(n*1000-1e-8)/1000;
    $('machine-estimate').innerHTML=`<p class="eyebrow">MACHINES REQUIRED</p><h2>選択したルートの必要加工設備</h2><p class="muted">${number(state.amount)}個を実時間${number(e.minutes)}分で処理 · 工場効率Lv.${e.factoryLevel}（速度${number(e.speed*100)}%）</p><div class="equipment-totals"><div><span>最終工程</span><strong>${final.length?final.map(r=>esc(r.machine)+' '+(r.count===null?'未確認':r.count+'台')).join('、'):'加工なし'}</strong></div><div><span>${e.complete?'中間工程を含む加工設備合計':'確認できた加工設備の小計'}</span><strong>${number(e.total)}台</strong></div></div><div class="equipment-groups">${e.groups.map(g=>`<span>${esc(g.machine)} <b>${number(g.count)}台</b></span>`).join('')}</div><div class="equipment-scroll"><table class="equipment-table"><caption>工程別の台数。同じレシピの複数の需要は合算し、異なるレシピは専用ラインとして切り上げます。</caption><thead><tr><th>生成物／設備</th><th>指定時間内の生成総数</th><th>1台の生産数／実時間1分</th><th>理論台数</th><th>必要台数</th></tr></thead><tbody>${e.rows.map(r=>`<tr><th>${esc(r.name)}${r.final?'（最終）':''}<small>${esc(r.machine)}</small></th><td>${number(r.batches*r.quantity)}個</td><td>${r.count===null?'未確認':number(r.perMachinePerMinute)}</td><td>${r.count===null?'未確認':number(ceil(r.theoretical))}</td><td>${r.count===null?'未確認':'<strong>'+number(r.count)+'台</strong>'}</td></tr>`).join('')}</tbody></table></div><p class="hint">原料・燃料が途切れず供給される定常運転の処理能力です。立ち上げ時間、運搬、栽培・肥料・燃料供給設備、建設材料は含みません。副産物の再利用と錬金技術・触媒の生成数補正は未適用。選択したルートによって台数は変わります。</p>${!e.complete?'<p class="error">一部の原料ルートまたは加工時間が未確認です。表示した小計だけでは全体の設備数を確定できません。</p>':''}`;
  }
  $('machine-minutes').value=machineSettings.minutes;$('factory-level').value=machineSettings.factoryLevel;
  function updateMachineSettings(){
    const m=Number($('machine-minutes').value),l=Number($('factory-level').value);
    if(!Number.isFinite(m)||m<0.1||m>1440||!Number.isInteger(l)||l<0||l>99){$('machine-settings-error').textContent='実稼働時間は0.1〜1,440分、工場効率は0〜99の整数を入力してください。';return;}
    $('machine-settings-error').textContent='';machineSettings.minutes=m;machineSettings.factoryLevel=l;
    try{localStorage.setItem('dispatch-production-minutes',String(m));localStorage.setItem('machine-factory-level',String(l));}catch{}
    renderMachineEstimate();
  }
  $('machine-minutes').addEventListener('input',updateMachineSettings);$('factory-level').addEventListener('input',updateMachineSettings);
  const amount=$('amount');amount.value=state.amount;
  $('find').addEventListener('click',options);
  $('search').addEventListener('input',options);
  $('target').addEventListener('change',()=>{state.target=$('target').value;refresh();});
  $('scope').addEventListener('change',()=>{state.scope=$('scope').value;refresh();});
  amount.addEventListener('input',()=>{const n=Number(amount.value);if(!Number.isInteger(n)||n<1||n>1000000){amount.setCustomValidity('1〜1,000,000の整数を入力してください');amount.reportValidity();return;}amount.setCustomValidity('');state.amount=n;if(!$('target').disabled){renderRecipes();renderRoute();}});
  document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{state.mode=b.dataset.mode;refresh();}));
  document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{state.view=b.dataset.view;refresh();}));
  $('recipes').addEventListener('click',e=>{
    const material=e.target.closest('[data-material]');
    if(material){state.target=material.dataset.material;$('search').value='';state.view='kiln';options();return;}
    if(e.target.closest('[data-open-kiln]')){state.view='kiln';refresh();return;}
    const standard=e.target.closest('[data-standard]');
    if(standard){state.standardIndex=Number(standard.dataset.standard);renderRecipes();renderRoute();return;}
    const b=e.target.closest('[data-recipe]');if(!b)return;state.selected=Number(b.dataset.recipe);renderRecipes();renderRoute();});
  $('more').addEventListener('click',()=>{state.limit+=50;const selected=state.selected;state.result=engine.findRecipes(state.target,{mode:state.mode,scope:state.scope,limit:state.limit});state.selected=selected;renderRecipes();});
  $('copy').addEventListener('click',()=>{const p=state.plan;if(!p)return;const lines=[`${names.get(state.target).name} ×${state.amount}`,state.mode==='normal'?'錬金窯':'高性能錬金窯',''];function walk(n,level=0){lines.push('  '.repeat(level)+`${n.name||n.id} ×${number(n.quantity)}${n.machine?` (${machine(n.machine)})`:''}`);(n.children||[]).forEach(c=>walk(c,level+1));}walk(p.tree);lines.push('','必要な原料',...p.leaves.map(n=>`${n.name||n.id} ×${number(n.quantity)}`),'','燃料・肥料・設備建設材料は含まない',`データ: ${data.metadata.gameVersion} / ${data.metadata.source}`);const url=URL.createObjectURL(new Blob([window.bchText(lines.join('\n'))],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=`${names.get(state.target).name}-作成ルート.txt`;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);});
  const meta=data.metadata;document.querySelector('.sources').insertAdjacentHTML('beforeend',`<p>参照データ：ゲーム ${esc(meta.gameVersion)} ／ DB v${esc(meta.datasetVersion)}（${esc(meta.sourceDate)}）。取得日 ${esc(meta.retrievedDate)}。<a href="${esc(meta.source)}" target="_blank" rel="noopener">データ出典</a> · <a href="${esc(meta.guideSource)}" target="_blank" rel="noopener">錬金窯の計算ルール</a><br>ゲームの更新により配合が変わる場合があります。植物由来は通常加工で植物から作れる素材を指します。種・肥料・燃料の調達条件は判定に含みません。</p>`);
  options();
})();
