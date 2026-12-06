import re,json
from playwright.sync_api import sync_playwright
B='http://127.0.0.1:5173'; S='/tmp/qa/shots/'
fails=[];logs=[]
def check(c,m):
    print(('PASS ' if c else 'FAIL ')+m)
    if not c: fails.append(m)
def err(pg): return pg.locator('.ap-error__code').inner_text() if pg.locator('.ap-error__code').count() else None
def toast(pg): return ' | '.join(pg.locator('.ap-toast').all_inner_texts())
def store(pg,js): return pg.evaluate("async()=>{const T=(await import('/src/store/tasksStore.js')).useTasksStore;const P=(await import('/src/store/projectsStore.js')).useProjectsStore;const S=(await import('/src/store/sessionStore.js')).useSessionStore;"+js+"}")
def as_(pg,uid,path):
    pg.evaluate("u=>localStorage.setItem('ap-session',JSON.stringify({state:{userId:u},version:0}))",uid); pg.goto(B+path); pg.wait_for_timeout(600)
def main(pg): return pg.locator('main').inner_text()
def phase_keys(pg,ph): return [a.get_attribute('data-task') for a in pg.locator(f'.ap-pcol[data-phase="{ph}"] .ap-pcard').all()]
def phase_count(pg,ph): return int(pg.get_by_test_id('pcount-'+ph).inner_text())
def sess(pg,uid): pg.evaluate("u=>{const s=JSON.parse(localStorage.getItem('ap-session'));s.state.userId=u;localStorage.setItem('ap-session',JSON.stringify(s))}",uid)
def reset(pg):
    pg.get_by_label('Account menu').first.click(); pg.get_by_role('menuitem',name='Reset demo data').click(); pg.get_by_role('button',name='Reset demo data').last.click(); pg.wait_for_timeout(600)
INTERNAL_TERMS=['CODE_REVIEW','BACKLOG','Code Review','Backlog','IN_PROGRESS','UAT']
with sync_playwright() as p:
    br=p.chromium.launch()
    shared={}
    class Keep:
        def close(self): pass
    def mk(uid,w=1440,h=900):
        # Desktop runs share ONE browser context so saved data carries from step to step (like one real browser);
        # tablet/phone layout runs get fresh contexts.
        if (w,h)==(1440,900) and 'pg' in shared:
            pg=shared['pg']; pg.goto(B+'/login'); pg.evaluate("u=>localStorage.setItem('ap-session',JSON.stringify({state:{userId:u},version:0}))",uid); return Keep(),pg
        c=br.new_context(viewport={'width':w,'height':h}); pg=c.new_page()
        pg.on('console',lambda m: logs.append((m.type,m.text[:240])) if m.type in('error','warning') else None)
        pg.on('pageerror',lambda e: logs.append(('pageerror',str(e)[:240])))
        pg.goto(B+'/login'); pg.evaluate("u=>localStorage.setItem('ap-session',JSON.stringify({state:{userId:u},version:0}))",uid)
        if (w,h)==(1440,900): shared['pg']=pg; return Keep(),pg
        return c,pg

    # ================= CLIENT · portal board =================
    ctx,pg=mk('u7')
    pg.goto(B+'/portal/lumen-storefront'); pg.wait_for_timeout(800)
    phases=[s.get_attribute('data-phase') for s in pg.locator('.ap-pcol').all()]
    check(phases==['PLANNED','IN_PROGRESS','READY_FOR_REVIEW','APPROVED'],'four client stages in order: %s'%phases)
    names=[h.inner_text() for h in pg.locator('.ap-pcol__head h3').all()]
    check(names==['Planned','In Progress','Ready for Review','Approved'],'stage labels are plain language: %s'%names)
    got={ph:phase_count(pg,ph) for ph in phases}; check(got=={'PLANNED':2,'IN_PROGRESS':2,'READY_FOR_REVIEW':2,'APPROVED':2},'stage counts %s'%got)
    check(sorted(phase_keys(pg,'PLANNED'))==['LUM-12','LUM-8'] and sorted(phase_keys(pg,'IN_PROGRESS'))==['LUM-4','LUM-9'] and sorted(phase_keys(pg,'READY_FOR_REVIEW'))==['LUM-2','LUM-3'] and sorted(phase_keys(pg,'APPROVED'))==['LUM-1','LUM-11'],'BACKLOG→Planned, IN_PROGRESS→In Progress, UAT→Ready for Review, DONE→Approved')
    allk=[a.get_attribute('data-task') for a in pg.locator('.ap-pcard').all()]
    check(not any(k in allk for k in ['LUM-5','LUM-6','LUM-7','LUM-10']),'internal-only tasks (LUM-5/6/7/10) never on the board: %s'%allk)
    txt=main(pg); check(not any(t in txt for t in INTERNAL_TERMS) and not any(w in txt for w in ['coupon','Image CDN','webhook','dependencies']),'board text has no internal terms or hidden-task titles')
    check(pg.locator('.ap-pcard[data-task="LUM-2"] .ap-pcard__cta').count()==1 and pg.locator('.ap-pcard[data-task="LUM-4"] .ap-pcard__cta').count()==0,'Review button only on Ready for Review cards')
    check(pg.locator('.ap-pcard [aria-label="Visible to the client"], .ap-pcard .ap-vis, .ap-pcard .ap-task__cr').count()==0 and 'Critical' not in txt and 'Feature' not in txt,'no priority / tag / visibility indicators for clients')
    pg.screenshot(path=S+'p3_portal_client.png',full_page=True)
    # filter
    pg.get_by_label('Search deliverables').fill('wishlist'); pg.wait_for_timeout(200)
    check(phase_keys(pg,'READY_FOR_REVIEW')==['LUM-3'] and phase_count(pg,'PLANNED')==0,'portal search narrows deliverables'); pg.get_by_label('Search deliverables').fill('')

    # ---- task detail (client view)
    pg.locator('.ap-pcard[data-task="LUM-2"] .ap-pcard__main').click(); pg.wait_for_timeout(400)
    D=pg.get_by_role('dialog',name='Cart & checkout redesign'); t=D.inner_text()
    check(pg.url.endswith('?task=LUM-2'),'task opens via ?task=')
    check('Lumen Retail Storefront' in t and 'Ready for Review' in t and 'faster, simpler checkout' in t and 'Checkout preview link' in t,'detail shows title, project, plain status, client description, attachment info')
    check(D.get_by_role('button',name='Approve',exact=True).count()==1 and D.get_by_role('button',name='Request changes').count()==1,'Approve + Request changes shown for a Ready-for-Review item')
    check(not any(w in t for w in ['ALTER TABLE','pull/214','Critical','Feature','Rohan','Sneha','Aarav','logged','UAT','Code Review']) and 'Submitted for review' in t,'detail has no internal description, tags, PR links, time logs or developer names')
    pg.screenshot(path=S+'p3_task_client.png')
    # request changes: validation
    D.get_by_role('button',name='Request changes').click(); R=pg.get_by_role('dialog',name='Request changes'); pg.wait_for_timeout(200)
    R.get_by_role('button',name='Send feedback').click(); pg.wait_for_timeout(200)
    check("can’t be empty" in R.inner_text() and store(pg,"return T.getState().tasks.find(t=>t.key==='LUM-2').status")=='UAT','empty feedback blocked, status still UAT')
    R.get_by_label(re.compile('^Your feedback')).fill('   \n  '); R.get_by_role('button',name='Send feedback').click(); pg.wait_for_timeout(200)
    check("can’t be empty" in R.inner_text() and store(pg,"return T.getState().tasks.find(t=>t.key==='LUM-2').status")=='UAT','whitespace-only feedback blocked')
    R.get_by_label(re.compile('^Your feedback')).fill('abc'); R.get_by_role('button',name='Send feedback').click(); pg.wait_for_timeout(200)
    check('more detail' in R.inner_text(),'too-short feedback blocked')
    R.get_by_label(re.compile('^Your feedback')).fill('The delivery step is confusing. Please show the shipping cost earlier.'); R.get_by_role('button',name='Send feedback').click(); pg.wait_for_timeout(500)
    check('Changes requested' in toast(pg),'success message after sending feedback: %s'%toast(pg))
    st=store(pg,"const t=T.getState().tasks.find(t=>t.key==='LUM-2');const a=T.getState().activity.find(a=>a.kind==='CHANGES_REQUESTED'&&a.task_key==='LUM-2');return {s:t.status,a:a&&a.detail,vis:a&&a.visible_to_client}")
    check(st['s']=='IN_PROGRESS' and st['a'].startswith('The delivery step') and st['vis'],'internal status → IN_PROGRESS and feedback saved in activity: %s'%st)
    check('LUM-2' not in ' '.join(phase_keys(pg,'READY_FOR_REVIEW')) and 'LUM-2' in phase_keys(pg,'IN_PROGRESS'),'card moved to In Progress on the portal')
    D=pg.get_by_role('dialog',name='Cart & checkout redesign'); t=D.inner_text()
    check('The delivery step is confusing' in D.get_by_test_id('feedback-history').inner_text() and D.get_by_role('button',name='Approve',exact=True).count()==0,'feedback appears in feedback history; no approve while in progress')
    D.get_by_role('button',name='Close').first.click(); pg.wait_for_timeout(200)

    # ---- approve LUM-3
    pg.locator('.ap-pcard[data-task="LUM-3"] .ap-pcard__cta').click(); pg.wait_for_timeout(300)
    D=pg.get_by_role('dialog',name='Wishlist for logged-in shoppers'); D.get_by_role('button',name='Approve',exact=True).click(); pg.wait_for_timeout(250)
    C=pg.get_by_role('dialog',name='Approve this deliverable?'); check(C.count()==1,'confirmation dialog shown before approving')
    C.get_by_role('button',name='Cancel').click(); pg.wait_for_timeout(200)
    check(store(pg,"return T.getState().tasks.find(t=>t.key==='LUM-3').status")=='UAT','cancel leaves status unchanged')
    D.get_by_role('button',name='Approve',exact=True).click(); pg.get_by_role('dialog',name='Approve this deliverable?').get_by_role('button',name='Yes, approve').click(); pg.wait_for_timeout(500)
    check('Deliverable approved' in toast(pg),'success message after approval: %s'%toast(pg))
    st=store(pg,"const T_=T.getState();const t=T_.tasks.find(t=>t.key==='LUM-3');const a=T_.activity.find(a=>a.kind==='APPROVED'&&a.task_key==='LUM-3');return {s:t.status,ap:!!t.approved_at,a:!!a,vis:a&&a.visible_to_client}")
    check(st['s']=='DONE' and st['ap'] and st['a'],'internal status → DONE with approval recorded in activity: %s'%st)
    check('LUM-3' in phase_keys(pg,'APPROVED'),'card moved to Approved on the portal')
    D=pg.get_by_role('dialog',name='Wishlist for logged-in shoppers'); check('You approved' in D.inner_text(),'client sees "You approved" in their feedback history')
    D.get_by_role('button',name='Close').first.click(); pg.wait_for_timeout(200)

    # ---- approve is impossible for non-UAT / hidden / foreign / invalid
    pg.locator('.ap-pcard[data-task="LUM-4"] .ap-pcard__main').click(); pg.wait_for_timeout(300)
    D=pg.get_by_role('dialog',name='Order tracking page'); check(D.get_by_role('button',name='Approve',exact=True).count()==0 and D.get_by_test_id('phase-help').count()==1,'no Approve for an In Progress item (plain-language help instead)')
    D.get_by_role('button',name='Close').first.click()
    r=store(pg,"const a=T.getState();return {ip:a.approveTask('t4'),bl:a.approveTask('t8'),hid:a.approveTask('t5'),hid2:a.approveTask('t6'),other:a.approveTask('t14'),none:a.approveTask('nope'),rc:a.requestChanges('t4','needs more work here'),rch:a.requestChanges('t5','needs more work here'),rco:a.requestChanges('t14','needs more work here'),done:a.approveTask('t3'),mv:a.moveTask('t4','DONE'),up:a.updateTask('t4',{status:'DONE'})}")
    check(all(not v['ok'] for v in r.values()),'client store actions refused (non-UAT, hidden, other company, missing, already approved, arbitrary moves): %s'%{k:v['ok'] for k,v in r.items()})
    check(r['hid']['error']==r['none']['error']==r['other']['error'],'hidden / other-company / missing tasks give the same neutral error: %r'%r['hid']['error'])
    check(store(pg,"const a=T.getState().tasks;return [a.find(t=>t.key==='LUM-4').status,a.find(t=>t.key==='NWD-2').status,a.find(t=>t.key==='LUM-5').status]")==['IN_PROGRESS','UAT','CODE_REVIEW'],'no status changed by refused calls')
    r=store(pg,"return T.getState().requestChanges('t2','   ')"); check(not r['ok'],'store: request changes on non-UAT / empty feedback refused')
    ctx.close()

    # ================= CLIENT · direct URL / isolation =================
    ctx,pg=mk('u7')
    for u in ['/portal/northwind-fleet','/portal/atlas-analytics','/projects/northwind-fleet/overview','/projects/lumen-storefront/board','/projects/lumen-storefront/backlog','/projects/lumen-storefront/time','/backlog','/my-tasks','/reports/time','/members']:
        pg.goto(B+u); pg.wait_for_timeout(350); e=err(pg); check(e in('403','404'),'client direct URL %s → %s'%(u,e))
    for k in ['LUM-5','LUM-6','LUM-10','NWD-2','ZZZ-9']:
        pg.goto(B+'/portal/lumen-storefront?task='+k); pg.wait_for_timeout(450)
        m=pg.get_by_test_id('deliverable-missing'); b=pg.locator('body').inner_text()
        check(m.count()==1 and not any(w in b for w in ['coupon','Image CDN','webhook','Driver assignment']),'?task=%s on the portal → neutral "not available", nothing leaked'%k)
    pg.goto(B+'/portal/lumen-storefront?task=LUM-4'); pg.wait_for_timeout(400); check(pg.get_by_role('dialog',name='Order tracking page').count()==1,'a visible deliverable opens from the URL')
    # search
    pg.goto(B+'/dashboard'); pg.wait_for_timeout(400); I=pg.locator('input.ap-search__input')
    for term in ['coupon','Image CDN','Pulse','Atlas','webhook']:
        I.fill(term); pg.wait_for_timeout(250); check('No matches' in pg.locator('.ap-search__panel').inner_text(),'client search %r returns nothing hidden'%term)
    I.fill('wishlist'); pg.wait_for_timeout(250); pn=pg.locator('.ap-search__panel').inner_text(); check('Wishlist' in pn and 'Approved' in pn and 'Done' not in pn and 'UAT' not in pn,'client search shows client-stage wording: %r'%pn.replace('\n',' '))
    pg.locator('.ap-search__panel .dropdown-item, .ap-search__panel button').filter(has_text='Wishlist').first.click(); pg.wait_for_timeout(500)
    check('/portal/lumen-storefront?task=LUM-3' in pg.url and pg.get_by_role('dialog',name='Wishlist for logged-in shoppers').count()==1,'search result opens the deliverable in the portal')
    ctx.close()

    # ================= CLIENT · dashboard =================
    ctx,pg=mk('u7'); pg.goto(B+'/dashboard'); pg.wait_for_timeout(800)
    vals={s.split('\n')[0]:s.split('\n')[1] for s in pg.get_by_test_id('client-stats').locator('.ap-stat').all_inner_texts()}
    print('   dashboard stats:',vals)
    check(vals.get('Active projects')=='1' and vals.get('Overall completion')=='38%' and vals.get('In progress')=='3' and vals.get('Awaiting your review')=='0' and vals.get('Approved')=='3','dashboard stats reflect the portal changes (1 project, 38%, 3 in progress, 0 to review, 3 approved)')
    txt=main(pg); check(not any(w in txt for w in ['Northwind','Atlas','Pulse','coupon','Image CDN','Sneha','Rohan','Aarav']),'dashboard has no other company/internal info or internal names')
    check(pg.get_by_test_id('dash-lead').count()==1 and 'Priya Nair' in pg.get_by_test_id('dash-lead').inner_text() and 'Project Lead' in pg.get_by_test_id('dash-lead').inner_text(),'dashboard shows only the Project Lead')
    check(pg.locator('.ap-avatar-group').count()==0,'dashboard has no team avatar stack')
    feed=pg.get_by_test_id('client-feed').inner_text(); print('   feed:',feed.replace('\n',' | ')[:400])
    check('You requested changes to “Cart & checkout redesign”' in feed and 'The delivery step is confusing' in feed and 'You approved “Wishlist for logged-in shoppers”' in feed,'feed shows the client’s own decisions with feedback')
    check('Project team' in feed and not any(w in feed for w in ['Sneha','Rohan','Aarav','Priya moved to UAT LUM','LUM-']),'feed uses neutral wording, no developer names, no raw task keys')
    pg.screenshot(path=S+'p3_dashboard_client.png',full_page=True)
    ctx.close()

    # ================= STAFF sees the client's decisions =================
    ctx,pg=mk('u1'); pg.goto(B+'/projects/lumen-storefront/board'); pg.wait_for_timeout(800)
    check('LUM-2' in [a.get_attribute('data-task') for a in pg.locator('[data-col="IN_PROGRESS"] .ap-task').all()] and 'LUM-3' in [a.get_attribute('data-task') for a in pg.locator('[data-col="DONE"] .ap-task').all()],'internal board: LUM-2 in IN_PROGRESS, LUM-3 in DONE (synchronised)')
    check(pg.locator('[data-task="LUM-2"] [data-testid="cr-chip"]').count()==1 and pg.locator('[data-task="LUM-3"] [data-testid="cr-chip"]').count()==0,'board card flags "Client requested changes"')
    pg.locator('[data-task="LUM-2"]').click(); pg.wait_for_timeout(400); D=pg.get_by_role('dialog',name='Cart & checkout redesign')
    check('shipping cost earlier' in D.get_by_test_id('client-feedback-callout').inner_text(),'task detail shows the client feedback callout')
    h=D.get_by_test_id('task-history').inner_text(); check('requested changes' in h and 'shipping cost earlier' in h and 'Client' in h,'history records the change request with feedback: %r'%h.replace('\n',' ')[:160])
    check('faster, simpler checkout' in D.get_by_test_id('client-description').inner_text(),'staff see "What the client sees"')
    D.get_by_role('button',name='Close').first.click(); pg.wait_for_timeout(200)
    pg.locator('[data-task="LUM-3"]').click(); pg.wait_for_timeout(300); D=pg.get_by_role('dialog',name='Wishlist for logged-in shoppers'); check('approved this deliverable' in D.get_by_test_id('task-history').inner_text(),'history records the approval'); D.get_by_role('button',name='Close').first.click()
    pg.get_by_label(re.compile('Notifications')).first.click(); pg.wait_for_timeout(300); nt=pg.locator('.ap-dd__panel').last.inner_text()
    print('   NOTIF:',nt.replace(chr(10),' | ')[:300]); check('Client requested changes' in nt and 'Approved by client' in nt,'admin notifications list the approval and change request')
    pg.keyboard.press('Escape')
    # dev sees it too
    sess(pg,'u2'); pg.goto(B+'/projects/lumen-storefront/board?task=LUM-2'); pg.wait_for_timeout(700)
    check('shipping cost earlier' in pg.get_by_test_id('client-feedback-callout').inner_text(),'developer on the project sees the feedback')
    pg.get_by_role('dialog').get_by_role('button',name='Close').first.click()
    # resubmit → callout clears
    sess(pg,'u1'); pg.goto(B+'/projects/lumen-storefront/board'); pg.wait_for_timeout(600)
    store(pg,"T.getState().moveTask('t2','UAT')"); pg.wait_for_timeout(200)
    check(pg.locator('[data-task="LUM-2"] [data-testid="cr-chip"]').count()==0,'resubmitting to UAT clears the change-request flag')
    # admin posts update
    pg.goto(B+'/projects/lumen-storefront/overview'); pg.wait_for_timeout(500)
    F=pg.get_by_role('form',name='Post client update'); F.get_by_role('button',name='Post update').click(); pg.wait_for_timeout(200)
    check('at least 3' in F.inner_text(),'empty client update blocked')
    F.get_by_label('Short update').fill('Wishlist is live for your review on staging.'); F.get_by_role('button',name='Post update').click(); pg.wait_for_timeout(400)
    check('Update posted' in toast(pg),'update posted: %s'%toast(pg))
    # admin portal preview
    pg.goto(B+'/portal/lumen-storefront'); pg.wait_for_timeout(600)
    check(pg.get_by_text('Client view preview').count()==1,'Admin sees "Client view preview" banner')
    ak=[a.get_attribute('data-task') for a in pg.locator('.ap-pcard').all()]; check('LUM-5' not in ak and len(ak)==8,'Admin preview still only shows client-visible tasks (%d)'%len(ak))
    sess(pg,'u2'); pg.goto(B+'/portal/lumen-storefront?task=LUM-2'); pg.wait_for_timeout(600)
    check('Only the client can approve' in pg.get_by_test_id('review-panel').inner_text() and pg.get_by_role('button',name='Approve',exact=True).count()==0,'Developer preview has no approve/request-changes actions')
    r=store(pg,"const a=T.getState();return [a.approveTask('t2'),a.requestChanges('t2','please change the colour')]"); check(not r[0]['ok'] and not r[1]['ok'],'store: Developer cannot approve or request changes')
    ctx.close()

    # ================= CLIENT sees the update + resubmission; milestone =================
    ctx,pg=mk('u7'); pg.goto(B+'/dashboard'); pg.wait_for_timeout(700)
    feed=pg.get_by_test_id('client-feed').inner_text()
    check('Project team shared a project update' in feed and 'Wishlist is live for your review' in feed and 'moved “Cart & checkout redesign” to Ready for Review' in feed,'client feed: team update + resubmission in neutral wording')
    check(pg.get_by_test_id('review-row').count()==1,'dashboard "Needs your review" lists the resubmitted item')
    pg.get_by_test_id('review-row').first.click(); pg.wait_for_timeout(500); D=pg.get_by_role('dialog',name='Cart & checkout redesign')
    check('shipping cost earlier' in D.get_by_test_id('feedback-history').inner_text() and D.get_by_role('button',name='Approve',exact=True).count()==1,'review row opens the item with past feedback and Approve available')
    D.get_by_role('button',name='Approve',exact=True).click(); pg.get_by_role('dialog',name='Approve this deliverable?').get_by_role('button',name='Yes, approve').click(); pg.wait_for_timeout(500)
    ms=store(pg,"return T.getState().activity.filter(a=>a.kind==='MILESTONE'&&a.project_id==='p1').map(a=>a.pct).sort()")
    check(ms==[25,50],'approving crossed 50%% → one new milestone entry (no duplicates): %s'%ms)
    D.get_by_role('button',name='Close').first.click(); pg.goto(B+'/projects/lumen-storefront/overview'); pg.wait_for_timeout(600)
    check('Milestone reached: 50% of deliverables approved' in pg.get_by_test_id('client-feed').inner_text(),'milestone shown in the client feed')
    check(pg.get_by_test_id('review-banner').count()==0,'review banner disappears when nothing is waiting')
    ctx.close()

    # ================= CLIENT · project overview + team rule =================
    ctx,pg=mk('u7'); pg.goto(B+'/projects/lumen-storefront/overview'); pg.wait_for_timeout(700)
    so=pg.get_by_test_id('stage-overview'); check([s.get_attribute('data-stage') for s in so.locator('[data-stage]').all()]==['PLANNED','IN_PROGRESS','READY_FOR_REVIEW','APPROVED'],'overview shows the four-stage deliverable overview')
    check('Lumen Retail Storefront' in main(pg) and 'Headless e-commerce' in main(pg) and 'Active' in main(pg) and 'days in' in main(pg) and pg.get_by_test_id('client-progress').count()==1,'overview shows name, description, status, timeline, progress')
    team=pg.locator('section',has=pg.get_by_role('heading',name='Team')).first.inner_text()
    check('Priya Nair' in team and 'Project Lead' in team and not any(n in team for n in ['Aarav','Rohan','Sneha','Admin','Developer']),'overview Team = Project Lead only: %r'%team.replace('\n',' | '))
    check(pg.locator('.ap-avatar-group').count()==0,'no team avatar stack on overview')
    pg.screenshot(path=S+'p3_overview_client.png',full_page=True)
    # no lead
    sess(pg,'u1'); pg.goto(B+'/dashboard'); pg.wait_for_timeout(400); store(pg,"P.getState().setProjectLead('p1',null)")
    for path,tid in [('/projects/lumen-storefront/overview','client-team-empty'),('/dashboard',None)]:
        sess(pg,'u7'); pg.goto(B+path); pg.wait_for_timeout(600)
        check("Your project lead hasn’t been assigned yet." in main(pg) and 'Priya' not in pg.get_by_test_id('client-team-empty').inner_text() if tid else "Your project lead hasn’t been assigned yet." in pg.get_by_test_id('dash-lead').inner_text(),'no lead → exact message on %s'%path)
    sess(pg,'u1'); pg.goto(B+'/dashboard'); pg.wait_for_timeout(300); store(pg,"P.getState().setProjectLead('p1','u2')")
    ctx.close()
    # Admin / Dev full team
    ctx,pg=mk('u1'); pg.goto(B+'/projects/lumen-storefront/overview'); pg.wait_for_timeout(600); team=pg.locator('section',has=pg.get_by_role('heading',name='Team')).first.inner_text()
    check(all(n in team for n in ['Aarav','Priya','Rohan','Sneha','Meera']),'Admin keeps the full team'); sess(pg,'u2'); pg.goto(B+'/projects/lumen-storefront/overview'); pg.wait_for_timeout(600)
    team=pg.locator('section',has=pg.get_by_role('heading',name='Team')).first.inner_text(); check(all(n in team for n in ['Aarav','Priya','Rohan','Sneha']),'Developer keeps the full team')
    ctx.close()

    # ================= Another client (Northwind) =================
    ctx,pg=mk('u8'); pg.goto(B+'/dashboard'); pg.wait_for_timeout(700); t=main(pg)
    check('Northwind' in t and 'Lumen' not in t and 'Harbor' not in t,'Northwind client sees only Northwind')
    pg.goto(B+'/portal/lumen-storefront'); pg.wait_for_timeout(300); check(err(pg)=='403','Northwind client cannot open Lumen portal')
    pg.goto(B+'/portal/northwind-fleet?task=NWD-2'); pg.wait_for_timeout(500); D=pg.get_by_role('dialog',name='Driver assignment workflow'); D.get_by_role('button',name='Approve',exact=True).click(); pg.get_by_role('dialog',name='Approve this deliverable?').get_by_role('button',name='Yes, approve').click(); pg.wait_for_timeout(400)
    check(store(pg,"const a=T.getState().tasks;return [a.find(t=>t.key==='NWD-2').status,a.find(t=>t.key==='LUM-2').status]")==['DONE','DONE'],'approving NWD-2 changes only NWD-2 (LUM-2 was already DONE from before)')
    ctx.close()

    # ================= PERSISTENCE + RESET =================
    ctx,pg=mk('u7'); pg.goto(B+'/portal/lumen-storefront'); pg.wait_for_timeout(600)
    before=store(pg,"const s=T.getState();return {st:Object.fromEntries(s.tasks.map(t=>[t.key,t.status])),cr:s.activity.filter(a=>a.kind==='CHANGES_REQUESTED').map(a=>a.detail),ap:s.activity.filter(a=>a.kind==='APPROVED').length,upd:s.activity.filter(a=>a.kind==='UPDATE').map(a=>a.text),ms:s.activity.filter(a=>a.kind==='MILESTONE').length}")
    pg.reload(); pg.wait_for_timeout(800)
    after=store(pg,"const s=T.getState();return {st:Object.fromEntries(s.tasks.map(t=>[t.key,t.status])),cr:s.activity.filter(a=>a.kind==='CHANGES_REQUESTED').map(a=>a.detail),ap:s.activity.filter(a=>a.kind==='APPROVED').length,upd:s.activity.filter(a=>a.kind==='UPDATE').map(a=>a.text),ms:s.activity.filter(a=>a.kind==='MILESTONE').length}")
    check(before==after and after['st']['LUM-2']=='DONE' and after['st']['LUM-3']=='DONE' and len(after['cr'])==1,'approvals, change requests, feedback, updates, milestones and statuses survive a refresh')
    check(phase_count(pg,'APPROVED')==4 and 'LUM-2' in phase_keys(pg,'APPROVED'),'portal renders the persisted state after refresh')
    # Phase 1/2 data intact
    chk=store(pg,"return {p:P.getState().projects.length,m:P.getState().members.length,t:T.getState().tasks.length,l:T.getState().timeLogs.length,s:T.getState().sprints.length}")
    check(chk=={'p':5,'m':21,'t':25,'l':17,'s':5},'Phase 1/2 data intact after reload: %s'%chk)
    sess(pg,'u1'); pg.goto(B+'/dashboard'); pg.wait_for_timeout(500); reset(pg)
    after=store(pg,"const s=T.getState();return {l2:s.tasks.find(t=>t.key==='LUM-2').status,l3:s.tasks.find(t=>t.key==='LUM-3').status,n2:s.tasks.find(t=>t.key==='NWD-2').status,cr:s.activity.filter(a=>a.kind==='CHANGES_REQUESTED').length,upd:s.activity.filter(a=>a.kind==='UPDATE').length,tasks:s.tasks.length,ms:s.activity.filter(a=>a.kind==='MILESTONE').length}")
    check(after=={'l2':'UAT','l3':'UAT','n2':'UAT','cr':0,'upd':1,'tasks':25,'ms':2},'Reset Demo Data restores the portal data: %s'%after)
    pg.reload(); pg.wait_for_timeout(500); check(store(pg,"return T.getState().tasks.find(t=>t.key==='LUM-2').status")=='UAT','reset survives a refresh')
    ctx.close()

    # ================= archived project: decisions are closed =================
    ctx,pg=mk('u1'); pg.goto(B+'/dashboard'); pg.wait_for_timeout(400)
    store(pg,"T.getState().moveTask('t2','UAT');P.getState().setProjectStatus('p1','ARCHIVED')"); sess(pg,'u7'); pg.goto(B+'/projects/lumen-storefront/overview'); pg.wait_for_timeout(500)
    r=store(pg,"const a=T.getState();return [a.approveTask('t2'),a.requestChanges('t2','please change the colour')]")
    check(not r[0]['ok'] and not r[1]['ok'] and store(pg,"return T.getState().tasks.find(t=>t.key==='LUM-2').status")=='UAT','archived project: client approve / request changes refused, status unchanged')
    pg.goto(B+'/portal/lumen-storefront'); pg.wait_for_timeout(500); check(pg.locator('.ap-pcard').count()>0 and pg.get_by_test_id('review-banner').count()==0,'archived portal is still readable, with no review banner')
    sess(pg,'u1'); pg.goto(B+'/dashboard'); pg.wait_for_timeout(300); store(pg,"P.getState().setProjectStatus('p1','ACTIVE')"); ctx.close()

    # ================= corrupted activity does not break the portal =================
    ctx,pg=mk('u7'); pg.goto(B+'/dashboard'); pg.evaluate("localStorage.setItem('mova:activity','{bad json')"); pg.reload(); pg.wait_for_timeout(700)
    check(err(pg) is None and pg.get_by_test_id('client-feed').count()==1,'corrupted saved activity falls back to defaults'); pg.evaluate("localStorage.removeItem('mova:activity')")
    ctx.close()

    # ================= LAYOUT: tablet + mobile =================
    pages={'u7':['/dashboard','/projects','/projects/lumen-storefront/overview','/portal/lumen-storefront','/portal/lumen-storefront?task=LUM-2'],'u1':['/portal/lumen-storefront','/projects/lumen-storefront/overview','/projects/lumen-storefront/board?task=LUM-2'],'u2':['/portal/lumen-storefront','/projects/lumen-storefront/board']}
    for w,h,tag in [(1440,900,'d'),(820,1100,'t'),(390,844,'m')]:
        for uid,urls in pages.items():
            ctx,pg=mk(uid,w,h); bad=[]
            for u in urls:
                pg.goto(B+u); pg.wait_for_timeout(500)
                ov=pg.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth")
                if ov>1: bad.append((u,ov))
                if tag=='m' and uid=='u7': pg.screenshot(path=S+'p3_m_%s.png'%re.sub(r'[^a-z0-9]+','_',u.strip('/')),full_page=False)
                if tag=='t' and uid=='u7' and u=='/portal/lumen-storefront': pg.screenshot(path=S+'p3_t_portal.png')
            check(not bad,'no horizontal overflow @%dpx for %s %s'%(w,uid,bad)); ctx.close()
    # mobile portal: stage tabs
    ctx,pg=mk('u7',390,844); pg.goto(B+'/portal/lumen-storefront'); pg.wait_for_timeout(600)
    vis=[s.get_attribute('data-phase') for s in pg.locator('.ap-pcol').all() if s.is_visible()]
    check(vis==['READY_FOR_REVIEW'],'mobile: one stage at a time, starting at Ready for Review: %s'%vis)
    pg.get_by_role('tab',name=re.compile('^Planned')).click(); pg.wait_for_timeout(200); vis=[s.get_attribute('data-phase') for s in pg.locator('.ap-pcol').all() if s.is_visible()]; check(vis==['PLANNED'],'mobile: stage tabs switch the list')
    pg.goto(B+'/projects/lumen-storefront/overview'); pg.wait_for_timeout(500); team=pg.locator('section',has=pg.get_by_role('heading',name='Team')).first.inner_text(); check('Priya Nair' in team and 'Rohan' not in team,'mobile Team = lead only')
    ctx.close()
    br.close()
print('FAILS:',len(fails)); [print(' -',f) for f in fails]; print('CONSOLE:',logs)
