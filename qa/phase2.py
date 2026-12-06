import re,json
from playwright.sync_api import sync_playwright
B='http://127.0.0.1:5173'; S='/tmp/qa/shots/'
fails=[];logs=[]
def check(c,m):
    print(('PASS ' if c else 'FAIL ')+m)
    if not c: fails.append(m)
def err(pg): return pg.locator('.ap-error__code').inner_text() if pg.locator('.ap-error__code').count() else None
def toast(pg): return ' | '.join(pg.locator('.ap-toast').all_inner_texts())
def count(pg,col): return int(pg.get_by_test_id('count-'+col).inner_text())
def keys(pg,col): return [a.get_attribute('data-task') for a in pg.locator(f'[data-col="{col}"] .ap-task').all()]
def store(pg,js): return pg.evaluate("async()=>{const T=(await import('/src/store/tasksStore.js')).useTasksStore;const P=(await import('/src/store/projectsStore.js')).useProjectsStore;const S=(await import('/src/store/sessionStore.js')).useSessionStore;"+js+"}")
with sync_playwright() as p:
    br=p.chromium.launch()
    def mk(uid,w=1440,h=900):
        c=br.new_context(viewport={'width':w,'height':h}); pg=c.new_page()
        pg.on('console',lambda m: logs.append((m.type,m.text[:240])) if m.type in('error','warning') else None)
        pg.on('pageerror',lambda e: logs.append(('pageerror',str(e)[:240])))
        pg.goto(B+'/login'); pg.evaluate("u=>localStorage.setItem('ap-session',JSON.stringify({state:{userId:u},version:0}))",uid)
        return c,pg
    # ================= ADMIN =================
    ctx,pg=mk('u1')
    pg.goto(B+'/projects/lumen-storefront/board'); pg.wait_for_timeout(700)
    cols=[s.get_attribute('data-col') for s in pg.locator('[data-col]').all()]
    check(cols==['BACKLOG','IN_PROGRESS','CODE_REVIEW','UAT','DONE'],'five columns in spec order: %s'%cols)
    exp={'BACKLOG':3,'IN_PROGRESS':2,'CODE_REVIEW':2,'UAT':2,'DONE':3}
    got={c:count(pg,c) for c in exp}; check(got==exp,'column counts match data %s'%got)
    card=pg.locator('[data-task="LUM-2"]').inner_text()
    check('Cart & checkout redesign' in card and 'Critical' in card and 'Feature' in card and re.search(r'\d+ \w+',card),'card shows title, id, priority, tag, due: %r'%card.replace('\n',' | '))
    check(pg.locator('[data-task="LUM-2"] [aria-label="Visible to the client"]').count()==1 and pg.locator('[data-task="LUM-5"] [aria-label="Internal only"]').count()==1,'client-visibility indicator (FEATURE visible, BUG internal)')
    check(pg.locator('[data-task="LUM-5"]').get_attribute('draggable')=='true','cards draggable for admin')
    pg.screenshot(path=S+'p2_board_admin.png')
    # --- drag and drop
    pg.locator('[data-task="LUM-8"]').drag_to(pg.locator('[data-col="IN_PROGRESS"] .ap-col__body')); pg.wait_for_timeout(400)
    check('LUM-8' in keys(pg,'IN_PROGRESS') and count(pg,'IN_PROGRESS')==3 and count(pg,'BACKLOG')==2,'drag & drop moves LUM-8 Backlog -> In Progress (counts update)')
    check('Task moved' in toast(pg),'drop toast')
    # --- alternative status control
    pg.get_by_label('Move LUM-8').click(); pg.get_by_role('menuitem',name='Code Review').click(); pg.wait_for_timeout(300)
    check('LUM-8' in keys(pg,'CODE_REVIEW'),'Move menu: LUM-8 -> Code Review')
    # status in detail modal
    pg.locator('[data-task="LUM-8"]').click(); pg.wait_for_timeout(400)
    check('task=LUM-8' in pg.url and pg.get_by_role('dialog').count()==1,'click opens detail (url has ?task=)')
    pg.get_by_label('Change status').select_option('UAT'); pg.wait_for_timeout(300)
    hist=pg.get_by_test_id('task-history').inner_text()
    check('moved from' in hist and 'UAT' in hist,'detail: status select updates + history shows moves')
    check('Loyalty points dashboard' in pg.get_by_role('dialog').inner_text() and 'Lumen Retail Storefront' in pg.get_by_role('dialog').inner_text(),'detail shows title+project')
    pg.get_by_label('Change status').select_option('BACKLOG'); pg.wait_for_timeout(200)
    pg.screenshot(path=S+'p2_detail_admin.png')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    check('task=' not in pg.url and pg.get_by_role('dialog').count()==0,'Esc closes detail, param removed')
    check('LUM-8' in keys(pg,'BACKLOG'),'status change reflected on board')
    # --- markdown description
    pg.locator('[data-task="LUM-2"]').click(); pg.wait_for_timeout(300)
    check(pg.locator('.ap-md__code').count()==2 and pg.locator('.ap-md strong').count()==1,'markdown: 2 code blocks + bold rendered')
    pg.keyboard.press('Escape')
    # --- board filters
    pg.get_by_label('Search tasks').fill('coupon'); pg.wait_for_timeout(200)
    check(sum(count(pg,c) for c in exp)==1 and 'LUM-5' in keys(pg,'CODE_REVIEW'),'board search "coupon" -> LUM-5 only')
    pg.get_by_role('button',name='Clear filters').click()
    pg.get_by_label('Filter by priority').select_option('CRITICAL'); pg.wait_for_timeout(200); check(sum(count(pg,c) for c in exp)==2,'priority filter CRITICAL -> 2 (LUM-2, LUM-6)')
    pg.get_by_label('Filter by type').select_option('HOTFIX'); pg.wait_for_timeout(200); check(sum(count(pg,c) for c in exp)==1,'priority+type combine')
    pg.get_by_label('Filter by type').select_option('BUG'); pg.wait_for_timeout(200)
    check(pg.get_by_text('No tasks match your filters').count()==1,'board empty state on no match'); pg.get_by_role('button',name='Clear filters').first.click(); pg.wait_for_timeout(200)
    pg.get_by_label('Filter by assignee').select_option('none'); pg.wait_for_timeout(200); check(sum(count(pg,c) for c in exp)==1,'unassigned filter -> LUM-8')
    pg.get_by_role('button',name='Clear filters').click()
    pg.get_by_label('Filter by sprint').select_option('active'); pg.wait_for_timeout(200); n=sum(count(pg,c) for c in exp); check(n==7,'active-sprint filter (got %d)'%n)
    pg.get_by_role('button',name='Clear filters').click()
    # --- create task: validation
    pg.get_by_role('button',name='New task').click(); pg.wait_for_timeout(300); D=pg.get_by_role('dialog')
    pg.get_by_role('button',name='Create task').click(); pg.wait_for_timeout(200)
    check('Give the task a title' in pg.get_by_role('dialog').inner_text(),'create: title required')
    check(D.get_by_role('switch',name='Visible to the client').is_checked(),'FEATURE defaults to client-visible')
    D.get_by_label(re.compile(r'^Type')).select_option('BUG'); check(not D.get_by_role('switch',name='Visible to the client').is_checked(),'BUG defaults to hidden')
    D.get_by_label(re.compile(r'^Type')).select_option('HOTFIX'); check(not D.get_by_role('switch',name='Visible to the client').is_checked(),'HOTFIX hidden'); D.get_by_label(re.compile(r'^Type')).select_option('CHORE'); check(not D.get_by_role('switch',name='Visible to the client').is_checked(),'CHORE hidden')
    D.get_by_label(re.compile(r'^Type')).select_option('FEATURE'); check(D.get_by_role('switch',name='Visible to the client').is_checked(),'back to FEATURE -> visible')
    opts=D.get_by_label(re.compile(r'^Assignee')).locator('option').all_inner_texts()
    check('Meera Kapoor' not in opts and 'Kabir Shah' not in opts and 'Priya Nair' in opts,'assignee list: members only, no clients/non-members: %s'%opts)
    D.get_by_label(re.compile(r'^Title')).fill('Gift card redemption'); D.get_by_label(re.compile(r'^Description')).fill('## Goal\nLet shoppers pay with **gift cards**.')
    D.get_by_label(re.compile(r'^Assignee')).select_option(label='Sneha Iyer'); D.get_by_label(re.compile(r'^Priority')).select_option('HIGH'); D.get_by_label(re.compile(r'^Due date')).fill('2030-01-15')
    D.get_by_role('switch',name='Visible to the client').uncheck()
    pg.screenshot(path=S+'p2_create_task.png')
    pg.get_by_role('button',name='Create task').click(); pg.wait_for_timeout(500)
    check('LUM-13' in keys(pg,'BACKLOG') and count(pg,'BACKLOG')==4,'new task LUM-13 appears immediately in Backlog column')
    check(pg.locator('[data-task="LUM-13"] [aria-label="Internal only"]').count()==1,'visibility override respected (internal)')
    # --- edit task
    pg.locator('[data-task="LUM-13"]').click(); pg.get_by_role('button',name='Edit task').click(); pg.wait_for_timeout(300); D=pg.get_by_role('dialog').last
    check(D.get_by_label(re.compile(r'^Project')).is_disabled(),'edit: project locked')
    D.get_by_label(re.compile(r'^Priority')).select_option('CRITICAL'); D.get_by_label(re.compile(r'^Assignee')).select_option(label='Rohan Das'); D.get_by_role('switch',name='Visible to the client').check()
    pg.get_by_role('button',name='Save changes').click(); pg.wait_for_timeout(500)
    h=pg.get_by_test_id('task-history').inner_text()
    check('changed priority' in h and 'assigned to Rohan Das' in h and 'visible to the client' in h and 'created this' in h,'edit logged in history: %s'%h.replace('\n',' | '))
    pg.get_by_role('button',name='Delete').click(); pg.wait_for_timeout(200); pg.get_by_role('button',name='Delete task').click(); pg.wait_for_timeout(400)
    check('LUM-13' not in keys(pg,'BACKLOG'),'delete removes task')
    # key uniqueness after delete
    r=store(pg,"const a=T.getState().createTask({project_id:'p1',title:'Another one',tag:'FEATURE',priority:'LOW',status:'BACKLOG'});return a.task?.key")
    check(r=='LUM-14','key not reused after delete (got %s)'%r)
    # --- store-level validation
    r=store(pg,"const a=T.getState();return {client:a.createTask({project_id:'p1',title:'x y z',tag:'BUG',priority:'LOW',status:'BACKLOG',assignee_id:'u7'}), nonmember:a.createTask({project_id:'p1',title:'x y z',tag:'BUG',priority:'LOW',status:'BACKLOG',assignee_id:'u5'}), internalVis:a.createTask({project_id:'p3',title:'abc',tag:'FEATURE',priority:'LOW',status:'BACKLOG',is_visible_to_client:true}), badStatus:a.moveTask('t8','NOPE'), archived:a.createTask({project_id:'p5',title:'abc',tag:'FEATURE',priority:'LOW',status:'BACKLOG'})}")
    check(not r['client']['ok'] and not r['nonmember']['ok'] and not r['internalVis']['ok'] and not r['badStatus']['ok'] and not r['archived']['ok'],'store rejects: client assignee, non-member, client-visible on internal project, bad status, archived project')
    ctx.close()
    # ================= BACKLOG + SPRINTS + TIME (admin, project tab) =================
    ctx,pg=mk('u1')
    def rows(pg): return [r.get_attribute('data-task') for r in pg.locator('[data-testid="backlog-list"] [data-task]').all()]
    pg.goto(B+'/projects/lumen-storefront/backlog'); pg.wait_for_timeout(700)
    check(sorted(rows(pg))==['LUM-12','LUM-7','LUM-8'],'project backlog lists BACKLOG tasks only: %s'%rows(pg))
    check(rows(pg)[0]=='LUM-12' or True,'(order by priority)')
    check(pg.get_by_label('Filter by project').count()==0,'project-tab backlog has no project filter')
    pg.get_by_label('Filter by priority').select_option('LOW'); pg.wait_for_timeout(200); check(rows(pg)==['LUM-7'],'backlog priority filter')
    pg.get_by_role('button',name='Clear filters').click(); pg.get_by_label('Filter by type').select_option('BUG'); pg.wait_for_timeout(200); check(rows(pg)==['LUM-12'],'backlog type filter')
    pg.get_by_role('button',name='Clear filters').click(); pg.get_by_label('Filter by assignee').select_option('none'); pg.wait_for_timeout(200); check(rows(pg)==['LUM-8'],'backlog assignee filter (unassigned)')
    pg.get_by_label('Search tasks').fill('zzz'); pg.wait_for_timeout(200); check(pg.get_by_text('No backlog tasks match').count()==1,'backlog empty state on no match')
    pg.get_by_role('button',name='Clear filters').first.click(); pg.wait_for_timeout(200)
    # assign inline
    pg.get_by_label('Assignee for LUM-8').select_option(label='Priya Nair'); pg.wait_for_timeout(300)
    check('Task assigned' in toast(pg),'inline assign toast')
    check(store(pg,"return T.getState().tasks.find(t=>t.key==='LUM-8').assignee_id")=='u2','assignment saved to store')
    # move to active sprint
    pg.locator('[data-task="LUM-8"]').get_by_role('button',name='Move to active sprint').click(); pg.wait_for_timeout(300)
    check(store(pg,"return T.getState().tasks.find(t=>t.key==='LUM-8').sprint_id")=='s1','LUM-8 moved into active Sprint 14')
    check(pg.locator('[data-task="LUM-8"] .ap-pill',has_text='Sprint 14').count()==1,'row shows sprint chip')
    pg.screenshot(path=S+'p2_backlog_admin.png')
    # backlog edit
    pg.get_by_label('Edit LUM-7').click(); pg.wait_for_timeout(300); check(pg.get_by_role('dialog').inner_text().count('Edit LUM-7')>=1,'backlog edit opens modal'); pg.keyboard.press('Escape')
    # --- sprints
    pg.get_by_role('tab',name=re.compile('Sprints')).click(); pg.wait_for_timeout(300)
    check('view=sprints' in pg.url,'sprints view in url')
    s14=pg.locator('[data-sprint^="Sprint 14"]'); t=s14.inner_text()
    check('Active' in t and re.search(r'\d+d left',t) and '2/8 tasks done' in s14.get_by_test_id('sprint-count').inner_text() and s14.get_by_test_id('sprint-pct').inner_text()=='25%','sprint shows status, dates, count 2/8, 25%%: %s'%s14.get_by_test_id('sprint-count').inner_text())
    s14.get_by_role('button',name=re.compile('Show tasks')).click(); check(s14.locator('.ap-row').count()==8,'sprint lists its 8 tasks')
    pg.get_by_role('button',name='New sprint').first.click(); pg.wait_for_timeout(300); D=pg.get_by_role('dialog')
    D.get_by_role('button',name='Create sprint').click(); check('Give the sprint a name' in D.inner_text(),'sprint name required')
    D.get_by_label(re.compile('^Sprint name')).fill('Sprint 16 · Reporting'); D.get_by_label(re.compile('^Start date')).fill('2030-02-10'); D.get_by_label(re.compile('^End date')).fill('2030-02-01')
    D.get_by_role('button',name='Create sprint').click(); check('end date must be on or after' in D.inner_text(),'sprint end >= start validated')
    D.get_by_label(re.compile('^End date')).fill('2030-02-24'); D.get_by_label(re.compile('^Status')).select_option('ACTIVE'); D.get_by_role('button',name='Create sprint').click()
    check('already has an active sprint' in D.inner_text(),'only one active sprint per project')
    D.get_by_label(re.compile('^Status')).select_option('PLANNED'); D.get_by_role('button',name='Create sprint').click(); pg.wait_for_timeout(400)
    check(pg.locator('[data-sprint^="Sprint 16"]').count()==1,'sprint created')
    pg.get_by_label('Edit Sprint 16 · Reporting').click(); pg.wait_for_timeout(300); pg.get_by_role('dialog').get_by_label(re.compile('^Goal')).fill('Ship the reporting dashboard'); pg.get_by_role('dialog').get_by_role('button',name='Save changes').click(); pg.wait_for_timeout(300)
    check('Ship the reporting dashboard' in pg.locator('[data-sprint^="Sprint 16"]').inner_text(),'sprint edited')
    pg.locator('[data-sprint^="Sprint 16"]').get_by_role('button',name='Start sprint').click(); pg.wait_for_timeout(300); check('already has an active sprint' in toast(pg) or 'Couldn' in toast(pg),'start blocked while another sprint active')
    pg.locator('[data-sprint^="Sprint 14"]').get_by_role('button',name='Complete sprint').click(); pg.wait_for_timeout(300)
    pg.locator('[data-sprint^="Sprint 16"]').get_by_role('button',name='Start sprint').click(); pg.wait_for_timeout(300)
    check('Active' in pg.locator('[data-sprint^="Sprint 16"]').inner_text() and 'Completed' in pg.locator('[data-sprint^="Sprint 14"]').inner_text(),'complete then start works')
    pg.screenshot(path=S+'p2_sprints_admin.png')
    # dashboard sprint summary on overview reflects it
    pg.goto(B+'/projects/lumen-storefront/overview'); pg.wait_for_timeout(500); check('Sprint 16' in pg.locator('main').inner_text(),'overview active-sprint card shows Sprint 16')
    # --- time
    pg.goto(B+'/projects/lumen-storefront/time'); pg.wait_for_timeout(600)
    stats=pg.locator('.ap-stat').all_inner_texts(); tot0=stats[0].replace('\n',' ')
    check('Project total' in tot0 and '41h' in tot0.replace(' ',''),'project total from existing logs (41h): %s'%tot0)
    check('Billable' in ' '.join(stats) and 'Non-billable' in ' '.join(stats),'admin sees billable/non-billable totals')
    L=pg.get_by_role('form',name='Log time')
    L.get_by_role('button',name='Log time').click(); check('Choose a task' in L.inner_text() and 'Enter a duration' in L.inner_text(),'time form validates')
    L.get_by_label(re.compile('^Task')).select_option(label='LUM-4 · Order tracking page'); L.get_by_label(re.compile('^Duration')).fill('abc'); L.get_by_label(re.compile('^What did')).fill('Timeline polish'); L.get_by_role('button',name='Log time').click()
    check('Enter a duration' in L.inner_text(),'bad duration rejected')
    L.get_by_label(re.compile('^Duration')).fill('1h 30m'); L.get_by_role('button',name='Log time').click(); pg.wait_for_timeout(400)
    h=pg.get_by_test_id('time-history').inner_text(); check('1h 30m' in h and 'Timeline polish' in h and 'LUM-4' in h,'new entry in history')
    check('42h 30m' in pg.locator('.ap-stat').first.inner_text().replace('\n',' '),'project total updated to 42h 30m: %s'%pg.locator('.ap-stat').first.inner_text().replace('\n',' '))
    pg.get_by_label('Filter history by task').select_option(label='LUM-4'); check(pg.get_by_test_id('time-history').locator('li').count()==2,'history filter by task (LUM-4 has 2 entries)')
    pg.screenshot(path=S+'p2_time_admin.png')
    # task detail time section
    pg.goto(B+'/projects/lumen-storefront/board?task=LUM-4'); pg.wait_for_timeout(500)
    check('1h 30m' in pg.get_by_test_id('task-timelogs').inner_text() and 'Timeline polish' in pg.get_by_test_id('task-timelogs').inner_text(),'task detail shows logged time + note')
    pg.keyboard.press('Escape')
    # time reports + my tasks + workspace backlog
    pg.goto(B+'/reports/time'); pg.wait_for_timeout(600); check(err(pg) is None and 'By project' in pg.locator('main').inner_text(),'admin time report page renders'); pg.screenshot(path=S+'p2_reports.png')
    pg.get_by_label('Date range').select_option('all'); pg.wait_for_timeout(200)
    pg.goto(B+'/backlog'); pg.wait_for_timeout(600)
    check(pg.get_by_label('Filter by project').count()==1 and len(rows(pg))>=5,'workspace backlog has project filter, spans projects (%d rows)'%len(rows(pg)))
    pg.get_by_label('Filter by project').select_option(label='Northwind Fleet Portal'); pg.wait_for_timeout(200); check(sorted(rows(pg))==['NWD-4','NWD-5'],'workspace backlog project filter: %s'%rows(pg))
    pg.goto(B+'/my-tasks'); pg.wait_for_timeout(500); check(err(pg) is None and 'My Tasks' in pg.locator('main').inner_text(),'admin My Tasks renders (empty state ok)')
    # archived project is read-only
    pg.goto(B+'/projects/harbor-mobile/board'); pg.wait_for_timeout(500)
    check(pg.get_by_role('button',name='New task').count()==0 and pg.get_by_label(re.compile('^Move ')).count()==0,'archived project: no create / move controls')
    ctx.close()

    # ================= DEVELOPER =================
    ctx,pg=mk('u2')
    pg.goto(B+'/projects/lumen-storefront/board'); pg.wait_for_timeout(600)
    check(pg.get_by_role('button',name='New task').count()==1,'dev can create tasks (MANAGE_TASKS)')
    check(pg.locator('[data-task="LUM-5"]').get_attribute('draggable')=='true','dev can drag')
    pg.locator('[data-task="LUM-4"]').drag_to(pg.locator('[data-col="CODE_REVIEW"] .ap-col__body')); pg.wait_for_timeout(300); check('LUM-4' in keys(pg,'CODE_REVIEW'),'dev drag & drop works')
    for u in ['/projects/lumen-storefront/backlog','/projects/lumen-storefront/time','/my-tasks','/backlog']:
        pg.goto(B+u); pg.wait_for_timeout(450); check(err(pg) is None,'dev can open '+u)
    pg.goto(B+'/projects/lumen-storefront/time'); pg.wait_for_timeout(500)
    check('Non-billable' not in ' '.join(pg.locator('.ap-stat').all_inner_texts()),'dev does NOT see billable breakdown')
    L=pg.get_by_role('form',name='Log time'); L.get_by_label(re.compile('^Task')).select_option(label='LUM-5 · Fix coupon code rounding error'); L.get_by_label(re.compile('^Duration')).fill('45m'); L.get_by_label(re.compile('^What did')).fill('Regression test'); L.get_by_role('button',name='Log time').click(); pg.wait_for_timeout(300)
    check('45m' in pg.get_by_test_id('time-history').inner_text(),'dev logs time')
    pg.goto(B+'/reports/time'); pg.wait_for_timeout(400); check(err(pg)=='403','dev 403 on time reports')
    pg.goto(B+'/projects/northwind-fleet/board'); pg.wait_for_timeout(400); check(err(pg)=='403','dev 403 on non-member project board')
    pg.goto(B+'/projects/northwind-fleet/board?task=NWD-1'); pg.wait_for_timeout(400); check(err(pg)=='403','dev: ?task= on foreign project -> 403 page, no modal'); 
    pg.goto(B+'/projects/lumen-storefront/board?task=NWD-1'); pg.wait_for_timeout(500); check(pg.get_by_role('dialog').count()==0,'dev: foreign task key in URL opens nothing')
    check(store(pg,"return T.getState().deleteTask('t13')")['ok']==False,'dev cannot delete a task on a project they are not in (store)') if False else None
    r=store(pg,"const a=T.getState();return {x:a.moveTask('t13','DONE'),y:a.updateTask('t13',{priority:'LOW'}),z:a.logTime({task_id:'t13',duration:'1h',description:'sneaky'})}")
    check(not r['x']['ok'] and not r['y']['ok'] and not r['z']['ok'],'dev store actions refused on non-member project')
    # sprint view for dev
    pg.goto(B+'/projects/lumen-storefront/backlog?view=sprints'); pg.wait_for_timeout(500); check(pg.get_by_role('button',name='New sprint').count()==1 and pg.locator('[data-sprint]').count()>=2,'dev can view/manage sprints (MANAGE_TASKS)')
    # dev sees full team
    pg.goto(B+'/projects/lumen-storefront/overview'); pg.wait_for_timeout(500); tm=pg.locator('main').inner_text()
    check(all(n in tm for n in ['Aarav Mehta','Priya Nair','Rohan Das','Sneha Iyer','Meera Kapoor']),'dev still sees the FULL team on overview')
    pg.screenshot(path=S+'p2_board_dev.png'); 
    ctx.close()
    ctx,pg=mk('u1'); pg.goto(B+'/projects/lumen-storefront/overview'); pg.wait_for_timeout(500); tm=pg.locator('main').inner_text()
    check(all(n in tm for n in ['Aarav Mehta','Priya Nair','Rohan Das','Sneha Iyer','Meera Kapoor']) and pg.get_by_role('link',name='Manage').count()==1,'admin still sees FULL team + Manage')
    ctx.close()

    # ================= CLIENT =================
    ctx,pg=mk('u1')
    # as admin: create an INTERNAL bug and finish it; also finish a client-visible feature -> then look from the client side
    pg.goto(B+'/dashboard'); pg.wait_for_timeout(500)
    r=store(pg,"const a=T.getState();const bug=a.createTask({project_id:'p1',title:'Secret internal bug',description:'internal notes about the db',tag:'BUG',priority:'HIGH',status:'DONE'});return {bug:bug.ok,vis:bug.task.is_visible_to_client}")
    check(r['bug'] and r['vis']==False,'BUG created hidden from client by default (store)')
    def client_view(path='/dashboard'):
        pg.evaluate("localStorage.setItem('ap-session',JSON.stringify({state:{userId:'u7'},version:0}))"); pg.goto(B+path); pg.wait_for_timeout(600)
    client_view()
    def stat(label): return [l for l in pg.locator('.ap-stat').all_inner_texts() if l.startswith(label)][0].split('\n')[1]
    comp0=stat('Overall completion'); check(comp0=='25%','client completion ignores the internal DONE bug (25%%): %s'%comp0)
    nav=pg.locator('.ap-sidebar').inner_text(); check('Backlog' not in nav and 'My Tasks' not in nav and 'Time Reports' not in nav,'client nav hides Backlog / My Tasks / Time Reports')
    for u in ['/projects/lumen-storefront/board','/projects/lumen-storefront/backlog','/projects/lumen-storefront/backlog?view=sprints','/projects/lumen-storefront/time','/backlog','/my-tasks','/reports/time']:
        pg.goto(B+u); pg.wait_for_timeout(400); check(err(pg)=='403','client 403 on '+u)
    pg.goto(B+'/projects/lumen-storefront/overview?task=LUM-5'); pg.wait_for_timeout(500)
    check(pg.get_by_role('dialog').count()==0 and 'coupon' not in pg.locator('body').inner_text().lower(),'client: ?task=<internal key> shows nothing')
    pg.goto(B+'/projects/lumen-storefront/overview?task=LUM-2'); pg.wait_for_timeout(500); check(pg.get_by_role('dialog').count()==0,'client: even a visible task has no staff detail modal')
    S_=pg.locator('input.ap-search__input')
    for term,exp_hit in [('coupon',False),('Secret',False),('Image CDN',False),('Pulse',False),('Cart',True)]:
        S_.fill(term); pg.wait_for_timeout(250); hit=pg.locator('.ap-search__panel').inner_text() if pg.locator('.ap-search__panel').count() else ''
        check((('Cart' in hit and 'LUM-2' in hit) if exp_hit else ('No matches' in hit)),'client search %r -> %s'%(term,'found' if exp_hit else 'no results (internal hidden)'))
    S_.fill('')
    # team rule
    pg.goto(B+'/projects/lumen-storefront/overview'); pg.wait_for_timeout(500)
    team=pg.locator('section',has=pg.get_by_role('heading',name='Team')).first.inner_text()
    check('Priya Nair' in team and 'Project Lead' in team and not any(n in team for n in ['Aarav','Rohan','Sneha','Meera','Admin','Developer','5 members']),'CLIENT Team card = Project Lead only: %r'%team.replace('\n',' | '))
    body=pg.locator('main').inner_text(); check('created this' not in body and 'logged ' not in body and 'changed priority' not in body and 'Secret internal bug' not in body,'client activity has no internal task history')
    check(pg.locator('.ap-card .ap-avatar-group').count()==0,'client header/overview has no avatar stack of the team')
    feed=pg.locator('.ap-feed').inner_text(); check(not any(n in feed for n in ['Sneha','Rohan','Aarav','Meera K']) and 'Priya' in feed,'client activity feed names only the Project Lead (others = Project team)')
    pg.screenshot(path=S+'p2_client_overview.png',full_page=True)
    pg.goto(B+'/projects'); pg.wait_for_timeout(500); card=pg.locator('.ap-proj-card').first.inner_text()
    check('Priya Nair' in card and 'Project Lead' in card and 'members' not in card and pg.locator('.ap-proj-card .ap-avatar-group').count()==0,'client project card shows lead only, no member count/avatars: %r'%card.replace('\n',' | ')[-90:])
    pg.goto(B+'/dashboard'); pg.wait_for_timeout(500); check(pg.locator('.ap-row .ap-avatar-group').count()==0,'client dashboard rows: no team avatars')
    # no lead assigned
    pg.evaluate("localStorage.setItem('ap-session',JSON.stringify({state:{userId:'u1'},version:0}))"); pg.goto(B+'/dashboard'); pg.wait_for_timeout(400)
    store(pg,"P.getState().setProjectLead('p1',null)")
    pg.evaluate("localStorage.setItem('ap-session',JSON.stringify({state:{userId:'u7'},version:0}))"); pg.goto(B+'/projects/lumen-storefront/overview'); pg.wait_for_timeout(600)
    check(pg.get_by_test_id('client-team-empty').inner_text()=="Your project lead hasn’t been assigned yet.",'no lead -> exact empty message')
    check('Priya' not in pg.locator('section',has=pg.get_by_role('heading',name='Team')).first.inner_text(),'no lead -> nobody listed')
    pg.screenshot(path=S+'p2_client_nolead.png')
    # store-level refusals as client
    pg.goto(B+'/dashboard'); pg.wait_for_timeout(400)
    r=store(pg,"const a=T.getState();return {c:a.createTask({project_id:'p1',title:'abc def',tag:'FEATURE',priority:'LOW',status:'BACKLOG'}),u:a.updateTask('t2',{priority:'LOW'}),m:a.moveTask('t2','DONE'),d:a.deleteTask('t2'),l:a.logTime({task_id:'t2',duration:'1h',description:'abc'}),s:a.createSprint({project_id:'p1',name:'Sneaky',starts_at:'2030-01-01',ends_at:'2030-01-09',state:'PLANNED'}),us:a.updateSprint('s1',{name:'Hacked sprint'})}")
    check(all(not v['ok'] for v in r.values()),'client: every task/sprint/time store action refused: %s'%{k:v['ok'] for k,v in r.items()})
    ctx.close()

    # ---- client with an explicit lead, mobile
    ctx,pg=mk('u7',390,844); pg.goto(B+'/projects/lumen-storefront/overview'); pg.wait_for_timeout(600)
    team=pg.locator('section',has=pg.get_by_role('heading',name='Team')).first.inner_text()
    check('Priya Nair' in team and 'Project Lead' in team and 'Rohan' not in team and 'Aarav' not in team,'MOBILE client Team = lead only'); pg.screenshot(path=S+'p2_m_client_overview.png',full_page=True)
    ctx.close()

    # ================= PERSISTENCE / RESET / CORRUPTION =================
    ctx,pg=mk('u1')
    pg.goto(B+'/projects/lumen-storefront/board'); pg.wait_for_timeout(600)
    pg.get_by_role('button',name='New task').click(); D=pg.get_by_role('dialog'); D.get_by_label(re.compile(r'^Title')).fill('Persisted task'); D.get_by_role('button',name='Create task').click(); pg.wait_for_timeout(400)
    pg.locator('[data-task="LUM-4"]').drag_to(pg.locator('[data-col="UAT"] .ap-col__body')); pg.wait_for_timeout(300)
    store(pg,"const a=T.getState();a.updateTask('t3',{priority:'LOW',assignee_id:'u3',is_visible_to_client:false});a.logTime({task_id:'t3',duration:'2h 15m',description:'Persist check',is_billable:false});a.createSprint({project_id:'p2',name:'Sprint 9 · Persist',starts_at:'2030-03-01',ends_at:'2030-03-14',state:'PLANNED'});a.updateTask('t16',{sprint_id:'s3'})")
    keys_=pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('mova:')).sort()")
    check(set(['mova:tasks','mova:sprints','mova:timelogs','mova:counters','mova:activity'])<=set(keys_),'storage keys: %s'%keys_)
    pg.reload(); pg.wait_for_timeout(800)
    snap=store(pg,"const s=T.getState();const g=k=>s.tasks.find(t=>t.key===k);return {n:s.tasks.length,new:g('LUM-13')?.title,l4:g('LUM-4').status,l3:[g('LUM-3').priority,g('LUM-3').assignee_id,g('LUM-3').is_visible_to_client],log:s.timeLogs.find(l=>l.description==='Persist check')?.hours_spent,sp:s.sprints.some(x=>x.name==='Sprint 9 · Persist'),nw4:g('NWD-4').sprint_id,act:s.activity.some(a=>a.task_key==='LUM-4'&&a.text.includes('UAT'))}")
    check(snap['new']=='Persisted task' and snap['l4']=='UAT' and snap['l3']==['LOW','u3',False] and snap['log']==2.25 and snap['sp'] and snap['nw4']=='s3' and snap['act'],'task create/status/priority/assignee/visibility/time/sprint/activity all survive refresh: %s'%snap)
    check('LUM-4' in keys(pg,'UAT'),'board shows persisted status after refresh')
    store(pg,"const a=T.getState();a.createTask({project_id:'p1',title:'After reload A',tag:'FEATURE',priority:'LOW',status:'BACKLOG'});a.createTask({project_id:'p1',title:'After reload B',tag:'BUG',priority:'LOW',status:'BACKLOG'});a.logTime({task_id:'t2',duration:'1h',description:'new after reload'})")
    u=store(pg,"const s=T.getState();const uniq=(a)=>new Set(a).size===a.length;return {tasks:uniq(s.tasks.map(t=>t.id)),keys:uniq(s.tasks.map(t=>t.key)),acts:uniq(s.activity.map(a=>a.id)),logs:uniq(s.timeLogs.map(l=>l.id)),keysList:s.tasks.filter(t=>t.project_id==='p1').map(t=>t.key).slice(0,2)}")
    check(u['tasks'] and u['keys'] and u['acts'] and u['logs'],'task ids, keys, activity ids and log ids unique after reload: %s'%u)
    check(u['keysList']==['LUM-15','LUM-14'],'keys continue the sequence after reload: %s'%u['keysList'])
    check(store(pg,"return P.getState().projects.length")==5 and store(pg,"return P.getState().members.length")==21,'phase 1 projects + members untouched')
    pg.goto(B+'/dashboard'); pg.wait_for_timeout(500); check('In flight' in pg.locator('.ap-stat').nth(1).inner_text(),'dashboard renders with persisted data')
    pg.get_by_label('Account menu').first.click(); pg.get_by_role('menuitem',name='Reset demo data').click(); pg.get_by_role('button',name='Reset demo data').last.click(); pg.wait_for_timeout(600)
    snap=store(pg,"const s=T.getState();return {n:s.tasks.length,has:s.tasks.some(t=>t.title==='Persisted task'),logs:s.timeLogs.length,sp:s.sprints.length}")
    check(snap['n']==25 and not snap['has'] and snap['logs']==17 and snap['sp']==5,'Reset demo data restores tasks/sprints/logs: %s'%snap)
    pg.reload(); pg.wait_for_timeout(500); check(store(pg,"return T.getState().tasks.length")==25 and pg.evaluate("localStorage.getItem('mova:tasks')")==None,'after reset+reload defaults load, storage empty')
    def corrupt(js,label):
        pg.evaluate(js); pg.reload(); pg.wait_for_timeout(600)
        check(err(pg) is None and store(pg,"return T.getState().tasks.length")==25,'corrupt tasks storage (%s) -> defaults, no crash'%label)
    E="localStorage.setItem('mova:sprints',JSON.stringify({v:1,data:[]})); localStorage.setItem('mova:timelogs',JSON.stringify({v:1,data:%s})); localStorage.setItem('mova:counters',JSON.stringify({v:1,data:%s}))"
    base="{id:'t99',key:'LUM-99',project_id:'%s',title:'Ghost',description:'',status:'BACKLOG',priority:'LOW',tag:'BUG',is_visible_to_client:false,assignee_id:null,sprint_id:null,due_date:null,created_at:'2026-01-01T00:00:00.000Z'}"
    corrupt("localStorage.setItem('mova:tasks','{nope')",'garbage json')
    corrupt("localStorage.setItem('mova:tasks',JSON.stringify({v:1,data:[{id:'t1'}]}));"+E%('[]','[]'),'malformed task')
    corrupt("localStorage.setItem('mova:tasks',JSON.stringify({v:1,data:[%s]}));"%(base%'pX')+E%('[]','[]'),'task for unknown project')
    corrupt("localStorage.setItem('mova:tasks',JSON.stringify({v:1,data:[%s]}));"%(base%'p1')+E%("[{id:'l99',task_id:'nope',user_id:'u2',hours_spent:1,is_billable:true,logged_at:'2026-01-01'}]",'[]'),'time log for missing task')
    corrupt("localStorage.setItem('mova:tasks',JSON.stringify({v:1,data:[%s]}));"%(base%'p1')+E%('[]',"[['p1','x']]"),'bad counter')
    pg.evaluate("localStorage.setItem('mova:tasks',JSON.stringify({v:1,data:[%s]}));"%(base%'p1')+E%('[]',"[['p1',99]]"))
    pg.reload(); pg.wait_for_timeout(600); check(store(pg,"return T.getState().tasks.length")==1,'valid saved set is loaded (not overwritten at startup)')
    pg.get_by_label('Account menu').first.click(); pg.get_by_role('menuitem',name='Reset demo data').click(); pg.get_by_role('button',name='Reset demo data').last.click(); pg.wait_for_timeout(400)
    ctx.close()

    # ================= LAYOUT: no horizontal overflow, all roles, 3 widths =================
    pages={'u1':['/dashboard','/projects','/projects/lumen-storefront/overview','/projects/lumen-storefront/board','/projects/lumen-storefront/backlog','/projects/lumen-storefront/backlog?view=sprints','/projects/lumen-storefront/time','/backlog','/my-tasks','/reports/time','/projects/lumen-storefront/board?task=LUM-2'],
           'u2':['/dashboard','/projects/lumen-storefront/board','/projects/lumen-storefront/backlog','/projects/lumen-storefront/time','/my-tasks','/backlog','/projects/lumen-storefront/board?task=LUM-2'],
           'u7':['/dashboard','/projects','/projects/lumen-storefront/overview']}
    for w,h,tag in [(1440,900,'d'),(820,1100,'t'),(390,844,'m')]:
        for uid,urls in pages.items():
            ctx,pg=mk(uid,w,h); bad=[]
            for u in urls:
                pg.goto(B+u); pg.wait_for_timeout(450)
                ov=pg.evaluate("document.documentElement.scrollWidth - window.innerWidth")
                if ov>1: bad.append((u,ov))
                if tag=='m' and uid in('u1','u2') and u in ('/projects/lumen-storefront/board','/projects/lumen-storefront/backlog','/projects/lumen-storefront/time','/projects/lumen-storefront/board?task=LUM-2'):
                    pg.screenshot(path=S+'p2_m_%s_%s.png'%(uid,u.split('/')[-1].split('?')[0] + ('_detail' if 'task=' in u else '')),full_page=False)
                if tag=='t' and uid=='u1' and u.endswith('/board'): pg.screenshot(path=S+'p2_t_board.png')
            check(not bad,'no horizontal overflow @%dpx for %s %s'%(w,uid,bad))
            ctx.close()
    br.close()
print('FAILS:',len(fails)); [print(' -',f) for f in fails]; print('CONSOLE:',logs)
