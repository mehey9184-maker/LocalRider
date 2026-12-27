import {createDeliveryFlow,freshPosition} from "./flow.js";
const el=id=>document.getElementById(id);
const online=()=>navigator.onLine&&!el("offline").checked;
const flow=createDeliveryFlow({base:location.origin,online,timeout:4000,
  identity:()=>({uid:"practice-account",getIdToken:async()=>"practice"}),
  send:async(url,init)=>{
    const result=await fetch(url,init);
    if(init.method==="POST"&&el("drop").checked){
      el("drop").checked=false;
      throw Error("Simulated lost response");
    }
    return result;
  }});
const steps={
  finding_rider:["Offer","New delivery","Review the pickup before accepting. Offers expire after three minutes.","Accept delivery","claim"],
  rider_assigned:["1 of 4","Collect the bag","Match the order reference on the bag. Wait for the kitchen if it’s still being prepared.","I collected this bag","picked-up"],
  picked_up:["2 of 4","Ready to leave","Start the customer leg when you leave the kitchen.","Start delivery","delivering"],
  delivering:["3 of 4","On the way","At handover, enter the customer PIN to confirm delivery.","Confirm delivery","delivered"],
  delivered:["4 of 4","Delivery complete","The local service confirmed handover. Start a new trip to practise again.","Completed",null]
};
let row=null, busy=false, stale=true;
function show(message=""){
  const s=row?.delivery_status;
  const [step,title,detail,label,action]=steps[s]??["","No current offer","Start a new practice trip.","No offer",null];
  el("ref").textContent=row?"Order "+row.id:"Practice";
  el("food").textContent=row?row.restaurant_name+" · "+row.product_name:"";
  el("step").textContent=step;
  el("title").textContent=title;
  el("detail").textContent=detail;
  el("message").textContent=!online()?"Offline. Last known state only. Nothing will be sent until you reconnect and confirm.":message;
  el("proof").hidden=s!=="delivering";
  el("next").textContent=busy?"Checking…":label;
  el("next").disabled=!action||busy||stale||!online();
  el("refresh").disabled=el("reset").disabled=busy||!online();
  const pos=row?.position;
  const fresh=online()&&!stale&&pos&&freshPosition(pos.latitude,pos.longitude,pos.time);
  const fraction=s==="delivered"?1:fresh?pos.fraction:0;
  const path=el("path"), point=path.getPointAtLength(path.getTotalLength()*fraction);
  el("dot").setAttribute("cx",point.x);
  el("dot").setAttribute("cy",point.y);
  el("dot").style.visibility=s==="delivering"&&!fresh?"hidden":"visible";
  el("location").textContent=s==="delivering"?(fresh?"Simulated route · "+Math.round(100*fraction)+"%":"Waiting for a fresh location"):"Simulated route · No device GPS";
}
async function refresh(background=false){
  if(busy||!online()){if(!online()){stale=true;show()}return}
  busy=true;
  let msg="";
  try{
    const lists=await Promise.all(["active","available","history"].map(scope=>flow.list(scope,"practice")));
    if(lists.some(r=>!r.success)||!online())throw Error();
    const current=lists.flatMap(r=>r.data);
    if(current.length>1)throw Error();
    if(row?.id!==current[0]?.id || row?.delivery_status!==current[0]?.delivery_status)el("pin").value="";
    row=current[0];stale=false;
  }catch{stale=true;msg="Could not verify this trip. Refresh before continuing."}
  finally{busy=false;show(msg||(!background?"Checked with the local service.":""))}
}
document.querySelector("form").onsubmit=async e=>{
  e.preventDefault();
  if(!online()||busy||stale||!row)return;
  const action=steps[row.delivery_status][4];
  if(!action)return;
  busy=true;show();
  const result=await flow.change(action,row.id,"practice",row.shop_id,row.delivery_status,el("pin").value);
  el("pin").value="";
  busy=false;
  if(result.success){row=result.data;stale=!online();show("Confirmed by the local service.")}
  else{stale=!["BAD_PIN","PROOF_REQUIRED"].includes(result.error.code);show(result.error.message)}
};
el("refresh").onclick=()=>refresh();
el("reset").onclick=async()=>{
  if(!online()||busy)return;
  busy=true;show();
  try{
    const r=await fetch("/reset",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer fb-practice"},body:"{}"});
    if(!r.ok)throw Error();
    el("pin").value="";busy=false;await refresh();
  }catch{busy=false;stale=true;show("Reset unconfirmed. Refresh the trip.")}
};
el("offline").onchange=()=>refresh();
window.addEventListener("online",()=>refresh());
window.addEventListener("offline",()=>refresh());
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh()});
setInterval(()=>{if(!document.hidden&&row?.delivery_status==="delivering"&&!stale&&!el("message").textContent.includes("PIN"))refresh(true)},5000);
refresh();
