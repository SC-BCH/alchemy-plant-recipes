(() => {
  'use strict';
  const data=window.DISPATCH_DATA;
  const $=id=>document.getElementById(id);
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt=n=>n.toLocaleString('ja-JP');
  const stages=[{stage:0,name:'認定なし',multiplierPercent:100},...data.licenses];
  function dailyLimit(contract,stage){
    if(!Number.isInteger(stage)||stage<0||stage>5)throw new RangeError('認定は0〜5です');
    if(stage<contract.unlockStage)return null;
    return Math.round(contract.baseDailyUnits*(100+60*stage)/100);
  }
  function productionRates(units,minutes){
    if(!Number.isFinite(minutes)||minutes<=0)throw new RangeError('実稼働時間を確認してください');
    if(units===null)return null;
    if(!Number.isFinite(units)||units<=0)throw new RangeError('必要数を確認してください');
    return {perHour:units*60/minutes,perMinute:units/minutes,secondsPerItem:minutes*60/units};
  }
  function gameRates(units,minutes){const r=productionRates(units,minutes);return r===null?null:{perHour:r.perHour/60,perMinute:r.perMinute/60,secondsPerItem:r.secondsPerItem*60};}
  let clock='game';
  try{const c=localStorage.getItem('dispatch-clock');if(c==='real'||c==='game')clock=c;}catch{}
  const displayRates=(units)=>clock==='game'?gameRates(units,minutes):productionRates(units,minutes);
  const up=n=>fmt(Math.ceil(n*1000-1e-8)/1000);
  const down=n=>n>0&&n<0.001?'0.001未満':fmt(Math.floor(n*1000+1e-8)/1000);
  window.DispatchReference={dailyLimit,productionRates,gameRates,data};
  let minutes=24;
  try{const saved=Number(localStorage.getItem('dispatch-production-minutes'));if(Number.isFinite(saved)&&saved>=0.1&&saved<=1440)minutes=saved;}catch{}
  $('production-minutes').value=minutes;
  function rateMarkup(max){const r=displayRates(max);return `<dl class="production-rates"><div><dt>1時間あたりの生産ペース</dt><dd>${up(r.perHour)} <small>個／時間</small></dd></div><div><dt>1分あたりの生産ペース</dt><dd>${up(r.perMinute)} <small>個／分</small></dd></div><div><dt>何秒に1個必要か</dt><dd>${down(r.secondsPerItem)} <small>秒に1個</small></dd></div></dl><p class="rate-explanation">納品する総数は${fmt(max)}個。時間の基準は見出し右側の表示をご確認ください。</p>`;}



  let factoryLevel=0;
  try{const l=Number(localStorage.getItem('machine-factory-level'));if(Number.isInteger(l)&&l>=0&&l<=99)factoryLevel=l;}catch{}
  $('dispatch-factory').value=factoryLevel;
  function machineMarkup(id,units){
    const rows=MachinePlanner.finalRecipes(id,units,{minutes,factoryLevel});
    return `<div class="final-machines"><span>最終工程の設備数（実稼働時間基準）</span>${rows.map(r=>`<div class="final-process"><p class="machine-count"><strong>${esc(r.machine)} ${r.count===null?'未確認':fmt(r.count)+'台'}</strong></p><p class="process-time">加工時間：<strong>${r.effectiveSeconds==null?'未確認':r.effectiveSeconds.toLocaleString('ja-JP',{maximumFractionDigits:2})+'秒／回'}</strong>（実時間）${factoryLevel>0&&r.seconds!=null?'<small>基準 '+fmt(r.seconds)+'秒（工場効率補正後）</small>':''}</p><p class="process-yield">1回の生成数：${fmt(r.quantity)}個</p><div class="process-materials"><p>必要材料（目標${fmt(units)}個分）</p><ul class="material-list">${r.inputs.map(i=>`<li><div><span>${esc(i.name)}</span><small>1回あたり ${fmt(i.perBatch)}${esc(i.unit)}</small></div><strong>${fmt(i.total)}${esc(i.unit)}</strong></li>`).join('')}</ul></div></div>`).join('')}<small>工場効率Lv.${factoryLevel} · 中間材の設備は下のリンクで確認</small></div>`;
  }
  let selected=5;
  try{const saved=Number(localStorage.getItem('dispatch-stage'));if(localStorage.getItem('dispatch-stage')!==null&&Number.isInteger(saved)&&saved>=0&&saved<=5)selected=saved;}catch{}
  const params=new URLSearchParams(location.search),wanted=Number(params.get('stage'));
  if(params.has('stage')&&Number.isInteger(wanted)&&wanted>=0&&wanted<=5)selected=wanted;
  $('dispatch-stage').innerHTML=stages.map(s=>`<option value="${s.stage}">${s.stage?'段階'+s.stage+'：':''}${esc(s.name)}</option>`).join('');
  $('dispatch-stage').value=selected;
  $('dispatch-search').value=params.get('item')||'';
  function render(){
    document.querySelectorAll('button[data-clock]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.clock===clock)));
    const clockName=clock==='game'?'ゲーム時間':'実時間';
    document.body.dataset.clockView=clock;
    document.querySelectorAll('.clock-current').forEach(e=>{e.textContent=clockName;e.dataset.clock=clock;});
    const labels={hour:'生産ペース：個／時間',minute:'生産ペース：個／分',seconds:'生産ペース：何秒に1個'};
    for(const [value,label] of Object.entries(labels))$('dispatch-unit').querySelector(`[value="${value}"]`).textContent=label;
    $('production-basis').textContent=`納品総数はゲーム内1日ごとの数量です。生産ペースの表示は「${clockName}」。設備台数は実稼働${fmt(minutes)}分で納品総数を処理する条件で計算します。基準：ゲーム内1時間＝実時間1分。睡眠で飛ばす時間は稼働時間から除きます。`;
    const stage=stages[selected],q=$('dispatch-search').value.trim().toLowerCase();
    const contracts=data.contracts.filter(c=>(c.name+' '+c.itemId).toLowerCase().includes(q));
    $('dispatch-bonus').textContent='+'+selected*60+'%';
    $('dispatch-multiplier').textContent='基準の'+stage.multiplierPercent+'%（'+(stage.multiplierPercent/100).toLocaleString('ja-JP')+'倍）';
    $('dispatch-stage-summary').innerHTML=`<h2>${selected?'段階'+selected+'：':''}${esc(stage.name)}</h2>`+(selected?`<p>この認定で<strong>${esc(stage.unlocks)}</strong>の契約が解放されます。申請に必要な契約納品：${esc(stage.requiredItem)}を累計${fmt(stage.requiredTotalUnits)}個。</p>`:'<p>包帯のサンプル募集を完了して、最初の購買契約を解放する段階です。数量ボーナスはありません。</p>');
    $('dispatch-count').textContent=contracts.length?`${contracts.length}アイテム中、この段階で解放済みの契約：${contracts.filter(c=>dailyLimit(c,selected)!==null).length}種類`:'一致するアイテムはありません。名前を変えて検索してください。';
    $('dispatch-cards').innerHTML=contracts.map(c=>{const max=dailyLimit(c,selected),locked=max===null;return `<article class="panel dispatch-card ${locked?'locked':''}"><h3>${esc(c.name)}</h3><div class="limit">${locked?'未解放':fmt(max)+'<small>個／日</small>'}</div>${locked?'':rateMarkup(max)+'<div class="brief">'+(machineMarkup(c.itemId,max).match(/<p class="machine-count">.*?<\/p>/g)||[]).join('')+'</div>'}<details><summary>契約・材料の内訳</summary><p>${locked?'解放：段階'+c.unlockStage+' '+esc(stages[c.unlockStage].name):'基準 '+fmt(c.baseDailyUnits)+'個 × '+stage.multiplierPercent+'%'}</p><p>1契約：${fmt(c.unitsPerContract)}個</p>${locked?'':machineMarkup(c.itemId,max)}</details>${locked?'':`<a href="index.html?target=${encodeURIComponent(c.itemId)}&amount=${max}&minutes=${minutes}&factory=${factoryLevel}#machine-estimate">作成ルート・必要設備数を調べる</a>`}</article>`;}).join('');
    $('dispatch-table').querySelector('thead').innerHTML='<tr><th scope="col">アイテム</th>'+stages.map(s=>`<th scope="col" class="${s.stage===selected?'selected':''}"><button data-stage="${s.stage}" aria-pressed="${s.stage===selected}">${s.stage?'段階'+s.stage+'<br>':''}${esc(s.name)}<small>${s.multiplierPercent}%</small></button></th>`).join('')+'</tr>';
    const unit=$('dispatch-unit').value;
    const unitNames={daily:'最大納品可能数（個／日）',hour:'生産ペース（個／時間）',minute:'生産ペース（個／分）',seconds:'生産ペース（何秒に1個）'};
    $('dispatch-table').dataset.rateUnit=unit;
    $('dispatch-table').querySelector('caption').textContent=unitNames[unit]+(unit==='daily'?'':`・1日あたり実稼働${fmt(minutes)}分`);
    const cell=max=>{if(unit==='daily')return fmt(max);const r=displayRates(max);return unit==='hour'?up(r.perHour):unit==='minute'?up(r.perMinute):down(r.secondsPerItem);};
    $('dispatch-table').querySelector('tbody').innerHTML=contracts.map(c=>`<tr><th scope="row">${esc(c.name)}</th>${stages.map(s=>{const max=dailyLimit(c,s.stage);return `<td class="${s.stage===selected?'selected ':''}${max===null?'unavailable':''}">${max===null?'未解放':cell(max)}</td>`;}).join('')}</tr>`).join('');
    $('dispatch-licenses').innerHTML=data.licenses.map(l=>`<li class="${l.stage===selected?'active':''}"><h3>段階${l.stage}：${esc(l.name)}</h3><p>申請条件：${esc(l.requiredItem)}を契約で累計<strong>${fmt(l.requiredTotalUnits)}個</strong>納品</p><p>新たな契約：<strong>${esc(l.unlocks)}</strong></p><span class="tag">数量ボーナス累計 +${l.cumulativeBonusPoints}% ／ ${l.multiplierPercent}%</span></li>`).join('');
    try{localStorage.setItem('dispatch-stage',String(selected));}catch{}
  }
  document.querySelectorAll('button[data-clock]').forEach(b=>b.addEventListener('click',()=>{clock=b.dataset.clock;try{localStorage.setItem('dispatch-clock',clock);}catch{}render();}));
  $('dispatch-stage').addEventListener('change',()=>{selected=Number($('dispatch-stage').value);render();});
  $('dispatch-search').addEventListener('input',render);
  $('dispatch-unit').addEventListener('change',render);
  $('dispatch-factory').addEventListener('input',()=>{const l=Number($('dispatch-factory').value);if(!Number.isInteger(l)||l<0||l>99){$('production-error').textContent='工場効率は0〜99の整数で入力してください。';return;}$('production-error').textContent='';factoryLevel=l;try{localStorage.setItem('machine-factory-level',String(l));}catch{}render();});
  $('production-minutes').addEventListener('input',()=>{
    const n=Number($('production-minutes').value);
    if(!Number.isFinite(n)||n<0.1||n>1440){$('production-error').textContent='0.1〜1,440分を入力してください。直前の有効な時間で計算しています。';return;}
    $('production-error').textContent='';minutes=n;
    try{localStorage.setItem('dispatch-production-minutes',String(minutes));}catch{}
    render();
  });
  document.querySelectorAll('[data-minutes]').forEach(b=>b.addEventListener('click',()=>{$('production-minutes').value=b.dataset.minutes;$('production-minutes').dispatchEvent(new Event('input'));}));
  $('dispatch-table').addEventListener('click',e=>{const b=e.target.closest('[data-stage]');if(!b)return;selected=Number(b.dataset.stage);$('dispatch-stage').value=selected;render();});
  $('dispatch-sources').innerHTML=`<p>確認日：${esc(data.metadata.checkedDate)}。照合資料の対応バージョン：${esc(data.metadata.referenceVersion)}。</p><p>一次データ：インストール済みゲームの購買契約テーブル（DT_SupplyContract）、認定テーブル（DT_License）、数量ボーナス（DT_Improvements）。日次上限の計算処理も読み取り確認しました。</p><p>${esc(data.metadata.versionNote)}</p><ul>${data.metadata.sources.map(s=>`<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`).join('')}<li><a href="DISPATCH-SOURCES.md">このアプリの検証記録</a></li></ul><p>時間の基準：<a href="https://steamcommunity.com/app/3669570/discussions/0/761806262586373358/" target="_blank" rel="noopener">ゲーム内1時間＝実時間1分というプレイヤーの計測報告</a>と、<a href="https://alchemy-factory-codex.com/game-mechanics/" target="_blank" rel="noopener">Codexの1日＝24分の説明</a>を参照。生産できる時間が異なる場合は実稼働時間を変更してください。</p><p>旧スキル制資料の交渉スキル倍率や古い契約解放条件は、この表には使用していません。</p>`;
  render();
})();
