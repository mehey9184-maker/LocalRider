const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const Chromium = process.env.CHROMIUM_MODULE ? (await import(process.env.CHROMIUM_MODULE)).default : null;
import assert from 'node:assert/strict';
const origin=process.env.RIDER_PREVIEW_ORIGIN || 'http://127.0.0.1:8765';
const browser=await chromium.launch({...(Chromium?{executablePath:await Chromium.executablePath(),args:Chromium.args}:{}),headless:true});
for(const width of (process.env.RIDER_WIDTHS||'320,390,1440').split(',').map(Number)){
 const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block',reducedMotion:width===320?'reduce':'no-preference'});
 const page=await context.newPage(), external=[], errors=[];
 await page.addInitScript(()=>{
  window.__receiptAudio=[];
  const native=OscillatorNode.prototype.start;
  OscillatorNode.prototype.start=function(...args){
   const claim=document.querySelector('[data-claim-success] [data-confirmation-tick]');
   const delivery=document.querySelector('[data-delivery-receipt] [data-confirmation-tick]');
   const tick=claim||delivery;
   window.__receiptAudio.push({kind:claim?'claim':delivery?'delivery':'other',settled:tick?.getAttribute('data-tick-settled')==='true',opacity:tick?Number(getComputedStyle(tick).opacity):0});
   return native.apply(this,args);
  };
 });

 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const u=r.request().url(); if(u.startsWith(origin+'/'))return r.continue();external.push(u);return r.abort();});
 await page.goto(origin+'/tests/rider-rehearsal.html',{waitUntil:'networkidle'});
 const click=async name=>{await page.getByRole('button',{name,exact:true}).first().click();await page.waitForTimeout(250);};
 const message=()=>page.locator('#fixture-result').innerText();
 const gpsSelector=page.getByRole('combobox',{name:'Simulated GPS'});
 const setGps=async value=>{await gpsSelector.selectOption(value);await page.waitForTimeout(250);};
 await click('Open demo account'); await page.waitForTimeout(650);
 await page.locator('header details summary').click();
 // Skip or dismiss actual guide where visible; harness is separate and above the app.
 for(let i=0;i<2;i++){const skip=page.getByRole('button',{name:/^skip(?: tour)?$/i}).first();if(await skip.isVisible()){await skip.click();await page.waitForTimeout(350);}}
 // Fixture lifecycle rejects pending approval, wrong PIN and disabled writes.
 await page.locator('header details summary').click();
 await click('Go online'); assert.match(await message(),/approval|required/i);
 await click('Approve demo rider');
 await page.locator('header details summary').click();
 // Current real app UI should re-read profile and show approved offline state.
 const refresh=page.getByRole('button',{name:'Check approval status',exact:true}).first();
 await refresh.click();
 const approvalGuide=page.getByRole('button',{name:'Skip tour',exact:true});await approvalGuide.waitFor();await approvalGuide.click();await approvalGuide.waitFor({state:'detached'});
 await page.locator('main [data-rider-state="offline"]').waitFor({timeout:10000});
 assert.equal(await page.locator('main [data-map-state="placeholder"]').count(),1);
 const photo=page.locator('[data-home-photo] img');await photo.waitFor();
 await page.waitForFunction(()=>document.querySelector('[data-home-photo] img')?.naturalWidth>0);
 // Pairing now uses the real rider form, not a direct fixture operation.
 await page.locator('#nav-hub').click();
 if(width===390){
  const plate=page.getByLabel('Number plate (optional)'),details=page.getByLabel('Vehicle details (optional)');
  await plate.waitFor();
  await plate.fill('A'.repeat(21));
  await page.getByRole('button',{name:'Save device notes'}).click();
  assert.equal(await plate.getAttribute('aria-invalid'),'true');
  await plate.fill('TEST 123');
  await details.fill('Example bicycle');
  assert.equal(await page.evaluate(()=>localStorage.getItem('localeats_plate_demo-rider')),null);
  await page.getByRole('button',{name:'Save device notes'}).click();
  await page.getByText('Vehicle notes saved on this device',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('localeats_plate_demo-rider')),'TEST 123');
  assert.equal(await page.getByRole('button',{name:/Update Profile Photo/i}).count(),0);
 }
 await page.getByRole('button',{name:'identity',exact:true}).click();
 await page.getByRole('button',{name:'Link Preferred Shop',exact:true}).click();
 const code=page.getByLabel('Six-digit pairing code');
 await code.waitFor();
 const countWrites=()=>page.evaluate(()=>window.__riderFixtureMutationCounts['/connections/request']??0);
 const pairBefore=await countWrites();
 await code.fill('FH6JJA');
 await page.getByRole('button',{name:'Request',exact:true}).click();
 assert.equal(await code.getAttribute('aria-invalid'),'true');assert.equal(await code.evaluate(el=>document.activeElement===el),true);assert.equal(await countWrites(),pairBefore);
 await page.screenshot({path:`/tmp/rider-refine/pair-invalid-${width}.png`});
 if(width===390){
  await page.getByRole('button',{name:/Tap to Scan/i}).click();
  const scanner=page.getByRole('dialog',{name:'Scan shop QR'});
  await scanner.waitFor();
  const manual=scanner.getByRole('button',{name:'Enter code manually'});
  if(await manual.isVisible())await manual.click();
  const fallback=scanner.getByLabel('Six-digit pairing code');await fallback.waitFor();
  await fallback.fill('FH6JJA');await scanner.getByRole('button',{name:'Submit pairing code'}).click();
  assert.equal(await fallback.getAttribute('aria-invalid'),'true');assert.equal(await countWrites(),pairBefore);
  await page.screenshot({path:'/tmp/rider-refine/qr-invalid-390.png'});
  await scanner.getByRole('button',{name:'Close shop scanner'}).click();
 }

 await code.fill('001234');assert.equal(await code.getAttribute('aria-invalid'),'false');
 const request=page.getByRole('button',{name:'Request',exact:true});
 await request.evaluate(el=>{el.click();el.click();});
 await page.locator('#nav-hub[aria-current="page"]').waitFor();
 assert.equal(await countWrites(),pairBefore+1);
 await page.locator('header details summary').click();
 await click('Approve demo shop');
 await page.locator('header details summary').click();
 if(width===390){
  await page.getByRole('button',{name:'identity',exact:true}).click();
  const refreshShops=page.getByRole('button',{name:'Refresh shop connections'});
  await refreshShops.click();await page.getByText('Approved / Connected',{exact:true}).waitFor();
  await page.locator('header details summary').click();await click('Fail next shop read');
  await page.locator('header details summary').click();await refreshShops.click();
  await page.getByText('Shop connection status is unconfirmed. Refresh when online.',{exact:true}).waitFor();
  assert.equal(await page.getByText('Approved / Connected',{exact:true}).count(),0);
  await page.locator('header details summary').click();await click('Revoke demo shop');
  await page.locator('header details summary').click();await refreshShops.click();
  await page.getByText('Rejected / Revoked',{exact:true}).waitFor();
  await page.locator('header details summary').click();await click('Approve demo shop');
  await page.locator('header details summary').click();await refreshShops.click();
  await page.getByText('Approved / Connected',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Link Preferred Shop',exact:true}).click();
  await page.getByLabel('Six-digit pairing code').fill('001234');
  await page.getByRole('button',{name:'Request',exact:true}).click();
  await page.getByText('Already connected.',{exact:true}).waitFor();
  assert.equal(await countWrites(),pairBefore+2);
  console.log('390px: failed shop read hides stale approval; revocation/refetch and approved re-pair verified');
 }
 await page.locator('#nav-dash').click();
 // The actual availability button confirms the state via the real adapter and in-memory server.
 await page.locator('#dash-online-btn').click();
 await page.locator('main [data-rider-state="online"]').waitFor({timeout:10000});
 await page.locator('main [data-map-state="device-map"]').waitFor({timeout:10000});
 assert.equal(await page.locator('nav button[id^="nav-"]').count(),3);
 const navIcons=await page.locator('nav button[id^="nav-"] svg').evaluateAll(icons=>icons.map(icon=>({width:icon.getBoundingClientRect().width,stroke:icon.getAttribute('stroke-width'),hidden:icon.getAttribute('aria-hidden'),fill:icon.getAttribute('fill')})));
 assert.deepEqual(navIcons.map(i=>[Math.round(i.width),i.stroke,i.hidden,i.fill]),[[22,'1.9','true','none'],[22,'1.9','true','none'],[22,'1.9','true','none']]);
 assert.equal(await page.locator('main [data-rider-state="online"]').getAttribute('data-tone'),'green');
 assert.equal(await page.locator('main .rider-map-user-marker').count(),1);
 assert.equal(await page.locator('main [data-demo-zoom]').getAttribute('data-demo-zoom'),'14.5');
 assert.match(await page.locator('main [data-demo-gps]').innerText(),/GPS ±15 m/);
 assert.equal(await page.locator('[data-home-photo]').count(),0);
 await page.waitForFunction(()=>{const el=document.querySelector('main [data-rider-state="online"]');return el&&getComputedStyle(el).backgroundColor==='rgb(22, 51, 41)'&&getComputedStyle(el).color==='rgb(133, 227, 186)';});
 const theme=await page.locator('main [data-rider-state="online"]').evaluate(el=>[getComputedStyle(el).color,getComputedStyle(el).backgroundColor]);
 assert.deepEqual(theme,['rgb(133, 227, 186)','rgb(22, 51, 41)']);

 await page.screenshot({path:`/tmp/rider-home-online-${width}.png`,fullPage:false});
 // Connection loss is not the same as voluntarily going offline.
 await context.setOffline(true);
 await page.locator('main [data-rider-state="disconnected"]').waitFor({timeout:10000});
 assert.equal(await page.locator('#dash-online-btn').isDisabled(),true);
 assert.equal(await page.locator('main [data-rider-state="disconnected"]').getAttribute('data-tone'),'red');
 assert.equal(await page.locator('main [data-map-state="placeholder"]').count(),1);
 await page.screenshot({path:`/tmp/rider-disconnected-${width}.png`,fullPage:false});
 await context.setOffline(false);
 await page.locator('main [data-rider-state="online"]').waitFor({timeout:10000});
 await page.locator('#nav-feed').click();
 await page.locator('#orders-log-tab').waitFor();
 await page.locator('#orders-log-tab').click();
 assert.equal(await page.locator('#nav-feed').getAttribute('aria-current'),'page');
 await page.locator('#orders-feed-tab').click();
 await page.locator('#orders-feed-tab[aria-pressed=true]').waitFor();
 await page.waitForTimeout(400);
 // Verify the profile settings share the same icon family and semantic switch.
 await page.locator('#nav-hub').click();
 await page.getByRole('button',{name:'settings',exact:true}).click();
 const daylight=page.getByRole('switch',{name:'High Contrast Day Mode'});
 await daylight.waitFor();
 assert.ok((await daylight.boundingBox()).height>=44);
 await daylight.click();assert.equal(await daylight.getAttribute('aria-checked'),'true');
 await page.screenshot({path:`/tmp/rider-profile-design-${width}.png`,fullPage:false});
 await daylight.click();assert.equal(await daylight.getAttribute('aria-checked'),'false');
 await page.locator('#rider-working-area').fill('Ivory Park');await page.getByRole('button',{name:'Save area',exact:true}).click();
 assert.equal(await page.locator('#rider-working-area').inputValue(),'Ivory Park');
 await page.waitForTimeout(400);
 await page.locator('#nav-dash').click();
 await page.locator('#nav-dash[aria-current=page]').waitFor();
 await page.locator('#dash-online-btn').waitFor();
 assert.equal(await page.getByText('Ivory Park',{exact:true}).isVisible(),true);
 await page.locator('#dash-online-btn').click();
 await page.locator('main [data-rider-state="offline"]').waitFor({timeout:10000});
 await page.waitForTimeout(500);
 assert.equal(await page.getByText('A new order is available in your area.',{exact:true}).isVisible(),false);
 await page.screenshot({path:`/tmp/rider-home-offline-${width}.png`,fullPage:false});
 await page.locator('#dash-online-btn').click();
 await page.locator('main [data-rider-state="online"]').waitFor({timeout:10000});
 await page.locator('header details summary').click();

 // Claim through the actual app UI; only the fixture server handles writes.
 await page.locator('header details summary').click();
 if(!await gpsSelector.isVisible())await page.locator('header details summary').click();
 await setGps('far');
 if(width===320)await page.getByRole('combobox',{name:'Claim rehearsal'}).selectOption('race');
 if(width===390)await click('Lose next committed reply');
 await page.locator('header details summary').click();
 await page.locator('#nav-feed').click();
 const offer=page.locator('[data-offer="demo-order-01"]');
 await offer.waitFor();
 assert.match(await offer.innerText(),/2.4 km/);
 assert.match(await offer.innerText(),/18 min/);
 await page.screenshot({path:`/tmp/rider-offer-expanded-${width}.png`});
 await offer.getByRole('button',{name:'Hide details',exact:true}).click();
 await offer.locator('[id^="offer-details-"]').waitFor({state:'detached'});
 assert.equal(await offer.getAttribute('data-collapsed'),'true');
 assert.match(await offer.innerText(),/R15\.00/);
 assert.match(await offer.innerText(),/2.4 km/);
 assert.match(await offer.innerText(),/Example kitchen/i);
 assert.equal(await offer.getByRole('button',{name:'Review offer'}).isVisible(),true);
 await page.screenshot({path:`/tmp/rider-offer-collapsed-${width}.png`});
 await offer.getByRole('button',{name:'Show details',exact:true}).click();
 await offer.locator('[id^="offer-details-"]').waitFor();
 assert.match(await offer.innerText(),/Delivery route/);
 await page.locator('#accept-dispatch-btn-demo-order-01').click();
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 if(width===320){
  await page.locator('#accept-dispatch-btn-demo-order-01').click();
  await page.getByRole('button',{name:'Accept Order',exact:true}).click();
  const checking=page.getByRole('button',{name:'Checking availability',exact:true});await checking.waitFor();
  assert.equal(await checking.isEnabled(),false);
  await page.getByRole('heading',{name:'Order no longer available',exact:true}).waitFor();
  await page.screenshot({path:'/tmp/rider-claim-taken-320.png'});
  await page.getByRole('button',{name:'Refresh orders',exact:true}).click();
  await page.getByText('No offers to show',{exact:true}).waitFor({timeout:10000});
  assert.equal(await page.locator('#orders-move-tab .active-order-pulse').count(),0);
  if(!await page.getByRole('combobox',{name:'Claim rehearsal'}).isVisible())await page.locator('header details summary').click();
  await page.getByRole('combobox',{name:'Claim rehearsal'}).selectOption('reset');
  await page.locator('header details summary').click();
  await page.getByRole('button',{name:'Refresh',exact:true}).click();
  await offer.waitFor({timeout:10000});
 }
 const claimBefore=await page.evaluate(()=>({posts:window.__riderFixtureMutationCounts['/orders/demo-order-01/claim']??0,reads:window.__riderFixtureReadCounts['/orders/demo-order-01']??0}));
 await page.locator('#accept-dispatch-btn-demo-order-01').click();
 await page.evaluate(()=>{window.__receiptAudio.length=0;});
 await page.getByRole('button',{name:'Accept Order',exact:true}).click();
 const pendingClaim=page.getByRole('button',{name:'Checking availability',exact:true});await pendingClaim.waitFor();
 assert.equal(await pendingClaim.isEnabled(),false);
 assert.deepEqual(await page.evaluate(()=>window.__receiptAudio),[]);
 await page.screenshot({path:`/tmp/rider-claim-checking-${width}.png`});
 const claimed=page.locator('[data-claim-success]');await claimed.waitFor();
 assert.match(await claimed.innerText(),/Order claimed/);
 if(width===390){
  const counts=await page.evaluate(()=>({posts:window.__riderFixtureMutationCounts['/orders/demo-order-01/claim']??0,reads:window.__riderFixtureReadCounts['/orders/demo-order-01']??0}));
  assert.deepEqual(counts,{posts:claimBefore.posts+1,reads:claimBefore.reads+1});
  console.log('390px: lost committed claim recovered through one read, no second write');
 }
 assert.equal(await claimed.getByRole('button').count(),0);
 assert.equal(await claimed.locator('svg').count(),1);
 await claimed.locator('[data-tick-settled="true"]').waitFor();
 await page.waitForFunction(()=>window.__receiptAudio.some(event=>event.kind==='claim'));
 const claimSounds=await page.evaluate(()=>window.__receiptAudio);
 assert.equal(claimSounds.filter(event=>event.kind==='claim').length,1);
 assert.ok(claimSounds.every(event=>event.kind==='claim'&&event.settled&&event.opacity>=.99));

 await page.screenshot({path:`/tmp/rider-claim-confirmed-${width}.png`});
 const returnCue=page.locator('#active-delivery-return');
 const workspace=page.locator('[data-active-map-workspace]');
 await workspace.waitFor({timeout:10000});
 const dock=page.locator('#active-delivery-dock');
 await dock.waitFor();
 const nudge=await dock.locator('.active-order-pulse').evaluate(el=>getComputedStyle(el).animationName);
 assert.equal(nudge,width===320?'none':'rider-active-nudge');

 const sheet=page.locator('#active-delivery-sheet');
 assert.equal(await sheet.count(),0);
 assert.equal(await workspace.locator('.rider-map-user-marker').count(),1);
 assert.equal(await workspace.locator('.rider-map-destination-marker').count(),1);
 await context.setOffline(true);
 await page.locator('[data-rider-state="disconnected"]').waitFor({timeout:10000});
 await workspace.locator('[data-demo-gps]').waitFor();
 assert.match(await workspace.locator('[data-demo-gps]').innerText(),/GPS ±15 m/);
 await context.setOffline(false);
 await page.locator('[data-rider-state="online"]').waitFor({timeout:10000});
 const bounds=await workspace.boundingBox();
 assert.ok(bounds && Math.abs(bounds.x)<2 && Math.abs(bounds.y)<2 && Math.abs(bounds.width-width)<2 && Math.abs(bounds.height-900)<2, JSON.stringify(bounds));
 const pulse=await dock.locator('.active-order-pulse').evaluate(el=>getComputedStyle(el,'::after').animationName);
 assert.equal(pulse,width===320?'none':'rider-active-halo');
 await page.waitForTimeout(2000);
 await page.screenshot({path:`/tmp/rider-active-map-${width}.png`});
 await dock.click();
 await sheet.waitFor({timeout:5000});
 assert.equal(await sheet.getByRole('button',{name:'Arrived at shop',exact:true}).count(),0);
 assert.match(await sheet.innerText(),/Approach the shop/);
 await page.screenshot({path:`/tmp/rider-gps-far-${width}.png`});
 assert.match(await sheet.innerText(),/Pickup checklist/);
 const progress=sheet.getByLabel('Delivery Progress Steps');
 assert.equal(await progress.locator('[data-delivery-step="1"]').getAttribute('data-step-state'),'current');
 assert.equal(await progress.locator('[data-delivery-step="3"]').getAttribute('data-step-state'),'pending');
 await sheet.getByRole('button',{name:/Order chat/}).click();
 const chat=page.getByRole('dialog',{name:'Order chat'});
 await chat.waitFor();
 assert.match(await chat.innerText(),/Isolated demo/);
 for(const [role,message] of [['Rider','I am arriving at the shop.'],['Shop owner','Your order is ready.'],['Customer','Thank you, I will wait near the entrance.']]){
  await chat.getByRole('button',{name:role,exact:true}).click();
  await chat.getByRole('textbox',{name:'Message',exact:true}).fill(message);
  await chat.getByRole('button',{name:'Send message'}).click();
  await chat.getByText(message,{exact:true}).waitFor();
 }
 await chat.getByRole('button',{name:'Rider',exact:true}).click();
 assert.match(await chat.innerText(),/Your order is ready/);
 assert.match(await chat.innerText(),/Thank you, I will wait near the entrance/);
 assert.match(await chat.innerText(),/Lebo/);
 assert.match(await chat.innerText(),/Sam/);
 assert.match(await chat.innerText(),/Example kitchen/);
 assert.equal(await chat.locator('[data-message-side="right"]').count(),1);
 for(const role of ['Customer','Shop owner']){
  await chat.getByRole('button',{name:role,exact:true}).click();
  assert.equal(await chat.locator('[data-message-side="right"]').count(),1);
  assert.equal(await chat.locator('[data-message-side="left"]').count(),2);
 }
 await chat.getByRole('button',{name:'Rider',exact:true}).click();
 await page.screenshot({path:`/tmp/rider-order-chat-${width}.png`});
 await chat.getByRole('button',{name:'Close order chat'}).click();
 await chat.waitFor({state:'hidden'});

 await sheet.getByRole('button',{name:'Need help?'}).click();
 await sheet.getByRole('button',{name:'Shop is taking longer'}).click();
 assert.match(await sheet.innerText(),/Reports are not sent yet/);
 await sheet.getByRole('button',{name:'Need help?'}).click();
 await page.screenshot({path:`/tmp/rider-active-sheet-${width}.png`});
 await sheet.getByRole('button',{name:'Hide delivery controls'}).click();
 await sheet.waitFor({state:'detached'});
 await dock.waitFor();
 // Tapping the actual map opens the same controls, without any status mutation.
 await workspace.getByLabel('Illustrative demo map').click({position:{x:Math.round(width/2),y:300}});
 await sheet.waitFor({timeout:5000});
 assert.equal(await sheet.getByRole('button',{name:'Arrived at shop',exact:true}).count(),0);
 await sheet.getByRole('button',{name:'Hide delivery controls'}).click();
 await sheet.waitFor({state:'detached'});
 await page.getByRole('button',{name:'Back to Orders'}).click();
 const activeTab=page.locator('#orders-move-tab');
 await activeTab.waitFor({timeout:10000});
 assert.equal(await activeTab.locator('.active-order-pulse').count(),1);
 await page.screenshot({path:`/tmp/rider-active-tab-${width}.png`});
 // Arrival gate: explicitly change the fictional position, then check the real UI.
 if(!await gpsSelector.isVisible())await page.locator('header details summary').click();
 const skippedBefore=await page.evaluate(()=>window.__riderFixtureMutationCounts['/orders/demo-order-01/delivering']??0);
 await click('Start delivery'); assert.match(await message(),/Refresh the verified assignment/);
 assert.equal(await page.evaluate(()=>window.__riderFixtureMutationCounts['/orders/demo-order-01/delivering']??0),skippedBefore);
 await setGps('shop');
 await page.locator('header details summary').click();
 await activeTab.click(); await dock.waitFor({timeout:5000}); await dock.click();await sheet.waitFor();
 const checkGps=sheet.getByRole('button',{name:'Check location',exact:true});
 if(await checkGps.isVisible())await checkGps.click();
 const arriveShop=sheet.getByRole('button',{name:'Arrived at shop',exact:true});
 await arriveShop.waitFor({timeout:10000});
 await page.screenshot({path:`/tmp/rider-gps-near-${width}.png`});
 await arriveShop.click();
 const noted=sheet.getByRole('button',{name:'Arrival noted',exact:true});await noted.waitFor();
 assert.equal(await noted.isEnabled(),false);
 const pickup=sheet.getByRole('button',{name:'Confirm pickup',exact:true});await pickup.waitFor();
 const started=Date.now();await pickup.click();
 const pending=sheet.getByRole('button',{name:'Confirming pickup…',exact:true});await pending.waitFor();
 assert.equal(await pending.isEnabled(),false);
 await page.screenshot({path:`/tmp/rider-pickup-working-${width}.png`});
 const confirmed=sheet.getByRole('button',{name:'Pickup confirmed',exact:true});await confirmed.waitFor();
 assert.equal(await confirmed.isEnabled(),false);
 await page.screenshot({path:`/tmp/rider-pickup-confirmed-${width}.png`});
 const startDelivery=sheet.getByRole('button',{name:'Start delivery',exact:true});await startDelivery.waitFor();
 assert.ok(Date.now()-started>=1700,'protected pickup button unlocked too soon');
 assert.equal(await sheet.locator('[data-delivery-step="2"]').getAttribute('data-step-state'),'current');
 await startDelivery.click();
 await sheet.getByRole('button',{name:'Delivery started',exact:true}).waitFor();
 // Handover does not depend on proximity to customer. Rider remains at the fictional shop.
 const completeButton=sheet.getByRole('button',{name:'Drop off',exact:true});
 await completeButton.waitFor({timeout:10000});
 const gps=await page.evaluate(()=>new Promise(resolve=>navigator.geolocation.getCurrentPosition(p=>resolve({latitude:p.coords.latitude,longitude:p.coords.longitude}))));
 assert.equal(gps.latitude,-26);
 assert.equal(await sheet.getByRole('button',{name:'Arrived at customer',exact:true}).count(),0);
 await completeButton.click();
 const proof=page.getByRole('dialog',{name:'Confirm drop-off',exact:true});await proof.waitFor();
 assert.match(await proof.innerText(),/order PIN/);
 assert.equal(await proof.getByRole('button',{name:'SCAN QR',exact:true}).isVisible(),true);
 assert.match(await proof.innerText(),/Demo PIN: 1234 · enter manually/);
 assert.equal(await proof.getByLabel('Customer order PIN').inputValue(),'');
 assert.equal(await proof.getByRole('button',{name:'Confirm delivery',exact:true}).isDisabled(),true);
 await page.screenshot({path:`/tmp/rider-demo-pin-${width}.png`});
 for(const n of ['0','0','0','0'])await proof.getByRole('button',{name:n,exact:true}).click();
 await proof.getByRole('button',{name:'Confirm delivery',exact:true}).click();
 await proof.getByText('Incorrect PIN. Ask the customer to check their four-digit code.',{exact:true}).waitFor();
 assert.equal(await proof.isVisible(),true);
 assert.equal(await proof.getByLabel('Customer order PIN').getAttribute('aria-invalid'),'true');
 assert.equal(await proof.locator('#delivery-proof-error').getAttribute('role'),'alert');
 await proof.getByRole('button',{name:'Close delivery confirmation',exact:true}).click();
 await page.getByRole('button',{name:'Back to Orders'}).click();
 await page.locator('#nav-dash').click();await returnCue.waitFor();
 if(!await page.getByRole('textbox',{name:'Demo PIN'}).isVisible())await page.locator('header details summary').click();
 await click('Disable demo writes');
 await page.locator('header details summary').click();
 await returnCue.click();await dock.waitFor();await dock.click();await sheet.waitFor();
 await completeButton.waitFor();await completeButton.click();await proof.waitFor();
 for(const n of ['1','2','3','4'])await proof.getByRole('button',{name:n,exact:true}).click();
 await proof.getByRole('button',{name:'Confirm delivery',exact:true}).click();
 await proof.getByText('Delivery could not be verified. Close this screen and refresh the delivery before retrying.',{exact:true}).waitFor();
 assert.equal(await proof.getByRole('button',{name:'Refresh delivery required',exact:true}).isDisabled(),true);
 assert.equal(await page.getByRole('dialog',{name:'Delivery complete!'}).count(),0);
 await proof.getByRole('button',{name:'Close delivery confirmation',exact:true}).click();
 await page.getByRole('button',{name:'Back to Orders'}).click();
 await page.locator('#nav-dash').click();await returnCue.waitFor();
 if(!await page.getByRole('textbox',{name:'Demo PIN'}).isVisible())await page.locator('header details summary').click();
 await click('Enable demo writes');
 if(width===390)await click('Lose next committed reply');
 await page.locator('header details summary').click();
 await returnCue.click();await dock.waitFor();await dock.click();await sheet.waitFor();
 const refreshDelivery=sheet.getByRole('button',{name:'Refresh delivery',exact:true});
 if(await refreshDelivery.isVisible())await refreshDelivery.click();
 await completeButton.waitFor();
 await completeButton.click();await proof.waitFor();
 assert.equal(await proof.getByLabel('Customer order PIN').inputValue(),'');
 assert.equal(await proof.getByRole('button',{name:'Confirm delivery',exact:true}).isDisabled(),true);
 const completionBefore=await page.evaluate(()=>({posts:window.__riderFixtureMutationCounts['/orders/demo-order-01/delivered']??0,reads:window.__riderFixtureReadCounts['/orders/demo-order-01']??0}));
 await page.evaluate(()=>{window.__receiptAudio.length=0;});
 if(width===390){
  await proof.getByRole('button',{name:'SCAN QR',exact:true}).click();
  await proof.getByRole('button',{name:'Confirm with demo QR',exact:true}).click();
 }else {for(const n of ['1','2','3','4'])await proof.getByRole('button',{name:n,exact:true}).click();await proof.getByRole('button',{name:'Confirm delivery',exact:true}).click();}
 const receipt=page.getByRole('dialog',{name:'Delivery complete!',exact:true});await receipt.waitFor({timeout:10000});
 assert.match(await receipt.innerText(),/Handover confirmed/i);
 if(width===390){
  const counts=await page.evaluate(()=>({posts:window.__riderFixtureMutationCounts['/orders/demo-order-01/delivered']??0,reads:window.__riderFixtureReadCounts['/orders/demo-order-01']??0}));
  assert.deepEqual(counts,{posts:completionBefore.posts+1,reads:completionBefore.reads+1});
  console.log('390px: lost committed handover recovered through one read, no PIN/QR replay');
 }
 await receipt.locator('[data-tick-settled="true"]').waitFor();
 await page.waitForFunction(()=>window.__receiptAudio.some(event=>event.kind==='delivery'));
 const deliverySounds=await page.evaluate(()=>window.__receiptAudio);
 assert.ok(deliverySounds.length>0&&deliverySounds.every(event=>event.kind==='delivery'&&event.settled&&event.opacity>=.99));

 assert.match(await receipt.innerText(),/#R-01/);
 assert.equal(await receipt.locator('[data-delivery-step="3"]').getAttribute('data-step-state'),'complete');
 await page.screenshot({path:`/tmp/rider-delivery-receipt-${width}.png`});
 await receipt.getByRole('button',{name:'Done',exact:true}).click();
 await receipt.waitFor({state:'detached'});
 await page.locator('#orders-log-tab[aria-pressed="true"]').waitFor({timeout:10000});
 await page.getByText('R15.00',{exact:true}).first().waitFor({timeout:10000});
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
 await page.screenshot({path:`/tmp/rider-rehearsal-${width}.png`,fullPage:false});
 assert.deepEqual(external,[],JSON.stringify(external));assert.deepEqual(errors,[],JSON.stringify(errors));assert.equal(overflow,false);
 console.log(`${width}px: home photo, area preference, wider map/accuracy, offline active GPS fixture and delivery lifecycle passed, no external traffic or JS errors, overflow=${overflow}`);
 await context.close();
}
await browser.close();
