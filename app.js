const SAVE_KEY="frontierColonySave";
const SAVE_VERSION=8;
const LANDER_POWER=6;
const STARTING_ORE=18; // Legacy recovery only.
const STARTING_WOOD=16;
const HAND_MINING_RATE=0.35;
const SECONDS_PER_DAY=24*60;
const LEGACY_KEYS=["colonySaveV3_11","colonySaveV3_10","colonySaveV3_9","colonySaveV3_8_1","colonySaveV3_8_fix","colonySaveV3_8","colonySaveV3_7","colonySaveV3_6","colonySaveV3_5"];
const OFFLINE_CAP_SECONDS=60*60*8;
const WORKERS_PER_BUILDING=2;
const ROLES=["Farmer","Miner","Technician","Metallurgist","Scientist"];
const BASE_STORAGE={wood:100,food:100,water:100,ore:120,metal:80};
const WAREHOUSE_BONUS={wood:100,food:100,water:100,ore:120,metal:80};

const BUILDINGS={
  farm:{name:"Farm",baseWood:3,role:"Farmer",perWorkerHour:1.1,desc:"Produces food over time.",powerUse:0},
  mine:{name:"Mine",baseWood:5,role:"Miner",perWorkerHour:1.0,desc:"Miners gather ore by hand. Power boosts extraction.",powerUse:1},
  smelter:{name:"Smelter",baseOre:5,baseMetal:0,role:"Metallurgist",perWorkerHour:1.0,desc:"Consumes ore to produce metal.",powerUse:2},
  lab:{name:"Lab",baseOre:5,baseMetal:2,role:"Scientist",perWorkerHour:0.7,desc:"Produces research over time.",powerUse:2},
  water:{name:"Water Collector",baseWood:4,role:"Technician",perWorkerHour:0.9,desc:"Collects water without power.",powerUse:0},
  rec:{name:"Rec Room",baseOre:6,baseMetal:1,role:null,perWorkerHour:0,desc:"Improves morale over time.",powerUse:0},
  hab:{name:"Habitat",baseWood:4,role:null,perWorkerHour:0,desc:"Adds housing capacity.",powerUse:0},
  warehouse:{name:"Warehouse",baseOre:6,baseMetal:1,role:null,perWorkerHour:0,desc:"Increases storage capacity.",powerUse:0},
  solar:{name:"Solar Array",baseOre:6,baseMetal:0,role:null,perWorkerHour:0,desc:"Generates power for the colony.",powerUse:0,powerGen:4}
};
const BUILDING_KEYS={farm:"farms",mine:"mines",smelter:"smelters",lab:"labs",water:"waterBuildings",rec:"recs",hab:"habs",warehouse:"warehouses",solar:"solars"};
const BUILD_GROUPS={production:["farm","mine","smelter"],science:["lab"],infrastructure:["water","hab","rec","warehouse","solar"]};
const RESEARCH={
  farm1:{name:"Farm Efficiency I",baseCost:10,desc:"+20% Farm production.",apply:s=>{s.modifiers.farm*=1.2}},
  mine1:{name:"Mining Tools",baseCost:10,desc:"+20% Mine production.",apply:s=>{s.modifiers.mine*=1.2}},
  water1:{name:"Improved Condensers",baseCost:8,desc:"+20% Water production.",apply:s=>{s.modifiers.water*=1.2}},
  smelter1:{name:"Better Furnaces",baseCost:12,desc:"+20% Smelter production.",apply:s=>{s.modifiers.smelter*=1.2}},
  lab1:{name:"Research Focus",baseCost:12,desc:"+20% Lab production.",apply:s=>{s.modifiers.lab*=1.2}},
  housing1:{name:"Habitat Expansion",baseCost:12,desc:"+2 total housing capacity.",apply:s=>{s.modifiers.housingBonus+=2}}
};
const ROLE_DESCRIPTIONS={
  Farmer:"Runs Farms and produces food.",
  Miner:"Runs Mines and produces ore.",
  Technician:"Runs Water Collectors and produces water.",
  Metallurgist:"Runs Smelters and converts ore into metal.",
  Scientist:"Runs Labs and produces research."
};
const RESOURCE_DETAILS={
  wood:"Gather wood in Construction to build basic facilities.",
  food:"Food is produced by staffed Farms, capped by storage, and consumed daily by colonists.",
  water:"Water is produced by staffed Water Collectors, capped by storage, and consumed daily by colonists.",
  ore:"Ore is produced by staffed Mines, capped by storage, and used for construction and smelting.",
  metal:"Metal is produced by staffed Smelters from ore, capped by storage, and used by advanced buildings.",
  research:"Research is produced by staffed Labs and spent on upgrades. Research is not capped.",
  morale:"Morale changes continuously from housing, shortages, and Rec Rooms.",
  colonists:"Colonists immediately move in whenever there is free housing.",
  efficiency:"Production efficiency is based on morale and current power supply."
};

function defaultState(){return{version:SAVE_VERSION,day:1,progress:0,paused:false,speed:1,lastTick:Date.now(),colonists:[{name:"Ada",role:"Farmer"},{name:"Milo",role:"Miner"},{name:"June",role:"Scientist"},{name:"Tara",role:"Miner"},{name:"Noah",role:"Farmer"},{name:"Vera",role:"Technician"}],food:25,water:22,wood:STARTING_WOOD,ore:0,metal:0,landerPower:0,research:0,morale:65,farms:0,mines:0,smelters:0,labs:0,waterBuildings:0,recs:0,habs:0,warehouses:0,solars:0,modifiers:{farm:1,mine:1,smelter:1,lab:1,water:1,housingBonus:0},researchOwned:{},selectedDetail:{title:"Welcome",body:"Build a Farm and Water Collector with wood to unlock mining."},log:["Colony established."]};}
function safeParse(raw){try{return JSON.parse(raw)}catch{return null}}
function normalizeColonists(colonists){if(!Array.isArray(colonists)) return [];return colonists.map((c,i)=>{let role=c&&typeof c.role==="string"?c.role:"Farmer";if(role==="Engineer")role="Miner";if(!ROLES.includes(role)) role="Farmer";return {name:(c&&c.name)?c.name:`Colonist-${i+1}`,role};});}
function migrateSave(save){
  const base=defaultState(),m={...base,...save};
  m.modifiers={...base.modifiers,...(save.modifiers||{})};
  m.researchOwned={...(save.researchOwned||{})};
  m.colonists=normalizeColonists(save.colonists||base.colonists);
  if(typeof save.version!=="number")m.version=1;
  if(m.version<2){if(typeof m.waterBuildings!=="number")m.waterBuildings=0;if(!Array.isArray(m.log))m.log=["Save migrated to new version."];if(!m.selectedDetail)m.selectedDetail=base.selectedDetail;m.version=2}
  if(m.version<3){if(typeof m.metal!=="number")m.metal=0;if(typeof m.smelters!=="number")m.smelters=0;if(typeof m.modifiers.smelter!=="number")m.modifiers.smelter=1;m.version=3}
  if(m.version<4){const hasTech=m.colonists.some(c=>c.role==="Technician");if(!hasTech)m.colonists.push({name:"Tech-"+(m.day||1),role:"Technician"});m.version=4}
  if(m.version<5){if(typeof m.warehouses!=="number")m.warehouses=0;if(typeof m.solars!=="number")m.solars=0;m.version=5}
  if (m.version < 6) {
    if (m.mines === 0 && m.ore < BUILDINGS.mine.baseOre) {
      m.ore = STARTING_ORE;
      m.log = ["Lander supplies replenished to restart mining.", ...(Array.isArray(m.log) ? m.log : [])].slice(0, 30);
    }
    m.version = 6;
  }
  if (m.version < 7) {
    delete m.parts;
    delete m.workshops;
    delete m.workshopLevel;
    delete m.modifiers.workshop;
    delete m.researchOwned.workshop1;
    m.selectedDetail = base.selectedDetail;
    m.version = 7;
  }
  if (m.version < 8) {
    m.wood = STARTING_WOOD;
    m.landerPower = LANDER_POWER;
    m.selectedDetail = base.selectedDetail;
    m.version = 8;
  }
  if (!Number.isFinite(m.progress) || m.progress < 0 || m.progress >= 1) m.progress = 0;
  m.lastTick=Date.now(); return m;
}
function loadState(){const current=safeParse(localStorage.getItem(SAVE_KEY));if(current) return migrateSave(current);for(const key of LEGACY_KEYS){const legacy=safeParse(localStorage.getItem(key));if(legacy){const migrated=migrateSave(legacy);localStorage.setItem(SAVE_KEY,JSON.stringify(migrated));return migrated}}return defaultState()}
let state=loadState();

function saveState(){state.version=SAVE_VERSION;localStorage.setItem(SAVE_KEY,JSON.stringify(state))}
function exportSaveCode(){const payload=JSON.stringify({...state,version:SAVE_VERSION});return btoa(unescape(encodeURIComponent(payload)))}
function importSaveCode(code){const decoded=decodeURIComponent(escape(atob(code.trim()))),parsed=JSON.parse(decoded);state=migrateSave(parsed);saveState();addLog("Save imported successfully.");renderAll()}
function clamp(v,min,max){return Math.max(min,Math.min(max,v))}
function addLog(text){state.log.unshift(text);state.log=state.log.slice(0,30)}
function totalPopulation(){return state.colonists.length}
function getHousing(){return 5+state.habs*2+state.modifiers.housingBonus}
function roleCount(role){return state.colonists.filter(c=>c.role===role).length}
function totalAssignedWorkers(){return ROLES.reduce((n,r)=>n+roleCount(r),0)}
function storageCap(resource){return BASE_STORAGE[resource]+state.warehouses*WAREHOUSE_BONUS[resource]}
function enforceStorageCaps(){
  state.food=Math.min(state.food,storageCap("food"));
  state.water=Math.min(state.water,storageCap("water"));
  state.ore=Math.min(state.ore,storageCap("ore"));
  state.metal=Math.min(state.metal,storageCap("metal"));
}
function powerSupply(){return state.landerPower+state.solars*(BUILDINGS.solar.powerGen||0)}
function capacity(type){return (state[BUILDING_KEYS[type]]||0)*WORKERS_PER_BUILDING}
function staffingInfo(){return{farmWorkers:Math.min(capacity("farm"),roleCount("Farmer")),mineWorkers:Math.min(capacity("mine"),roleCount("Miner")),smelterWorkers:Math.min(capacity("smelter"),roleCount("Metallurgist")),waterWorkers:Math.min(capacity("water"),roleCount("Technician")),labWorkers:Math.min(capacity("lab"),roleCount("Scientist")),farmIdle:Math.max(0,capacity("farm")-Math.min(capacity("farm"),roleCount("Farmer"))),mineIdle:Math.max(0,capacity("mine")-Math.min(capacity("mine"),roleCount("Miner"))),smelterIdle:Math.max(0,capacity("smelter")-Math.min(capacity("smelter"),roleCount("Metallurgist"))),waterIdle:Math.max(0,capacity("water")-Math.min(capacity("water"),roleCount("Technician"))),labIdle:Math.max(0,capacity("lab")-Math.min(capacity("lab"),roleCount("Scientist")))}}
function computePowerStatus(){
  const s=staffingInfo();
  let remaining = powerSupply();
  const order = [
    ["mine", s.mineWorkers],
    ["smelter", s.smelterWorkers],
    ["lab", s.labWorkers],
    ["water", s.waterWorkers]
  ];
  const out = {
    mine:{powered:0, unpowered:s.mineWorkers, powerAllocated:0},
    smelter:{powered:0, unpowered:s.smelterWorkers, powerAllocated:0},
    lab:{powered:0, unpowered:s.labWorkers, powerAllocated:0},
    water:{powered:0, unpowered:s.waterWorkers, powerAllocated:0}
  };
  for (const [type, workers] of order){
    const needPerWorker = BUILDINGS[type].powerUse || 0;
    if (needPerWorker <= 0){
      out[type] = {powered:workers, unpowered:0, powerAllocated:0};
      continue;
    }
    const canPower = Math.min(workers, Math.floor(remaining / needPerWorker));
    out[type].powered = canPower;
    out[type].unpowered = Math.max(0, workers - canPower);
    out[type].powerAllocated = canPower * needPerWorker;
    remaining -= canPower * needPerWorker;
  }
  out.remainingPower = remaining;
  return out;
}
function powerDemand(){
  const s=staffingInfo();
  return (powerSupply() > 0 ? s.mineWorkers*BUILDINGS.mine.powerUse : 0) + s.smelterWorkers*BUILDINGS.smelter.powerUse + s.labWorkers*BUILDINGS.lab.powerUse + s.waterWorkers*BUILDINGS.water.powerUse;
}
function actualPowerUsed(){
  const ps = computePowerStatus();
  return (ps.mine.powerAllocated + ps.smelter.powerAllocated + ps.lab.powerAllocated + ps.water.powerAllocated);
}
function powerEfficiency(){
  const demand=powerDemand();
  if(demand<=0) return 1;
  return Math.min(1,powerSupply()/demand);
}
function moraleEfficiency(){if(state.morale>=80)return 1.10;if(state.morale>=40)return 1.00;if(state.morale>=20)return 0.90;return 0.80}
function colonyEfficiency(){return moraleEfficiency()*powerEfficiency()}
function hourlyProduction(){
  const s=staffingInfo(), eff=moraleEfficiency(), ps=computePowerStatus();
  const possibleMetalWorkers=Math.min(ps.smelter.powered, state.ore/2);
  return{
    food:s.farmWorkers*BUILDINGS.farm.perWorkerHour*state.modifiers.farm*eff,
    ore:(ps.mine.powered*BUILDINGS.mine.perWorkerHour + ps.mine.unpowered*HAND_MINING_RATE)*state.modifiers.mine*eff,
    research:ps.lab.powered*BUILDINGS.lab.perWorkerHour*state.modifiers.lab*eff,
    water:ps.water.powered*BUILDINGS.water.perWorkerHour*state.modifiers.water*eff,
    metal:possibleMetalWorkers*BUILDINGS.smelter.perWorkerHour*state.modifiers.smelter*eff,
    oreUsedBySmelters:possibleMetalWorkers*2*state.modifiers.smelter*eff,
    powerStatus:ps
  };
}
function applyProduction(seconds){
  const hours=seconds/60,p=hourlyProduction();
  state.food+=p.food*hours; state.water+=p.water*hours; state.ore+=p.ore*hours;
  state.research+=p.research*hours;
  const oreUsed = Math.min(state.ore, p.oreUsedBySmelters * hours);
  const oreRequested = p.oreUsedBySmelters * hours;
  state.ore -= oreUsed;
  if (oreRequested > 0) state.metal += p.metal * hours * (oreUsed / oreRequested);
  enforceStorageCaps();
}
function applyMorale(seconds){
  const hours=seconds/60,beds=getHousing()-totalPopulation();
  if(beds>0)state.morale+=0.2*hours;
  state.morale+=state.recs*0.4*hours;
  if(state.food<totalPopulation())state.morale-=0.5*hours;
  if(state.water<Math.ceil(totalPopulation()*0.7))state.morale-=0.4*hours;
  if(powerEfficiency()<1) state.morale-=0.2*hours;
  state.morale=clamp(state.morale,0,100);
}
function fillHousing(){
  const housing=getHousing(),names=["Iris","Cole","Nina","Evan","Lena","Jace"];
  while(state.colonists.length<housing){
    const name=names[Math.floor(Math.random()*names.length)]+"-"+state.day+"-"+state.colonists.length,role=ROLES[Math.floor(Math.random()*ROLES.length)];
    state.colonists.push({name,role});addLog("A new colonist arrived.");
  }
}
function endDay(){
  const pop=totalPopulation();
  state.food-=pop; state.water-=Math.ceil(pop*0.7);
  if(state.food<=0){state.food=0;state.morale-=8;addLog("Food shortage hurt morale.")}
  if(state.water<=0){state.water=0;state.morale-=6;addLog("Water shortage hurt morale.")}
  state.morale=clamp(state.morale,0,100); state.day+=1;
}
function buildCount(type){return state[BUILDING_KEYS[type]]??0}
function buildCost(type) {
  const built = buildCount(type);
  const cfg = BUILDINGS[type];
  if (cfg.baseWood) return { wood: Math.floor(cfg.baseWood + built * 1.5) };
  const metal = cfg.baseMetal ? Math.floor(cfg.baseMetal + built * 0.5) : 0;
  return { ore: Math.floor(cfg.baseOre + built * 1.5), metal };
}
function formatCost(cost) {
  return Object.entries(cost).filter(([, amount]) => amount > 0).map(([resource, amount]) => `${amount} ${resource}`).join(" · ");
}
function buildRequirement(type) {
  if (type === "mine" && !state.mines && !state.landerPower && (!state.farms || !state.waterBuildings)) return "Build a Farm and Water Collector first.";
  if (BUILDINGS[type].baseWood || state.landerPower || state.solars) return "";
  if (type === "solar") return state.mines ? "" : "Build a Mine to start gathering ore.";
  return "Build a Solar Array first.";
}
window.gatherWood = function () {
  state.wood = Math.min(storageCap("wood"), state.wood + 1);
  saveState();
  renderAll();
};
window.build=function(type){
  if (buildRequirement(type)) return;
  const cost = Object.entries(buildCost(type));
  if (cost.some(([resource, amount]) => state[resource] < amount)) {
    addLog("Not enough materials."); renderAll(); return;
  }
  for (const [resource, amount] of cost) state[resource] -= amount;
  state[BUILDING_KEYS[type]]+=1;
  enforceStorageCaps();
  addLog(BUILDINGS[type].name+" constructed.");
  saveState(); renderAll();
}
function findRoleToTakeFrom(excludedRole){let bestRole=null,bestCount=0;for(const role of ROLES){if(role===excludedRole)continue;const count=roleCount(role);if(count>bestCount){bestCount=count;bestRole=role}}return bestCount>0?bestRole:null}
window.shiftRole=function(role,dir){
  if(dir>0){
    const donor=findRoleToTakeFrom(role);
    if(!donor){addLog("No other role has a worker available to reassign.");renderAll();return}
    const colonist=state.colonists.find(c=>c.role===donor);
    if(colonist){colonist.role=role;addLog(`${colonist.name} reassigned from ${donor} to ${role}.`)}
  }else{
    const colonist=state.colonists.find(c=>c.role===role);
    if(!colonist){addLog(`No ${role}s available to move.`);renderAll();return}
    const target=ROLES.find(r=>r!==role&&roleCount(r)<roleCount(role))||ROLES.find(r=>r!==role);
    colonist.role=target; addLog(`${colonist.name} reassigned from ${role} to ${target}.`)
  }
  saveState(); renderAll();
}
window.buyResearch=function(key){
  const item=RESEARCH[key];
  if(state.researchOwned[key]){addLog(item.name+" already researched.");renderAll();return}
  if(state.research<item.baseCost){addLog("Not enough research.");renderAll();return}
  state.research-=item.baseCost; state.researchOwned[key]=true; item.apply(state);
  addLog(item.name+" researched."); saveState(); renderAll();
}
function advanceColony(seconds) {
  if (state.paused || seconds <= 0) return;
  let remaining = Math.min(seconds, OFFLINE_CAP_SECONDS) * state.speed;
  while (remaining > 0) {
    const untilDayEnd = (1 - state.progress) * SECONDS_PER_DAY;
    const step = Math.min(60, remaining, untilDayEnd);
    applyProduction(step);
    applyMorale(step);
    fillHousing();
    remaining -= step;
    if (step === untilDayEnd) {
      state.progress = 0;
      endDay();
    } else {
      state.progress += step / SECONDS_PER_DAY;
    }
  }
}

function simulateOfflineProgress(secondsElapsed){
  if(state.paused || secondsElapsed<=0)return null;
  const seconds=Math.min(secondsElapsed,OFFLINE_CAP_SECONDS),before={food:state.food,water:state.water,ore:state.ore,metal:state.metal,research:state.research,morale:state.morale,colonists:totalPopulation(),day:state.day};
  advanceColony(seconds);
  const after={food:state.food,water:state.water,ore:state.ore,metal:state.metal,research:state.research,morale:state.morale,colonists:totalPopulation(),day:state.day};
  return{elapsedSeconds:seconds,capped:secondsElapsed>OFFLINE_CAP_SECONDS,deltaFood:after.food-before.food,deltaWater:after.water-before.water,deltaOre:after.ore-before.ore,deltaMetal:after.metal-before.metal,deltaResearch:after.research-before.research,deltaMorale:after.morale-before.morale,deltaColonists:after.colonists-before.colonists,deltaDays:after.day-before.day};
}
function initializeOfflineProgress(){try{const raw=localStorage.getItem(SAVE_KEY);if(!raw)return;const parsed=JSON.parse(raw);if(typeof parsed.lastTick!=="number")return;const elapsedSeconds=Math.max(0,(Date.now()-parsed.lastTick)/1000),summary=simulateOfflineProgress(elapsedSeconds);state.lastTick=Date.now();saveState();if(summary&&summary.elapsedSeconds>=30)showOfflineSummary(summary)}catch{}}
function showOfflineSummary(summary){const hours=summary.elapsedSeconds/3600;document.getElementById("offlineSummary").innerHTML=`<div><b>Time away:</b> ${hours.toFixed(2)} hours${summary.capped?" (capped)":""}</div><div><b>Days passed:</b> ${summary.deltaDays}</div><div><b>Food:</b> ${summary.deltaFood>=0?"+":""}${summary.deltaFood.toFixed(1)}</div><div><b>Water:</b> ${summary.deltaWater>=0?"+":""}${summary.deltaWater.toFixed(1)}</div><div><b>Ore:</b> ${summary.deltaOre>=0?"+":""}${summary.deltaOre.toFixed(1)}</div><div><b>Metal:</b> ${summary.deltaMetal>=0?"+":""}${summary.deltaMetal.toFixed(1)}</div><div><b>Research:</b> ${summary.deltaResearch>=0?"+":""}${summary.deltaResearch.toFixed(1)}</div><div><b>Morale:</b> ${summary.deltaMorale>=0?"+":""}${summary.deltaMorale.toFixed(1)}</div><div><b>Colonists:</b> ${summary.deltaColonists>=0?"+":""}${summary.deltaColonists}</div>`;document.getElementById("offlineModal").classList.remove("hidden")}
window.inspectRole=function(role){state.selectedDetail={title:role,body:`${ROLE_DESCRIPTIONS[role]}<br><br><b>Assigned:</b> ${roleCount(role)}`};openInspector()}
window.inspectResource=function(key){
  let value="";
  if(key==="morale") value=`${state.morale.toFixed(0)}%`;
  else if(key==="efficiency") value=`${Math.round(colonyEfficiency()*100)}% total · ${Math.round(moraleEfficiency()*100)}% morale · ${Math.round(powerEfficiency()*100)}% power`;
  else if(key==="colonists") value=`${totalPopulation()} / ${getHousing()} housing`;
  else if(["wood","food","water","ore","metal"].includes(key)) value=`${state[key].toFixed(1)} / ${storageCap(key)}`;
  else value=state[key].toFixed?state[key].toFixed(1):String(state[key]);
  state.selectedDetail={title:key.charAt(0).toUpperCase()+key.slice(1),body:`${RESOURCE_DETAILS[key]}<br><br><b>Current:</b> ${value}`};openInspector();
}
window.inspectBuilding=function(type){
  const s=staffingInfo(); const p=hourlyProduction(); const ps = p.powerStatus || computePowerStatus();
  let workers=0,idle=0,powered=0,unpowered=0;
  if(type==="farm"){workers=s.farmWorkers;idle=s.farmIdle}
  if(type==="mine"){workers=s.mineWorkers;idle=s.mineIdle; powered=ps.mine.powered; unpowered=ps.mine.unpowered}
  if(type==="smelter"){workers=s.smelterWorkers;idle=s.smelterIdle; powered=ps.smelter.powered; unpowered=ps.smelter.unpowered}
  if(type==="lab"){workers=s.labWorkers;idle=s.labIdle; powered=ps.lab.powered; unpowered=ps.lab.unpowered}
  if(type==="water"){workers=s.waterWorkers;idle=s.waterIdle; powered=ps.water.powered; unpowered=ps.water.unpowered}
  if(type==="rec"||type==="hab"||type==="warehouse"||type==="solar"){workers=buildCount(type);idle=0; powered=workers; unpowered=0}
  const mod=type==="farm"?state.modifiers.farm:type==="mine"?state.modifiers.mine:type==="smelter"?state.modifiers.smelter:type==="lab"?state.modifiers.lab:state.modifiers.water;
  let output="";
  if(type==="rec") output=`${(state.recs*0.4).toFixed(2)} morale/hr`;
  else if(type==="hab") output=`+2 housing each`;
  else if(type==="warehouse") output=`+${WAREHOUSE_BONUS.wood} wood, +${WAREHOUSE_BONUS.food} food, +${WAREHOUSE_BONUS.water} water, +${WAREHOUSE_BONUS.ore} ore, +${WAREHOUSE_BONUS.metal} metal storage`;
  else if(type==="solar") output=`+${(state.solars*(BUILDINGS.solar.powerGen||0)).toFixed(1)} total power`;
  else if(type==="smelter") output=`${(Math.min(powered, state.ore/2)*BUILDINGS.smelter.perWorkerHour*mod*moraleEfficiency()).toFixed(2)} metal/hr, uses ${(Math.min(powered, state.ore/2)*2*mod*moraleEfficiency()).toFixed(2)} ore/hr`;
  else if(type==="mine") output=`${p.ore.toFixed(2)} ore/hr`;
  else if(type==="farm") output=`${(workers*BUILDINGS[type].perWorkerHour*mod*moraleEfficiency()).toFixed(2)} / hr`;
  else output=`${(powered*BUILDINGS[type].perWorkerHour*mod*moraleEfficiency()).toFixed(2)} / hr`;
  const c=buildCost(type);
  let powerLine = `<b>Power use:</b> ${BUILDINGS[type].powerUse||0}`;
  if (["smelter","lab"].includes(type)) {
    powerLine += `<br><b>Powered workers:</b> ${powered} · <b>Unpowered:</b> ${unpowered}`;
  }
  if (BUILDINGS[type].powerGen) powerLine += ` · <b>Power generation:</b> ${BUILDINGS[type].powerGen}`;
  state.selectedDetail={title:BUILDINGS[type].name,body:`${BUILDINGS[type].desc}<br><br><b>Built:</b> ${buildCount(type)}<br><b>Workers:</b> ${workers} / ${(type==="rec"||type==="hab"||type==="warehouse"||type==="solar")?buildCount(type):capacity(type)}${idle?` · <b>Open slots:</b> ${idle}`:""}<br><b>Current effect:</b> ${output}<br>${powerLine}<br><b>Next cost:</b> ${formatCost(c)}`};openInspector();
}
window.inspectResearch=function(key){const item=RESEARCH[key];state.selectedDetail={title:item.name,body:`${item.desc}<br><br><b>Cost:</b> ${item.baseCost} research<br><b>Status:</b> ${state.researchOwned[key]?"Researched":"Available"}`};openInspector()}
function colonyClock(){const totalMinutes=Math.floor(state.progress*24*60),hours=Math.floor(totalMinutes/60)%24,minutes=totalMinutes%60;return `${String(hours).padStart(2,"0")}:${String(minutes).padStart(2,"0")}`}
function update() {
  const now = Date.now();
  const elapsed = (now - state.lastTick) / 1000;
  state.lastTick = now;
  advanceColony(elapsed);
}
function renderTimeBar(){renderMarkup("timeBar", `<div class="card">Day ${state.day} · ${colonyClock()} · ${state.paused?"Paused":"Running"} · Speed x${state.speed}</div>`)}
function renderResources() {
  const production = hourlyProduction();
  const resources = ["wood", "food", "water"];
  if (state.mines || state.ore || state.landerPower) resources.push("ore");
  if (state.smelters || state.metal || state.landerPower) resources.push("metal");
  if (state.labs || state.research || state.landerPower) resources.push("research");
  const cards = resources.map(key => {
    const label = key[0].toUpperCase() + key.slice(1);
    const cap = key === "research" ? "Unlimited storage" : `${storageCap(key)} capacity`;
    if (key === "wood") return resourceCard(key, label, state.wood.toFixed(0), "Gather in Build", cap);
    const rate = key === "ore" ? production.ore - production.oreUsedBySmelters : production[key];
    return resourceCard(key, label, state[key].toFixed(1), `${rate >= 0 ? "+" : ""}${rate.toFixed(2)}/hr`, cap);
  });
  cards.push(
    resourceCard("morale", "Morale", `${state.morale.toFixed(0)}%`, "Crew wellbeing"),
    resourceCard("colonists", "Colonists", totalPopulation(), `${getHousing()} beds`, `${Math.max(0, totalPopulation() - totalAssignedWorkers())} idle`),
    resourceCard("efficiency", "Efficiency", `${Math.round(colonyEfficiency() * 100)}%`, `${Math.round(powerEfficiency() * 100)}% power`, `${Math.round(moraleEfficiency() * 100)}% morale`)
  );
  renderMarkup("resources", cards.join(""));
}

function resourceCard(key, label, value, primary, secondary = "") {
  return `<button class="resource" onclick="inspectResource('${key}')">
    <span class="label">${label}</span>
    <span class="value">${value}</span>
    <span class="meta">${primary}</span>
    ${secondary ? `<span class="meta">${secondary}</span>` : ""}
  </button>`;
}

function renderStats(){renderMarkup("stats", `<div class="stat-grid"><div class="card"><div class="label">Day</div><div class="value">${state.day}</div></div><div class="card"><div class="label">Time</div><div class="value">${colonyClock()}</div></div><div class="card"><div class="label">Population</div><div class="value">${totalPopulation()}</div></div><div class="card"><div class="label">Housing</div><div class="value">${getHousing()}</div></div><div class="card"><div class="label">Idle Workers</div><div class="value">${Math.max(0,totalPopulation()-totalAssignedWorkers())}</div></div><div class="card"><div class="label">Warehouses</div><div class="value">${state.warehouses}</div></div></div>`)}
function renderRoles(){renderMarkup("rolesPanel", `<div class="roles-grid">${ROLES.map(role=>`<div class="role-card" ><button class="inspect-button" onclick="inspectRole('${role}')">${role}</button><div class="meta">${roleCount(role)} assigned</div><div class="role-controls"><button class="small" aria-label="Remove ${role}" onclick="shiftRole('${role}',-1)">-</button><button class="small" aria-label="Assign ${role}" onclick="shiftRole('${role}',1)">+</button></div></div>`).join("")}</div>`)}
function buildCard(type){
  const s=staffingInfo(); const p=hourlyProduction(); const ps = p.powerStatus || computePowerStatus();
  let workers=0,idle=0,cap=capacity(type), powered=0, unpowered=0;
  if(type==="farm"){workers=s.farmWorkers;idle=s.farmIdle; powered=workers}
  if(type==="mine"){workers=s.mineWorkers;idle=s.mineIdle; powered=ps.mine.powered; unpowered=ps.mine.unpowered}
  if(type==="smelter"){workers=s.smelterWorkers;idle=s.smelterIdle; powered=ps.smelter.powered; unpowered=ps.smelter.unpowered}
  if(type==="lab"){workers=s.labWorkers;idle=s.labIdle; powered=ps.lab.powered; unpowered=ps.lab.unpowered}
  if(type==="water"){workers=s.waterWorkers;idle=s.waterIdle; powered=ps.water.powered; unpowered=ps.water.unpowered}
  if(type==="rec"||type==="hab"||type==="warehouse"||type==="solar"){workers=buildCount(type);idle=0;cap=buildCount(type); powered=workers}
  const c=buildCost(type);
  let output="";
  if(type==="rec") output=`+${(state.recs*0.4).toFixed(2)} morale/hr`;
  else if(type==="hab") output=`+2 housing each`;
  else if(type==="warehouse") output=`+storage`;
  else if(type==="solar") output=`+${BUILDINGS.solar.powerGen} power each`;
  else if(type==="smelter") output=`${(Math.min(powered, state.ore/2)*BUILDINGS.smelter.perWorkerHour*state.modifiers.smelter*moraleEfficiency()).toFixed(2)} metal/hr`;
  else if(type==="mine") output=`${p.ore.toFixed(2)} ore/hr`;
  else if(type==="farm") output=`${(workers*BUILDINGS[type].perWorkerHour*(type==="farm"?state.modifiers.farm:type==="mine"?state.modifiers.mine:type==="lab"?state.modifiers.lab:state.modifiers.water)*moraleEfficiency()).toFixed(2)} / hr`;
  else output=`${(powered*BUILDINGS[type].perWorkerHour*(type==="farm"?state.modifiers.farm:type==="mine"?state.modifiers.mine:type==="lab"?state.modifiers.lab:state.modifiers.water)*moraleEfficiency()).toFixed(2)} / hr`;
  const requirement = buildRequirement(type);
  let powerMeta = "";
  if (["smelter","lab"].includes(type)) {
    const cls = unpowered>0 ? (powered>0 ? "power-warn" : "power-off") : "power-ok";
    powerMeta = `<div class="meta ${cls}">Power: ${powered}/${workers} workers active${unpowered>0 ? ` · ${unpowered} disabled` : ""}</div>`;
  } else if (type==="solar") {
    powerMeta = `<div class="meta power-ok">Generating ${(buildCount(type)*(BUILDINGS.solar.powerGen||0)).toFixed(1)} power</div>`;
  }
  return `<div class="build-card" ><button class="inspect-button" onclick="inspectBuilding('${type}')">${BUILDINGS[type].name}</button><div>${BUILDINGS[type].desc}</div><div class="cost">Cost ${formatCost(c)}</div><div class="staffing">Built ${buildCount(type)} · Workers ${workers} / ${cap}${idle?` · Open ${idle}`:""}</div><div class="meta">${output}</div>${powerMeta}${requirement ? `<div class="meta">${requirement}</div>` : ""}<button ${requirement ? "disabled" : ""} onclick="event.stopPropagation(); build('${type}')">Build</button></div>`;
}
function renderBuildings(){renderMarkup("buildings", `<div class="section-title">Production</div><div class="build-grid">${BUILD_GROUPS.production.map(buildCard).join("")}</div><div class="section-title">Science</div><div class="build-grid">${BUILD_GROUPS.science.map(buildCard).join("")}</div><div class="section-title">Infrastructure</div><div class="build-grid">${BUILD_GROUPS.infrastructure.map(buildCard).join("")}</div>`)}
function renderResearch(){renderMarkup("researchPanel", `<div class="research-grid">${Object.keys(RESEARCH).map(key=>{const item=RESEARCH[key],owned=!!state.researchOwned[key];return `<div class="research-card" ><button class="inspect-button" onclick="inspectResearch('${key}')">${item.name}</button><div>${item.desc}</div><div class="cost">Cost ${item.baseCost} research</div><div class="tier">${owned?"Owned":"Available"}</div><button ${owned?"disabled":""} onclick="event.stopPropagation(); buyResearch('${key}')">${owned?"Owned":"Research"}</button></div>`}).join("")}</div>`)}
function renderSystems(){const ps=computePowerStatus(); const disabled=ps.smelter.unpowered+ps.lab.unpowered+ps.water.unpowered; renderMarkup("systems", `<div class="systems-grid"><div class="card"><div class="label">Power Supply</div><div class="value">${powerSupply().toFixed(1)}</div></div><div class="card"><div class="label">Power Demand</div><div class="value">${powerDemand().toFixed(1)}</div></div><div class="card"><div class="label">Power Used</div><div class="value">${actualPowerUsed().toFixed(1)}</div></div><div class="card"><div class="label">Power Efficiency</div><div class="value">${Math.round(powerEfficiency()*100)}%</div></div><div class="card"><div class="label">Disabled Workers</div><div class="value">${disabled}</div></div><div class="card"><div class="label">Free Beds</div><div class="value">${getHousing()-totalPopulation()}</div></div><div class="card"><div class="label">Food Storage</div><div class="value">${state.food.toFixed(0)} / ${storageCap("food")}</div></div><div class="card"><div class="label">Water Storage</div><div class="value">${state.water.toFixed(0)} / ${storageCap("water")}</div></div><div class="card"><div class="label">Ore Storage</div><div class="value">${state.ore.toFixed(0)} / ${storageCap("ore")}</div></div><div class="card"><div class="label">Metal Storage</div><div class="value">${state.metal.toFixed(0)} / ${storageCap("metal")}</div></div></div>`)}
function openInspector() {
  renderDetails();
  const inspector = document.getElementById("inspector");
  if (!inspector.open) inspector.showModal();
}

function renderDetails(){document.getElementById("detailsBox").innerHTML=`<b>${state.selectedDetail.title}</b><div style="margin-top:8px;">${state.selectedDetail.body}</div>`}
function renderLog(){renderMarkup("log", state.log.map(l=>`<div class="log-entry">${l}</div>`).join(""))}
const renderedMarkup = new Map();
function renderMarkup(id, markup) {
  if (renderedMarkup.get(id) === markup) return;
  const container = document.getElementById(id);
  const active = document.activeElement;
  const buttons = [...container.querySelectorAll("button")];
  const focusIndex = buttons.indexOf(active);
  container.innerHTML = markup;
  if (focusIndex >= 0) container.querySelectorAll("button")[focusIndex]?.focus({ preventScroll: true });
  renderedMarkup.set(id, markup);
}

const viewButtons = [...document.querySelectorAll("[data-view]")];
let currentView = "overview";
for (const button of viewButtons) {
  button.addEventListener("click", () => {
    currentView = button.dataset.view;
    for (const viewButton of viewButtons) {
      const selected = viewButton === button;
      viewButton.setAttribute("aria-pressed", String(selected));
      document.getElementById(viewButton.dataset.view).hidden = !selected;
    }
    renderAll();
  });
}

function renderAll() {
  renderTimeBar();
  renderResources();
  switch (currentView) {
    case "overview":
      renderSystems();
      renderLog();
      break;
    case "construction":
      renderBuildings();
      break;
    case "workforce":
      renderStats();
      renderRoles();
      break;
    case "research":
      renderResearch();
      break;
  }
  document.getElementById("pauseBtn").textContent = state.paused ? "Resume" : "Pause";
  document.getElementById("speedBtn").textContent = `Speed x${state.speed}`;
}
document.getElementById("pauseBtn").onclick=()=>{update();state.paused=!state.paused;saveState();renderAll()}
document.getElementById("speedBtn").onclick=()=>{update();state.speed=state.speed===1?2:1;saveState();renderAll()}
document.getElementById("saveBtn").onclick=()=>{update();addLog("Game saved.");saveState();renderAll()}
document.getElementById("resetBtn").onclick=()=>{if (!window.confirm("Reset this colony and replace its current save?")) return; state=defaultState();saveState();renderAll()}
document.getElementById("helpBtn").onclick=()=>{document.getElementById("helpModal").classList.remove("hidden")}
document.getElementById("closeHelp").onclick=()=>{document.getElementById("helpModal").classList.add("hidden")}
document.getElementById("closeOffline").onclick=()=>{document.getElementById("offlineModal").classList.add("hidden")}
document.getElementById("exportBtn").onclick=()=>{document.getElementById("exportCodeBox").value=exportSaveCode();document.getElementById("exportModal").classList.remove("hidden")}
document.getElementById("closeExportBtn").onclick=()=>{document.getElementById("exportModal").classList.add("hidden")}
document.getElementById("copyExportBtn").onclick=async()=>{const box=document.getElementById("exportCodeBox");box.select();box.setSelectionRange(0,999999);try{await navigator.clipboard.writeText(box.value);addLog("Save code copied.");}catch{addLog("Copy failed. You can still copy the code manually.");}renderAll()}
document.getElementById("importBtn").onclick=()=>{document.getElementById("importCodeBox").value="";document.getElementById("importModal").classList.remove("hidden")}
document.getElementById("closeImportBtn").onclick=()=>{document.getElementById("importModal").classList.add("hidden")}
document.getElementById("confirmImportBtn").onclick=()=>{const code=document.getElementById("importCodeBox").value.trim();if(!code){addLog("No save code entered.");renderAll();return}try{importSaveCode(code);document.getElementById("importModal").classList.add("hidden")}catch(err){addLog("Import failed. Save code was invalid.");renderAll()}}
let nextRender = 0;
function loop(timestamp = 0) {
  update();
  if (timestamp >= nextRender) {
    renderAll();
    nextRender = timestamp + 250;
  }
  requestAnimationFrame(loop);
}
renderAll();initializeOfflineProgress();loop();setInterval(()=>{update();saveState()},5000)
