import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";

test("rider adapter maps IDs and forwards proof only at handoff", async () => {
  const { outputFiles } = await build({
    entryPoints: ["src/services/riderDeliveryBackend.ts"],
    platform: "node", format: "cjs", bundle: true, write: false,
    define: { "import.meta.env.VITE_LOCALEATS_API_URL": JSON.stringify("http://127.0.0.1/") },
    plugins: [{
      name: "fixture",
      setup(builder) {
        builder.onResolve({filter: /^(firebase\/auth|\.\.\/lib\/firebase)$/},
          ({path}) => ({path,namespace:"fixture"}));
        builder.onLoad({filter: /.*/, namespace:"fixture"}, () => ({
          contents: `export const getFirebaseApp = () => ({});
            export const getAuth = () => ({currentUser:{uid:"user",getIdToken:async () => "fixture"}});`
        }));
      }
    }]
  });
  const mod = {exports:{}};
  const sent = [];
  const send = async (url, init) => {
    sent.push([url,init.body && JSON.parse(init.body)]);
    const order = {id:1,shop_id:2,delivery_type:"delivery",status:"ready"};
    if (url.endsWith("/available")) return Response.json({success:true,orders:[
      {...order,delivery_status:"finding_rider",rider_id:null}
    ]});
    return Response.json({success:true,order:{...order,rider_id:3,
      delivery_status:url.endsWith("/claim")?"rider_assigned":"delivered"}});
  };
  Function("module","navigator","fetch",outputFiles[0].text)(mod,{onLine:true},send);
  const api = mod.exports;
  const offers = await api.fetchAvailableDeliveries();
  assert.equal(offers.data[0].id,"1");
  const params = {order_id:"1",shop_id:"2",rider_id:"3"};
  const claim = await api.claimDeliveryMission({...params,from:"finding_rider"});
  assert.equal(claim.data.delivery_status,"rider_assigned");
  const done = await api.completeDelivery({...params,from:"delivering",delivery_pin:" 4826 "});
  assert.equal(done.data.order.shop_id,"2");
  const base = "http://127.0.0.1/api/v1/rider/orders/";
  assert.deepEqual(sent,[[base+"available",undefined],[base+"1/claim",{}],
    [base+"1/delivered",{delivery_pin:"4826"}]]);
});
