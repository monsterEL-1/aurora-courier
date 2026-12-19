"""Render Aurora Courier screenshots from its real ?shot= game states.

Viewport stays within the gate: long side at most 1280, short side >= 480,
each file at most 256 KiB. Also playtests: starts a route, steers, pauses.
"""
import functools
import http.server
import pathlib
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).parent
SHOTS = [
    ("1-flight.jpg", "play"),
    ("2-coast.jpg", "coast"),
    ("3-aurora.jpg", "aurora"),
    ("4-title.jpg", "title"),
]

handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT / "game"))
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{server.server_address[1]}"

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width": 1280, "height": 860})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    for name, shot in SHOTS:
        page.goto(f"{BASE}/index.html?shot={shot}")
        page.wait_for_timeout(700)
        page.screenshot(path=str(ROOT / "screenshots" / name), type="jpeg", quality=84)
        print(name, (ROOT / "screenshots" / name).stat().st_size)
    # Playtest the real loop: take off, steer, boost, pause, resume.
    page.goto(f"{BASE}/index.html")
    page.wait_for_timeout(400)
    page.keyboard.press("Enter")
    page.keyboard.down("ArrowRight")
    page.wait_for_timeout(900)
    page.keyboard.up("ArrowRight")
    page.keyboard.down("ArrowUp")
    page.keyboard.down("Shift")
    page.wait_for_timeout(1200)
    page.keyboard.up("ArrowUp")
    page.keyboard.up("Shift")
    state = page.evaluate("() => ({s: window.__aurora.flight.state, z: Math.round(window.__aurora.flight.z), x: +window.__aurora.flight.x.toFixed(2), y: +window.__aurora.flight.y.toFixed(2), rings: window.__aurora.flight.ringsHit})")
    print("playtest", state)
    page.keyboard.press("p")
    page.wait_for_timeout(200)
    print("paused", page.evaluate("() => window.__aurora.flight.state"))
    page.keyboard.press("p")
    page.wait_for_timeout(300)
    print("resumed", page.evaluate("() => window.__aurora.flight.state"))
    print("pageerrors", errors)
    browser.close()
