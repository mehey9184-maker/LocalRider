// Isolated, disposable practice service. Never loads application credentials or SDKs.
import {createServer} from "node:http";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";

const read=file=>readFileSync(new URL(file,import.meta.url),"utf8");
const assets=new Map([
  ["/",["text/html",read("index.html")]],
  ["/screen.js",["text/javascript",read("screen.js")]],
  ["/flow.js",["text/javascript",stripTypeScriptTypes(read("../src/services/deliveryFlow.ts"))]]
]);
const path="/api/v1/rider/orders/";
const steps={
  claim:["finding_rider","rider_assigned"],
  "picked-up":["rider_assigned","picked_up"],
  delivering:["picked_up","delivering"],
  delivered:["delivering","delivered"]
};
export function practiceServer(clock=Date.now){
  let trip,started,expires,serial=0,opened=false;
  function reset(){
    started=null;
    expires=clock()+180000;
    trip={id:"LE-"+(++serial+2040),shop_id:"practice-kitchen",delivery_type:"delivery",
      delivery_status:"finding_rider",status:"ready",rider_id:null,product_name:"Chicken kota",
      restaurant_name:"Corner Kitchen",expires_at:expires};
  }
  reset();
  function view(){
    if(started===null)return trip;
    const fraction=Math.min(1,(clock()-started)/45000);
    return {...trip,position:{latitude:-25.99+fraction*.005,longitude:28.21+fraction*.009,
      time:clock(),fraction}};
  }
  const server=createServer(async(req,res)=>{
    const host="127.0.0.1:"+server.address().port;
    res.setHeader("Cache-Control","no-store");
    res.setHeader("Content-Security-Policy","default-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
    res.setHeader("Permissions-Policy","geolocation=(), camera=(), microphone=()");
    const send=(status,value)=>{
      res.writeHead(status,{"Content-Type":"application/json"});
      res.end(JSON.stringify({success:status===200,...value}));
    };
    try {
      if(req.headers.host!==host || (req.headers.origin && req.headers.origin!=="http://"+host))
        return send(403,{error:"Local only"});
      if(req.method==="GET"&&assets.has(req.url)){
        if(req.url==="/"&&!opened){
          opened=true;
          if(!trip.rider_id)trip.expires_at=expires=clock()+180000;
        }
        const [type,text]=assets.get(req.url);
        res.writeHead(200,{"Content-Type":type+"; charset=utf-8"});return res.end(text);
      }
      if(req.headers.authorization!=="Bearer fb-practice")return send(403,{error:"Practice only"});
      if(req.method==="GET"){
        const assigned=trip.rider_id==="practice";
        if(req.url===path+"available")return send(200,{orders:!assigned&&clock()<expires?[view()]:[]});
        if(req.url===path+"mine?scope=active"||req.url===path+"mine?scope=history"){
          const history=req.url.endsWith("history");
          return send(200,{orders:assigned && (trip.delivery_status==="delivered")===history?[view()]:[]});
        }
        if(req.url===path+trip.id&&assigned)return send(200,{order:view()});
        return send(404,{error:"No matching assignment."});
      }
      if(req.method!=="POST"||req.headers.origin!=="http://"+host||req.headers["content-type"]!=="application/json")
        return send(403,{error:"Use local practice controls."});
      let raw="";
      for await(const chunk of req){raw+=chunk;if(raw.length>1024)return send(413,{error:"Request too large."})}
      const data=JSON.parse(raw);
      if(req.url==="/reset"){reset();return send(200,{})}
      const action=req.url.split("/").at(-1);
      if(!Object.hasOwn(steps,action)||req.url!==path+trip.id+"/"+action)return send(404,{error:"Unknown action."});
      const [from,to]=steps[action];
      if(trip.delivery_status!==from || (action==="claim"?clock()>=expires:trip.rider_id!=="practice"))
        return send(409,{error:"Trip changed or offer expired. Refresh first."});
      if(action==="delivered" && data?.delivery_pin!=="4826")return send(422,{code:"BAD_PIN",error:"Incorrect practice PIN."});
      trip.rider_id="practice";
      trip.delivery_status=to;
      if(action==="delivering")started=clock();
      if(action==="delivered"){trip.status="completed";started=null}
      send(200,{order:view()});
    }catch{send(400,{error:"Invalid request."})}
  });
  return server;
}
if(resolve(process.argv[1]??"")===fileURLToPath(import.meta.url)){
  practiceServer().listen(4715,"127.0.0.1",()=>console.log("Rider practice at http://127.0.0.1:4715/"));
}
