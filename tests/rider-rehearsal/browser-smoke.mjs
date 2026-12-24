const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const Chromium = process.env.CHROMIUM_MODULE ? (await import(process.env.CHROMIUM_MODULE)).default : null;
import assert from 'node:assert/strict';
const origin=process.env.RIDER_PREVIEW_ORIGIN || 'http://127.0.0.1:8765';
const browser=await chromium.launch({...(Chromium?{executablePath:await Chromium.executablePath(),args:Chromium.args}:{}),headless:true});
for(const width of [320,390,1440]){
 const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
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
 await click('Request shop'); await click('Approve demo shop');
 await page.locator('header details summary').click();
 // The actual availability button confirms the state via the real adapter and in-memory server.
 await page.locator('#dash-online-btn').click();
 await page.locator('main [data-rider-state="online"]').waitFor({timeout:10000});
 await page.locator('main [data-map-state="device-map"]').waitFor({timeout:10000});
 assert.equal(await page.locator('nav button[id^="nav-"]').count(),3);
 await page.screenshot({path:`/tmp/rider-home-online-${width}.png`,fullPage:false});
 // Connection loss is not the same as voluntarily going offline.
 await context.setOffline(true);
 await page.locator('main [data-rider-state="disconnected"]').waitFor({timeout:10000});
 assert.equal(await page.locator('#dash-online-btn').isDisabled(),true);
 assert.equal(await page.locator('main [data-map-state="placeholder"]').count(),1);
 await page.screenshot({path:`/tmp/rider-disconnected-${width}.png`,fullPage:false});
 await context.setOffline(false);
 await page.locator('main [data-rider-state="online"]').waitFor({timeout:10000});
 await page.locator('#nav-feed').click();
 await page.locator('#orders-log-tab').waitFor();
 await page.locator('#orders-log-tab').click();
 assert.equal(await page.locator('#nav-feed').getAttribute('aria-current'),'page');
 await page.locator('#orders-feed-tab').click();
 await page.locator('#nav-dash').click();
 await page.locator('#dash-online-btn').waitFor();
 await page.locator('#dash-online-btn').click();
 await page.locator('main [data-rider-state="offline"]').waitFor({timeout:10000});
 await page.waitForTimeout(500);
 assert.equal(await page.getByText('A new order is available in your area.',{exact:true}).isVisible(),false);
 await page.screenshot({path:`/tmp/rider-home-offline-${width}.png`,fullPage:false});
 await page.locator('#dash-online-btn').click();
 await page.locator('main [data-rider-state="online"]').waitFor({timeout:10000});
 await page.locator('header details summary').click();

 await click('Claim'); assert.match(await message(),/rider_assigned/);
 await click('Start delivery'); assert.match(await message(),/Cannot skip/);
 await click('Confirm pickup'); assert.match(await message(),/picked_up/);
 await click('Start delivery'); assert.match(await message(),/delivering/);
 await page.getByRole('textbox',{name:'Demo PIN'}).fill('0000');await click('Complete');assert.match(await message(),/Incorrect demo PIN/);
 await page.getByRole('textbox',{name:'Demo PIN'}).fill('1234');await click('Disable demo writes');await click('Complete');assert.match(await message(),/not enabled/);
 await click('Enable demo writes');await click('Complete');assert.match(await message(),/delivered/);
 await page.waitForTimeout(1200);
 await page.locator('header details summary').click(); const nav=page.locator('#nav-feed');if(await nav.isVisible()){await nav.click({timeout:5000});await page.locator('#orders-log-tab').click();await page.waitForTimeout(500);}
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
 await page.screenshot({path:`/tmp/rider-rehearsal-${width}.png`,fullPage:false});
 assert.deepEqual(external,[],JSON.stringify(external));assert.deepEqual(errors,[],JSON.stringify(errors));assert.equal(overflow,false);
 console.log(`${width}px: actual three-tab status, map/reconnect and fixture delivery lifecycle passed, no external traffic or JS errors, overflow=${overflow}`);
 await context.close();
}
await browser.close();
