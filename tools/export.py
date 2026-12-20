"""Runs the page's own exporters and unpacks the result into export/"""
import asyncio,base64,os,zipfile,io,shutil
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ['CHROME'],args=['--use-angle=metal','--ignore-gpu-blocklist']); pg=await b.new_page(); await pg.goto('http://127.0.0.1:8791/index.html'); await pg.wait_for_function('window.__kit',timeout=60000)
        n,d=await pg.evaluate("""async()=>{const[n,b]=await __kit.make.all();const u=new Uint8Array(await b.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return[n,btoa(s)]}""")
        raw=base64.b64decode(d); shutil.rmtree('export',ignore_errors=True); os.makedirs('export'); open('export/'+n,'wb').write(raw); z=zipfile.ZipFile(io.BytesIO(raw)); assert z.testzip() is None; z.extractall('export')
        for i in z.infolist(): print(i.filename,i.file_size)
        await b.close()
asyncio.run(main())
