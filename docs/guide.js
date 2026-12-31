"use strict";
const tips={
 liquid:"현금·예금·투자자산을 합산하고 보증금은 빼세요.",deposit:"계약이 끝나면 돌려받는 전세·월세 보증금 전체입니다. 전세대출은 다음 단계에 별도 입력하세요.",
 income2:"두 번째 소득이 없으면 0을 입력하세요.",living:"주거비와 양육비는 별도로 계산합니다.",
 childEnd:"자녀가 이 나이에 도달하면 양육비 지출이 끝납니다.",retire:"이때 두 소득이 모두 끝나고 연금을 받기 시작해요.",
 inflation:"매년 생활비·양육비·관리비와 연금이 오르는 비율입니다.",salaryGrowth:"은퇴 전 근로소득의 연간 증가율입니다.",
 returnRate:"보증금을 제외한 양수 금융자산에 적용합니다.",houseGrowth:"현재 시세부터 구매 전후에 계속 적용해요.",
 ltv:"구매 가격 중 대출로 조달하는 비율입니다. 실제 대출 가능액과 다를 수 있어요.",
 fee:"취득·중개 등에 드는 비용을 집값 대비 비율로 입력하세요.",maintenance:"대출 원리금은 자동 계산하므로 제외하세요.",
 breakYears:"두 번째 소득만 이 기간 동안 중단됩니다."
};
function hint(k){
 return tips[k]?'<details class="tip"><summary>입력 도움말</summary>'+tips[k]+'</details>':"";
}
function explain(target,idx,d){
 const c=state.common, names=state.plans.map(p=>esc(p.name));
 $("mode").textContent=demo?"예시 체험 · 변경 내용은 저장되지 않아요":"내 계획 · 두 가지 선택 비교";
 $("welcome").textContent=demo?"집을 사면 10년 뒤 자산은 어떻게 달라질까요?":"우리 가족의 두 가지 미래";
 $("lead").textContent=demo?"예시 가구의 임차 유지와 주택 구매를 비교해 보세요. 내 정보로 시작하면 출산, 외벌이, 자동차 구매, 은퇴 시점도 비교할 수 있어요.":"같은 자산과 소득에서 출발합니다. 계획별로 조건을 하나씩 바꾸고 결과를 비교해 보세요.";
 $("start").textContent=(hasPlan||personal)?(demo?"내 계획으로 돌아가기":"새 계획 만들기"):"내 정보로 시작하기";
 $("demo").textContent=demo?"예시 결과 보기":"예시로 체험하기";
 $("reset").textContent=demo?"예시 초기화":"초기화";
 const gap=Math.round(Math.abs(d));
 const summary=gap?names[d>0?1:0]+" 계획의 순자산이 "+compact(gap)+" 더 많아요.":"두 계획의 순자산이 만원 단위에서 같아요.";
 const rows=results.map((r,i)=>{
   const h=r.history[idx], avg=h.flow.surplus/12/(state.real?h.infl:1);
   const risk=r.firstDeficit===null?"계산 기간 중 자금 부족 없음":ageLabel(r.firstDeficit)+"부터 자금 부족";
   return '<div><b style="color:'+COLORS[i]+'">'+names[i]+'</b><br>월 '+compact(Math.abs(avg))+(avg<0?" 적자":" 여유")+' · '+risk+'</div>';
 });
 $("story").innerHTML='<strong>'+target+'세에는 '+summary+'</strong><div class="readout">'+rows.join("")+'</div><small>월 금액은 직전 1년의 평균 소득에서 정기 지출과 대출 상환액을 뺀 값이에요. 집값이 순자산에 포함돼도 당장 쓸 돈은 부족할 수 있어요.</small><a href="#plan-tabs">두 계획의 조건 비교·수정하기 →</a>';
 document.querySelector(".settings-panel .sample-note").textContent=(demo?"예시 체험 중 · 저장 안 함":"내 계획")+" / 만원 단위로 입력하면 두 계획을 다시 계산해요.";
 const extras=[
  ["inflation","지금 월 생활비 "+compact(c.living)+" → 10년 뒤 "+compact(c.living*(1+c.inflation/100)**10)],
  ["ltv","현재 시세 기준 대출 "+compact(state.plans[state.active].housePrice*state.plans[state.active].ltv/100)+" (부대비용 별도)"]
 ];
 for(const [key,msg] of extras){
   const tip=$(key==="ltv"?"plan-ltv":"common-inflation").closest(".field").querySelector(".tip");
   if(!tip.querySelector("div"))tip.append(document.createElement("div"));
   tip.lastElementChild.textContent=msg;
 }
}
const choices=[
 ["home","내 집 마련","임차 유지 ↔ 주택 구매"],
 ["extraChild","자녀 한 명 추가","현재 가족 ↔ 추가 출산"],
 ["careerBreak","일시적 외벌이","두 번째 소득 유지 ↔ 중단"],
 ["car","자동차 구매","구매 보류 ↔ 차량 구입"],
 ["retire","은퇴 시점","기준 은퇴 ↔ 다른 나이에 은퇴"],
 ["custom","직접 설정","같은 조건에서 두 계획 편집"]
];
const fields=commonGroups.concat(planGroups).flatMap(g=>g.fields);
let step,draft,choice,personal;
const touched=new Set();
function showPlan(data,isDemo){
 state=normalize(data);demo=isDemo;view="net";
 selectedAge=Math.min(state.common.age+10,state.common.endAge);
 renderCommon(false);renderPlan(false);save();renderResults();
 $("results").scrollIntoView();
}
$("demo").onclick=()=>{
 if(demo){$("results").scrollIntoView();return}
 personal=state;showPlan(defaultState(),true);
};
$("start").onclick=()=>{
 if(demo&&personal){showPlan(personal,false);personal=null;return}
 touched.clear();draft=defaultState();choice="home";
 for(const k of ["age","liquid","deposit","income1","living","rent"])draft.common[k]="";
 Object.assign(draft.common,{childCount:0,childAge:0,income2:0,management:0});
 showStep(0);
};
$("guide").onclick=()=>showStep(-1);
$("close-wizard").onclick=()=>$("wizard").close();
$("prev").onclick=()=>showStep(step-1);
function inputs(keys,values){
 return '<div class="fields">'+keys.map(k=>{
   const f=fields.find(x=>x.k===k);
   return fieldMarkup(f,"draft",values);
 }).join("")+'</div>';
}
function showStep(n){
 step=n;
 const c=draft?.common,p=draft?.plans[1];
 const titles=["우리 가족의 출발점","한 달에 얼마가 남나요?","어떤 선택을 비교할까요?","두 계획의 차이를 확인하세요"];
 $("progress").textContent=n<0?"생애계 사용 방법":(n+1)+" / 4  ·  "+["가족과 자산","월 수입과 지출","계획 선택","조건 확인"][n];
 $("step-title").textContent=titles[n]||"두 계획을 비교하는 방법";
 $("prev").hidden=n<=0;
 $("next").textContent=n<0?"알겠어요":n===3?"결과 비교하기":"다음 →";
 let html="";
 if(n<0)html=`<ol><li><b>출발점 입력</b><br>두 계획에 같은 자산과 소득을 적용해요. 금액은 만원 단위예요. 현재 전세·월세 가구를 가정하며 기존 보유 주택과 기타 대출은 반영하지 않아요.</li>
 <li><b>선택 하나 바꾸기</b><br>‘앞으로의 계획’에서 두 번째 탭을 선택하고 주택 구매를 켜거나 꺼 보세요. 임대차 갱신과 전세대출은 ‘현재 우리 가족’에서 조정하세요. 결과가 바로 바뀝니다.</li>
 <li><b>결과 읽기</b><br>순자산은 금융자산과 보증금, 집값을 더하고 대출을 뺀 값이에요. 그래프에서 나이를 선택해 월 지출도 비교하세요. ‘오늘의 가치’는 물가 상승을 반영해 지금의 구매력으로 환산한 금액이에요.</li>
 <li><b>저장과 삭제</b><br>예시는 저장되지 않아요. 내 계획은 현재 브라우저에 남아요. 공용 기기에서는 내 계획에서 초기화하세요. 기기를 옮길 때는 내보낸 JSON을 불러오세요.</li></ol>`;
 if(n===0)html='<p>전세·월세 거주를 가정해요. 보유 주택과 기존 대출은 계산에 포함되지 않아요. 금액은 만원 단위로, 없다면 0을 입력하세요.</p>'+inputs(["age","childCount","childAge","liquid","deposit"],c);
 if(n===1)html='<p>세후 월 소득과 지출을 만원 단위로 입력하세요. 기본생활비에서 주거비와 양육비는 빼 주세요. 전세는 월세를 0으로 입력하세요.</p>'+inputs(["income1","income2","living","rent","management","leaseLoan",...(c.childCount?["childCost","childEnd"]:[])],c)+'<details id="lease-settings"><summary>임대차 갱신과 대출 금리</summary><p>갱신 시 보증금과 월세에 각각 상승률을 적용합니다. 변동이 없으면 0%로 설정하세요. 관리비는 물가에 따라 오릅니다.</p>'+inputs(["nextRenew","renewYears","depositGrowth","rentGrowth","leaseRate"],c)+'</details><div id="renewal"></div><div id="balance" aria-live="polite"></div>';
 if(n===2)html='<p>첫 번째 계획은 현재 생활을 유지해요. 두 번째 계획에서 바꿀 조건을 선택하세요.</p><div class="choices">'+choices.map(([k,label,desc])=>`<label><input type="radio" name="choice" value="${k}" ${choice===k?"checked":""}><span><b>${label}</b><br>${desc}</span></label>`).join("")+'</div>';
 if(n===3){
  const group=planGroups.find(g=>g.toggle===choice);
  const keys=group?group.fields.map(f=>f.k):choice==="retire"?["retire"]:[];
  html='<p>① 현상 유지 · '+draft.plans[0].retire+'세 은퇴<br>② '+p.name+' · '+(choice==="custom"?"결과 화면의 ‘앞으로의 계획’에서 직접 변경하세요.":"아래 예시 조건을 원하는 값으로 바꾸세요.")+'</p>'+inputs(keys,p);
  if(choice==="extraChild"&&!c.childCount)html+=inputs(["childCost","childEnd"],c);
  html+='<details class="assumptions"><summary>공통 가정 확인 및 수정 · '+c.endAge+'세까지</summary>'+inputs(["endAge","pension","retirementLiving","inflation","salaryGrowth","returnRate","houseGrowth"],c)+'</details><p>은퇴 후 생활비·연금과 경제 전망은 예시 가정입니다. 결과를 열면 이 브라우저에 저장됩니다.</p>';
 }
 $("step-body").innerHTML=html;
 for(const el of $("step-body").querySelectorAll("input[type=number]")){
   el.required=true;
   const k=el.dataset.key;
   if(!touched.has(k)&&((n===3&&el.value!=="")||["childCost","childEnd","renewYears","nextRenew","depositGrowth","rentGrowth","leaseRate"].includes(k)))el.closest(".field").classList.add("suggested");
   if(el.step>=5)el.step="any";
   if(["buyAge","retire","birthAge","breakAge","carAge"].includes(k))el.min=c.age;
   if(k==="endAge")el.min=c.age+1;
   el.oninvalid=()=>{const parent=el.closest("details");if(parent)parent.open=true};
 }
 if(n>=0)refreshDraft();
 if(!$("wizard").open)$("wizard").showModal();
 $("wizard").scrollTop=0;$("step-title").focus({preventScroll:true});
}
function refreshDraft(){
 const c=draft.common,p=draft.plans[1];
 if(step===0){
  $("draft-childAge").disabled=!c.childCount;
  $("draft-childAge").closest(".field").hidden=!c.childCount;
 }
 if(step===1){
  const income=c.income1+c.income2;
  const interest=c.leaseLoan*c.leaseRate/1200;
  $("draft-leaseLoan").max=c.deposit;
  $("renewal").textContent=c.nextRenew+"개월 뒤부터 "+c.renewYears+"년마다 갱신 · 첫 추가 보증금 "+won(c.deposit*c.depositGrowth/100)+" · 갱신 후 월세 "+won(c.rent*(1+c.rentGrowth/100))+" · 현재 월 이자 "+won(interest);
  const costs=c.living+c.rent+c.management+interest+(c.childAge<c.childEnd?c.childCount*c.childCost:0);
  $("balance").textContent=["income1","living","rent","management","leaseLoan","leaseRate"].some(k=>c[k]==="")?"입력하면 월 수지를 계산해요.":"월 소득 "+won(income)+" − 지출 "+won(costs)+" = "+won(income-costs)+" · 연간 "+won((income-costs)*12);
 }
 if(step===3){
  document.querySelector(".assumptions summary").textContent="공통 가정 확인 및 수정 · "+c.endAge+"세까지";
  const ageKey={home:"buyAge",extraChild:"birthAge",careerBreak:"breakAge",car:"carAge",retire:"retire"}[choice];
  if(ageKey){
   const limit=choice==="careerBreak"?Math.min(c.endAge,p.retire):c.endAge;
   $("draft-"+ageKey).setCustomValidity(p[ageKey]>=limit?"계산 종료 또는 은퇴 전에 설정하세요.":"");
  }
 }
}
$("step-body").oninput=e=>{
 const el=e.target,k=el.dataset.key;
 if(el.name==="choice"){choice=el.value;touched.delete("retire");return}
 if(!k)return;
 touched.add(k);
 el.closest(".field").classList.remove("suggested");
 const dest=k in draft.common?draft.common:draft.plans[1];
 dest[k]=el.value===""?"":el.valueAsNumber;
 refreshDraft();
};
$("setup").onsubmit=e=>{
 e.preventDefault();
 if(step<0){$("wizard").close();return}
 const c=draft.common;
 if(step===0){
  if(!c.childCount)c.childAge=0;
  c.endAge=Math.max(c.endAge,c.age+1);
 }
 if(step===2){
  const base=draft.plans[0],p=draft.plans[1];
  base.retire=Math.max(65,c.age+5);
  for(const [k] of choices.slice(0,4))p[k]=choice===k;
  p.name=choices.find(x=>x[0]===choice)[1];
  if(choice!=="retire"||!touched.has("retire"))p.retire=choice==="retire"?Math.max(55,c.age+1):base.retire;
  p.retire=Math.max(c.age,p.retire);
  for(const k of ["buyAge","birthAge","breakAge","carAge"])p[k]=Math.max(c.age,p[k]);
  if(choice==="careerBreak"&&!c.income2){alert("외벌이 전환을 비교하려면 이전 단계에서 두 번째 월 소득을 입력하세요.");return}
 }
 if(step<3){showStep(step+1);return}
 if(hasPlan&&!confirm("저장된 계획을 새 계획으로 교체할까요? 기존 계획을 보관하려면 취소한 뒤 데이터를 내보내세요."))return;
 $("wizard").close();personal=null;showPlan(draft,false);
 if(choice==="custom")$("plan-tabs").scrollIntoView();
};
renderCommon(false);renderPlan(false);renderResults();if(demo)save();else $("save-status").textContent="저장된 계획";
