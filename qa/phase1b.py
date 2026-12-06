import re,json
from playwright.sync_api import sync_playwright
B='http://127.0.0.1:5173'; S='/tmp/qa/shots/'
fails=[];logs=[]
def check(c,m):
    print(('PASS ' if c else 'FAIL ')+m)
    if not c: fails.append(m)
def names(pg): return [h.inner_text().strip() for h in pg.locator('.ap-proj-card h3').all()]
def err(pg): return pg.locator('.ap-error__code').inner_text() if pg.locator('.ap-error__code').count() else None
def login_as(pg,uid):
    if pg.url=='about:blank': pg.goto(B+'/login')
    pg.evaluate("u=>localStorage.setItem('ap-session',JSON.stringify({state:{userId:u},version:0}))",uid)
with sync_playwright() as p:
    br=p.chromium.launch()
    def mk(w=1440,h=900):
        c=br.new_context(viewport={'width':w,'height':h}); pg=c.new_page()
        pg.on('console',lambda m: logs.append((m.type,m.text[:200])) if m.type in('error','warning') else None)
        pg.on('pageerror',lambda e: logs.append(('pageerror',str(e)[:200])))
        return c,pg
    ctx,pg=mk()
    # ---- BRANDING: login ----
    pg.goto(B+'/login'); pg.wait_for_timeout(500)
    check(pg.title().startswith('MOVA'),'tab title: %s'%pg.title())
    check(pg.evaluate("document.querySelector('meta[name=description]').content").startswith('MOVA'),'meta description MOVA')
    t=pg.locator('body').inner_text()
    check('MOVA' in t and 'Northstar' not in t,'login shows MOVA, no Northstar')
    pg.screenshot(path=S+'b_login.png')
    # ---- first run: defaults loaded, nothing saved yet ----
    login_as(pg,'u1'); pg.goto(B+'/projects'); pg.wait_for_timeout(500)
    check(len(names(pg))==4,'first run -> defaults (4 active)')
    t=pg.locator('body').inner_text(); check('MOVA' in pg.locator('.ap-sidebar').inner_text() and 'Northstar' not in t,'sidebar MOVA, no Northstar on projects')
    pg.screenshot(path=S+'b_projects_admin.png')
    # ---- create + edit + members + archive, then refresh ----
    pg.get_by_role('button',name='New project').click(); pg.wait_for_timeout(300)
    pg.get_by_label(re.compile('Project name')).fill('Persist Test App'); pg.get_by_label(re.compile('Description')).fill('Checks that data survives a refresh.')
    pg.get_by_label(re.compile('Project type')).select_option('CLIENT_WORK'); pg.get_by_label(re.compile('^Client')).fill('Lumen Retail'); pg.wait_for_timeout(150)
    pg.locator('.ap-check-row',has_text='Meera Kapoor').click(); pg.locator('.ap-check-row',has_text='Rohan Das').click()
    pg.get_by_role('button',name='Create project').click(); pg.wait_for_timeout(600)
    check('Persist Test App' in names(pg),'created')
    # edit Atlas description? use Lumen: edit name via overview
    pg.goto(B+'/projects/persist-test-app/overview'); pg.wait_for_timeout(500)  # also a reload
    check('Persist Test App' in pg.locator('h1').inner_text(),'created project survives reload (direct url)')
    pg.get_by_role('button',name='Edit').click(); pg.wait_for_timeout(300)
    pg.get_by_label(re.compile('Project name')).fill('Persist Test v2'); pg.get_by_role('button',name='Save changes').click(); pg.wait_for_timeout(400)
    pg.get_by_role('link',name='Members',exact=True).click(); pg.wait_for_timeout(500)
    pg.locator('.ap-row',has_text='Sneha Iyer').get_by_role('button',name='Add').click(); pg.wait_for_timeout(250)
    pg.get_by_label('Mark Sneha Iyer as Project Lead').click(); pg.wait_for_timeout(200)
    pg.locator('.ap-sidebar a',has_text='Atlas Analytics').click(); pg.wait_for_timeout(300)  # go archive Atlas via list
    pg.goto(B+'/projects'); pg.wait_for_timeout(500)
    pg.get_by_label('Actions for Pulse CRM').click(); pg.get_by_role('menuitem',name=re.compile('Archive')).click(); pg.wait_for_timeout(200)
    pg.get_by_role('button',name='Archive project').click(); pg.wait_for_timeout(300)
    keys=pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('mova:'))")
    check(sorted(keys)==['mova:activity','mova:members','mova:projects'],'storage keys written: %s'%keys)
    pg.reload(); pg.wait_for_timeout(600)
    n=names(pg)
    check('Persist Test v2' in n and 'Pulse CRM' not in n and len(n)==4,'after refresh: edit kept, Pulse archived: %s'%n)
    pg.get_by_role('tab',name=re.compile('Archived')).click(); pg.wait_for_timeout(200)
    check(sorted(names(pg))==['Harbor Mobile App','Pulse CRM'],'archived tab after refresh: %s'%names(pg))
    pg.goto(B+'/projects/persist-test-app/members'); pg.wait_for_timeout(500)
    b=pg.locator('main').inner_text()
    check('Sneha Iyer' in b and pg.get_by_label('Remove Project Lead label from Sneha Iyer').count()==1,'members + lead persisted')
    pg.goto(B+'/projects/persist-test-app/overview'); pg.wait_for_timeout(500)
    check('created the project' in pg.locator('main').inner_text() and 'Sneha Iyer to the team' in pg.locator('main').inner_text(),'activity persisted')
    # restore Pulse then refresh
    pg.goto(B+'/projects'); pg.get_by_role('tab',name=re.compile('Archived')).click(); pg.get_by_label('Actions for Pulse CRM').click(); pg.get_by_role('menuitem',name='Restore project').click(); pg.wait_for_timeout(300)
    pg.reload(); pg.wait_for_timeout(500)
    pg.goto(B+'/projects'); pg.wait_for_timeout(500)
    check('Pulse CRM' in names(pg),'restore persisted: %s'%names(pg))
    # dashboard consistent after refresh
    pg.goto(B+'/dashboard'); pg.wait_for_timeout(500)
    st=pg.locator('.ap-stat__value').first.inner_text(); check(st=='5','dashboard active projects = 5 after refresh (got %s)'%st)
    # ---- ROLES see persisted data correctly ----
    # Meera (u7) was added to Persist Test (Lumen Retail) -> client sees it; Daniel/Elena do not
    login_as(pg,'u7'); pg.goto(B+'/projects'); pg.wait_for_timeout(500)
    check(sorted(names(pg))==['Lumen Retail Storefront','Persist Test v2'],'CLIENT Meera sees own company projects only: %s'%names(pg))
    login_as(pg,'u8'); pg.goto(B+'/projects'); pg.wait_for_timeout(500)
    check(names(pg)==['Northwind Fleet Portal'],'CLIENT Daniel sees only Northwind: %s'%names(pg))
    pg.goto(B+'/projects/persist-test-app/overview'); pg.wait_for_timeout(400); check(err(pg)=='403','Daniel 403 on other client project')
    pg.goto(B+'/projects/atlas-analytics/overview'); pg.wait_for_timeout(400); check(err(pg)=='403','Daniel 403 on internal project')
    login_as(pg,'u2'); pg.goto(B+'/projects'); pg.wait_for_timeout(500)
    check(sorted(names(pg))==['Atlas Analytics','Lumen Retail Storefront'],'DEV Priya sees own: %s'%names(pg))
    login_as(pg,'u3'); pg.goto(B+'/projects'); pg.wait_for_timeout(500)
    check('Persist Test v2' in names(pg) and 'Pulse CRM' in names(pg),'DEV Rohan sees newly added project: %s'%names(pg))
    # ---- RESET via user menu ----
    login_as(pg,'u1'); pg.goto(B+'/projects'); pg.wait_for_timeout(500)
    pg.get_by_label('Account menu').click(); pg.get_by_role('menuitem',name='Reset demo data').click(); pg.wait_for_timeout(250)
    pg.screenshot(path=S+'b_reset_confirm.png')
    pg.get_by_role('button',name='Reset demo data').last.click(); pg.wait_for_timeout(600)
    pg.goto(B+'/projects'); pg.wait_for_timeout(500)
    check(sorted(names(pg))==sorted(['Lumen Retail Storefront','Northwind Fleet Portal','Atlas Analytics','Pulse CRM']),'reset -> original 4 active, no test project: %s'%names(pg))
    # saved copy after reset equals defaults and persists
    pg.reload(); pg.wait_for_timeout(400); check(len(names(pg))==4,'defaults after reload post-reset')
    # reset while on a created project's page must not break
    # ---- CORRUPTED DATA ----
    bad={
     'garbage':lambda: pg.evaluate("localStorage.setItem('mova:projects','{not json'); localStorage.setItem('mova:members','][')"),
     'wrong shape':lambda: pg.evaluate("localStorage.setItem('mova:projects',JSON.stringify({v:1,data:'x'}))"),
     'bad version':lambda: pg.evaluate("localStorage.setItem('mova:projects',JSON.stringify({v:99,data:[]}))"),
     'ghost member':lambda: pg.evaluate("""()=>{const p=JSON.parse(localStorage.getItem('mova:projects')||'null');}"""),
    }
    for k in ['garbage','wrong shape','bad version']:
        bad[k](); pg.reload(); pg.wait_for_timeout(500)
        check(len(names(pg))==4 and err(pg) is None,'corrupt (%s) -> safe fallback to defaults'%k)
    # structurally valid JSON but semantically bad: member -> missing project; client in wrong project; bad status
    pg.evaluate("""async()=>{const {useProjectsStore:s}=await import('/src/store/projectsStore.js');const a=s.getState();
      localStorage.setItem('mova:projects',JSON.stringify({v:1,data:a.projects}));
      localStorage.setItem('mova:members',JSON.stringify({v:1,data:[...a.members,{id:'m99',project_id:'pX',user_id:'u2',is_project_lead:false}]}))}""")
    pg.reload(); pg.wait_for_timeout(500); check(len(names(pg))==4,'ghost-project member -> discarded')
    pg.evaluate("""async()=>{const {useProjectsStore:s}=await import('/src/store/projectsStore.js');const a=s.getState();
      localStorage.setItem('mova:projects',JSON.stringify({v:1,data:a.projects}));
      localStorage.setItem('mova:members',JSON.stringify({v:1,data:[...a.members,{id:'m98',project_id:'p3',user_id:'u7',is_project_lead:false}]}))}""")
    pg.reload(); pg.wait_for_timeout(500)
    ok=pg.evaluate("""async()=>{const {useProjectsStore:s}=await import('/src/store/projectsStore.js');return !s.getState().members.some(m=>m.id==='m98')}""")
    check(ok,'saved data that breaks client isolation (Meera on internal project) -> rejected')
    pg.evaluate("localStorage.setItem('mova:projects',JSON.stringify({v:1,data:[{id:'p1',name:'x',slug:'x',key:'X',type:'CLIENT_WORK',status:'WEIRD',description:'d',client:'c'}]}))")
    pg.reload(); pg.wait_for_timeout(500); check(len(names(pg))==4,'invalid status in saved project -> defaults')
    pg.evaluate("localStorage.setItem('mova:activity','nope')"); pg.reload(); pg.wait_for_timeout(500)
    check(err(pg) is None and pg.locator('body').inner_text().count('MOVA')>0,'corrupt activity -> still loads')
    pg.evaluate("localStorage.setItem('ap-ui',JSON.stringify({state:{activeProjectId:'does-not-exist',sidebarCollapsed:false},version:0}))")
    pg.goto(B+'/dashboard'); pg.wait_for_timeout(600); check(err(pg) is None,'stale active project id in ui prefs -> no crash'); pg.screenshot(path=S+'b_dash_admin.png')
    ctx.close()

    # ---- DEV overview + isolation, desktop ----
    ctx,pg=mk(); login_as(pg,'u2'); pg.goto(B+'/projects/lumen-storefront/overview'); pg.wait_for_timeout(700)
    pg.screenshot(path=S+'b_dev_overview.png',full_page=True)
    b=pg.locator('main').inner_text()
    check('Sprint 14' in b and pg.get_by_role('button',name='Edit').count()==0 and 'Manage' not in b,'DEV overview: sprint visible, no admin controls')
    check('MOVA' in pg.locator('.ap-sidebar').inner_text(),'DEV sidebar MOVA')
    pg.goto(B+'/projects/northwind-fleet/overview'); pg.wait_for_timeout(400); check(err(pg)=='403','DEV 403 on non-member project')
    pg.goto(B+'/projects'); pg.wait_for_timeout(400); pg.screenshot(path=S+'b_dev_list.png')
    ctx.close()
    # ---- CLIENT overview + isolation, desktop ----
    ctx,pg=mk(); login_as(pg,'u7'); pg.goto(B+'/projects/lumen-storefront/overview'); pg.wait_for_timeout(700)
    pg.screenshot(path=S+'b_client_overview.png',full_page=True)
    b=pg.locator('main').inner_text()
    check('Sprint 14' not in b and 'Active sprint' not in b,'CLIENT: no sprint card')
    check('requested code review' not in b and 'created the project' not in b and 'updated the project' not in b,'CLIENT: no internal / project-admin activity')
    check(pg.get_by_role('button',name='Edit').count()==0,'CLIENT: no edit')
    tabs=[t.inner_text().strip() for t in pg.locator('.ap-tabs__tab').all()]; check('Members' not in tabs and 'Backlog & Sprints' not in tabs,'CLIENT tabs: %s'%tabs)
    for u in ['/projects/atlas-analytics/overview','/projects/northwind-fleet/overview','/projects/pulse-crm/overview','/members']:
        pg.goto(B+u); pg.wait_for_timeout(350); check(err(pg)=='403','CLIENT 403 on '+u)
    pg.goto(B+'/projects'); pg.wait_for_timeout(400); check(names(pg)==['Lumen Retail Storefront'],'CLIENT list only Lumen')
    check('Atlas' not in pg.locator('body').inner_text() and 'Pulse' not in pg.locator('body').inner_text(),'CLIENT: no internal names anywhere on page')
    pg.get_by_label('Switch project').click(); sw=pg.locator('.ap-dd__panel').inner_text(); check('Atlas' not in sw and 'Northwind' not in sw,'CLIENT switcher clean'); pg.keyboard.press('Escape')
    pg.screenshot(path=S+'b_client_list.png'); ctx.close()
    # ---- MOBILE for each role ----
    for role,uid in [('admin','u1'),('dev','u2'),('client','u7')]:
        ctx,pg=mk(390,844); login_as(pg,uid)
        for nm,u in [('list','/projects'),('overview','/projects/lumen-storefront/overview'),('dash','/dashboard')]:
            pg.goto(B+u); pg.wait_for_timeout(600)
            ov=pg.evaluate("document.documentElement.scrollWidth - window.innerWidth"); check(ov<=1,'mobile %s %s: no horizontal overflow (%s)'%(role,nm,ov))
            pg.screenshot(path=S+'b_m_%s_%s.png'%(role,nm),full_page=(nm!='dash'))
        if role=='admin':
            pg.goto(B+'/projects/lumen-storefront/members'); pg.wait_for_timeout(500); pg.screenshot(path=S+'b_m_admin_members.png',full_page=True)
            pg.goto(B+'/projects'); pg.wait_for_timeout(400); pg.get_by_role('button',name='New project').click(); pg.wait_for_timeout(400); pg.screenshot(path=S+'b_m_admin_create.png')
            pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
            pg.get_by_label('Open menu').click(); pg.wait_for_timeout(300); pg.screenshot(path=S+'b_m_admin_drawer.png')
        ctx.close()
    br.close()
print('FAILS:',len(fails)); [print(' -',f) for f in fails]; print('CONSOLE:',logs)
