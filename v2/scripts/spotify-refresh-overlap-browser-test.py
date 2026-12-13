"""Actual MusicProvider UI runtime with token and player endpoints mocked locally."""
import json, os, time
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

base='http://127.0.0.1:'+os.getenv('SPOTIFY_TEST_PORT','4207')
key='garasjegym:spotify-token:demo-admin'
initial={'access_token':'fixture-expired','refresh_token':'fixture-refresh','expires_at':1}
fresh={'access_token':'fixture-valid','expires_in':3600,'token_type':'Bearer'}

def trial(browser,scenario):
    ctx=browser.new_context(viewport={'width':390,'height':844},service_workers='block')
    snapshot={**initial,'expires_at':int(time.time()*1000)+300000} if scenario=='unauthorized' else initial
    ctx.add_init_script('localStorage.setItem('+json.dumps(key)+','+json.dumps(json.dumps(snapshot))+');')
    page=ctx.new_page()
    calls=[]; api=[]; failures=[]
    def reply(r,data,status=200):
        return r.fulfill(status=status,content_type='application/json',body=json.dumps(data),headers={
            'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, OPTIONS'})
    def route(r):
        u=urlparse(r.request.url)
        if r.request.url.startswith(base+'/'): return r.continue_()
        if u.hostname in ('accounts.spotify.com','api.spotify.com') and r.request.method=='OPTIONS': return reply(r,{})
        if u.hostname=='accounts.spotify.com' and u.path=='/api/token' and r.request.method=='POST':
            assert 'grant_type=refresh_token' in r.request.post_data
            calls.append(r)
            return
        if u.hostname=='api.spotify.com' and r.request.method=='GET':
            auth=r.request.headers.get('authorization')
            if scenario=='unauthorized' and auth=='Bearer fixture-expired':
                return reply(r,{'error':{'message':'Expired'}},401)
            api.append((u.path,auth))
            return reply(r,{'devices':[]} if u.path.endswith('/devices') else {'display_name':'Fixture'} if u.path=='/v1/me' else {'items':[]})
        if u.hostname not in ('accounts.spotify.com','api.spotify.com'): failures.append(u.hostname)
        return r.abort()
    ctx.route('**/*',route)
    page.goto(base+'/ui-audit.html?scenario=audit-frontdienst&screen=training',wait_until='domcontentloaded')
    def until(check):
        for _ in range(40):
            if check():return
            page.wait_for_timeout(100)
        raise AssertionError(f'{scenario} condition not reached; {len(calls)} refreshes, {len(api)} API reads')
    read=lambda:page.evaluate('k=>JSON.parse(localStorage.getItem(k))',key)
    until(lambda:len(calls)>0)
    page.evaluate("window.dispatchEvent(new Event('focus'))")
    page.wait_for_timeout(500)
    assert len(calls)==1, (scenario,'duplicate refresh',len(calls))
    if scenario =='disconnected':
        page.evaluate('k=>localStorage.removeItem(k)',key)
        reply(calls[0],fresh)
        page.wait_for_timeout(600)
        assert read() is None and not api
    elif scenario =='revoked':
        reply(calls[0],{'error':'invalid_grant'},400)
        until(lambda:read() is None)
        assert not api
    else:
        if scenario=='transient':
            reply(calls[0],{'error':'temporarily_unavailable'},503)
            page.wait_for_timeout(500)
            assert read()==initial and not api
            page.evaluate("window.dispatchEvent(new Event('focus'))")
            until(lambda:len(calls)==2)
        result={**fresh,**({'refresh_token':'fixture-rotated'} if scenario=='rotated' else {})}
        reply(calls[-1],result)
        until(lambda:(read() or {}).get('access_token')=='fixture-valid' and len(api)>0)
        assert read()['refresh_token']==result.get('refresh_token',initial['refresh_token'])
        assert all(token=='Bearer fixture-valid' for _,token in api),api
        page.wait_for_timeout(250)
        assert len(calls)==(2 if scenario=='transient' else 1)
    assert not failures, failures
    print('PASS',scenario,flush=True)
    ctx.close()

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ['FORM_CHROME'],args=['--no-sandbox','--disable-dev-shm-usage'])
    for mode in ['retained','rotated','transient','revoked','disconnected','unauthorized']:
        trial(browser,mode)
    browser.close()
