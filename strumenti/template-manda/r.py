import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await b.new_page(viewport={"width":1080,"height":1920})
    for name,h,y,v in [("manda_9x16_basso",1920,1180,"a"),("manda_9x16_alto",1920,220,"a"),("manda_4x5",1350,930,"a"),("tagga_9x16_basso",1920,1180,"b")]:
      await pg.set_viewport_size({"width":1080,"height":h})
      await pg.goto(f"file:///home/claude/template/t.html?h={h}&y={y}&v={v}"); await pg.wait_for_timeout(1500)
      await pg.screenshot(path=f"/home/claude/template/{name}.png", omit_background=True, clip={"x":0,"y":0,"width":1080,"height":h})
    await b.close()
asyncio.run(main())
