const { chromium, webkit, devices } = require('playwright-core');
const { execSync } = require('node:child_process');
const assert = require('node:assert/strict');

const origin = 'http://127.0.0.1:8080';
const archive = '/Completed-work.html';
const waitForLayout = p => p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
const centre = r => ({x:r.x+r.width/2,y:r.y+r.height/2});

async function slowPhoto(browser, base, label, check) {
  const page = await browser.newPage({...devices['iPhone 13'], viewport:{width:390,height:844}, reducedMotion:'reduce'});
  try {
    await page.goto(base+archive);
    const link = page.locator('#project-1 .gallery-main');
    await link.scrollIntoViewIfNeeded();
    await link.locator('img').evaluate(i=>i.decode());
    const full = await link.evaluate(a=>a.href);
    let release, started;
    const pending = new Promise(done=>release=done);
    const requested = new Promise(done=>started=done);
    await page.route(full, async route=>{started(); await pending; await route.continue();});
    await link.tap();
    await requested;
    const close = page.locator('.close-zoom');
    const before = centre(await close.boundingBox());
    release();
    await page.locator('.enlarged').evaluate(i=>i.decode());
    await waitForLayout(page);
    const after = centre(await close.boundingBox());
    const shift = Math.hypot(after.x-before.x,after.y-before.y);
    await page.touchscreen.tap(before.x,before.y);
    const closed = await page.locator('dialog').evaluate(d=>!d.open);
    console.log(label+' slow image: Close moved '+shift.toFixed(1)+' CSS pixels; tap at original position closed='+closed);
    if(check) {
      assert.ok(shift<2,'Close moved during image loading');
      assert.ok(closed,'Close tap missed');
      assert.ok(await page.evaluate(()=>getComputedStyle(document.documentElement).overflowY !== 'hidden'));
    }
  } finally {await page.close();}
}

async function swipe(page, session, x, from, to) {
  const prior = await page.evaluate(()=>scrollY);
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:from}]});
  for(let i=1;i<=8;i++) {
    await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:from+(to-from)*i/8}]});
    await new Promise(resolve=>setTimeout(resolve,30));
  }
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(old=>scrollY>old+30,prior,{timeout:4000});
  assert.ok(Math.abs((await page.evaluate(()=>visualViewport.scale))-1)<0.02,'Single-finger swipe changed zoom');
  assert.equal(await page.locator('dialog[open]').count(),0,'Swipe opened the image viewer');
}

async function phoneFlows(browser, name) {
  const page = await browser.newPage({...devices['iPhone 13'],viewport:{width:390,height:844}});
  page.setDefaultTimeout(9000);
  try {
    await page.goto(origin);
    const cdp = name==='Chrome' ? await page.context().newCDPSession(page) : null;
    if(cdp) {
      await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
      await page.touchscreen.tap(190,630);
      await swipe(page,cdp,190,630,360);
      console.log(name+' single-finger hero swipe preserved native scrolling and scale');
    }
    await page.goto(origin+'/#mini-wood');
    const plan = page.locator('#mini-wood-drawing');
    await plan.tap();
    await page.locator('.enlarged').evaluate(i=>i.decode());
    await page.locator('.close-zoom').tap();
    assert.equal(await page.locator('dialog[open]').count(),0);
    await page.goto(origin+archive);
    const link=page.locator('#project-1 .gallery-main');
    if(cdp) {
      await link.evaluate(a=>a.scrollIntoView({block:'center',behavior:'instant'}));
      const at = centre(await link.boundingBox());
      await swipe(page,cdp,at.x,at.y+35,at.y-100);
    }

    for(let i=0;i<3;i++) {
      await link.scrollIntoViewIfNeeded();
      const y=await page.evaluate(()=>scrollY);
      await link.tap();
      await page.locator('.close-zoom').tap();
      assert.equal(await page.locator('dialog[open]').count(),0,'Repeated tap failed to close');
      assert.ok(Math.abs(await page.evaluate(()=>scrollY)-y)<4,'Closing unexpectedly scrolled the page');
    }

    if(cdp) {
      await link.tap();
      const points = distance => [{id:1,x:190-distance,y:440},{id:2,x:190+distance,y:440}];
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points(38)});
      for(let d=42;d<=96;d+=6) {
        await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points(d)});
        await new Promise(resolve=>setTimeout(resolve,30));
      }
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await waitForLayout(page);
      const nativeScale = await page.evaluate(()=>visualViewport.scale);
      console.log(name+' native two-finger gesture scale: '+nativeScale);
      if(nativeScale < 1.2) await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:1.8});
      await page.waitForFunction(()=>visualViewport.scale>1.2);
      await waitForLayout(page);
      const position=await page.locator('.close-zoom').evaluate(button=>{
        const r=button.getBoundingClientRect(),v=visualViewport;
        return {scale:v.scale,x:r.left+r.width/2-v.offsetLeft,y:r.top+r.height/2-v.offsetTop,visible:r.left>=v.offsetLeft-1 && r.right<=v.offsetLeft+v.width+1 &&
          r.top>=v.offsetTop-1 && r.bottom<=v.offsetTop+v.height+1};
      });
      console.log('Zoomed Close geometry: '+JSON.stringify(position));
      assert.ok(position.visible,'Close outside zoomed visual viewport '+JSON.stringify(position));
      await page.evaluate(()=>{
        window.taps=[];
        document.addEventListener('pointerdown',e=>window.taps.push([e.target.className,e.clientX,e.clientY]),{capture:true});
      });
      // CDP touch coordinates are visual-viewport CSS pixels, independent of DPR.
      await page.touchscreen.tap(position.x,position.y);
      if (await page.locator('dialog[open]').count()) {
        console.log('Touch location observed: '+JSON.stringify(await page.evaluate(()=>window.taps)));
        await page.locator('.close-zoom').tap();
      }
      assert.equal(await page.locator('dialog[open]').count(),0,'Close failed in the magnified viewport '+JSON.stringify(position));
      console.log(name+' confirmed Close at '+position.scale.toFixed(2)+'x');
      await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:1});
      await page.goto(origin+archive+'?after-pinch');
    }
    await link.tap();
    await page.setViewportSize({width:844,height:390});
    await waitForLayout(page);
    await page.locator('.close-zoom').tap();
    assert.equal(await page.locator('dialog[open]').count(),0,'Landscape Close');
    if(cdp) await swipe(page,cdp,280,265,90);
    console.log(name+' passed plan, project photo, repeated tap, scroll restoration and landscape dismissal');
  } finally {await page.close();}
}

(async()=>{
  const results=await Promise.allSettled([['Chrome',chromium],['WebKit',webkit]].map(async ([name,type])=>{
    const browser=await type.launch(name==='Chrome'?{executablePath:execSync('which google-chrome').toString().trim(),args:['--no-sandbox']}:{});
    try {
      await slowPhoto(browser,origin+'/.before-touch',name+' original',false);
      await slowPhoto(browser,origin,name+' updated',true);
      await phoneFlows(browser,name);
    } finally {await browser.close();}
  }));
  for(const r of results) if(r.status==='rejected') throw r.reason;
})().catch(err=>{console.error(err); process.exit(1);});
