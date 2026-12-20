"""Clicks through the page. Needs CHROME and the site on 127.0.0.1:8791. Optional argument: folder for pictures of the guide"""
import asyncio,os,sys
from playwright.async_api import async_playwright
U='http://127.0.0.1:8791/index.html'; OUT=sys.argv[1] if len(sys.argv)>1 else None
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ['CHROME'],args=['--use-angle=metal','--ignore-gpu-blocklist'])
        async def page(w,h,**k):
            c=await b.new_context(viewport={'width':w,'height':h},**k); pg=await c.new_page(); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e))); await pg.goto(U); await pg.wait_for_function('window.__kit',timeout=60000); return pg
        st=lambda pg:pg.evaluate('__kit.state()')
        async def kit():
            pg=await page(1200,800); T=lambda s:pg.locator(s).inner_text()
            # Next from the finished model, without Play: step 1 runs and stops by itself
            await pg.click('#next'); assert (await st(pg))['playing']; assert (await T('#say b')).startswith('1.'); await pg.wait_for_function('!__kit.state().playing',timeout=20000); assert (await T('#say b')).startswith('1.')
            await pg.click('#next'); assert (await T('#say b')).startswith('2.'); await pg.click('#next'); assert (await T('#say b')).startswith('3.'); await pg.click('#prev'); assert (await T('#say b')).startswith('2.'),await T('#say b')
            await pg.click('#play'); assert await T('#play')=='Pause'; await pg.click('#play')
            await pg.click('#apart'); assert await T('#say b')=='Finished model'; await pg.click('#apart'); await pg.mouse.move(600,400); await pg.mouse.down(); await pg.mouse.move(700,420,steps=4); await pg.mouse.up(); assert await pg.is_visible('#reset'); await pg.click('#reset')
            await pg.locator('.p[data-k="T2#1"] .f').dispatch_event('click'); assert (await T('#pick')).startswith('T2, tower core')
            async with pg.expect_download() as d: await pg.click('[data-save=svg0]')
            print('kit tab ok',(await d.value).suggested_filename,pg.errs); assert not pg.errs
        async def guide():
            pg=await page(1280,800); T=lambda s:pg.locator(s).inner_text(); await pg.click('#tabGuide'); s=await st(pg); n=s['n']; assert s['gi']==0 and await T('#gnext')=='Start'
            # Next alone: runs the move, stops, and stays there
            await pg.click('#gnext'); s=await st(pg); assert s['gi']==1 and s['grun'] and not s['gplay']; await pg.wait_for_function('!__kit.state().grun',timeout=9000); await pg.wait_for_timeout(900); assert (await st(pg))['gi']==1
            for _ in range(5): await pg.click('#gnext')
            assert (await st(pg))['gi']==6; await pg.click('#gback'); s=await st(pg); assert s['gi']==5 and not s['grun']; await pg.click('#gagain'); assert (await st(pg))['grun']
            await pg.click('#gplay'); await pg.wait_for_function('__kit.state().gi>=7',timeout=15000); assert await T('#gplay')=='Pause'; await pg.click('#gplay'); s=await st(pg); await pg.wait_for_timeout(3000); assert (await st(pg))['gi']==s['gi']
            await pg.locator('#gl button').nth(40).click(); assert (await st(pg))['gi']==41; assert await pg.locator('#gl [aria-current]').count()==1
            await pg.evaluate("()=>{const i=document.querySelector('#t');i.value=2.8;i.dispatchEvent(new Event('input',{bubbles:true}))}"); await pg.wait_for_timeout(1500); assert (await st(pg))['gi']==41
            await pg.reload(); await pg.wait_for_function('window.__kit',timeout=60000); await pg.click('#tabGuide'); assert (await st(pg))['gi']==41
            # every move draws, names its part and keeps the moving part in view
            seen=set()
            for i in range(1,n+1): t=await pg.evaluate('i=>__kit.guide(i,1)',i); assert t==await T('#gtitle'); seen.add(t)
            assert await pg.is_disabled('#gnext'); await pg.click('#tabKit'); assert await T('#say b')=='Finished model' and await pg.is_visible('#boards') and not await pg.is_visible('#gp')
            print('guide tab ok, moves',n,pg.errs); assert not pg.errs
        async def narrow(w):
            pg=await page(w,740); a=await pg.evaluate('document.documentElement.scrollWidth'); await pg.click('#tabGuide'); await pg.click('#gnext'); c=await pg.evaluate('document.documentElement.scrollWidth'); print('width',w,a,c); assert a<=w and c<=w
            assert await pg.evaluate("()=>{const r=document.querySelector('#gnext').getBoundingClientRect();return r.bottom<=innerHeight+1&&r.top>0}"),'Next is off screen'
        async def pics():
            if not OUT: return
            pg=await page(1280,800); await pg.evaluate("__kit.tab('guide')")
            for i,x in ((0,1),(4,.3),(9,.62),(18,.6),(19,.65),(23,.55),(28,.6),(36,.7),(41,.6),(47,.7),(55,.7),(59,.62),(69,.6),(81,.75),(90,.6),(113,1)):
                await pg.evaluate('([i,x])=>__kit.guide(i,x)',[i,x]); await pg.screenshot(path=f'{OUT}/m{i:03d}.png')
            m=await page(390,844); await m.evaluate("__kit.tab('guide')"); await m.evaluate('__kit.guide(9,.62)'); await m.screenshot(path=f'{OUT}/mob.png'); await pg.evaluate('__kit.guide(41,1)'); await pg.locator('#guidePage').screenshot(path=f'{OUT}/list.png')
        sem=asyncio.Semaphore(2) # more 3D pages at once starve each other
        async def lim(c):
            async with sem: return await c
        r=await asyncio.gather(*map(lim,(guide(),kit(),narrow(360),narrow(700),pics())),return_exceptions=True); await b.close(); e=[x for x in r if isinstance(x,BaseException)]; [print('FAIL',type(x).__name__,str(x)[:600],x.__traceback__.tb_next and x.__traceback__.tb_next.tb_lineno) for x in e]; sys.exit(bool(e))
asyncio.run(main())
