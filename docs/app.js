"use strict";
const $=id=>document.getElementById(id);
const COLORS=["#087b67","#596fd1"];
const STORAGE="saengae-plan-v1";
const fmt=new Intl.NumberFormat("ko-KR",{maximumFractionDigits:0});
const fmt1=new Intl.NumberFormat("ko-KR",{maximumFractionDigits:1});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function won(v){return fmt.format(Math.round(v))+"만원"}
function compact(v){
  if(!Number.isFinite(v))return "–";const sign=v<0?"−":"";v=Math.abs(v);
  if(v>=10000){const n=Math.round(v),a=Math.floor(n/10000),b=n%10000;return sign+fmt.format(a)+"억"+(b?" "+fmt.format(b)+"만":"")+"원";}
  return sign+fmt.format(v)+"만원";
}
function big(v){if(!Number.isFinite(v))return "–";if(Math.abs(v)>=10000)return (v<0?"−":"")+fmt1.format(Math.abs(v)/10000)+"억";return (v<0?"−":"")+fmt.format(Math.abs(v))+"만";}
function ageLabel(a){const m=Math.round(a*12),y=Math.floor(m/12),r=m%12;return y+"세"+(r?" "+r+"개월":"")}
function setToast(msg){$("toast").textContent=msg;$("toast").hidden=false;clearTimeout(setToast.timer);setToast.timer=setTimeout(()=>$("toast").hidden=true,3500)}
let state=defaultState(), demo=true, hasPlan=false;
try{const saved=localStorage.getItem(STORAGE);if(saved){state=normalize(JSON.parse(saved));demo=false;hasPlan=true}}catch{}
let selectedAge=Math.min(state.common.age+10,state.common.endAge), view="net", results=[], drawFrame=0;
function save(){if(demo){$("save-status").textContent="예시 · 저장 안 함";return}try{localStorage.setItem(STORAGE,JSON.stringify(state));hasPlan=true;$("save-status").textContent="이 기기에 저장됨"}catch{$("save-status").textContent="저장 불가 · 내보내기 권장"}}
const field=(k,label,unit,min,max,step=1,full=false)=>({k,label,unit,min,max,step,full});
const commonGroups=[
  {title:"가족 및 현재 자산",open:true,fields:[field("age","현재 나이","세",18,80),field("endAge","계산 종료 나이","세",19,100),field("liquid","금융자산","만원",0,1e7,100),field("deposit","임대 보증금","만원",0,1e7,100)],help:"금융자산은 현금·예금·투자자산 합계 (임대 보증금 제외). 현재 임대 거주 가정."},
  {title:"월 소득 및 생활비",open:true,fields:[field("income1","월 소득 1 (세후)","만원",0,100000,10),field("income2","월 소득 2 (세후)","만원",0,100000,10),field("living","월 기본생활비","만원",0,100000,10),field("rent","월세 (관리비 제외)","만원",0,100000,5),field("management","월 관리비","만원",0,100000,1)],help:"기본생활비는 주거비·양육비 제외. 전세는 월세에 0을 입력하세요."},
  {title:"육아 및 자녀",open:false,fields:[field("childCount","현재 자녀 수","명",0,10),field("childAge","현재 자녀 나이","세",0,25),field("childCost","월 양육비 / 자녀 1명","만원",0,100000,5,true),field("childEnd","양육비 지출 종료 나이","세",1,30,1,true)],help:"현재 자녀들이 같은 나이라고 단순화합니다."},
  {title:"임대차 갱신과 전세대출",open:false,fields:[
    field("renewYears","갱신 주기","년",1,10),field("nextRenew","다음 갱신까지","개월",1,120),
    field("depositGrowth","갱신당 보증금 상승률","%",0,30,.1),field("rentGrowth","갱신당 월세 상승률","%",0,30,.1),
    field("leaseLoan","전세대출 잔액","만원",0,1e7,100),field("leaseRate","전세대출 연 금리","%",0,25,.1)
  ],help:"갱신 시 추가 보증금은 금융자산에서 옮깁니다. 대출은 매월 이자만 내고 매수 시 원금을 갚아요. 상승률은 직접 조정하는 가정입니다."},
  {title:"은퇴 이후 생활",open:false,fields:[field("pension","가구 월 연금 (세후)","만원",0,100000,10),field("retirementLiving","은퇴 후 월 기본생활비","만원",0,100000,10)],help:"은퇴 시 양쪽 근로소득이 모두 종료되고 연금이 시작됩니다."},
  {title:"경제 전망 가정",open:false,fields:[field("inflation","연 물가 상승률","%",-5,20,.1),field("salaryGrowth","연 소득 증가율","%",-20,30,.1),field("returnRate","연 투자 수익률","%",-20,30,.1),field("houseGrowth","연 주택가격 상승률","%",-20,30,.1)],help:"직접 입력하는 가정이며 예측값이 아닙니다. 투자 수익률은 양수 금융자산에 적용됩니다."}
];
const planGroups=[
  {title:"주택 구매",toggle:"home",toggleLabel:"주택 구매 계획",open:true,fields:[field("buyAge","구매 시 나이","세",18,100),field("housePrice","주택 가격 (현재 시세)","만원",0,1e7,1000),field("ltv","대출 비율","%",0,100,1),field("loanRate","대출 연 금리","%",0,25,.1),field("loanYears","대출 기간","년",1,50),field("fee","구매 부대비용 비율","%",0,20,.1),field("maintenance","매수 후 월 주거비","만원",0,100000,5,true)],help:"구매 시점까지 집값 상승률 반영. 보증금 반환, 대출 원리금 균등상환."},
  {title:"외벌이 / 소득 중단",toggle:"careerBreak",toggleLabel:"일시적 외벌이 전환",open:false,fields:[field("breakAge","시작 시 나이","세",18,100),field("breakYears","소득 중단 기간","년",1,40)],help:"해당 기간 소득 2만 중단하고 종료 후 복귀합니다."},
  {title:"추가 자녀 계획",toggle:"extraChild",toggleLabel:"자녀 1명 추가",open:false,fields:[field("birthAge","출생 시 나이","세",18,100,1,true)],help:"기본 양육비와 동일한 금액을 자녀 1명분 더 적용합니다."},
  {title:"자동차 구매",toggle:"car",toggleLabel:"자동차 구매 계획",open:false,fields:[field("carAge","구매 시 나이","세",18,100),field("carPrice","차량 가격 (현재 기준)","만원",0,1e7,100)],help:"일회성 구매 지출로 계산. 잔존가치·유지비는 제외합니다."},
  {title:"은퇴 시점",open:true,fields:[field("retire","은퇴 시 나이","세",18,100,1,true)],help:"이 시점부터 근로소득 대신 가구 연금 적용."}
];
function fieldMarkup(f,group,values){
 const id=group+"-"+f.k;let min=f.min;
 if(group==="plan"&&["buyAge","breakAge","birthAge","carAge","retire"].includes(f.k))min=state.common.age;
 return '<div class="field '+(f.full?'full':'')+'"><label for="'+id+'">'+esc(f.label)+'</label><div class="input-wrap"><input id="'+id+'" type="number" inputmode="decimal" data-group="'+group+'" data-key="'+f.k+'" min="'+min+'" max="'+f.max+'" step="'+f.step+'" value="'+values[f.k]+'"><span class="unit">'+f.unit+'</span></div>'+hint(f.k)+'</div>';
}
function sectionMarkup(group,section,values,open){
 const toggle=section.toggle;
 return '<details class="form-section" data-section="'+esc(section.title)+'" '+(open?'open':'')+'><summary>'+esc(section.title)+'</summary><div class="fields">'+(toggle?'<label class="toggle-row" for="plan-'+toggle+'">'+esc(section.toggleLabel)+'<input class="switch" id="plan-'+toggle+'" data-group="plan" data-key="'+toggle+'" type="checkbox" '+(values[toggle]?'checked':'')+'></label><div class="conditional '+(values[toggle]?'':'off')+'">':'')+section.fields.map(f=>fieldMarkup(f,group,values)).join("")+(section.help?'<div class="field-help">'+esc(section.help)+'</div>':'')+(toggle?'</div>':'')+'</div></details>';
}
function renderCommon(preserve=true){
 const opened=new Map([...$("common-fields").querySelectorAll("details")].map(el=>[el.dataset.section,el.open]));
 $("common-fields").innerHTML=commonGroups.map((g,i)=>(i===3?'<div class="advanced">상세 설정 · 주거와 은퇴, 경제 가정</div>':'')+sectionMarkup("common",g,state.common,preserve&&opened.has(g.title)?opened.get(g.title):g.open||(i===2&&state.common.childCount>0))).join("");
 const mode=document.createElement("label");
 mode.className="field-help";
 mode.innerHTML='<input type="checkbox" id="legacy-rent"> 월세에 물가상승률 적용 (기존 계산 방식)';
 $("common-rentGrowth").closest(".field").after(mode);
 $("legacy-rent").checked=state.common.legacyRent;
 $("legacy-rent").onchange=e=>{state.common.legacyRent=e.target.checked;renderCommon();save();renderResults()};
 $("common-rentGrowth").disabled=state.common.legacyRent;
 if(state.common.legacyRent)$("common-rent").labels[0].textContent="기존 월 주거비";
 const preview=document.createElement("div");
 preview.id="lease-preview";preview.className="field-help";
 mode.after(preview);
 const summary=preview.closest("details").querySelector("summary");
 summary.id="lease-summary";
 summary.setAttribute("aria-label","임대차 갱신과 전세대출");
}
function renderPlan(preserve=true){
 const opened=new Map([...$("plan-fields").querySelectorAll("details")].map(el=>[el.dataset.section,el.open]));
 const p=state.plans[state.active];
 renderTabs();
 $("plan-fields").innerHTML='<div class="plan-name"><div class="field"><label for="plan-name">계획 이름</label><div class="input-wrap"><input type="text" id="plan-name" maxlength="32" data-group="plan" data-key="name" value="'+esc(p.name)+'"></div></div></div>'+planGroups.map(g=>sectionMarkup("plan",g,p,preserve&&opened.has(g.title)?opened.get(g.title):g.open||!!p[g.toggle])).join("");
}
function renderTabs(){$("plan-tabs").innerHTML=state.plans.map((p,i)=>'<button class="'+(state.active===i?'active':'')+'" aria-pressed="'+(state.active===i)+'" data-plan="'+i+'"><i class="plan-dot" style="--color:'+COLORS[i]+'"></i>'+esc(p.name)+'</button>').join("");}
function updateInput(el,final){
 const {group,key}=el.dataset;if(!group||!key)return;
 const target=group==="common"?state.common:state.plans[state.active];
 if(el.type==="checkbox"){target[key]=el.checked;el.closest(".fields").querySelector(".conditional").classList.toggle("off",!el.checked);}
 else if(el.type==="text"){if(el.value.trim())target[key]=el.value.trim().slice(0,32);if(final)el.value=target[key];renderTabs();}
 else{if(el.value===""||!Number.isFinite(el.valueAsNumber)){if(final)el.value=target[key];return}let val=clamp(el.valueAsNumber,Number(el.min),Number(el.max));if(["renewYears","nextRenew","age","endAge","childCount","childAge","childEnd","buyAge","breakAge","birthAge","carAge","retire","loanYears","breakYears"].includes(key))val=Math.round(val);
 target[key]=val;if(group==="common"&&key==="age"){state.common.endAge=Math.max(val+1,state.common.endAge);for(const p of state.plans)for(const k of ["buyAge","breakAge","birthAge","carAge","retire"])p[k]=Math.max(val,p[k]);selectedAge=Math.max(val,selectedAge);}
 if(group==="common"&&key==="endAge")target[key]=Math.max(state.common.age+1,target[key]);
 if(final){el.value=target[key];if(group==="common"&&key==="age"){renderCommon();renderPlan();}}
 }
 state=normalize(state);save();renderResults();
}
$("common-fields").addEventListener("input",e=>updateInput(e.target,false));
$("plan-fields").addEventListener("input",e=>updateInput(e.target,false));
$("common-fields").addEventListener("change",e=>updateInput(e.target,true));
$("plan-fields").addEventListener("change",e=>updateInput(e.target,true));
$("plan-tabs").addEventListener("click",e=>{const b=e.target.closest("button[data-plan]");if(!b)return;state.active=Number(b.dataset.plan);renderPlan();save();renderResults();});
$("copy-plan").addEventListener("click",()=>{const i=state.active;if(!confirm("현재 계획의 설정을 다른 계획과 동일하게 변경할까요?"))return;state.plans[i]={...state.plans[1-i],name:state.plans[i].name};renderPlan();save();renderResults();setToast("계획 설정을 복사했습니다.")});
$("reset").addEventListener("click",()=>{if(!confirm("현재 계획을 초기화할까요? 내 계획 모드에서는 저장된 정보도 삭제됩니다."))return;if(!demo){try{localStorage.removeItem(STORAGE);personal=null;hasPlan=false}catch{setToast("저장된 정보를 지울 수 없습니다.");return}}demo=true;state=defaultState();selectedAge=state.common.age+10;view="net";renderCommon(false);renderPlan(false);save();renderResults();setToast("예시 값으로 초기화했습니다.")});
function download(filename,contents,type){const b=new Blob([contents],{type});const url=URL.createObjectURL(b);const a=document.createElement("a");a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),500);}
$("export").addEventListener("click",()=>{download("생애계-재무계획.json",JSON.stringify(state,null,2),"application/json");setToast("재무계획을 내보냈습니다.")});
$("import-btn").addEventListener("click",()=>$("import-file").click());
$("import-file").addEventListener("change",async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>1e6)throw new Error("large");const raw=JSON.parse(await f.text());if(!raw||raw.version!==1||!raw.common||!Array.isArray(raw.plans)||raw.plans.length!==2)throw new Error("invalid");if(confirm("저장한 계획으로 현재 입력값을 교체할까요?")){personal=null;demo=false;state=normalize(raw);selectedAge=Math.min(state.common.age+10,state.common.endAge);renderCommon(false);renderPlan(false);save();renderResults();setToast("계획을 불러왔습니다.");}}catch{setToast("올바른 생애계 JSON 파일을 선택해 주세요.")}e.target.value="";});
document.querySelectorAll("[data-real]").forEach(b=>b.addEventListener("click",()=>{state.real=b.dataset.real==="true";save();renderResults();}));
$("net-view").addEventListener("click",()=>{view="net";renderResults();});$("cash-view").addEventListener("click",()=>{view="liquid";renderResults();});
$("age-range").addEventListener("input",e=>{selectedAge=+e.target.value;renderSelected();queueDraw();});
$("quick-ages").addEventListener("click",e=>{const b=e.target.closest("button[data-age]");if(!b)return;selectedAge=+b.dataset.age;renderSelected();queueDraw();});
function amount(s,key){return state.real?s[key]/s.infl:s[key]}
function value(s){return amount(s,view)}
function metric(name,value,desc,color,extra=""){return '<div class="panel metric '+extra+'"><div class="metric-label">'+(color?'<i class="plan-dot" style="--color:'+color+'"></i>':'')+esc(name)+'</div><div class="metric-value '+(value<0?'negative':extra?'positive':'')+'">'+big(value)+'<span style="font-size:.55em;font-weight:650">원</span></div><div class="metric-note">'+esc(desc)+'</div></div>';}
function renderResults(){
 const c=state.common;
 results=state.plans.map(p=>simulate(c,p));
 selectedAge=clamp(selectedAge,c.age,c.endAge);
 $("period-label").textContent=c.age+"세부터 "+c.endAge+"세까지 · "+(c.endAge-c.age)+"년";
 document.querySelectorAll("[data-real]").forEach(b=>{const selected=(b.dataset.real==="true")===state.real;b.classList.toggle("selected",selected);b.setAttribute("aria-pressed",selected)});
 $("net-view").classList.toggle("selected",view==="net");$("cash-view").classList.toggle("selected",view==="liquid");
 $("chart-sub").textContent=(state.real?"현재 가치 기준":"미래 명목금액 기준")+" · "+(view==="net"?"금융자산 + 보증금 + 주택 − 대출":"보증금·주택을 제외한 금융자산");
 $("legend").innerHTML=state.plans.map((p,i)=>'<span><i style="--color:'+COLORS[i]+'"></i>'+esc(p.name)+'</span>').join("");
 const target=Math.min(c.age+10,c.endAge), idx=target-c.age, a=amount(results[0].history[idx],"net"),b=amount(results[1].history[idx],"net"),d=b-a;
 $("metrics").innerHTML=metric(state.plans[0].name,a,target+"세 예상 순자산",COLORS[0])+metric(state.plans[1].name,b,target+"세 예상 순자산",COLORS[1])+metric("순자산 차이 (두 번째 − 첫 번째)",d,d===0?"동일한 순자산":(d>0?state.plans[1].name:state.plans[0].name)+" 순자산 우위",null,"metric-diff");
 const alerts=[];
 const extra=c.deposit*c.depositGrowth/100;
 $("lease-summary").textContent="임대차 갱신과 전세대출";
 const note=document.createElement("small");
 note.textContent="보증금 "+(c.depositGrowth?c.renewYears+"년마다 +"+c.depositGrowth+"%":"고정")+" · 월세 "+(c.legacyRent?"물가 연동":c.rentGrowth?"갱신당 +"+c.rentGrowth+"%":"고정");
 $("lease-summary").append(note);
 $("lease-preview").textContent=c.nextRenew+"개월 뒤 추가 보증금 "+won(extra)+" · 월 전세대출 이자 "+won(c.leaseLoan*c.leaseRate/1200)+(c.legacyRent?" · 월세와 관리비를 분리하고 위 체크를 해제하면 갱신당 월세 상승률을 적용할 수 있어요.":"");
 if(c.leaseLoan>c.deposit)alerts.push('<div class="alert">전세대출 잔액이 보증금보다 큽니다. 입력값을 확인하세요.</div>');
 results.forEach((r,i)=>{
  if(r.firstDeficit!==null)alerts.push('<div class="alert"><span class="symbol">!</span><div><strong>'+esc(state.plans[i].name)+' · '+ageLabel(r.firstDeficit)+'부터 금융자산 부족</strong><p>시뮬레이션 기간 중 최대 추가 필요 자금 '+won(Math.abs(r.minLiquid))+' (미래 명목금액, '+ageLabel(r.minimumCashAge)+'). '+(r.purchaseLiquidity!==null&&r.purchaseLiquidity<0?'주택 구매 직후 자금이 부족합니다. ':'')+'부족액은 자동 대출 없이 누적합니다.</p></div></div>');
  if(state.plans[i].home&&state.plans[i].buyAge>=c.endAge)alerts.push('<div class="alert"><span class="symbol">!</span><div><strong>'+esc(state.plans[i].name)+' · 주택 구매 시점이 계산 범위 밖입니다.</strong><p>계산 종료 나이를 높이거나 구매 나이를 변경하세요.</p></div></div>');
 });
 $("alerts").innerHTML=alerts.join("");
 $("timeline").innerHTML='<div class="timeline-grid">'+results.map((r,i)=>'<div class="timeline-list"><h3><i class="plan-dot" style="--color:'+COLORS[i]+'"></i>'+esc(state.plans[i].name)+'</h3>'+(r.events.length?r.events.filter(e=>e.type!=="renew"||e===r.events.find(x=>x.type==="renew")).map(e=>'<div class="event"><div class="event-age">'+ageLabel(e.age)+'</div><div><div class="event-title">'+esc(e.type==="renew"?"첫 임대차 갱신":e.label)+'</div><div class="event-detail">'+(e.amount!==undefined?won(e.amount)+' · ':'')+esc(e.detail||"")+'</div></div></div>').join(""):'<p class="empty-timeline">설정된 주요 이벤트가 없습니다.</p>')+'</div>').join("")+'</div>';
 $("age-range").min=c.age;$("age-range").max=c.endAge;$("age-range").step=1;
 explain(target,idx,d);renderTable();renderSelected();queueDraw();
}
function row(label,v){return '<div class="data-row"><span>'+label+'</span><b class="'+(v<0?'negative':'')+'">'+won(v)+'</b></div>'}
function renderSelected(){
 renderYear();
 const c=state.common,idx=selectedAge-c.age;let shortcuts=[["10년 후",Math.min(c.age+10,c.endAge)],["은퇴 ("+state.plans[state.active].retire+"세)",clamp(state.plans[state.active].retire,c.age,c.endAge)],["종료 시점",c.endAge]];$("quick-ages").innerHTML=shortcuts.map(([label,age])=>'<button class="chip '+(selectedAge===age?"selected":"")+'" data-age="'+age+'">'+esc(label)+'</button>').join("");$("age-range").value=selectedAge;$("age-selected").textContent=selectedAge+"세";$("compare-title").textContent=selectedAge+"세 자산 및 월 현금흐름";
 $("comparison").innerHTML='<div class="compare-grid">'+results.map((r,i)=>{
  const s=r.history[idx],factor=state.real?s.infl:1;
  let f=s.flow,divisor=12;if(!f){f=r.months[0].flow;divisor=1;}
  const month=k=>(f[k]||0)/divisor/factor;
  const surplus=month("income")-month("living")-month("housing")-month("child")-month("loan")-month("leaseInterest");
  return '<div class="compare-card"><h3><i class="plan-dot" style="--color:'+COLORS[i]+'"></i>'+esc(state.plans[i].name)+'</h3><div class="caption">순자산</div><div class="compare-asset" style="color:'+COLORS[i]+'">'+compact(amount(s,"net"))+'</div><div class="breakdown">'+row("금융자산",amount(s,"liquid"))+row("임대 보증금",amount(s,"deposit"))+row("전세대출 잔액",amount(s,"leaseLoan"))+row("주택 가치",amount(s,"house"))+row("남은 주택 대출",amount(s,"debt"))+'<div class="break"></div>'+row("월 가구 소득",month("income"))+row("월 기본생활비",month("living"))+row("월 주거비",month("housing"))+row("월 양육비",month("child"))+row("월 전세대출 이자",month("leaseInterest"))+row("월 주택대출 상환액",month("loan"))+'<div class="data-row surplus '+(surplus<0?'negative':'')+'"><strong>월 잉여자금</strong><b>'+won(surplus)+'</b></div></div></div>';
 }).join("")+'</div>';
}
const annualLabels=["순자산","금융자산","보증금","연 추가 보증금","전세대출","연 전세이자","주택 대출","연 소득","연 생활·주거·양육·상환비","일회성 지출"];
function annualValues(x){
 const f=x.flow,z=state.real?x.infl:1;
 return [amount(x,"net"),amount(x,"liquid"),amount(x,"deposit"),f?f.depositIncrease/z:null,
   amount(x,"leaseLoan"),f?f.leaseInterest/z:null,amount(x,"debt"),f?f.income/z:null,
   f?(f.living+f.housing+f.child+f.loan+f.leaseInterest)/z:null,f?f.oneoff/z:null]
   .map(v=>v===null?"–":fmt.format(v));
}
function renderTable(){
 const history=results[0].history;
 const head=state.plans.map(p=>'<th colspan="'+annualLabels.length+'">'+esc(p.name)+'</th>').join("");
 const labels=annualLabels.map(label=>'<th>'+label+'</th>').join("");
 const rows=history.map((s,i)=>'<tr><td>'+s.age+'세</td>'+results.map(r=>annualValues(r.history[i]).map(v=>'<td>'+v+'</td>').join("")).join("")+'</tr>').join("");
 $("annual-table").innerHTML='<thead><tr><th rowspan="2">나이</th>'+head+'</tr><tr>'+labels+labels+'</tr></thead><tbody>'+rows+'</tbody>';
 $("year-age").innerHTML=history.map(s=>'<option value="'+s.age+'">'+s.age+'세</option>').join("");
}
function renderYear(){
 const idx=selectedAge-state.common.age;
 $("year-age").value=selectedAge;
 $("year-prev").disabled=idx===0;
 $("year-next").disabled=selectedAge===state.common.endAge;
 const [a,b]=results.map(r=>annualValues(r.history[idx]));
 const names=state.plans.map((p,i)=>'<th scope="col" style="color:'+COLORS[i]+'">'+esc(p.name)+'</th>').join("");
 $("annual-summary").innerHTML='<table><thead><tr><th scope="col">단위 만원</th>'+names+'</tr></thead><tbody>'+
   annualLabels.map((label,i)=>'<tr><th scope="row">'+label+'</th><td>'+a[i]+'</td><td>'+b[i]+'</td></tr>').join("")+'</tbody></table>';
}
function chooseYear(age){
 selectedAge=clamp(age,state.common.age,state.common.endAge);
 renderSelected();queueDraw();
}
$("year-age").onchange=e=>chooseYear(Number(e.target.value));
$("year-prev").onclick=()=>chooseYear(selectedAge-1);
$("year-next").onclick=()=>chooseYear(selectedAge+1);
function csvcell(v){let s=String(v??"");if(typeof v==="string"&&/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
$("csv").addEventListener("click",()=>{
 let rows=[["나이","금액 기준","계획","순자산(만원)","금융자산(만원)","보증금(만원)","주택(만원)","주택대출(만원)","전세대출(만원)","연소득(만원)","연생활비(만원)","연주거비(만원)","연양육비(만원)","연주택대출상환(만원)","연전세대출이자(만원)","연추가보증금(만원)","일회성지출(만원)"]];
 for(let i=0;i<results[0].history.length;i++)results.forEach((r,j)=>{const s=r.history[i], f=s.flow,fac=state.real?s.infl:1;rows.push([s.age,state.real?"현재 가치":"미래 금액",state.plans[j].name,...["net","liquid","deposit","house","debt","leaseLoan"].map(k=>Math.round(amount(s,k))),...["income","living","housing","child","loan","leaseInterest","depositIncrease","oneoff"].map(k=>f?Math.round(f[k]/fac):"")])});
 download("생애계-연도별-비교.csv","\uFEFF"+rows.map(r=>r.map(csvcell).join(",")).join("\r\n"),"text/csv;charset=utf-8");
});
const canvas=$("asset-chart"), ctx=canvas.getContext("2d");
let chartGeom=null;
function niceStep(span){let n=Math.max(1,span/4), pow=10**Math.floor(Math.log10(n)),base=n/pow;return (base<=1?1:base<=2?2:base<=5?5:10)*pow}
function axisText(v){if(Math.abs(v)>=10000)return fmt1.format(v/10000)+"억";return fmt.format(v)+"만"}
function queueDraw(){cancelAnimationFrame(drawFrame);drawFrame=requestAnimationFrame(drawChart)}
function drawChart(){
 const width=canvas.clientWidth,height=canvas.clientHeight;if(width<10||height<10||!results.length)return;
 const ratio=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height);
 const c=state.common,series=results.map(r=>r.history.map(value)),all=series.flat(),min=Math.min(0,...all),max=Math.max(0,...all),step=niceStep(max-min),lo=Math.floor(min/step)*step,hi=Math.max(lo+step,Math.ceil(max/step)*step);
 ctx.font="12px system-ui, sans-serif";const labelW=Math.max(ctx.measureText(axisText(lo)).width,ctx.measureText(axisText(hi)).width);
 const l=Math.max(47,labelW+13),r=18,t=15,b=32,w=width-l-r,h=height-t-b;
 const x=age=>l+(age-c.age)/(c.endAge-c.age)*w,y=v=>t+(hi-v)/(hi-lo)*h;
 chartGeom={x,y,l,r,t,b,w,h,width,height};
 ctx.lineWidth=1;ctx.textBaseline="middle";ctx.textAlign="right";
 for(let n=lo;n<=hi+step/2;n+=step){const yy=y(n);ctx.strokeStyle=Math.abs(n)<1e-6?"#aabeb3":"#e7ede9";ctx.beginPath();ctx.moveTo(l,yy);ctx.lineTo(width-r,yy);ctx.stroke();ctx.fillStyle="#74837c";ctx.fillText(axisText(n),l-8,yy)}
 const count=width<430?4:6;ctx.textAlign="center";ctx.textBaseline="top";
 for(let i=0;i<=count;i++){const age=Math.round(c.age+(c.endAge-c.age)*i/count);const xx=x(age);ctx.fillStyle="#74837c";ctx.fillText(age+"세",xx,height-b+9)}
 // Soft area below the alternative's positive line.
 const s=series[1];const gradient=ctx.createLinearGradient(0,t,0,height-b);gradient.addColorStop(0,"rgba(89,111,209,.13)");gradient.addColorStop(1,"rgba(89,111,209,0.015)");ctx.beginPath();ctx.moveTo(x(c.age),y(0));s.forEach((v,i)=>ctx.lineTo(x(c.age+i),y(v)));ctx.lineTo(x(c.endAge),y(0));ctx.closePath();ctx.fillStyle=gradient;ctx.fill();
 series.forEach((s,i)=>{ctx.beginPath();s.forEach((v,j)=>j?ctx.lineTo(x(c.age+j),y(v)):ctx.moveTo(x(c.age+j),y(v)));ctx.strokeStyle=COLORS[i];ctx.lineWidth=2.5;ctx.lineJoin="round";ctx.stroke()});
 results.forEach((result,j)=>{
   ctx.fillStyle=COLORS[j];
   for(const event of result.events.filter(e=>e.type==="renew")){
     const xx=x(event.age),yy=height-b-5-7*j;
     ctx.fillRect(xx-1.5,yy-2,3,5);
   }
 });
 const sx=x(selectedAge);ctx.strokeStyle="#91a59b";ctx.lineWidth=1;ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(sx,t);ctx.lineTo(sx,height-b);ctx.stroke();ctx.setLineDash([]);
 series.forEach((s,i)=>{ctx.beginPath();ctx.arc(sx,y(s[selectedAge-c.age]),4.5,0,Math.PI*2);ctx.fillStyle=COLORS[i];ctx.fill();ctx.strokeStyle="#fff";ctx.lineWidth=2;ctx.stroke()});
}
function canvasAge(e){if(!chartGeom)return selectedAge;const rect=canvas.getBoundingClientRect(), x=e.clientX-rect.left;return Math.round(clamp((x-chartGeom.l)/chartGeom.w,0,1)*(state.common.endAge-state.common.age))+state.common.age}
canvas.addEventListener("pointermove",e=>{if(e.pointerType==="touch")return;const age=canvasAge(e),idx=age-state.common.age,tip=$("chart-tooltip");if(!chartGeom)return;tip.innerHTML="<b>"+age+"세 · "+(state.real?"현재 가치":"미래 금액")+"</b>"+results.map((r,i)=>'<div><span>'+esc(state.plans[i].name)+'</span><strong>'+compact(value(r.history[idx]))+'</strong></div>').join("");tip.hidden=false;const x=chartGeom.x(age);tip.style.left=clamp(x+9,0,Math.max(0,canvas.clientWidth-tip.offsetWidth-2))+"px";tip.style.top="5px";});
canvas.addEventListener("pointerleave",()=>$("chart-tooltip").hidden=true);
canvas.addEventListener("click",e=>{selectedAge=canvasAge(e);renderSelected();queueDraw();});
new ResizeObserver(queueDraw).observe(canvas);

const phoneLinks=Array.from(document.querySelectorAll(".phone-nav a"));
function markSection(){
 const marker=Math.min(150,window.innerHeight/4);
 const current=phoneLinks.filter(link=>document.querySelector(link.hash).getBoundingClientRect().top<=marker).at(-1)||phoneLinks[0];
 for(const link of phoneLinks){
   if(link===current)link.setAttribute("aria-current","location");
   else link.removeAttribute("aria-current");
 }
}
window.addEventListener("scroll",markSection,{passive:true});
window.addEventListener("resize",markSection);
markSection();
