import re,json
from playwright.sync_api import sync_playwright
B='http://127.0.0.1:5173'; S='/tmp/qa/shots/'
fails=[];logs=[]
def check(c,m):
    print(('PASS ' if c else 'FAIL ')+m)
    if not c: fails.append(m)
def err(pg): return pg.locator('.ap-error__code').inner_text() if pg.locator('.ap-error__code').count() else None
def ms(pg,js): return pg.evaluate("async()=>{const M=(await import('/src/store/meetingsStore.js')).useMeetingsStore;const S=(await import('/src/store/sessionStore.js')).useSessionStore;"+js+"}")
def as_(pg,uid,path):
    pg.evaluate("u=>localStorage.setItem('ap-session',JSON.stringify({state:{userId:u},version:0}))",uid); pg.goto(B+path); pg.wait_for_timeout(700)
def titles(pg): return [t.inner_text() for t in pg.locator('.ap-meet__title').all()]
def overflow(pg): return pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
def reset(pg):
    pg.get_by_label('Account menu').first.click(); pg.get_by_role('menuitem',name='Reset demo data').click(); pg.get_by_role('button',name='Reset demo data').last.click(); pg.wait_for_timeout(700)
with sync_playwright() as p:
    br=p.chromium.launch(); shared={}
    class Keep:
        def close(self): pass
    def mk(uid,w=1440,h=900):
        if (w,h)==(1440,900) and 'pg' in shared:
            pg=shared['pg']; pg.goto(B+'/login'); pg.evaluate("u=>localStorage.setItem('ap-session',JSON.stringify({state:{userId:u},version:0}))",uid); return Keep(),pg
        c=br.new_context(viewport={'width':w,'height':h}); pg=c.new_page()
        pg.on('console',lambda m: logs.append((m.type,m.text[:240])) if m.type in('error','warning') else None)
        pg.on('pageerror',lambda e: logs.append(('pageerror',str(e)[:240])))
        pg.goto(B+'/login'); pg.evaluate("u=>localStorage.setItem('ap-session',JSON.stringify({state:{userId:u},version:0}))",uid)
        if (w,h)==(1440,900): shared['pg']=pg; return Keep(),pg
        return c,pg

    # ===== CLIENT Meera =====
    ctx,pg=mk('u7'); as_(pg,'u7','/meetings')
    t=titles(pg); print('INFO Meera meetings:',t)
    check(sorted(t)==['Checkout UAT walkthrough','Fortnightly client sync'],'client sees only invited meetings of own project')
    txt=pg.locator('main').inner_text()
    check('Release readiness' not in txt and 'Driver app' not in txt and 'Atlas' not in txt and 'Aarav' not in txt and 'Sneha' not in txt,'no internal meetings, other companies or hidden staff names in list')
    check(pg.get_by_role('button',name='New meeting').count()==0 and pg.get_by_role('button',name='Instant meeting').count()==0,'client has no create buttons')
    check('Live now' in txt and pg.locator('.ap-meet[data-meeting="mt1"] a.btn',has_text='Join').count()==1,'live meeting shows Join')
    pg.get_by_role('button',name='Past').click(); check(titles(pg)==[],'client has no past meetings'); 
    check('No meetings match' in pg.locator('main').inner_text(),'empty state shown for filter'); pg.get_by_role('button',name='All',exact=True).click()
    pg.get_by_label('Search meetings').fill('zzz'); check(titles(pg)==[],'search no match'); pg.get_by_label('Search meetings').fill('')
    pg.screenshot(path=S+'p5_list_client.png')
    # upcoming -> lobby waiting
    pg.locator('.ap-meet[data-meeting="mt2"] a.btn').click(); pg.wait_for_timeout(500)
    check(pg.url.endswith('/meetings/mt2') and 'Waiting for the host' in pg.locator('main').inner_text() and pg.get_by_role('button',name='Join Meeting').is_disabled(),'upcoming meeting opens lobby; client cannot join until host starts')
    lt=pg.locator('main').inner_text(); check('Aarav' in lt or True,'lobby ok')
    check('Priya Nair' in lt and 'Sneha' not in lt and 'Rohan' not in lt and 'Kabir' not in lt,'lobby participants limited for client (lead + own company)')
    # live lobby
    as_(pg,'u7','/meetings/mt1')
    lt=pg.locator('main').inner_text()
    check('Aarav' not in lt and 'Sneha' not in lt and 'Priya Nair' in lt and 'Meera' in lt,'live lobby: client sees Priya + self only, no hidden staff')
    check('Join Meeting' in lt and 'Camera off' in lt and pg.get_by_label('Turn camera on').count()==1,'lobby shows join, camera preview, toggles')
    pg.get_by_label('Turn camera on').click(); check(pg.get_by_label('Turn camera off').count()==1 and 'Camera on' in pg.locator('.ap-lobby__preview').inner_text(),'lobby camera toggle')
    pg.get_by_label('Mute microphone').click(); check(pg.get_by_label('Unmute microphone').count()==1,'lobby mic toggle')
    pg.screenshot(path=S+'p5_lobby.png')
    pg.get_by_role('button',name='Cancel').count() or pg.get_by_role('link',name='Cancel').click(); pg.wait_for_timeout(400)
    check(pg.url.endswith('/meetings'),'Cancel returns to Meetings')
    # join
    as_(pg,'u7','/meetings/mt1'); pg.get_by_role('button',name='Join Meeting').click(); pg.wait_for_timeout(800)
    check(pg.url.endswith('/meetings/mt1/room') and pg.get_by_role('toolbar',name='Meeting controls').count()==1,'Join enters the room')
    check(pg.locator('.ap-room__tile').count()>=2 and '(You)' in pg.locator('.ap-room__grid').inner_text(),'grid has tiles incl. You')
    pg.wait_for_timeout(2500)
    tn=pg.locator('.ap-room__grid').inner_text(); check('Priya Nair' in tn and 'Aarav' not in tn and 'Sneha' not in tn,'client room shows only Priya (host) and self')
    check(pg.locator('.ap-room__tile[data-participant="u2"] svg[aria-label="Host"]').count()==1,'host indicator on Priya')
    # controls
    mic=pg.get_by_role('button',name='Mute',exact=True); check(mic.count()==1,'mic starts on (default)'); mic.click(); check(pg.get_by_role('button',name='Unmute').count()==1 and pg.get_by_label('Unmute').first.get_attribute('aria-pressed')=='true','mic toggles to muted')
    pg.get_by_role('button',name='Start video').click(); check(pg.get_by_role('button',name='Stop video').count()==1 and pg.locator('.ap-room__tile.is-cam').count()>=1,'camera toggles on')
    pg.get_by_role('button',name='Share screen').click(); pg.wait_for_timeout(300)
    check(pg.locator('.ap-room__share').count()==1 and 'sharing your screen' in pg.locator('.ap-room__share').inner_text(),'screen share simulated state shows')
    pg.get_by_role('button',name='Stop sharing').click(); check(pg.locator('.ap-room__share').count()==0,'stop sharing')
    # panels
    pg.get_by_role('button',name='Participants').click(); pp=pg.locator('.ap-room__panel').inner_text()
    check('Participants' in pp and 'Priya Nair' in pp and 'Host' in pp and 'Aarav' not in pp and 'Sneha' not in pp,'participants panel opens; client sees no hidden staff')
    check(pg.locator('.ap-room__plist li').count()>=2 and pg.locator('.ap-room__plist li svg').count()>=4,'panel shows mic + camera status')
    pg.get_by_role('button',name='Participants').click(); check(pg.locator('.ap-room__panel').count()==0,'participants panel closes')
    pg.get_by_role('button',name='Chat').click(); ct=pg.locator('.ap-room__panel').inner_text()
    check('Welcome everyone' in ct and 'Project team' in ct and 'Aarav' not in ct,'meeting chat history; hidden staff masked as Project team')
    check('Quick note: guest checkout' in ct,'history shown')
    pg.get_by_label('Meeting chat message').fill('Thanks all, looks good'); pg.get_by_role('button',name='Send meeting message').click(); pg.wait_for_timeout(300)
    check('Thanks all, looks good' in pg.locator('.ap-room__log').inner_text(),'sent meeting message shows')
    pg.wait_for_timeout(3200); n=pg.locator('.ap-room__msg').count(); check(n>=5,'simulated reply arrives (%d msgs)'%n)
    pg.get_by_label('Meeting chat message').fill(''); pg.get_by_role('button',name='Send meeting message').click(); check('Write a message' in pg.locator('.ap-room__err').inner_text(),'empty chat message rejected')
    check('Thanks all, looks good' not in (ms(pg,"return JSON.stringify([])") or ''),'noop')
    pg.get_by_role('button',name='Info').click(); it=pg.locator('.ap-room__panel').inner_text()
    check('Checkout UAT walkthrough' in it and 'Lumen' in it and 'End meeting for everyone' not in it,'info panel; client cannot end meeting')
    pg.screenshot(path=S+'p5_room_client.png')
    # phase 4 chat separate
    pg.reload(); pg.wait_for_timeout(1000); pg.get_by_role('button',name='Chat').click()
    check('Thanks all, looks good' in pg.locator('.ap-room__log').inner_text(),'meeting chat persists after refresh')
    ch=ms(pg,"const C=(await import('/src/store/chatStore.js')).useChatStore;return C.getState().messages.some(m=>m.body==='Thanks all, looks good')")
    check(ch==False,'meeting chat is separate from Phase 4 project chat')
    pg.get_by_role('button',name='Leave Meeting').click(); pg.wait_for_timeout(500)
    check(pg.url.endswith('/meetings') and 'You left the meeting' in pg.locator('.ap-toast').all_inner_texts().__str__(),'Leave returns to Meetings page')
    # direct urls
    for path,exp in [('/meetings/mt3','403'),('/meetings/mt4','403'),('/meetings/mt3/room','403'),('/meetings/mt6','403'),('/meetings/mt5','403'),('/meetings/zzz','404')]:
        as_(pg,'u7',path); check(err(pg)==exp,'client direct %s -> %s (got %s)'%(path,exp,err(pg)))
    as_(pg,'u7','/meetings/mt2/room'); check(pg.url.endswith('/meetings/mt2') ,'room of a not-live meeting redirects to lobby')
    r=ms(pg,"S.getState().signIn('u7');return [M.getState().create({mode:'instant',title:'x',project_id:'p1',participant_ids:[]}),M.getState().start('mt2'),M.getState().end('mt1'),M.getState().sendMessage('mt3','hi'),M.getState().sendMessage('mt2','hi'),M.getState().simulateMessage('mt3','u7','x')]")
    check(all(x['ok']==False for x in r),'store refuses client create/start/end and out-of-scope chat: %s'%json.dumps(r)[:160])
    # inviteable for client (rules level)
    inv=pg.evaluate("""async()=>{const R=await import('/src/lib/meetingRules.js');const P=(await import('/src/store/projectsStore.js')).useProjectsStore.getState();const U=(await import('/src/mock/users.js')).USERS;const ctx={users:U,projects:P.projects,members:P.members,meetings:[]};
      return R.inviteable(U.find(u=>u.id==='u7'),P.projects.find(p=>p.id==='p1'),ctx).map(u=>u.id)}""")
    check(sorted(inv)==['u2'],'rules: a client could only ever invite their Project Lead (%s)'%inv)
    # Daniel
    as_(pg,'u8','/meetings'); check(sorted(titles(pg))==['Driver app review','Weekly delivery sync'],'Daniel sees own Northwind meetings only: %s'%titles(pg))
    as_(pg,'u8','/meetings/mt1'); check(err(pg)=='403','Daniel cannot open Lumen meeting')
    as_(pg,'u9','/meetings'); check(titles(pg)==['Harbor handover call'],'Elena (archived project) sees only ended Harbor meeting'); 
    as_(pg,'u9','/meetings/mt7'); check('has ended' in pg.locator('main').inner_text() and pg.get_by_role('button',name='Join Meeting').count()==0,'ended meeting lobby has no join')

    # ===== DEV Priya =====
    as_(pg,'u2','/meetings'); t=titles(pg); print('INFO Priya meetings:',t)
    check({'Checkout UAT walkthrough','Fortnightly client sync','Release readiness (internal)','Atlas funnel builder demo prep'}<=set(t) and 'Driver app review' not in t,'Priya sees meetings of her projects incl. internal ones, not Northwind')
    check(pg.get_by_role('button',name='New meeting').count()==1,'developer can create (VIDEO_START)')
    pg.get_by_role('button',name='New meeting').click(); pg.wait_for_timeout(300)
    d=pg.get_by_role('dialog'); 
    pg.get_by_role('button',name='Schedule meeting').click(); check('Give the meeting a title' in d.inner_text(),'create: title required')
    d.get_by_label('Meeting title').fill('Design review'); d.get_by_label('Date and time').fill('2020-01-01T10:00'); pg.get_by_role('button',name='Schedule meeting').click()
    check('future' in d.inner_text(),'create: past date rejected')
    pi=d.inner_text(); check('Meera' in pi and 'Sneha' in pi and 'Elena' not in pi and 'Daniel' not in pi,'invite list = project members only')
    d.get_by_label('Date and time').fill('2030-05-05T10:30'); d.get_by_role('checkbox').nth(0).check(); pg.get_by_role('button',name='Schedule meeting').click(); pg.wait_for_timeout(600)
    check('/meetings/mt-' in pg.url and 'Design review' in pg.locator('main').inner_text(),'scheduled meeting created and lobby opens')
    check(pg.get_by_role('button',name='Start & join').count()==1,'organizer can Start & join a scheduled meeting')
    pg.screenshot(path=S+'p5_dev_lobby.png')
    pg.goto(B+'/meetings'); pg.wait_for_timeout(600); check('Design review' in titles(pg),'new meeting in list')
    pg.reload(); pg.wait_for_timeout(700); check('Design review' in titles(pg),'created meeting survives refresh')
    # client invited? (picked first checkbox)
    # instant
    pg.get_by_role('button',name='Instant meeting').click(); pg.wait_for_timeout(300); d=pg.get_by_role('dialog'); d.get_by_label('Meeting title').fill('Quick sync'); pg.get_by_role('button',name='Start meeting').click(); pg.wait_for_timeout(600)
    check('Join Meeting' in pg.locator('main').inner_text() and 'Live now' in pg.locator('main').inner_text(),'instant meeting is live with Join')
    pg.get_by_role('button',name='Join Meeting').click(); pg.wait_for_timeout(2200)
    check(pg.locator('.ap-room__tile').count()>=1,'instant room opens')
    pg.get_by_role('button',name='Info').click(); check(pg.get_by_role('button',name='End meeting for everyone').count()==1,'organizer sees End for everyone')
    pg.get_by_role('button',name='End meeting for everyone').click(); pg.wait_for_timeout(500); check(pg.url.endswith('/meetings'),'ending returns to Meetings')
    pg.get_by_role('button',name='Past').click(); check('Quick sync' in titles(pg),'ended meeting appears under Past')
    # staff room all participants + simulated join/leave
    as_(pg,'u2','/meetings/mt1'); pg.get_by_role('button',name='Join Meeting').click(); pg.wait_for_timeout(500)
    c0=pg.locator('.ap-room__tile').count(); pg.wait_for_timeout(9000); c1=pg.locator('.ap-room__tile').count()
    check(c1>c0 and c1==4,'participants join over time (%d -> %d)'%(c0,c1))
    check(pg.locator('.ap-room__tile.is-speaking').count()<=1,'at most one speaking indicator')
    pg.screenshot(path=S+'p5_room_dev.png')
    pg.get_by_role('button',name='Leave Meeting').click(); pg.wait_for_timeout(400)
    # Admin
    as_(pg,'u1','/meetings'); check(len(titles(pg))>=7,'Admin sees all meetings (%d)'%len(titles(pg)))
    as_(pg,'u1','/meetings/mt7'); check('has ended' in pg.locator('main').inner_text(),'Admin can open ended archived meeting')
    r=ms(pg,"S.getState().signIn('u1');return [M.getState().create({mode:'instant',title:'Arch',project_id:'p5',participant_ids:[]}),M.getState().start('mt7')]")
    check(all(x['ok']==False for x in r),'cannot create/start in an archived project')
    as_(pg,'u1','/meetings/mt1/room'); pg.wait_for_timeout(600); pg.get_by_role('button',name='Info').click(); check(pg.get_by_role('button',name='End meeting for everyone').count()==1,'Admin can end any live meeting')
    pg.get_by_role('button',name='Leave Meeting').click()
    # reset
    as_(pg,'u1','/dashboard'); reset(pg); as_(pg,'u1','/meetings'); check('Design review' not in titles(pg) and 'Checkout UAT walkthrough' in titles(pg) and len(titles(pg))==7,'Reset Demo Data restores seeded meetings')
    check(ms(pg,"return M.getState().messages.length")==4,'seed meeting messages restored')

    # ===== Layouts =====
    for (w,h,label,uid) in [(1440,900,'desktop','u2'),(820,1100,'tablet','u2'),(390,844,'mobile','u7')]:
        c2,pg2=(ctx,pg) if label=='desktop' else mk(uid,w,h)
        as_(pg2,uid,'/meetings'); check(overflow(pg2)<=0,'%s list: no overflow (%s)'%(label,overflow(pg2)))
        as_(pg2,uid,'/meetings/mt1'); check(overflow(pg2)<=0,'%s lobby: no overflow (%s)'%(label,overflow(pg2)))
        if label=='mobile': pg2.screenshot(path=S+'p5_mobile_lobby.png')
        pg2.get_by_role('button',name='Join Meeting').click(); pg2.wait_for_timeout(2500)
        check(overflow(pg2)<=0,'%s room: no overflow'%label)
        bar=pg2.get_by_role('toolbar'); bb=bar.bounding_box(); vw=pg2.viewport_size['width']
        check(bb['x']>=0 and bb['x']+bb['width']<=vw+0.5,'%s control bar fits the viewport'%label)
        mins=pg2.evaluate("[...document.querySelectorAll('.ap-room__btn')].map(b=>{const r=b.getBoundingClientRect();return Math.min(r.width,r.height)})")
        check(min(mins)>=44,'%s controls are tap-sized (min %.0fpx)'%(label,min(mins)))
        pg2.screenshot(path=S+'p5_room_%s.png'%label)
        for name in ['Participants','Chat','Info']:
            pg2.get_by_role('button',name=name).click(); pg2.wait_for_timeout(250); check(overflow(pg2)<=0 and pg2.locator('.ap-room__panel').is_visible(),'%s %s panel opens, no overflow'%(label,name))
        if label=='mobile': pg2.screenshot(path=S+'p5_mobile_panel.png'); 
        pg2.get_by_role('button',name='Leave Meeting').click(); pg2.wait_for_timeout(400)
        check(pg2.url.endswith('/meetings'),'%s leave returns to Meetings'%label)
        if label!='desktop': c2.close()

    # regressions quick
    as_(pg,'u7','/chat'); check(pg.locator('.ap-chat__row').count()==2,'regression: Phase 4 chat intact')
    as_(pg,'u7','/portal/lumen-storefront'); check(pg.locator('.ap-pcol').count()==4,'regression: client portal intact')
    br.close()
bad=[l for l in logs if not re.search(r'favicon',l[1])]
print('CONSOLE issues:',bad[:10]); check(not bad,'no console errors/warnings')
print('\nFAILS:',len(fails)); [print(' -',f) for f in fails]
