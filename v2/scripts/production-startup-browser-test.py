"""Unauthenticated, read-only boot smoke for the actual production entry, not demo mode."""
import os
from playwright.sync_api import sync_playwright,expect
url=os.environ.get('GG_BOOT_URL','http://127.0.0.1:4186/Garasjegym/')
with sync_playwright() as pw:
 browser=pw.chromium.launch()
 for w,h in [(390,844),(800,1280)]:
  ctx=browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=w<600)
  page=ctx.new_page()
  errors=[]; assets=[]; console=[]; failed=[]; scripts=[]
  page.on('console',lambda m:console.append((m.type,m.text[:500])) if m.type in ['error','warning'] else None)
  page.on('requestfailed',lambda r:failed.append((r.resource_type,r.url.split('?')[0],r.failure)))
  page.on('response',lambda r:scripts.append((r.status,r.url.split('?')[0],r.headers.get('content-type',''))) if r.request.resource_type=='script' else None)
  page.on('pageerror',lambda e:errors.append(str(e)[:300]))
  page.on('response',lambda r:assets.append((r.status,r.url.split('?')[0])) if r.status>=400 and '/Garasjegym/assets/' in r.url else None)
  page.goto(url,wait_until='domcontentloaded',timeout=45000)
  try:
   expect(page.locator('#gg-startup')).to_have_count(0,timeout=20000)
   expect(page.locator('#root')).not_to_have_attribute('inert','',timeout=5000)
   assert page.locator('#root').inner_text().strip(), 'Empty application root'
   assert not errors,errors
   assert not assets,assets
  except Exception:
   print('STARTUP DIAGNOSTICS',w,h,'errors',errors,'assets',assets,'root length',len(page.locator('#root').inner_text()),'console',console[:15],'failed',failed[:15],'scripts',scripts[:20],'html scripts',page.locator('script[src]').evaluate_all('(els)=>els.map(e=>({src:e.src,type:e.type}))'),flush=True)
   raise
  print('PASS real application startup',w,h,flush=True)
  ctx.close()
 if '127.0.0.1' in url:
  ctx=browser.new_context(service_workers='block')
  page=ctx.new_page()
  page.route('**/*',lambda r:r.abort() if r.request.resource_type=='script' else r.continue_())
  page.goto(url,wait_until='domcontentloaded')
  expect(page.get_by_role('button',name='Reparer app-mellomlager')).to_be_visible(timeout=16000)
  print('PASS startup recovery survives failed module download',flush=True)
  ctx.close()
 browser.close()
