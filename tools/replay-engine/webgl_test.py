from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    for args in (['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],['--use-gl=swiftshader'],[]):
        b=p.chromium.launch(args=args); pg=b.new_page()
        r=pg.evaluate("()=>{const c=document.createElement('canvas');const g=c.getContext('webgl2')||c.getContext('webgl');if(!g)return 'NO';const d=g.getExtension('WEBGL_debug_renderer_info');return d?g.getParameter(d.UNMASKED_RENDERER_WEBGL):'yes'}")
        print(args,r); b.close()
