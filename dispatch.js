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
  window.DispatchReference={dailyLimit,data};
  let selected=5;
  try{const saved=Number(localStorage.getItem('dispatch-stage'));if(localStorage.getItem('dispatch-stage')!==null&&Number.isInteger(saved)&&saved>=0&&saved<=5)selected=saved;}catch{}
  const params=new URLSearchParams(location.search),wanted=Number(params.get('stage'));
  if(params.has('stage')&&Number.isInteger(wanted)&&wanted>=0&&wanted<=5)selected=wanted;
  $('dispatch-stage').innerHTML=stages.map(s=>`<option value="${s.stage}">${s.stage?'段階'+s.stage+'：':''}${esc(s.name)}</option>`).join('');
  $('dispatch-stage').value=selected;
  $('dispatch-search').value=params.get('item')||'';
  function render(){
    const stage=stages[selected],q=$('dispatch-search').value.trim().toLowerCase();
    const contracts=data.contracts.filter(c=>(c.name+' '+c.itemId).toLowerCase().includes(q));
    $('dispatch-bonus').textContent='+'+selected*60+'%';
    $('dispatch-multiplier').textContent='基準の'+stage.multiplierPercent+'%（'+(stage.multiplierPercent/100).toLocaleString('ja-JP')+'倍）';
    $('dispatch-stage-summary').innerHTML=`<h2>${selected?'段階'+selected+'：':''}${esc(stage.name)}</h2>`+(selected?`<p>この認定で<strong>${esc(stage.unlocks)}</strong>の契約が解放されます。申請に必要な契約納品：${esc(stage.requiredItem)}を累計${fmt(stage.requiredTotalUnits)}個。</p>`:'<p>包帯のサンプル募集を完了して、最初の購買契約を解放する段階です。数量ボーナスはありません。</p>');
    $('dispatch-count').textContent=contracts.length?`${contracts.length}アイテム中、この段階で解放済みの契約：${contracts.filter(c=>dailyLimit(c,selected)!==null).length}種類`:'一致するアイテムはありません。名前を変えて検索してください。';
    $('dispatch-cards').innerHTML=contracts.map(c=>{const max=dailyLimit(c,selected),locked=max===null;return `<article class="panel dispatch-card ${locked?'locked':''}"><h3>${esc(c.name)}</h3><div class="limit">${locked?'未解放':fmt(max)+'<small>個／日</small>'}</div><p>${locked?'解放：段階'+c.unlockStage+' '+esc(stages[c.unlockStage].name):'基準 '+fmt(c.baseDailyUnits)+'個 × '+stage.multiplierPercent+'%'}</p><p>1契約：${fmt(c.unitsPerContract)}個</p>${locked?'':`<a href="index.html?target=${encodeURIComponent(c.itemId)}&amount=${max}">1日分の作成ルートを調べる</a>`}</article>`;}).join('');
    $('dispatch-table').querySelector('thead').innerHTML='<tr><th scope="col">アイテム</th>'+stages.map(s=>`<th scope="col" class="${s.stage===selected?'selected':''}"><button data-stage="${s.stage}" aria-pressed="${s.stage===selected}">${s.stage?'段階'+s.stage+'<br>':''}${esc(s.name)}<small>${s.multiplierPercent}%</small></button></th>`).join('')+'</tr>';
    $('dispatch-table').querySelector('tbody').innerHTML=contracts.map(c=>`<tr><th scope="row">${esc(c.name)}</th>${stages.map(s=>{const max=dailyLimit(c,s.stage);return `<td class="${s.stage===selected?'selected ':''}${max===null?'unavailable':''}">${max===null?'未解放':fmt(max)}</td>`;}).join('')}</tr>`).join('');
    $('dispatch-licenses').innerHTML=data.licenses.map(l=>`<li class="${l.stage===selected?'active':''}"><h3>段階${l.stage}：${esc(l.name)}</h3><p>申請条件：${esc(l.requiredItem)}を契約で累計<strong>${fmt(l.requiredTotalUnits)}個</strong>納品</p><p>新たな契約：<strong>${esc(l.unlocks)}</strong></p><span class="tag">数量ボーナス累計 +${l.cumulativeBonusPoints}% ／ ${l.multiplierPercent}%</span></li>`).join('');
    try{localStorage.setItem('dispatch-stage',String(selected));}catch{}
  }
  $('dispatch-stage').addEventListener('change',()=>{selected=Number($('dispatch-stage').value);render();});
  $('dispatch-search').addEventListener('input',render);
  $('dispatch-table').addEventListener('click',e=>{const b=e.target.closest('[data-stage]');if(!b)return;selected=Number(b.dataset.stage);$('dispatch-stage').value=selected;render();});
  $('dispatch-sources').innerHTML=`<p>確認日：${esc(data.metadata.checkedDate)}。照合資料の対応バージョン：${esc(data.metadata.referenceVersion)}。</p><p>一次データ：インストール済みゲームの購買契約テーブル（DT_SupplyContract）、認定テーブル（DT_License）、数量ボーナス（DT_Improvements）。日次上限の計算処理も読み取り確認しました。</p><p>${esc(data.metadata.versionNote)}</p><ul>${data.metadata.sources.map(s=>`<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`).join('')}<li><a href="DISPATCH-SOURCES.md">このアプリの検証記録</a></li></ul><p>旧スキル制資料の交渉スキル倍率や古い契約解放条件は、この表には使用していません。</p>`;
  render();
})();
