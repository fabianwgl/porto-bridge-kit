import asyncio,os,subprocess,sys
from playwright.async_api import async_playwright
out,W,H,FPS,SP=sys.argv[1],1280,720,30,2.0
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ['CHROME'],args=['--use-angle=metal','--ignore-gpu-blocklist'])
        pg=await b.new_page(viewport={'width':W,'height':H},device_scale_factor=1)
        await pg.add_init_script('window.__capture=true'); await pg.goto('http://127.0.0.1:8791/index.html'); await pg.wait_for_function('window.__kit',timeout=60000)
        await pg.add_style_tag(content='#bar{visibility:hidden;height:0;padding:0}#stage{height:100vh!important;min-height:0}#say b{font-size:30px!important}#say span{font-size:19px}#panel{bottom:8px}'); await pg.evaluate('document.fonts.ready.then(()=>__kit.size())')
        end=await pg.evaluate('__kit.end()'); n=int(end/SP*FPS)
        ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate',str(FPS),'-c:v','mjpeg','-i','-','-f','lavfi','-i','anullsrc=r=44100:cl=stereo','-shortest','-c:v','libx264','-pix_fmt','yuv420p','-crf','20','-preset','medium','-c:a','aac','-b:a','64k','-movflags','+faststart',out],stdin=subprocess.PIPE)
        for i in range(n+FPS*2):
            await pg.evaluate(f'__kit.seek({min(end,i*SP/FPS)})'); f=await pg.screenshot(type='jpeg',quality=93); ff.stdin.write(f)
        ff.stdin.close(); ff.wait(); await b.close(); print('frames',i+1)
asyncio.run(main())
