import { test, expect } from '@playwright/test';

const cases=[
  {name:'RU',path:'/for-doctors/events/',lang:'ru'},
  {name:'EN',path:'/en/for-doctors/events/',lang:'en'}
];
const views=[
  {name:'desktop',viewport:{width:1440,height:900},isMobile:false},
  {name:'mobile',viewport:{width:390,height:844},isMobile:true}
];

for(const site of cases)for(const view of views)for(const theme of ['light','dark']){
  test(site.name+' / '+view.name+' / '+theme,async({browser})=>{
    const context=await browser.newContext({viewport:view.viewport,isMobile:view.isMobile,hasTouch:view.isMobile});
    await context.addInitScript(selected=>localStorage.setItem('site_theme_v1',selected),theme);
    const page=await context.newPage(),errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    const response=await page.goto(site.path,{waitUntil:'domcontentloaded'});
    expect(response.status()).toBe(200);
    await page.waitForFunction(() => !!document.querySelector('#events-grid .favorite-btn[data-favorite]'));
    await expect(page.locator('#stat-events')).toHaveText(/^\d+$/);
    await expect(page.locator('#events-grid .event-card').first()).toBeVisible();
    const count=Number(await page.locator('#stat-events').textContent());
    expect(count).toBeGreaterThan(50);
    expect(await page.locator('#events-grid .event-card').count()).toBe(count);
    expect(await page.locator('html').getAttribute('lang')).toBe(site.lang);
    await expect(page.locator('.site-theme-toggle')).toHaveAttribute('aria-pressed',theme==='dark'?'true':'false');

    await page.locator('#event-search').fill('APAO 2030');
    await expect(page.locator('#events-grid .event-card')).toHaveCount(1);
    await expect(page.locator('#events-grid .event-card h3')).toContainText('APAO');
    await page.locator('#clear-filters').click();
    await expect(page.locator('#events-grid .event-card')).toHaveCount(count);

    await page.locator('#events-grid .favorite-btn').first().click();
    await expect(page.locator('#stat-favorites')).toHaveText('1');
    await page.locator('#toggle-favorites').check();
    await expect(page.locator('#events-grid .event-card')).toHaveCount(1);
    await page.locator('#toggle-favorites').uncheck();
    await expect(page.locator('#events-grid .event-card')).toHaveCount(count);

    await page.locator('[data-view="deadlines"]').first().click();
    await expect(page.locator('#deadlines-list')).not.toBeEmpty();
    await page.locator('[data-view="calendar"]').first().click();
    await expect(page.locator('#calendar-grid .calendar-cell')).toHaveCount(42);
    await page.locator('[data-view="globe"]').first().click();
    await expect(page.locator('#geo-grid .geo-card').first()).toBeAttached();
    await page.locator('[data-view="events"]').first().click();

    await page.locator('#events-grid [data-add-event]').first().click();
    await expect(page.locator('#calendar-options-dialog')).toHaveAttribute('open','');
    await page.locator('#calendar-options-close').click();

    const size=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:document.documentElement.clientWidth}));
    expect(size.scroll).toBeLessThanOrEqual(size.width+2);
    expect(errors).toEqual([]);
    await page.screenshot({path:'test-results/'+site.name+'-'+view.name+'-'+theme+'.png',fullPage:false});
    await context.close();
  });
}
