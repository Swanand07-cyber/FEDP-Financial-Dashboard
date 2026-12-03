let financialChart;
let latest={wacc:null,npv:null,irr:null,working:null};

document.addEventListener("DOMContentLoaded",()=>{
  buildCashFlows();
  calculateWACC();
  calculateBudgeting();
  calculateWorkingCapital();
  initChart();
});

function showTab(id,btn){
  document.querySelectorAll(".tab").forEach(x=>x.classList.remove("active-tab"));
  document.getElementById(id).classList.add("active-tab");
  document.querySelectorAll(".nav-btn").forEach(x=>x.classList.remove("active"));
  btn.classList.add("active");
}

function num(id){return Number(document.getElementById(id).value)||0}
function money(x){return "₹"+Math.round(x).toLocaleString("en-IN")}
function pct(x){return x.toFixed(2)+"%"}
function days(x){return x.toFixed(2)+" days"}

function calculateWACC(){
  const err=document.getElementById("capitalError");err.textContent="";
  const E=num("equityFunds"),P=num("preferenceFunds"),D=num("debtFunds");
  const total=E+P+D;
  const price=num("sharePrice"),div=num("dividend"),g=num("growthRate")/100;
  const pd=num("preferenceDividend"),pp=num("preferencePrice");
  const kd=num("interestRate")/100,t=num("taxRate")/100;
  if(total<=0||price<=0||pp<=0){err.textContent="Please enter valid positive capital and share prices.";return}
  const ke=(div*(1+g)/price)+g;
  const kp=P>0?pd/pp:0;
  const afterDebt=kd*(1-t);
  const ew=E/total,pw=P/total,dw=D/total;
  const wacc=ew*ke+pw*kp+dw*afterDebt;
  document.getElementById("costEquity").textContent=pct(ke*100);
  document.getElementById("costPreference").textContent=pct(kp*100);
  document.getElementById("costDebtBefore").textContent=pct(kd*100);
  document.getElementById("costDebtAfter").textContent=pct(afterDebt*100);
  document.getElementById("equityWeight").textContent=pct(ew*100);
  document.getElementById("preferenceWeight").textContent=pct(pw*100);
  document.getElementById("debtWeight").textContent=pct(dw*100);
  document.getElementById("waccResult").textContent=pct(wacc*100);
  latest.wacc=wacc;
  document.getElementById("dashWacc").textContent=pct(wacc*100);
  updateDashboard();
}

function buildCashFlows(){
  const n=Math.max(1,Math.min(20,Math.floor(num("projectLife")||5)));
  const box=document.getElementById("cashFlowInputs");
  box.innerHTML="";
  for(let i=1;i<=n;i++){
    const div=document.createElement("div");div.className="cashflow-item";
    div.innerHTML=`<label>Year ${i}</label><input id="cf${i}" type="number" min="0" value="${[250000,300000,350000,400000,450000][i-1]||300000}">`;
    box.appendChild(div);
  }
}

function cashFlows(){
  const n=Math.max(1,Math.min(20,Math.floor(num("projectLife")||5)));
  const arr=[];for(let i=1;i<=n;i++)arr.push(Number(document.getElementById("cf"+i).value)||0);return arr;
}

function npvAt(rate,cfs,initial){
  let pv=0;for(let i=0;i<cfs.length;i++)pv+=cfs[i]/Math.pow(1+rate,i+1);return pv-initial;
}

function irrBisection(cfs,initial){
  const f=r=>npvAt(r,cfs,initial);
  let low=-0.9999,high=10;
  let fl=f(low),fh=f(high);
  if(fl*fh>0){
    let prevR=-0.99,prev=f(prevR);
    for(let r=-0.9;r<=10;r+=0.01){
      const cur=f(r);
      if(prev*cur<=0){low=prevR;high=r;fl=prev;fh=cur;break}
      prevR=r;prev=cur;
    }
    if(fl*fh>0)return null;
  }
  for(let i=0;i<200;i++){
    const mid=(low+high)/2, fm=f(mid);
    if(Math.abs(fm)<0.01)return mid;
    if(fl*fm<=0){high=mid;fh=fm}else{low=mid;fl=fm}
  }
  return (low+high)/2;
}

function payback(cfs,initial){
  let cum=0;
  for(let i=0;i<cfs.length;i++){
    if(cum+cfs[i]>=initial)return i+(initial-cum)/cfs[i];
    cum+=cfs[i];
  }
  return null;
}

function discountedPayback(cfs,initial,r){
  let cum=0;
  for(let i=0;i<cfs.length;i++){
    const pv=cfs[i]/Math.pow(1+r,i+1);
    if(cum+pv>=initial)return i+(initial-cum)/pv;
    cum+=pv;
  }
  return null;
}

function calculateBudgeting(){
  const err=document.getElementById("budgetError");err.textContent="";
  const initial=num("initialInvestment"),r=num("discountRate")/100,cfs=cashFlows();
  if(initial<=0||cfs.some(x=>x<0)){err.textContent="Enter a positive investment and valid annual cash flows.";return}
  const pp=payback(cfs,initial);
  const dpp=discountedPayback(cfs,initial,r);
  const npv=npvAt(r,cfs,initial);
  const pvFuture=npv+initial;
  const pi=pvFuture/initial;
  const irr=irrBisection(cfs,initial);
  const totalProfit=cfs.reduce((a,b)=>a+b,0)-initial;
  const avgProfit=totalProfit/cfs.length;
  const avgInvestment=initial/2;
  const arr=(avgProfit/avgInvestment)*100;
  document.getElementById("paybackResult").textContent=pp===null?"Not recovered":pp.toFixed(2)+" years";
  document.getElementById("arrResult").textContent=pct(arr);
  document.getElementById("dppResult").textContent=dpp===null?"Not recovered":dpp.toFixed(2)+" years";
  document.getElementById("npvResult").textContent=money(npv);
  document.getElementById("irrResult").textContent=irr===null?"Not available":pct(irr*100);
  document.getElementById("piResult").textContent=pi.toFixed(3);
  const rec=document.getElementById("projectDecision");
  const accept=npv>0 && pi>1 && (irr===null || irr>r);
  rec.className="recommendation "+(accept?"accept":"reject");
  rec.innerHTML=accept?`<b>PROJECT FEASIBLE / ACCEPT</b><br>NPV is positive, PI is above 1 and the return is attractive relative to the discount rate.`:`<b>PROJECT NOT RECOMMENDED</b><br>One or more key investment criteria are not satisfied. Review the investment, cash flows or required return.`;
  latest.npv=npv;latest.irr=irr;document.getElementById("dashNpv").textContent=money(npv);document.getElementById("dashIrr").textContent=irr===null?"--":pct(irr*100);
  updateDashboard();
}

function calculateWorkingCapital(){
  const err=document.getElementById("workingError");err.textContent="";
  const cogs=num("cogs"),sales=num("creditSales");
  const raw=num("rawMaterial"),wip=num("wip"),fg=num("finishedGoods"),deb=num("debtors"),cred=num("creditors"),oca=num("otherCA"),ocl=num("otherCL");
  if(cogs<=0||sales<=0){err.textContent="COGS and credit sales must be greater than zero.";return}
  const inventory=raw+wip+fg;
  const invPeriod=inventory/cogs*365;
  const debtorPeriod=deb/sales*365;
  const creditorPeriod=cred/cogs*365;
  const operating=invPeriod+debtorPeriod;
  const netCycle=operating-creditorPeriod;
  const ca=inventory+deb+oca;
  const cl=cred+ocl;
  const nwc=ca-cl;
  document.getElementById("inventoryPeriod").textContent=days(invPeriod);
  document.getElementById("debtorPeriod").textContent=days(debtorPeriod);
  document.getElementById("creditorPeriod").textContent=days(creditorPeriod);
  document.getElementById("operatingCycle").textContent=days(operating);
  document.getElementById("netOperatingCycle").textContent=days(netCycle);
  document.getElementById("currentAssets").textContent=money(ca);
  document.getElementById("currentLiabilities").textContent=money(cl);
  document.getElementById("workingResult").textContent=money(nwc);
  const rec=document.getElementById("workingRecommendation");
  let tips=[];
  if(invPeriod>90)tips.push("Reduce inventory holding through better demand planning and stock controls.");
  if(debtorPeriod>45)tips.push("Improve receivables collection and tighten customer credit terms.");
  if(creditorPeriod<30)tips.push("Negotiate reasonable longer supplier credit where commercially possible.");
  if(!tips.length)tips.push("Working-capital cycle is relatively controlled. Continue monitoring inventory, receivables and supplier terms.");
  rec.innerHTML="<b>Optimization Suggestions</b><br>• "+tips.join("<br>• ");
  latest.working=nwc;document.getElementById("dashWorking").textContent=money(nwc);updateDashboard();
}

function initChart(){
  const ctx=document.getElementById("financialChart");
  financialChart=new Chart(ctx,{type:"bar",data:{labels:["WACC (%)","NPV (₹ lakh)","IRR (%)","NWC (₹ lakh)"],datasets:[{label:"Current analysis",data:[0,0,0,0],borderWidth:1}]},options:{responsive:true,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true}}}});
}

function updateDashboard(){
  if(!financialChart)return;
  financialChart.data.datasets[0].data=[
    latest.wacc?latest.wacc*100:0,
    latest.npv?latest.npv/100000:0,
    latest.irr?latest.irr*100:0,
    latest.working?latest.working/100000:0
  ];
  financialChart.update();
  let items=[];
  if(latest.wacc!==null)items.push(`<b>WACC:</b> ${pct(latest.wacc*100)}`);
  if(latest.npv!==null)items.push(`<b>Investment:</b> ${latest.npv>=0?"Positive NPV":"Negative NPV"}`);
  if(latest.irr!==null)items.push(`<b>IRR:</b> ${pct(latest.irr*100)}`);
  if(latest.working!==null)items.push(`<b>Working Capital:</b> ${money(latest.working)}`);
  document.getElementById("decisionSummary").innerHTML=items.length?items.join("<br><br>"):"Calculate the modules to generate financial recommendations.";
}

function loadDemoData(){
  document.getElementById("equityFunds").value=500000;
  document.getElementById("preferenceFunds").value=200000;
  document.getElementById("debtFunds").value=300000;
  document.getElementById("sharePrice").value=100;
  document.getElementById("dividend").value=8;
  document.getElementById("growthRate").value=5;
  document.getElementById("preferenceDividend").value=10;
  document.getElementById("preferencePrice").value=100;
  document.getElementById("interestRate").value=10;
  document.getElementById("taxRate").value=25;
  document.getElementById("initialInvestment").value=1000000;
  document.getElementById("projectLife").value=5;
  document.getElementById("discountRate").value=10;
  buildCashFlows();
  document.getElementById("cogs").value=1200000;
  document.getElementById("creditSales").value=1800000;
  document.getElementById("rawMaterial").value=150000;
  document.getElementById("wip").value=100000;
  document.getElementById("finishedGoods").value=200000;
  document.getElementById("debtors").value=225000;
  document.getElementById("creditors").value=100000;
  document.getElementById("otherCA").value=50000;
  document.getElementById("otherCL").value=30000;
  calculateWACC();calculateBudgeting();calculateWorkingCapital();
  showTab("dashboard",document.querySelector(".nav-btn"));
}
