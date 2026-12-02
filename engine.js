(function (root) {
  'use strict';
  const data = root.RECIPE_DATA;
  if (!data) throw new Error('レシピデータを先に読み込んでください');
  const items = data.items;
  const byId = new Map(items.map(item => [item.id, item]));
  const targets = items.filter(item => Number.isFinite(item.target));
  const valid = items.filter(item => !item.virtual && !item.liquid && Number.isFinite(item.value) && item.value >= 0);
  const standard = data.recipes.filter(recipe => !recipe.virtual && recipe.inputs.length && recipe.quantity > 0 && byId.has(recipe.output) && !byId.get(recipe.output).virtual && !['Cauldron', 'Advanced Cauldron', 'Paradox Cauldron'].includes(recipe.machine));
  const minTarget = targets.reduce((a,b) => a.target <= b.target ? a:b);
  const maxTarget = targets.reduce((a,b) => a.target >= b.target ? a:b);
  const cache = new Map(), routeCache = new Map();
  function resolve(ids, mode = 'normal') {
    const inputs = ids.map(id => byId.get(id));
    if (inputs.some(item => !item || !Number.isFinite(item.value))) return null;
    let value, ratio = 1, chosen = null, distance = Infinity;
    if (mode === 'advanced') {
      const [a,b] = inputs;
      if (!a || !b || inputs.length !== 2) return null;
      const same = a.id === b.id;
      value = same ? a.value : Math.abs(a.value - b.value);
      chosen = same ? maxTarget : minTarget;
      const higher = a.value > b.value ? a : b;
      for (const target of targets) {
        const dist = same ? target.target - value : Math.abs(value - target.target);
        if ((same ? dist > 1e-7 && target.id !== a.id : target.target < higher.value && target.id !== higher.id) && dist < distance) {
          chosen = target; distance = dist;
        }
      }
    } else {
      if (inputs.length !== 3) return null;
      const distinct = new Set(ids).size;
      ratio = distinct === 1 ? 0.5 : distinct === 2 ? 0.65 : 1;
      value = inputs.reduce((sum,item) => sum + item.value, 0) * ratio;
      if (value === 556 && byId.has('Crude Shard')) chosen = byId.get('Crude Shard');
      else for (const target of targets) {
        const dist = Math.abs((value - target.target) * (target.multiplier || 1));
        if (dist < distance || Math.abs(dist - distance) < 1e-7 && target.gameId < chosen.gameId) {
          chosen = target; distance = dist;
        }
      }
    }
    return chosen ? {output:chosen.id,value,ratio} : null;
  }
  function recipeFor(ids, mode, result) {
    const amounts = new Map();
    for (const id of ids) amounts.set(id, (amounts.get(id) || 0) + 1);
    return {id: mode+':'+ids.join('|'),output:result.output,quantity:1,inputs:[...amounts].map(([id,quantity]) => ({id,quantity})),machine:mode === 'advanced' ? '高性能錬金窯' : '錬金窯',mode,value:result.value,ratio:result.ratio};
  }
  function enumerate(pool, mode, visit) {
    for (let i = 0; i < pool.length; i++) for (let j = i; j < pool.length; j++) {
      if (mode === 'advanced') {
        const ids = [pool[i].id,pool[j].id]; visit(ids, resolve(ids,mode));
      } else for (let k = j; k < pool.length; k++) {
        const ids = [pool[i].id,pool[j].id,pool[k].id]; visit(ids,resolve(ids,mode));
      }
    }
  }
  function findRecipes(targetId, options = {}) {
    const mode = options.mode === 'advanced' ? 'advanced' : 'normal';
    const scope = options.scope || 'derived';
    const key = mode+':'+scope;
    if (!cache.has(key)) {
      const map = new Map();
      const pool = valid.filter(item => scope === 'all' || (scope === 'plants' ? item.plant : item.plant || item.derived));
      enumerate(pool,mode,(ids,result) => {
        if (!result || ids.includes(result.output)) return;
        const recipe = recipeFor(ids,mode,result);
        recipe.score = ids.reduce((sum,id) => sum + (byId.get(id).plant ? 0 : 1),0);
        if (!map.has(result.output)) map.set(result.output,[]);
        map.get(result.output).push(recipe);
      });
      for (const recipes of map.values()) recipes.sort((a,b) => a.score-b.score || Math.abs(a.value-byId.get(a.output).target)-Math.abs(b.value-byId.get(b.output).target) || a.id.localeCompare(b.id));
      cache.set(key,map);
    }
    const recipes = cache.get(key).get(targetId) || [];
    const limit = Math.max(1,options.limit || 100);
    return {recipes:recipes.slice(0,limit),total:recipes.length};
  }
  // Immutable route snapshots make all derived routes acyclic, including kiln intermediates.
  function buildRoutes(mode) {
    if (routeCache.has(mode)) return routeCache.get(mode);
    const routes = new Map();
    for (const item of items.filter(item => item.plant && !item.virtual)) routes.set(item.id,{id:item.id,cost:1,depth:0,recipe:null,children:[],ancestors:new Set([item.id])});
    function consider(recipe) {
      const children = recipe.inputs.map(input => routes.get(input.id));
      if (children.some(child => !child)) return false;
      if (children.some(child => child.ancestors.has(recipe.output))) return false;
      const cost = (recipe.inputs.reduce((sum,input,index) => sum + children[index].cost*input.quantity,0) + 0.01) / recipe.quantity;
      const depth = 1 + Math.max(...children.map(child => child.depth));
      const previous = routes.get(recipe.output);
      if (depth > 12 || previous && (depth > previous.depth || depth === previous.depth && cost >= previous.cost-1e-8)) return false;
      const ancestors = new Set([recipe.output]);
      for (const child of children) for (const id of child.ancestors) ancestors.add(id);
      routes.set(recipe.output,{id:recipe.output,cost,depth,recipe,children,ancestors});
      return true;
    }
    function craft() { for (let i=0;i<12;i++) { let changed=false; for (const recipe of standard) changed=consider(recipe)||changed; if (!changed) break; } }
    craft();
    // Four kiln generations are a bounded search, not a claim that every plant route is known.
    for (let round=0;round<4;round++) {
      const pool = valid.filter(item => routes.has(item.id));
      let changed = false;
      enumerate(pool,mode,(ids,result) => {
        if (!result || ids.includes(result.output)) return;
        changed = consider(recipeFor(ids,mode,result)) || changed;
      });
      craft();
      if (!changed) break;
    }
    routeCache.set(mode,routes);
    return routes;
  }
  function plan(targetId, amount = 1, selectedRecipe = null, options = {}) {
    amount = Number(amount);
    if (!byId.has(targetId) || !Number.isFinite(amount) || amount <= 0) throw new Error('生成物と作成数を確認してください');
    const mode = (selectedRecipe?.mode || options.mode) === 'advanced' ? 'advanced' : 'normal';
    const routes = buildRoutes(mode), leavesMap = new Map(), steps = [], warnings = [];
    function expand(id,quantity,snapshot,forced,ancestors = new Set()) {
      const item = byId.get(id), recipe = forced || snapshot?.recipe;
      const node = {id,name:item?.name || id,quantity,machine:null,batches:null,children:[],source:null,status:'complete'};
      if (ancestors.has(id)) { node.status='unresolved'; warnings.push('循環するルートを省略しました: '+node.name); return node; }
      if (!recipe || item?.plant && !forced) {
        node.source = item?.plant ? '植物・栽培' : '別途入手';
        node.status = item?.plant ? 'plant' : 'unresolved';
        const leaf = leavesMap.get(id) || {id,name:node.name,quantity:0,plant:!!item?.plant};
        leaf.quantity += quantity; leavesMap.set(id,leaf);
        if (!item?.plant) warnings.push(node.name+'までの植物ルートが探索範囲で見つかりません。');
        return node;
      }
      const batches = Math.ceil(quantity / recipe.quantity - 1e-10);
      node.machine = recipe.machineName || recipe.machine; node.batches = batches; node.produced = batches * recipe.quantity; node.recipe = recipe;
      const nextAncestors = new Set(ancestors); nextAncestors.add(id);
      node.children = recipe.inputs.map((input,index) => expand(input.id,input.quantity*batches,forced ? routes.get(input.id) : snapshot.children[index],null,nextAncestors));
      if (node.children.some(child => child.status === 'unresolved')) node.status = 'unresolved';
      steps.push({id,name:node.name,quantity:node.produced,needed:quantity,batches,machine:node.machine,inputs:recipe.inputs.map(input => ({id:input.id,name:byId.get(input.id)?.name || input.id,quantity:input.quantity*batches}))});
      return node;
    }
    const tree = expand(targetId,amount,routes.get(targetId),selectedRecipe);
    return {tree,leaves:[...leavesMap.values()].sort((a,b) => a.name.localeCompare(b.name,'ja')),steps,complete:tree.status !== 'unresolved',warnings:[...new Set(warnings)],searchLimit:'錬金窯4段階・総深さ12まで。最短ルートの保証はありません。'};
  }
  root.RecipeEngine = {items,targets,byId,resolve,findRecipes,plan,buildRoutes};
})(typeof window === 'undefined' ? globalThis : window);
