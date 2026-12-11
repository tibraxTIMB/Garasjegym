"""One device, shared Chipper targets; save only the signed-in member's work."""
from playwright.sync_api import expect,sync_playwright
BASE='http://127.0.0.1:4173'
DRAFT='garasjegym.workout-draft.v1.demo-member'
WRITE='gg.audit.frontdienst.writes'
with sync_playwright() as pw:
 b=pw.chromium.launch()
 for w,h,finish in [(390,844,'complete'),(844,390,'partial'),(800,1280,'cap')]:
  complete=finish=='complete'
  c=b.new_context(viewport={'width':w,'height':h},has_touch=True)
  c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE+'/') else r.abort())
  p=c.new_page(); errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.clock.install()
  try:
   p.goto(BASE+'/ui-audit.html?scenario=audit-frontdienst&screen=training&launch=split')
   stage=p.locator('.gg-live-timer')
   p.get_by_role('button',name='Tilpass økta før start',exact=True).click(timeout=15000)
   review=p.get_by_role('region',name='Gjennomgang før start')
   split=review.get_by_role('button',name='Tren med partnar · Del arbeidet fritt',exact=True)
   split.click()
   progress=stage.get_by_role('region',name='Chipper-framdrift')
   expect(progress).to_contain_text('80 reps')
   p.wait_for_function("k=>JSON.parse(localStorage.getItem(k)||'{}').source?.personal_free_split_level==='rx'",arg=DRAFT)
   stage.get_by_role('button',name='Tilpass økta før start',exact=True).click()
   review.get_by_role('button',name='Opne treningstimer',exact=True).click()
   expect(progress).to_have_count(0)
   stage.get_by_role('button',name='Tilpass økta før start',exact=True).click()
   split.click()
   stage.get_by_role('button',name='Start no',exact=True).click()
   p.clock.fast_forward(15000)
   progress.get_by_role('button',name='FERDIG · NESTE ØVING',exact=True).click()
   expect(progress).to_contain_text('1/2 ferdige')
   expect(progress).to_contain_text('2000 m')
   stage.get_by_role('button',name='Pause',exact=True).click()
   p.wait_for_function("k=>{const d=JSON.parse(localStorage.getItem(k)||'{}');return d.timerSnapshot?.running===false&&d.timerSnapshot?.chipper_confirmed_count===1}",arg=DRAFT)
   p.reload()
   expect(progress).to_contain_text('1/2 ferdige')
   stage.get_by_role('button',name='Hald fram',exact=True).click()
   p.clock.fast_forward(3000)
   if complete:
    progress.get_by_role('button',name='FERDIG · FULLFØR CHIPPER',exact=True).click()
   elif finish=='cap':
    p.clock.fast_forward(1210000)
    stage.get_by_role('button',name='Før resultat',exact=True).click()
   else:
    stage.get_by_role('button',name='Fullfør Chipper',exact=True).click()
    p.get_by_role('dialog',name='Stadfest avslutning').get_by_role('button',name='Avslutt delvis',exact=True).click()
   result=p.locator('.gg-acta-result')
   expect(result.get_by_text('registrer berre det du sjølv gjorde.',exact=False)).to_be_visible()
   own_row=result.get_by_role('textbox',name='Row resultat',exact=True)
   expect(own_row).to_have_value('')
   if complete: own_row.fill('570')
   result.get_by_role('button',name='Lagre økt',exact=True).click()
   p.wait_for_function("k=>JSON.parse(localStorage.getItem(k)||'[]').length===1",arg=WRITE)
   [row]=p.evaluate('k=>JSON.parse(localStorage.getItem(k))',WRITE); payload=row['payload']; data=payload['result_data']
   assert payload['member_id']=='demo-member' and payload['source_wod_id']=='audit-free-split',payload
   assert data['personal_partner']['mode']=='Free Split' and data['participation_verified']=='partner' and not data.get('samspel'),data
   assert data['free_split']=={'completed':complete,'confirmed_goals':2 if complete else 1,'total_goals':2,'level':'rx'},data
   assert data['timer_phase']=={'complete':'FULLFØRT','partial':'AVBROTEN','cap':'TIDSGRENSE'}[finish],data
   assert data['completed'] is complete and data['session_adapted'] is True and data['ghost_signature'] is None,data
   assert [x['row_value'] for x in payload['exercises']]==[None,570 if complete else None],payload['exercises']
   assert all(s['reps'] is None for x in payload['exercises'] for s in x['sets']),payload['exercises']
   assert not errors,errors
   print(f'{w}×{h}: shared Chipper, reload and one own save ({finish})')
  except Exception:
   print('DIAGNOSTICS:',p.locator('body').inner_text()[-4200:],errors,flush=True); raise
  finally:
   c.close()
 b.close()
