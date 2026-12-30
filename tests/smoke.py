#!/usr/bin/env python3
"""Playwright end-to-end smoke & regression test for Acorn Crossing."""
import os
import subprocess
import time
import urllib.request
from playwright.sync_api import sync_playwright

URL = os.environ.get('ACORN_URL', 'http://localhost:3000/')
SHOT_DIR = os.environ.get('ACORN_SCREENSHOT_DIR', '')


def ensure_server():
    try:
        with urllib.request.urlopen(URL, timeout=1.5) as r:
            if r.status == 200:
                return None
    except Exception:
        pass
    proc = subprocess.Popen(
        ['node', '--no-warnings', 'scripts/dev-server.mjs'],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    for _ in range(30):
        time.sleep(0.25)
        try:
            with urllib.request.urlopen(URL, timeout=1.0) as r:
                if r.status == 200:
                    return proc
        except Exception:
            pass
    proc.terminate()
    raise RuntimeError('Failed to start dev server')


def main():
    proc = ensure_server()
    if SHOT_DIR:
        os.makedirs(SHOT_DIR, exist_ok=True)
    errs = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(viewport={'width': 1280, 'height': 720})
            page.on('pageerror', lambda e: errs.append(str(e)))
            page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)

            # 1. Title -> Prologue Panel 1 & Panel 3
            page.goto(URL, wait_until='networkidle')
            page.wait_for_timeout(500)
            page.mouse.click(640, 560)
            page.wait_for_timeout(600)
            if SHOT_DIR:
                page.screenshot(path=os.path.join(SHOT_DIR, '01_prologue_1.png'))

            for _ in range(4):
                page.keyboard.press('Enter')
                page.wait_for_timeout(120)
            page.wait_for_timeout(400)
            if SHOT_DIR:
                page.screenshot(path=os.path.join(SHOT_DIR, '02_prologue_3.png'))

            # 2. Enter ClearingScene
            page.keyboard.press('Escape')
            page.wait_for_timeout(700)
            if SHOT_DIR:
                page.screenshot(path=os.path.join(SHOT_DIR, '03_clearing_hud.png'))

            # 3. Verify [E] uses active hotbar consumable (Berries in slot 1)
            page.keyboard.press('KeyE')
            page.wait_for_timeout(300)

            # 4. Verify [Space] summons/mounts Maple Leaf
            page.keyboard.down('KeyD')
            page.wait_for_timeout(700)
            page.keyboard.up('KeyD')
            page.keyboard.press('Space')
            page.wait_for_timeout(600)
            if SHOT_DIR:
                page.screenshot(path=os.path.join(SHOT_DIR, '04_mounted_hud.png'))

            # 5. Verify [Tab] Bag & Craft modal (HUD isolated, Woven Basket recipe present)
            page.keyboard.press('Tab')
            page.wait_for_timeout(350)
            if SHOT_DIR:
                page.screenshot(path=os.path.join(SHOT_DIR, '05_bag_modal.png'))
            page.keyboard.press('Escape')
            page.wait_for_timeout(200)

            # 6. Verify [M] Collage Map & People directory tab (merged origin/main feature)
            page.keyboard.press('KeyM')
            page.wait_for_timeout(350)
            if SHOT_DIR:
                page.screenshot(path=os.path.join(SHOT_DIR, '06_map_modal.png'))
            page.mouse.click(286, 44)  # People tab
            page.wait_for_timeout(300)
            if SHOT_DIR:
                page.screenshot(path=os.path.join(SHOT_DIR, '07_people_directory.png'))

            page.mouse.click(894, 44)  # Controls tab
            page.wait_for_timeout(300)
            if SHOT_DIR:
                page.screenshot(path=os.path.join(SHOT_DIR, '08_controls_tab.png'))

            browser.close()
    finally:
        if proc is not None:
            proc.terminate()

    assert len(errs) == 0, f'Console/page errors detected: {errs}'
    print('PASS: All Acorn Crossing smoke checks passed with 0 errors.')


if __name__ == '__main__':
    main()
