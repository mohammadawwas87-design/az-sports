import sys,json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page()
    pg.on('console',lambda m: print('LOG',m.text) if 'rror' in m.text else None)
    pg.goto('http://127.0.0.1:8765/inspect.html');pg.wait_for_function('window.ok')
    for f in sys.argv[1:]:
        print(f, json.dumps(pg.evaluate(f"inspect('mixamo/'+{json.dumps(f)})")))
    b.close()
