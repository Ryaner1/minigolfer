const { chromium } = require('playwright-core');
const { execSync } = require('node:child_process');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({executablePath:execSync('which google-chrome').toString().trim(),args:['--no-sandbox']});
  const address = 'http://127.0.0.1:8080';
  const desktop = await browser.newPage({viewport:{width:1440,height:940}});
  await desktop.goto(address);
  const theme = page => page.evaluate(() => {
    const properties = {
      '.hero h1':['fontFamily','fontWeight','textTransform','color'],
      '.hero h1 em':['fontFamily','fontStyle','color'],
      '.hero-actions .primary':['backgroundColor','color','borderRadius'],
      '.collection':['backgroundColor'],
      '.course-card':['backgroundColor','borderColor'],
      '.cover-link h3':['fontFamily','textTransform','color'],
      '.card-price':['fontFamily','color'],
      '.compare-head h2 em':['color','fontFamily'],
      '.compare-sizes input:checked + span':['backgroundColor','color'],
      '.contact':['backgroundImage','backgroundColor'],
      'footer':['backgroundColor'],
    };
    return Object.fromEntries(Object.entries(properties).map(([selector,keys])=>{
      const css=getComputedStyle(document.querySelector(selector));
      return [selector,keys.map(key=>css[key])];
    }));
  });
  const expected = await theme(desktop);
  for(const [width,height] of [[320,568],[390,844],[430,932],[720,900],[844,390]]) {
    const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce'});
    await page.goto(address,{waitUntil:'load'});
    await page.evaluate(()=>document.fonts.ready);
    if (width === 390) {
      const screenshot = await page.screenshot({type:'jpeg',quality:74});
      console.log('PHONE_PREVIEW_BEGIN');
      for (const chunk of screenshot.toString('base64').match(/.{1,1800}/g)) console.log(chunk);
      console.log('PHONE_PREVIEW_END');
    }
    assert.deepEqual(await theme(page),expected);
    const hero = await page.locator('.hero').boundingBox();
    const courses = await page.locator('#courses').boundingBox();
    assert.ok(Math.abs(hero.height-height) <= 1, 'Hero must fill the viewport at '+width);
    assert.ok(Math.abs(courses.y-height) <= 1, 'Comparison must begin on the next screen at '+width);
    assert.ok(courses.height >= 0.9*height-1, 'Comparison section too short at '+width);
    const button = page.locator('.hero-actions .primary');
    const buttonBox = await button.boundingBox();
    assert.ok(buttonBox.y+buttonBox.height <= height, 'Course link outside first screen at '+width);
    await button.click();
    assert.equal(new URL(page.url()).hash,'#courses');
    const top = await page.locator('#courses').evaluate(e=>e.getBoundingClientRect().top);
    assert.ok(Math.abs(top) <= 1, 'Course link must land at the comparison at '+width);
    await page.locator('.cover-link img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));
    console.log('HEIGHTS '+width+'x'+height+' hero='+hero.height+' courses='+courses.height);
    if (width === 390) {
      const screenshot = await page.screenshot({type:'jpeg',quality:74});
      console.log('COURSES_PREVIEW_BEGIN');
      for (const chunk of screenshot.toString('base64').match(/.{1,1800}/g)) console.log(chunk);
      console.log('COURSES_PREVIEW_END');
    }
    const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
    assert.ok(await fits(),'Home overflow '+width);
    assert.match(await page.locator('.hero-image').evaluate(i=>i.currentSrc),/summer-evening-/);
    const cards=await page.locator('.course-card').evaluateAll(cards=>cards.map(c=>c.getBoundingClientRect().top));
    assert.equal(cards[0],cards[1],'Side by side at '+width);
    assert.ok(await page.locator('.hero-actions .primary').evaluate(e=>e.getBoundingClientRect().height>=44));
    await page.locator('.compare-sizes input[value="12"]').check();
    await page.locator('.details-link[data-course="wood-park"]').click();
    assert.ok(await fits(),'Details overflow '+width);
    await page.locator('#wood-park .choose-set').click();
    assert.equal(await page.locator('#courseSelect').inputValue(),'Wood Park — 12 holes');
    await page.goto(address+'/Completed-work.html');
    assert.ok(await fits(),'Gallery overflow '+width);
    await page.locator('.project-index summary').click();
    await page.locator('.project-index a[href="#project-3"]').click();
    assert.equal(new URL(page.url()).hash,'#project-3');
    console.log('PASS '+width+'x'+height+' — desktop theme, sunset image, fit, comparison, quote and gallery');
    await page.close();
  }
  await browser.close();
})().catch(err=>{console.error(err); process.exit(1);});
