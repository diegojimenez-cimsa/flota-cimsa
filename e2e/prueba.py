"""Prueba en navegador de la versión compilada con Supabase simulado.
Uso: npm run build -- --mode e2e && python3 e2e/prueba.py
"""
import http.server, threading, functools, sys, re
from playwright.sync_api import sync_playwright

class Silencioso(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
H = functools.partial(Silencioso, directory='dist-e2e')
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H)
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/index.html'
fallas = []
def ok(cond, msg):
    print(('OK   ' if cond else 'FALLA ') + msg)
    if not cond: fallas.append(msg)

with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1350, 'height': 1000})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL + '#inicio'); pg.wait_for_selector('.kpis', timeout=8000)
    ok('Unidades activas' in pg.inner_text('main'), 'Inicio muestra los indicadores')

    pg.goto(URL + '#vehiculos'); pg.wait_for_timeout(300)
    ok('NNR920' in pg.inner_text('main'), 'Vehículos lista las unidades')

    pg.goto(URL + '#imputaciones'); pg.wait_for_timeout(300)
    pg.fill('#iM', '2026-11'); pg.dispatch_event('#iM', 'change'); pg.wait_for_timeout(300)
    t = pg.inner_text('main')
    ok('$47.155.637' in t, 'Noviembre: camionetas $47.155.637')
    ok('$3.191.295' in t, 'Noviembre: camiones $3.191.295')
    ok('$50.346.932' in t, 'Noviembre: total $50.346.932')
    pg.screenshot(path='e2e/imputaciones.png')

    pg.goto(URL + '#historial'); pg.wait_for_selector('#hroot table', timeout=5000)
    filas = pg.locator('#hroot tbody tr').count()
    ok(filas == 3, f'Historial (Preact) muestra 3 movimientos ({filas})')
    t = pg.inner_text('#hroot')
    ok('Móvil N° 4 · NNR920' in t and '250.000 → 251.661' in t, 'Historial traduce ids y muestra antes → después')
    pg.select_option('#hA', 'baja'); pg.wait_for_timeout(100)
    ok(pg.locator('#hroot tbody tr').count() == 1, 'Filtro por acción')
    pg.select_option('#hA', ''); pg.fill('#q', 'test de obs'); pg.wait_for_timeout(100)
    ok(pg.locator('#hroot tbody tr').count() == 1, 'Buscador del historial')
    pg.screenshot(path='e2e/historial.png')

    pg.goto(URL + '#vehiculos'); pg.wait_for_timeout(200)
    ok(pg.locator('#hroot').count() == 0 and 'NNR920' in pg.inner_text('main'), 'Al salir del historial vuelve la vista normal')
    pg.goto(URL + '#historial'); pg.wait_for_timeout(300)
    ok(pg.input_value('#q') == 'test de obs', 'El historial recuerda los filtros al volver')

    pg.goto(URL + '#vehiculos'); pg.wait_for_timeout(200)
    pg.locator('tbody tr', has_text='NNR920').first.click(); pg.wait_for_selector('#dlg[open]')
    pg.click('#dbody details.hist summary'); pg.wait_for_timeout(300)
    ok('250.000 → 251.661' in pg.inner_text('#dbody details.hist'), 'Historial dentro del formulario del vehículo')
    b.close()
    ok(not errs, 'Sin errores de JavaScript' + ('' if not errs else ': ' + ' | '.join(errs)))
srv.shutdown()
sys.exit(1 if fallas else 0)
