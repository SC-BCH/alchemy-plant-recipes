(function(root){
  'use strict';
  const data=root.RECIPE_DATA;
  const byId=new Map(data.items.map(i=>[i.id,i]));
  function factorySpeed(level){
    if(!Number.isInteger(level)||level<0||level>99)throw new RangeError('工場効率は0〜99です');
    return 1+Math.min(level,12)*0.25+Math.max(0,level-12)*0.05;
  }
  function cycleSeconds(recipe){
    if(Number.isFinite(recipe?.seconds)&&recipe.seconds>0)return recipe.seconds;
    if(!['Cauldron','Advanced Cauldron','錬金窯','高性能錬金窯'].includes(recipe?.machine))return null;
    const target=byId.get(recipe.output)?.target;
    if(!Number.isFinite(target))return null;
    // Upstream getCauldronStats: linear interpolation, rounded to one decimal.
    const x=[1,100,1000,10000,1000000],y=[3,6,12,24,60];
    if(target<=x[0])return y[0];
    if(target>=x[4])return y[4];
    for(let i=0;i<4;i++)if(target<=x[i+1])return Math.round((y[i]+(target-x[i])/(x[i+1]-x[i])*(y[i+1]-y[i]))*10)/10;
    return null;
  }
  function estimate(plan,{minutes=24,factoryLevel=0}={}){
    if(!Number.isFinite(minutes)||minutes<0.1||minutes>1440)throw new RangeError('実稼働時間は0.1〜1,440分です');
    const speed=factorySpeed(factoryLevel),rowsMap=new Map(),unknown=[];
    function visit(node,isFinal=false){
      if(node.recipe){
        const r=node.recipe,key=r.id+'::'+r.output;
        let row=rowsMap.get(key);
        if(!row){row={key,output:r.output,name:byId.get(r.output)?.name||r.output,machine:r.machineName||r.machine,batches:0,quantity:r.quantity,seconds:cycleSeconds(r),final:false};rowsMap.set(key,row);}
        row.batches+=node.batches;row.final||=isFinal;
      }
      for(const child of node.children||[])visit(child);
    }
    visit(plan.tree,true);
    const rows=[...rowsMap.values()].map(r=>{
      if(r.seconds===null){unknown.push(r.name+'（'+r.machine+'）の加工時間が未確認');return {...r,count:null,theoretical:null,perMachinePerMinute:null};}
      const effectiveSeconds=r.seconds/speed;
      const theoretical=r.batches*effectiveSeconds/(minutes*60);
      return {...r,effectiveSeconds,theoretical,count:Math.ceil(theoretical-1e-9),perMachinePerMinute:r.quantity*60/effectiveSeconds};
    });
    const groups=new Map();
    for(const r of rows){if(r.count===null)continue;groups.set(r.machine,(groups.get(r.machine)||0)+r.count);}
    return {rows,groups:[...groups].map(([machine,count])=>({machine,count})),total:rows.reduce((sum,r)=>sum+(r.count||0),0),complete:plan.complete&&unknown.length===0,unknown,minutes,factoryLevel,speed};
  }
  function finalRecipes(id,units,options={}){
    const recipes=data.recipes.filter(r=>r.output===id&&!r.virtual&&r.inputs.length&&!['Cauldron','Advanced Cauldron','Paradox Cauldron'].includes(r.machine));
    return recipes.map(recipe=>{
      const node={recipe,batches:Math.ceil(units/recipe.quantity-1e-10),children:[]};
      const row=estimate({tree:node,complete:true},options).rows[0];
      return {...row,inputs:recipe.inputs.map(input=>({id:input.id,name:byId.get(input.id)?.name||input.id,perBatch:input.quantity,total:input.quantity*node.batches,unit:byId.get(input.id)?.liquid?'（液量）':'個'}))};
    });
  }
  root.MachinePlanner={factorySpeed,cycleSeconds,estimate,finalRecipes};
})(typeof window==='undefined'?globalThis:window);
