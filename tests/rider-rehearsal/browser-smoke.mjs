const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const Chromium = process.env.CHROMIUM_MODULE ? (await import(process.env.CHROMIUM_MODULE)).default : null;
import assert from 'node:assert/strict';
const origin=process.env.RIDER_PREVIEW_ORIGIN || 'http://127.0.0.1:8765';
const browser=await chromium.launch({...(Chromium?{executablePath:await Chromium.executablePath(),args:Chromium.args}:{}),headless:true});
for(const width of (process.env.RIDER_WIDTHS||'320,390,1440').split(',').map(Number)){
 const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block',reducedMotion:width===320?'reduce':'no-preference'});
 const page=await context.newPage(), external=[], errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const u=r.request().url(); if(u.startsWith(origin+'/'))return r.continue();external.push(u);return r.abort();});
 await page.goto(origin+'/tests/rider-rehearsal.html',{waitUntil:'networkidle'});
 const click=async name=>{await page.getByRole('button',{name,exact:true}).first().click();await page.waitForTimeout(250);};
 const message=()=>page.locator('#fixture-result').innerText();
 await click('Open demo account'); await page.waitForTimeout(650);
 // Skip or dismiss actual guide where visible; harness is separate and above the app.
 for(let i=0;i<2;i++){const skip=page.getByRole('button',{name:/^skip(?: tour)?$/i}).first();if(await skip.isVisible()){await skip.click({force:true});await page.waitForTimeout(350);}}
 // Fixture lifecycle rejects pending approval, wrong PIN and disabled writes.
 await click('Go online'); assert.match(await message(),/approval|required/i);
 await click('Approve demo rider');
 // Current real app UI should re-read profile and show approved offline state.
 const refresh=page.getByRole('button',{name:'Refresh status',exact:true}).first();
 if(await refresh.isVisible()) await refresh.click();
 await page.locator('main [data-rider-state="offline"]').waitFor({timeout:10000});
 assert.equal(await page.locator('main [data-map-state="placeholder"]').count(),1);
 const photo=page.locator('[data-home-photo] img');await photo.waitFor();
 await page.waitForFunction(()=>document.querySelector('[data-home-photo] img')?.naturalWidth>0);
 await click('Request shop'); await click('Approve demo shop');
 await page.locator('header details summary').click();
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
 await page.locator('#nav-feed').click();
 await page.locator('#accept-dispatch-btn-demo-order-01').click();
 await page.getByRole('button',{name:'Accept Order',exact:true}).click();
 const returnCue=page.locator('#active-delivery-return');
 const workspace=page.locator('[data-active-map-workspace]');
 await workspace.waitFor({timeout:10000});
 const dock=page.locator('#active-delivery-dock');
 await dock.waitFor();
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
 assert.equal(await sheet.getByRole('button',{name:'Arrived at shop',exact:true}).isVisible(),true);
 await page.screenshot({path:`/tmp/rider-active-sheet-${width}.png`});
 await sheet.getByRole('button',{name:'Hide delivery controls'}).click();
 await sheet.waitFor({state:'detached'});
 await dock.waitFor();
 // Tapping the actual map opens the same controls, without any status mutation.
 await workspace.getByLabel('Illustrative demo map').click({position:{x:Math.round(width/2),y:300}});
 await sheet.waitFor({timeout:5000});
 assert.equal(await sheet.getByRole('button',{name:'Arrived at shop',exact:true}).isVisible(),true);
 await sheet.getByRole('button',{name:'Hide delivery controls'}).click();
 await sheet.waitFor({state:'detached'});
 await page.getByRole('button',{name:'Back to Orders'}).click();
 const activeTab=page.locator('#orders-move-tab');
 await activeTab.waitFor({timeout:10000});
 assert.equal(await activeTab.locator('.active-order-pulse').count(),1);
 await page.screenshot({path:`/tmp/rider-active-tab-${width}.png`});
 await activeTab.click(); await dock.waitFor({timeout:5000});
 await page.getByRole('button',{name:'Back to Orders'}).click();
 await page.locator('#nav-dash').click(); await returnCue.waitFor();
 await page.locator('header details summary').click();

 await click('Start delivery'); assert.match(await message(),/Cannot skip/);
 await click('Confirm pickup'); assert.match(await message(),/picked_up/);
 await click('Start delivery'); assert.match(await message(),/delivering/);
 await page.getByRole('textbox',{name:'Demo PIN'}).fill('0000');await click('Complete');assert.match(await message(),/Incorrect demo PIN/);
 await page.getByRole('textbox',{name:'Demo PIN'}).fill('1234');await click('Disable demo writes');await click('Complete');assert.match(await message(),/not enabled/);
 await click('Enable demo writes');await click('Complete');assert.match(await message(),/delivered/);
 await page.waitForTimeout(1200);
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await returnCue.waitFor({state:'detached',timeout:10000});
 await page.waitForTimeout(500);
 await page.locator('header details summary').click(); const nav=page.locator('#nav-feed');if(await nav.isVisible()){await nav.click({timeout:5000});await page.locator('#orders-log-tab').click();await page.waitForTimeout(500);}
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
 await page.screenshot({path:`/tmp/rider-rehearsal-${width}.png`,fullPage:false});
 assert.deepEqual(external,[],JSON.stringify(external));assert.deepEqual(errors,[],JSON.stringify(errors));assert.equal(overflow,false);
 console.log(`${width}px: home photo, area preference, wider map/accuracy, offline active GPS fixture and delivery lifecycle passed, no external traffic or JS errors, overflow=${overflow}`);
 await context.close();
}
await browser.close();
