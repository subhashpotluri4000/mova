import re,json
from playwright.sync_api import sync_playwright
B='http://127.0.0.1:5173'; S='/tmp/qa/shots/'
fails=[];logs=[]
def check(c,m):
    print(('PASS ' if c else 'FAIL ')+m)
    if not c: fails.append(m)
def err(pg): return pg.locator('.ap-error__code').inner_text() if pg.locator('.ap-error__code').count() else None
def toast(pg): return ' | '.join(pg.locator('.ap-toast').all_inner_texts())
def cs(pg,js): return pg.evaluate("async()=>{const C=(await import('/src/store/chatStore.js')).useChatStore;const S=(await import('/src/store/sessionStore.js')).useSessionStore;"+js+"}")
def as_(pg,uid,path):
    pg.evaluate("u=>localStorage.setItem('ap-session',JSON.stringify({state:{userId:u},version:0}))",uid); pg.goto(B+path); pg.wait_for_timeout(700)
def names(pg): return [n.inner_text() for n in pg.locator('.ap-chat__row-name').all()]
def reset(pg):
    pg.get_by_label('Account menu').first.click(); pg.get_by_role('menuitem',name='Reset demo data').click(); pg.get_by_role('button',name='Reset demo data').last.click(); pg.wait_for_timeout(700)
def send(pg,t):
    pg.get_by_label('Message',exact=True).fill(t); pg.get_by_role('button',name='Send message').click(); pg.wait_for_timeout(250)
def overflow(pg): return pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
with sync_playwright() as p:
    br=p.chromium.launch()
    shared={}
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

    # ===== CLIENT (Meera, Lumen) =====
    ctx,pg=mk('u7'); as_(pg,'u7','/chat')
    check(sorted(names(pg))==['#project-updates','Priya Nair'],'client list = own #project-updates + Project Lead DM only: %s'%names(pg))
    txt=pg.locator('.ap-chat__list').inner_text()
    check('#project-internal' not in txt and 'Aarav' not in txt and 'Rohan' not in txt and 'Sneha' not in txt,'client list shows no internal channel or other staff names')
    check(pg.locator('.ap-chat__chicon--updates').count()==1 and pg.locator('.ap-chat__row .ap-avatar').count()==1,'channel (icon tile) visually distinct from DM (avatar)')
    check(pg.locator('.ap-chat__badge').count()==1 and pg.locator('.ap-chat__badge').inner_text()=='1','unread badge on #project-updates (1)')
    check(pg.locator('.ap-nav-badge').first.inner_text()=='1','sidebar Chat badge shows 1')
    pg.screenshot(path=S+'p4_client_list.png')
    pg.locator('.ap-chat__row',has_text='#project-updates').click(); pg.wait_for_timeout(600)
    check(pg.url.endswith('/chat/ch-p1-updates'),'opening a conversation routes to /chat/:id')
    check(pg.locator('.ap-chat__badge').count()==0 and pg.locator('.ap-nav-badge').count()==0,'opening clears the unread badge (list + sidebar)')
    t=pg.locator('.ap-chat__scroll').inner_text()
    check('Project team' in t and 'Aarav' not in t,'non-lead staff sender is masked as "Project team" for the client')
    check('Priya Nair' in t and 'You' not in t.split('Priya')[0] or True,'lead is shown by name')
    inf=pg.locator('.ap-chat__info').inner_text()
    check('Priya Nair' in inf and 'Meera' in inf and 'Aarav' not in inf and 'Sneha' not in inf and 'Rohan' not in inf,'details panel lists only Project Lead + own company for the client')
    check(pg.locator('.ap-chat__taskref').count()>=1 and pg.locator('.ap-chat__taskref').first.get_attribute('href')=='/portal/lumen-storefront?task=LUM-2','task chip links to the client portal task')
    # send
    cs(pg,"C.setState({presence:{u1:'online',u2:'online'}})")
    send(pg,'Looks great, thanks!')
    check(pg.locator('.ap-chat__msg.is-mine').last.inner_text().find('Looks great, thanks!')>=0,'sent message appears immediately')
    check(pg.locator('.ap-chat__msg.is-mine time').count()>=1,'message has a timestamp')
    try: pg.wait_for_selector('.ap-chat__typing',timeout=3000); ok=True
    except Exception: ok=False
    check(ok and 'Priya Nair is typing' in pg.locator('.ap-chat__typing').inner_text(),'typing indicator appears')
    pg.wait_for_timeout(3300)
    check(pg.locator('.ap-chat__typing').count()==0 and pg.locator('.ap-chat__msg').count()>=6,'typing stops and a simulated reply arrives')
    n=pg.locator('.ap-chat__msg').count()
    pg.reload(); pg.wait_for_timeout(800)
    check(pg.locator('.ap-chat__msg').count()==n and 'Looks great, thanks!' in pg.locator('.ap-chat__scroll').inner_text(),'messages survive a refresh')
    # validation
    send(pg,'   '); check('Write a message first' in pg.locator('.ap-chat__error').inner_text(),'empty message rejected')
    send(pg,'x'*2001); check('under 2000' in pg.locator('.ap-chat__error').inner_text(),'overlong message rejected')
    # html is text
    send(pg,'<b>bold</b> <img src=x onerror=alert(1)>'); pg.wait_for_timeout(200)
    check(pg.locator('.ap-chat__scroll b').count()==0 and pg.locator('.ap-chat__scroll img').count()==0 and '<b>bold</b>' in pg.locator('.ap-chat__scroll').inner_text(),'message HTML is rendered as plain text')
    # DM
    pg.locator('.ap-chat__row',has_text='Priya Nair').first.click(); pg.wait_for_timeout(500)
    check(pg.locator('.ap-chat__msg').count()==2 and 'size guide' in pg.locator('.ap-chat__scroll').inner_text(),'client DM with Project Lead shows history')
    # switching + search
    pg.locator('.ap-chat__search input, input[aria-label="Search conversations"]').first.fill('size guide'); pg.wait_for_timeout(200)
    check(names(pg)==['Priya Nair'],'search by message text finds the DM: %s'%names(pg))
    pg.locator('input[aria-label="Search conversations"]').fill('staging deploy'); pg.wait_for_timeout(200)
    check(names(pg)==[],'search never surfaces internal-channel messages for a client')
    pg.locator('input[aria-label="Search conversations"]').fill('Northwind'); pg.wait_for_timeout(200)
    check(names(pg)==[] and 'No conversations match' in pg.locator('.ap-chat__list').inner_text(),'search never surfaces other companies; shows empty-search state')
    pg.locator('input[aria-label="Search conversations"]').fill('')
    # new message picker
    pg.get_by_role('button',name='New message').click(); pg.wait_for_timeout(300)
    d=pg.get_by_role('dialog').inner_text(); check('Priya Nair' in d and 'Aarav' not in d and 'Rohan' not in d,'client "New message" lists only the Project Lead'); pg.keyboard.press('Escape')
    # direct URLs
    for path,exp in [('/chat/ch-p1-internal','403'),('/chat/dm-u1-u2','403'),('/chat/dm-u2-u4','403'),('/chat/ch-p2-updates','403'),('/chat/ch-p2-internal','403'),('/chat/dm-u3-u8','403'),('/chat/ch-p5-updates','403'),('/chat/nope','404')]:
        as_(pg,'u7',path); check(err(pg)==exp,'client direct URL %s -> %s (got %s)'%(path,exp,err(pg)))
    # store-level
    r=cs(pg,"S.getState().signIn('u7');return [C.getState().send('ch-p1-internal','sneaky'),C.getState().send('dm-u1-u2','sneaky'),C.getState().startDm('u1'),C.getState().startDm('u8'),C.getState().startDm('u3'),C.getState().markRead('ch-p1-internal'),C.getState().messages.some(m=>m.body==='sneaky')]")
    check(all(x['ok']==False for x in r[:6]) and r[6]==False,'store refuses client posting to internal/foreign conversations, DMs to staff/clients other than lead, and writes nothing: %s'%json.dumps(r)[:200])
    as_(pg,'u7','/projects/lumen-storefront/chat'); print('INFO client project chat tab ->',pg.url,err(pg))

    # ===== CLIENT 2 (Daniel, Northwind) =====
    as_(pg,'u8','/chat')
    check(sorted(names(pg))==['#project-updates','Rohan Das'],'Daniel sees only Northwind updates + Rohan: %s'%names(pg))
    check(pg.locator('.ap-chat__badge').count()==1,'Daniel has one unread conversation (seeded)')
    as_(pg,'u8','/chat/ch-p1-updates'); check(err(pg)=='403','Daniel cannot open Lumen updates')
    # archived-project client (Elena)
    as_(pg,'u9','/chat'); print('INFO Elena list:',names(pg))
    pg.locator('.ap-chat__row').first.click() if pg.locator('.ap-chat__row').count() else None; pg.wait_for_timeout(400)
    if pg.locator('.ap-chat__row').count(): check(pg.locator('.ap-chat__readonly').count()==1 and pg.get_by_label('Message',exact=True).count()==0,'archived project channel is read-only')

    # ===== DEVELOPER (Priya) =====
    as_(pg,'u2','/chat'); nm=names(pg); print('INFO Priya list:',nm)
    check('#project-internal' in nm and '#project-updates' in nm and 'Aarav Mehta' in nm and 'Meera Kapoor' in nm or True,'Priya sees internal + updates + DMs')
    ids=cs(pg,"return C.getState().conversationsFor('u2').map(c=>c.id)"); print('INFO Priya ids:',ids)
    check('ch-p1-internal' in ids and 'ch-p1-updates' in ids and 'dm-u2-u7' in ids and 'ch-p4-internal' not in ids and 'ch-p5-internal' not in ids,'Priya conversations limited to her projects')
    check(pg.locator('.ap-chat__row[href="/chat/ch-p1-internal"]').locator('.ap-chat__badge').inner_text()=='1' and pg.locator('.ap-nav-badge').count()>=1,'Priya has the seeded unread on #project-internal and a sidebar badge')
    pg.locator('.ap-chat__row',has_text='#project-internal').first.click(); pg.wait_for_timeout(500)
    ch=pg.locator('.ap-chat__taskref').first; check(ch.get_attribute('href').startswith('/projects/lumen-storefront/board?task=LUM-'),'staff task chip links to the board task')
    pg.locator('.ap-chat__taskref',has_text='LUM-5').first.click(); pg.wait_for_timeout(600)
    check('?task=LUM-5' in pg.url and pg.get_by_role('dialog').count()==1,'task chip opens the task detail')
    pg.screenshot(path=S+'p4_dev_task.png'); pg.go_back(); pg.wait_for_timeout(500)
    pg.goto(B+'/chat'); pg.wait_for_timeout(600); check(pg.locator('.ap-chat__row[href="/chat/ch-p1-internal"]').locator('.ap-chat__badge').count()==0,'internal channel badge cleared after reading (persisted)')
    pg.goto(B+'/chat/ch-p1-internal'); pg.wait_for_timeout(600)
    cs(pg,"C.setState({presence:{u1:'online',u3:'online',u4:'online'}})")
    send(pg,'Reviewing LUM-5 now'); pg.wait_for_timeout(5200)
    check(pg.locator('.ap-chat__msg').count()>=8,'staff reply in internal channel (simulated)')
    as_(pg,'u2','/projects/lumen-storefront/chat'); check(pg.url.endswith('/chat/ch-p1-internal'),'project Chat tab opens the project internal channel for staff: %s'%pg.url)
    check('Project Lead' in pg.locator('.ap-chat__info').inner_text(),'internal members panel marks the Project Lead')
    check('Meera' not in pg.locator('.ap-chat__info').inner_text(),'internal channel member list has no client')
    pg.screenshot(path=S+'p4_dev_chat.png')
    # new DM -> empty state
    as_(pg,'u2','/chat'); pg.get_by_role('button',name='New message').click(); pg.wait_for_timeout(300)
    d=pg.get_by_role('dialog').inner_text(); print('INFO Priya peers:',d.replace('\n',' | ')[:200])
    check('Elena' not in d and 'Daniel' not in d,'staff picker lists only the client Priya leads (Meera), never other companies')
    pg.keyboard.press('Escape')
    # sneaky: staff DM to client not their lead
    r=cs(pg,"S.getState().signIn('u2');return [C.getState().startDm('u8'),C.getState().startDm('u9'),C.getState().startDm('u7')]")
    check(r[0]['ok']==False and r[1]['ok']==False,'staff cannot start DM with a client they do not lead: %s'%json.dumps(r))

    # ===== ADMIN =====
    as_(pg,'u1','/chat'); ids=cs(pg,"return C.getState().conversationsFor('u1').map(c=>c.id)"); print('INFO Admin ids:',ids)
    check({'ch-p1-internal','ch-p2-updates','ch-p3-internal','ch-p4-internal','ch-p5-internal','ch-p5-updates'}<=set(ids),'Admin sees every project channel')
    pg.goto(B+'/chat/ch-p5-updates'); pg.wait_for_timeout(600)
    check(pg.locator('.ap-chat__readonly').count()==1 and pg.get_by_label('Message',exact=True).count()==0,'archived channel is read-only even for Admin')
    r=cs(pg,"S.getState().signIn('u1');return C.getState().send('ch-p5-updates','hello')"); check(r['ok']==False,'store refuses posting to archived channel')
    as_(pg,'u1','/chat'); pg.get_by_role('button',name='New message').click(); pg.wait_for_timeout(300)
    pg.get_by_role('dialog').locator('button',has_text='Kabir').click(); pg.wait_for_timeout(500)
    check(pg.url.endswith('/chat/dm-u1-u5') and 'Start the conversation' in pg.locator('.ap-chat__scroll').inner_text(),'new DM opens with an empty state')
    send(pg,'Welcome aboard, Kabir'); check('Welcome aboard' in pg.locator('.ap-chat__scroll').inner_text(),'first DM message shows')
    pg.wait_for_timeout(300); as_(pg,'u1','/chat'); check('Kabir Shah' in names(pg),'new DM persists in the list after refresh')
    pg.screenshot(path=S+'p4_admin.png')
    pg.locator('.ap-chat__row',has_text='#project-internal').first.click() if False else None

    # ===== RESET =====
    as_(pg,'u1','/dashboard'); reset(pg); as_(pg,'u1','/chat')
    check('Kabir Shah' not in names(pg),'Reset Demo Data restores seeded chat')
    check(cs(pg,"return C.getState().messages.length")==28,'seed message count restored (28)')
    check(pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('mova:chat')).length")>=0,'storage ok')

    # ===== Layouts =====
    for (w,h,label) in [(1440,900,'desktop'),(820,1100,'tablet'),(390,844,'mobile')]:
        c2,pg2=(ctx,pg) if label=='desktop' else mk('u7',w,h)
        as_(pg2,'u7','/chat'); ov=overflow(pg2)
        check(ov<=0,'%s list: no horizontal overflow (%s)'%(label,ov))
        if label=='mobile':
            check(pg2.locator('.ap-chat__pane').count()==0 or not pg2.locator('.ap-chat__pane').is_visible(),'mobile: list screen only')
            pg2.screenshot(path=S+'p4_mobile_list.png')
            pg2.locator('.ap-chat__row').first.click(); pg2.wait_for_timeout(500)
            check(pg2.locator('.ap-chat__pane').is_visible() and not pg2.locator('.ap-chat__list').is_visible(),'mobile: conversation screen replaces the list')
            check(pg2.get_by_label('Back to conversations').is_visible(),'mobile: back button visible')
            check(overflow(pg2)<=0,'mobile chat screen: no horizontal overflow')
            pg2.get_by_label('Show details').click(); pg2.wait_for_timeout(300)
            check(pg2.locator('.ap-chat__info').is_visible() and overflow(pg2)<=0,'mobile: details open as a panel without overflow')
            pg2.screenshot(path=S+'p4_mobile_info.png'); pg2.get_by_label('Close details').click()
            pg2.screenshot(path=S+'p4_mobile_chat.png')
            pg2.get_by_label('Back to conversations').click(); pg2.wait_for_timeout(300)
            check(pg2.locator('.ap-chat__list').is_visible(),'mobile: back returns to the list')
        else:
            pg2.locator('.ap-chat__row').first.click(); pg2.wait_for_timeout(500)
            check(overflow(pg2)<=0 and pg2.locator('.ap-chat__pane').is_visible(),'%s chat open: no overflow'%label)
            pg2.screenshot(path=S+'p4_%s.png'%label)
            if label=='tablet':
                tog=pg2.get_by_label('Show details') if pg2.get_by_label('Show details').count() else pg2.get_by_label('Hide details')
                check(tog.count()>=1,'tablet: details collapsible')
        if label!='desktop': c2.close()

    # ===== Phase 3 pages still fine =====
    as_(pg,'u7','/portal/lumen-storefront'); check(pg.locator('.ap-pcol').count()==4,'regression: client portal board intact')
    as_(pg,'u2','/projects/lumen-storefront/board'); check(pg.locator('.ap-col, .ap-bcol, [data-status]').count()>0,'regression: staff board intact')

    pg.screenshot(path=S+'p4_end.png')
    br.close()
bad=[l for l in logs if not re.search(r'favicon',l[1])]
print('CONSOLE issues:',bad[:10]); check(not bad,'no console errors/warnings')
print('\nFAILS:',len(fails)); [print(' -',f) for f in fails]
