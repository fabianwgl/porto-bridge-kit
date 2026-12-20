import sys,json,asyncio,base64
from playwright.async_api import async_playwright
# shot.py out.png WxH time|'end' [full] ; several: out,WxH,time;...
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=__import__('os').environ['CHROME'],headless=True,args=['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist'])
        for job in sys.argv[1:]:
            out,wh,t,*o=job.split(','); w,h=map(int,wh.split('x'))
            c=await b.new_context(viewport={'width':w,'height':h},color_scheme='dark' if 'dark' in o else 'light'); pg=await c.new_page()
            logs=[]; pg.on('console',lambda m:logs.append(m.type+': '+m.text) if m.type in('error','warning') else None); pg.on('pageerror',lambda e:logs.append('PAGEERR '+str(e)))
            await pg.goto('http://127.0.0.1:8791/index.html'); await pg.wait_for_function('window.__kit',timeout=60000)
            if t!='end': await pg.evaluate(f'__kit.seek({t}<0?__kit.starts()[{t}*-1]+3:{t})')
            if 'apart' in o: await pg.evaluate('__kit.apart(1)')
            for x in o:
                if x.startswith('cam='): await pg.evaluate('c=>__kit.cam(c)',json.loads(x[4:].replace('|',',')))
            await pg.wait_for_timeout(400); await pg.screenshot(path=out,full_page='full' in o)
            print(out,'end',round(await pg.evaluate('__kit.end()'),1),'scrollW',await pg.evaluate('document.documentElement.scrollWidth'),logs[:5]); await c.close()
        await b.close()
asyncio.run(main())
