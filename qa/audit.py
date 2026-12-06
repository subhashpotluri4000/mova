import json,sys
from playwright.sync_api import sync_playwright
B='http://127.0.0.1:5173'
USERS={'ADMIN':'u1','DEV':'u2','CLIENT':'u7'}
L='lumen-storefront'
ROUTES=[('/dashboard',),('/projects',),('/my-tasks',),('/chat',),('/meetings',),('/reports/time',),('/members',),
 (f'/projects/{L}/overview',),(f'/projects/{L}/board',),(f'/projects/{L}/backlog',),(f'/projects/{L}/time',),(f'/projects/{L}/members',),(f'/projects/{L}/chat',),(f'/projects/{L}/bogus',),
 ('/projects/northwind-fleet/overview',),('/projects/atlas-analytics/overview',),('/projects/pulse-crm/overview',),('/projects/harbor-mobile/overview',),
 (f'/portal/{L}',),('/portal/northwind-fleet',),('/portal/atlas-analytics',),('/projects/nope/overview',),('/403',),('/random',)]
EXP={ # route -> (ADMIN, DEV, CLIENT)
'/dashboard':('OK','OK','OK'),'/projects':('OK','OK','OK'),'/my-tasks':('OK','OK','403'),'/chat':('OK','OK','OK'),'/meetings':('OK','OK','OK'),
'/reports/time':('OK','403','403'),'/members':('OK','403','403'),
f'/projects/{L}/overview':('OK','OK','OK'),f'/projects/{L}/board':('OK','OK','403'),f'/projects/{L}/backlog':('OK','OK','403'),f'/projects/{L}/time':('OK','OK','403'),
f'/projects/{L}/members':('OK','403','403'),f'/projects/{L}/chat':('OK','OK','OK'),f'/projects/{L}/bogus':('404','404','404'),
'/projects/northwind-fleet/overview':('OK','403','403'),'/projects/atlas-analytics/overview':('OK','OK','403'),'/projects/pulse-crm/overview':('OK','403','403'),
'/projects/harbor-mobile/overview':('OK','403','403'),f'/portal/{L}':('OK','OK','OK'),'/portal/northwind-fleet':('OK','403','403'),
'/portal/atlas-analytics':('404','404','403'),  # internal project has no client portal
'/projects/nope/overview':('404','404','404'),'/403':('403','403','403'),'/random':('404','404','404')}
NAV={'ADMIN':['Dashboard','Projects','My Tasks','Chat','Meetings','Time Reports','Members & Access'],
     'DEV':['Dashboard','Projects','My Tasks','Chat','Meetings'],'CLIENT':['Dashboard','Projects','Chat','Meetings']}
HIDDEN=['coupon','webhook','dependencies','CDN','LUM-5','LUM-6','LUM-7','LUM-10','GPS drift','NWD-3','Rotate staging']
fails=[];logs=[]
with sync_playwright() as p:
    br=p.chromium.launch()
    for role,uid in USERS.items():
        ctx=br.new_context(viewport={'width':1440,'height':900})
        ctx.add_init_script(f"localStorage.setItem('ap-session', JSON.stringify({{state:{{userId:'{uid}'}},version:0}}))")
        pg=ctx.new_page()
        pg.on('console',lambda m,r=role: logs.append((r,m.type,m.text[:160])) if m.type in('error','warning') else None)
        pg.on('pageerror',lambda e,r=role: logs.append((r,'pageerror',str(e)[:160])))
        # routes
        for (r,) in ROUTES:
            pg.goto(B+r); pg.wait_for_timeout(250)
            c=pg.locator('.ap-error__code')
            got=c.inner_text() if c.count() else 'OK'
            exp=EXP[r][list(USERS).index(role)]
            if got!=exp: fails.append(f'ROUTE {role} {r}: expected {exp}, got {got}')
        # nav
        pg.goto(B+'/dashboard'); pg.wait_for_timeout(300)
        side=[t.strip() for t in pg.locator('.ap-sidebar a.ap-nav-item .ap-nav-item__text').all_inner_texts()]
        projnames=pg.locator('.ap-sidebar__projects a').all_inner_texts()
        main=[s for s in side if s not in projnames]
        if main!=NAV[role]: fails.append(f'NAV {role}: expected {NAV[role]}, got {main}')
        print(role,'sidebar projects:',[s.strip() for s in projnames])
        stats=[(l.inner_text(),v.inner_text()) for l,v in zip(pg.locator('.ap-stat__label').all(),pg.locator('.ap-stat__value').all())]
        hints=pg.locator('.ap-stat__hint').all_inner_texts()
        print(role,'stats:',stats,hints)
        if role=='CLIENT':
            pg.get_by_role('button',name='Notifications',exact=False).first.click(); pg.wait_for_timeout(200)
            txt=pg.locator('body').inner_text()
            for h in HIDDEN:
                if h in txt: fails.append(f'LEAK client dashboard/notifs contains "{h}"')
            pg.keyboard.press('Escape'); pg.mouse.click(700,600)
            for q in ['coupon','CDN','webhook','dependencies','GPS']:
                pg.get_by_placeholder('Search projects and tasks…').fill(q); pg.wait_for_timeout(150)
                if pg.locator('.ap-search__panel .ap-dd__item').count(): fails.append(f'LEAK client search "{q}" returned results')
                pg.get_by_placeholder('Search projects and tasks…').fill('')
        if role=='DEV':
            pg.get_by_placeholder('Search projects and tasks…').fill('CDN'); pg.wait_for_timeout(150)
            if not pg.locator('.ap-search__panel .ap-dd__item').count(): fails.append('Dev search for CDN returned nothing')
        ctx.close()
    br.close()
print('\nFAILS:'); [print(' ',f) for f in fails]; print(' total',len(fails))
print('\nCONSOLE:',logs)
