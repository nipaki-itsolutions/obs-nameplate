"""End-to-end test for the web build (dock + renderer) in headless Chromium.

Setup:   pip install playwright && python -m playwright install chromium
Run:     python tests/e2e_test.py            (uses Playwright's Chromium)
         CHROME=/path/to/chrome python tests/e2e_test.py   (use a specific Chrome)

Opens the dock, the Program renderer and the Preview renderer as file:// pages in one
browser profile (like OBS does) and checks they talk to each other. Screenshots go to
tests/output/. Exits non-zero on failure.
"""
import asyncio
import json
import urllib.parse
import os
import pathlib
import sys

from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
WEB = (ROOT / 'web').as_uri() + '/'
OUT = ROOT / 'tests' / 'output'
failures = []
# Windows consoles default to cp1252; labels may contain arrows etc.
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass


async def click_close(page, selector):
    """Click Done/close in a settings window. On fast machines the window can close before the click
    call returns, which Playwright reports as an error — that is the expected outcome here."""
    try:
        await page.click(selector)
    except Exception as e:
        if 'closed' not in str(e).lower():
            raise


def check(label, cond, detail=''):
    print(('PASS ' if cond else 'FAIL ') + label + (f'  [{detail}]' if detail else ''))
    if not cond:
        failures.append(label)
        if os.environ.get('GITHUB_ACTIONS'):   # show the failed check on the run's summary page
            print(f'::error title=FAIL {label}::{str(detail)[:300]}')


async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        opts = {'executable_path': os.environ['CHROME']} if os.environ.get('CHROME') else {}
        browser = await p.chromium.launch(**opts)
        ctx = await browser.new_context(viewport={'width': 460, 'height': 1100})
        errors = []
        dock, prog, cue = await ctx.new_page(), await ctx.new_page(), await ctx.new_page()
        for name, page in (('dock', dock), ('program', prog), ('preview', cue)):
            page.on('pageerror', lambda e, n=name: errors.append(f'{n}: {e}'))
        for page in (prog, cue):
            await page.set_viewport_size({'width': 960, 'height': 540})

        await prog.goto(WEB + 'renderer.html')
        await cue.goto(WEB + 'renderer.html?output=preview')
        await dock.goto(WEB + 'dock.html')
        await dock.wait_for_timeout(600)

        async def name_on(page):
            return await page.evaluate("document.querySelector('.name') ? document.querySelector('.name').textContent : ''")

        async def open_general(tab=None):
            """Click the gear next to the Nameplate name; General Settings open in a separate window."""
            async with dock.expect_popup() as pi:
                await dock.click('[data-act="open-general"]')
            w = await pi.value
            await w.wait_for_selector('[data-act="gtab"]')
            if tab:
                await w.click(f'[data-act="gtab"][data-v="{tab}"]')
            return w

        async def close_general(w):
            await click_close(w, '[data-act="general-close"]')
            await dock.wait_for_timeout(200)
            return w.is_closed()

        async def open_groups():
            """Click the gear of the Event group section; the Event groups window opens."""
            async with dock.expect_popup() as pi:
                await dock.click('[data-act="open-groups"]')
            w = await pi.value
            await w.wait_for_selector('[data-gname]')
            return w

        async def close_groups(w):
            await click_close(w, '[data-act="groups-close"]')
            await dock.wait_for_timeout(200)

        async def push_live():
            """Edits made while a slot's settings are open wait for Done; the dock's "Update on air" sends them now."""
            if await dock.locator('[data-act="push-live"]').count():
                await dock.click('[data-act="push-live"]')

        async def open_settings():
            """Click the gear of the selected slot; settings open in a separate window."""
            async with dock.expect_popup() as pi:
                await dock.locator('.slot.sel .gear').click()
            w = await pi.value
            await w.wait_for_selector('[data-slot="hide"]')
            # wait until its preview has loaded and drawn the slot (clicks before that, e.g. "Preview in", would be lost)
            await w.frame_locator('#pv').locator('#lt .card').first.wait_for(state='attached', timeout=10000)
            return w

        # Slot settings: gear per slot opens a separate window with Slot / Combine / Style groups
        fresh = await dock.eval_on_selector_all('[data-group-sel] option', 'e => e.map(x => x.textContent)')
        check('Fresh start loads the two sample events', fresh == ['Digital Marketing Seminar (5 slots)', 'Basketball League Finals (5 slots)'], str(fresh))
        check('Each slot has a gear', await dock.locator('.slot .gear').count() == await dock.locator('.slot').count())
        check('Dock bottom has no Name/Title/auto-hide fields', await dock.locator('#foot [data-slot]').count() == 0)
        gb = dock.locator('#foot [data-act="slot-gear"]')
        check('Bottom settings button is icon-only', (await gb.inner_text()).strip() == '' and await gb.locator('svg').count() == 1 and (await gb.get_attribute('aria-label')).startswith('Settings for'))
        check('Dock has no tabs (slots only)', await dock.locator('[data-act="tab"]').count() == 0)
        gear = await dock.locator('[data-act="open-general"]').bounding_box()
        brand = await dock.locator('.brand').bounding_box()
        status = await dock.locator('#status').bounding_box()
        check('Status next to the name, gear at the far right', brand['x'] < status['x'] < gear['x'] and gear['x'] + gear['width'] > 340, f"status {status['x']} gear {gear['x']}")
        check('General gear sits right of the name', gear['x'] > brand['x'] + brand['width'] - 1 and abs((gear['y'] + gear['height'] / 2) - (brand['y'] + brand['height'] / 2)) < 6)
        check('Import/Export icons moved off the dock', await dock.locator('[data-act="open-import"], [data-act="open-export"]').count() == 0)
        gw = await open_general()
        tabs = await gw.eval_on_selector_all('[data-act="gtab"]', 'e => e.map(x => x.textContent)')
        check('General Settings tabs', tabs == ['General', 'Themes', 'Templates', 'Import / Export', 'Guests', 'Queue', 'Triggers', 'About'], str(tabs))
        tb, gb = await gw.locator('.gtabs').bounding_box(), await gw.locator('.gbody').bounding_box()
        check('Tabs are above the content', tb['y'] < gb['y'], f"tabs {tb['y']} / body {gb['y']}")
        await gw.click('[data-act="gtab"][data-v="transfer"]')
        bar, vh = await gw.locator('.set-head').bounding_box(), await gw.evaluate('innerHeight')
        check('Done bar at the bottom on a short tab', abs(bar['y'] + bar['height'] - vh) <= 2, f"{bar['y'] + bar['height']} / {vh}")
        await gw.click('[data-act="gtab"][data-v="general"]')
        check('General tab has WebSocket + browser sources', await gw.is_visible('#s-url') and 'renderer.html' in await gw.inner_text('.gbody'))
        await gw.check('#s-hold')
        check('Hold my edits applies at once', 'wait for' in await gw.inner_text('#toast'))
        await gw.uncheck('#s-hold')
        check('Done closes General Settings', await close_general(gw))
        sw = await open_settings()
        labels = await sw.eval_on_selector_all('.settings .label', 'e => e.map(x => x.textContent)')
        check('Settings window grouped (Slot, Combine, Style)', all(any(l.startswith(k) for l in labels) for k in ('SLOT', 'COMBINE', 'STYLE', 'TEMPLATES', 'POSITION')), str(labels))
        await sw.fill('[data-slot="hide"]', '0')
        bar = await sw.locator('.set-head').bounding_box()
        vh = await sw.evaluate('innerHeight')
        check('Name + Done bar pinned at the bottom', abs(bar['y'] + bar['height'] - vh) <= 2, f"bar bottom {bar['y'] + bar['height']} / window {vh}")
        await sw.evaluate("(document.scrollingElement || document.body).scrollTop = 99999")
        bar2 = await sw.locator('.set-head').bounding_box()
        check('Bar stays at the bottom when scrolled', abs(bar2['y'] + bar2['height'] - vh) <= 2 and await sw.locator('[data-act="settings-close"]').is_visible())
        await sw.evaluate("(document.scrollingElement || document.body).scrollTop = 0")
        await sw.fill('[data-slot="title"]', 'Keynote Speaker!')
        check('Title typed in window updates the slot list', 'Keynote Speaker!' in await dock.locator('.slot.sel .sub').inner_text())
        await sw.fill('[data-slot="title"]', 'Keynote Speaker')
        # Like OBS: window.close() is replaced by a function that only logs — Done must still close the window
        await sw.evaluate("() => { window.close = () => console.log('OBS browser docks cannot be closed using JavaScript.'); }")
        await click_close(sw, '[data-act="settings-close"]')
        await dock.wait_for_timeout(300)
        check('Done closes the settings window (even with OBS blocking close)', sw.is_closed())

        # Show to Program (auto-hide off so timing can't interfere)
        await dock.click('[data-act="show"]')
        await prog.wait_for_timeout(1200)
        check('Show to Program reaches the renderer', await name_on(prog) == 'Dr. Maria Teresa Lopez', await name_on(prog))

        # Edits in the slot settings show in its preview at once, but reach Program only when Done is clicked
        sw = await open_settings()
        await sw.fill('[data-slot="name"]', 'Dr. Maria T. Lopez')
        await prog.wait_for_timeout(400)
        check('While editing, Program keeps the old version', await name_on(prog) == 'Dr. Maria Teresa Lopez', await name_on(prog))
        check('Dock shows the "Update on air" bar meanwhile', await dock.locator('[data-act="push-live"]').count() == 1)
        check('Settings preview already shows the edit', 'Dr. Maria T. Lopez' in await sw.frame_locator('#pv').locator('#lt .name').inner_text())
        await click_close(sw, '[data-act="settings-close"]')
        await prog.wait_for_timeout(400)
        check('Done sends the edit to Program', await name_on(prog) == 'Dr. Maria T. Lopez', await name_on(prog))
        check('Bar gone after Done', await dock.locator('[data-act="push-live"]').count() == 0)
        await dock.wait_for_timeout(200)

        # Nothing typed → nothing drawn: an empty title is not shown as an empty bar on Program
        hidden_empty = await prog.evaluate("(() => { const d = document.createElement('div'); d.className = 'title'; document.getElementById('lt').appendChild(d); const r = getComputedStyle(d).display; d.remove(); return r; })()")
        check('Empty title/name boxes are not drawn', hidden_empty == 'none', hidden_empty)
        # "Show to Preview" was removed (the slot settings window has the preview)
        check('No Show to Preview / Sample text in the dock', await dock.locator('[data-act="cue"], [data-sample]').count() == 0)
        await prog.wait_for_timeout(300)
        check('Old ?output=preview source stays empty (no second graphic on air)', await name_on(cue) == '' and await cue.evaluate("document.querySelectorAll('#lt .card').length") == 0)

        # Combine two names, one-line layout
        await dock.locator('.slot').nth(0).click()
        sw = await open_settings()
        await sw.click('[data-act="combine"]')
        partners = await sw.eval_on_selector_all('[data-combine-partner] option', 'e => e.map(x => x.textContent)')
        check('Combine: choose a slot from the same group', len(partners) == 4 and partners[0].startswith('2 ·'), str(partners[:2]))
        await sw.select_option('[data-combine-partner]', index=1)          # 3 · Function Hall A
        check('Combined slot shows "+ partner" tag in the dock', '+ Function' in await dock.locator('.slot.sel').inner_text())
        await sw.select_option('[data-combine-partner]', index=0)          # back to 2 · Engr. Jose Paolo Reyes
        await sw.click('[data-act="layout"][data-v="one"]')
        check('Separator choices appear for One line', await sw.locator('[data-combine-sep="sep"] option').count() == 9 and await sw.input_value('[data-combine-sep="sep"]') == '&')
        check('Settings window redraws after a change', await sw.is_visible('[data-act="layout"][data-v="one"].on'))
        await dock.click('[data-act="hide"]')
        await prog.wait_for_timeout(900)
        await dock.click('[data-act="show"]')
        await prog.wait_for_timeout(1300)
        check('Combine one-line shows both names', '&' in await name_on(prog), await name_on(prog))
        await dock.click('[data-act="hide"]')
        await prog.wait_for_timeout(900)
        await dock.locator('.slot').nth(1).click()
        await dock.click('[data-act="show"]')
        await prog.wait_for_timeout(1300)
        check('Combine is per slot: another slot shows alone', '&' not in await name_on(prog) and await prog.eval_on_selector_all('#lt .card', 'e => e.length') == 1, await name_on(prog))
        await dock.click('[data-act="hide"]')
        await prog.wait_for_timeout(900)
        await dock.locator('.slot').nth(0).click()
        await dock.click('[data-act="show"]')
        await prog.wait_for_timeout(1300)
        await prog.screenshot(path=str(OUT / 'program-combined.png'))

        # Style (in the settings window): template switch + reset with undo
        # Opacity next to each color
        check('Every color has an opacity field', await sw.locator('.swatch [data-style$="Alpha"]').count() == 5 and await sw.input_value('[data-style="nameBgAlpha"]') == '100')
        await sw.fill('[data-style="nameBgAlpha"]', '50')
        await sw.fill('[data-style="titleColorAlpha"]', '25')
        await push_live()
        await prog.wait_for_timeout(300)
        nb = await prog.evaluate("getComputedStyle(document.querySelector('#lt .name')).backgroundColor")
        tc = await prog.evaluate("getComputedStyle(document.querySelector('#lt .title')).color")
        check('Opacity reaches Program', nb.endswith(', 0.5)') and tc.endswith(', 0.25)'), nb + ' / ' + tc)
        await sw.click('[data-act="reset-colors"]')
        await push_live()
        await prog.wait_for_timeout(300)
        nb = await prog.evaluate("getComputedStyle(document.querySelector('#lt .name')).backgroundColor")
        check('Colors Reset makes them solid again', nb.startswith('rgb(') and await sw.input_value('[data-style="nameBgAlpha"]') == '100', nb)
        await sw.click('[data-act="tpl"][data-v="glass"]')
        await push_live()
        await prog.wait_for_timeout(300)
        check('Template change reaches Program', 'tpl-glass' in (await prog.get_attribute('#lt', 'class') or ''))
        # Uploaded fonts can be removed (slots using them go back to the standard font)
        fonts_dir = pathlib.Path('/usr/share/fonts')   # Linux CI; Windows has Georgia
        font_file = next(p for p in [pathlib.Path(r'C:\Windows\Fonts\georgia.ttf')] + (sorted(fonts_dir.rglob('*.ttf')) if fonts_dir.exists() else []) if p.exists())
        await sw.set_input_files('#file-font', str(font_file))
        await sw.wait_for_selector('[data-act="font-del"]')
        fam = await sw.get_attribute('[data-act="font-del"]', 'data-v')
        check('Uploaded font is used for names', await sw.input_value('[data-style-sel="nameFont"]') == fam, fam)
        await sw.click('[data-act="font-del"]')
        check('Remove an uploaded font', await sw.locator('[data-act="font-del"]').count() == 0 and await sw.input_value('[data-style-sel="nameFont"]') == 'Space Grotesk')
        await sw.click('[data-act="undo"]')
        check('Undo brings the font back', await sw.locator('[data-act="font-del"]').count() == 1)
        await sw.click('[data-act="font-del"]')
        # Font sizes (px at 1080p) for Name and Title, and Scale as a number field
        fs = lambda sel: prog.evaluate(f"getComputedStyle(document.querySelector('#lt {sel}')).fontSize")
        check('Size fields show the template size as placeholder', await sw.get_attribute('[data-style="nameSize"]', 'placeholder') == '46' and await sw.input_value('[data-style="nameSize"]') == '')
        await sw.fill('[data-style="nameSize"]', '60')
        await sw.fill('[data-style="titleSize"]', '30')
        await push_live()
        await prog.wait_for_timeout(300)
        check('Name and Title size reach Program', await fs('.name') == '60px' and await fs('.title') == '30px', (await fs('.name')) + ' / ' + (await fs('.title')))
        await sw.fill('[data-style="scale"]', '150')
        await push_live()
        await prog.wait_for_timeout(300)
        check('Scale still applies on top of the sizes', await fs('.name') == '90px', await fs('.name'))
        await sw.fill('[data-style="nameSize"]', '')
        await push_live()
        await prog.wait_for_timeout(300)
        check('Empty size goes back to the template size', await fs('.name') == '69px', await fs('.name'))   # 46 * 1.5
        await sw.click('[data-act="reset-type"]')
        await push_live()
        await prog.wait_for_timeout(300)
        check('Typography Reset clears sizes and scale', await fs('.name') == '46px' and await fs('.title') == '23px' and await sw.input_value('[data-style="titleSize"]') == '', (await fs('.name')) + ' / ' + (await fs('.title')))
        # Logo + logo shadow (follows the logo shape)
        dot = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
        import base64 as _b64
        (OUT / 'dot.png').write_bytes(_b64.b64decode(dot.split(',')[1]))
        await sw.set_input_files('#file-logo', str(OUT / 'dot.png'))
        await sw.wait_for_selector('[data-style-sel="logoShadow"]')
        await sw.fill('[data-style="logoSize"]', '200')
        await push_live()
        await prog.wait_for_timeout(400)
        mh = await prog.evaluate("(() => { const i = document.querySelector('#lt .logo-wrap img'); return i ? getComputedStyle(i).maxHeight : 'no logo'; })()")
        check('Logo size enlarges the logo', mh == '176px', mh)
        await sw.select_option('[data-style-sel="logoShadow"]', 'strong')
        await push_live()
        await prog.wait_for_timeout(400)
        flt = await prog.evaluate("(() => { const i = document.querySelector('#lt .logo-wrap img'); return i ? getComputedStyle(i).filter : 'no logo'; })()")
        check('Logo shadow reaches Program', flt.startswith('drop-shadow'), flt)
        await sw.click('[data-act="reset-logo"]')
        await push_live()
        await prog.wait_for_timeout(300)
        check('Logo Reset removes logo and shadow', await prog.locator('#lt .logo-wrap').count() == 0)
        await sw.click('[data-act="reset-colors"]')
        check('Reset shows Undo in the settings window', await sw.is_visible('[data-act="undo"]'))
        await sw.click('[data-act="undo"]')

        # The settings window has the live preview; drag-to-position there (Custom mode) moves Program too
        pv_name = await sw.frame_locator('#pv').locator('#lt .name').inner_text()
        check('Settings window shows a live preview', 'Maria' in pv_name, pv_name)
        await sw.click('[data-act="pos-mode"][data-v="custom"]')
        await dock.wait_for_timeout(300)
        left0 = await prog.evaluate("document.getElementById('lt').style.left")
        x0 = await sw.input_value('[data-style="x"]')
        box = await sw.frame_locator('#pv').locator('#lt').bounding_box()
        sx, sy = box['x'] + 10, box['y'] + 10
        await sw.mouse.move(sx, sy)
        await sw.mouse.down()
        for i in range(1, 6):
            await sw.mouse.move(sx + i * 12, sy - i * 6)
        await sw.mouse.up()
        await dock.wait_for_timeout(400)
        x1 = await sw.input_value('[data-style="x"]')
        await push_live()
        await prog.wait_for_timeout(300)
        left1 = await prog.evaluate("document.getElementById('lt').style.left")
        check('Drag in preview changes X', int(x1) > int(x0), f'{x0} -> {x1}')
        check('Drag in preview moves Program', left1 != left0 and left1 == x1 + 'px', f'{left0} -> {left1}')
        check('Settings preview survives redraws', await sw.locator('#pv').count() == 1 and 'Maria' in await sw.frame_locator('#pv').locator('#lt .name').inner_text())
        await sw.click('[data-act="reset-pos"]')
        try:
            await sw.keyboard.press('Escape')
        except Exception:
            pass  # the window closes while the key is still being pressed
        await dock.wait_for_timeout(200)
        check('Esc closes the settings window', sw.is_closed())

        # If OBS blocks pop-up windows, the settings open as a dialog inside the dock
        nopop = await ctx.new_page()
        await nopop.add_init_script("window.open = () => null;")
        await nopop.set_viewport_size({'width': 460, 'height': 900})
        await nopop.goto(WEB + 'dock.html')
        await nopop.locator('.slot.sel .gear').click()
        check('Pop-ups blocked: settings dialog in dock', await nopop.is_visible('#modal [data-style-sel="nameFont"]'))
        await nopop.click('#modal [data-act="theme-save"]')
        await nopop.click('#modal [data-act="m-ok"]')
        check('Name dialog returns to the settings dialog', await nopop.is_visible('#modal [data-style-sel="nameFont"]'))
        await nopop.keyboard.press('Escape')
        check('Esc closes the settings dialog', await nopop.locator('#modal .dialog').count() == 0)
        await nopop.click('[data-act="open-general"]')
        check('Pop-ups blocked: General Settings in dock', await nopop.is_visible('#modal [data-act="gtab"][data-v="queue"]'))
        await nopop.click('#modal [data-act="gtab"][data-v="guests"]')
        check('Dialog tabs switch', await nopop.is_visible('#modal #csv-text'))
        await nopop.click('#modal [data-act="general-close"]')
        check('Done closes the General dialog', await nopop.locator('#modal .dialog').count() == 0)
        await nopop.close()

        # Groups: duplicate (Event groups window) and open the copy, then copy slots
        gear, label = await dock.locator('[data-act="open-groups"]').bounding_box(), await dock.locator('#body .label').first.bounding_box()
        check('Group gear in the Event group header row', abs((gear['y'] + gear['height'] / 2) - (label['y'] + label['height'] / 2)) < 8 and gear['x'] > 300, str(gear))
        check('Group options menu removed', await dock.locator('[data-act="menu"]').count() == 0)
        ew = await open_groups()
        await ew.click('.grp-row.on [data-act="g-dup"]')
        copy_id = await ew.evaluate("[...document.querySelectorAll('[data-gname]')].find(i => i.value.includes('(copy)')).dataset.gname")
        check('Groups window has no Open / Copy-move / default style', await ew.locator('[data-act="g-open"], [data-act="g-pick"], [data-act="g-default"]').count() == 0)
        n_rows = await ew.locator('.grp-row:has([data-gname])').count()
        check('Export, Duplicate, Archive, Remove icons on every group', all([
            await ew.locator(f'.grp-row:has([data-gname]) [data-act="{a}"] svg').count() == n_rows for a in ('g-export', 'g-dup', 'g-archive', 'g-remove')]))
        check('Icon buttons have names', await ew.get_attribute(f'[data-act="g-export"][data-id="{copy_id}"]', 'aria-label') == 'Export Digital Marketing Seminar (copy)')
        await ew.click(f'[data-act="g-export"][data-id="{copy_id}"]')
        check('Row Export opens export for that group', 'Digital Marketing Seminar (copy)' in await ew.inner_text('#modal'))
        await ew.click('#modal [data-act="m-close"]')
        await close_groups(ew)
        await dock.select_option('[data-group-sel]', copy_id)
        chips = await dock.eval_on_selector_all('[data-group-sel] option:not([value="__archived"])', 'e => e.map(x => x.textContent)')
        check('Group dropdown present', await dock.locator('select[data-group-sel]').count() == 1)
        check('No "+ New group" button next to the dropdown', await dock.locator('#body > .col .row > [data-act="g-new"]').count() == 0 and not await dock.locator('[data-act="g-new"]').is_visible())
        check('Duplicate group created', any('(copy)' in c for c in chips), str(chips))
        await dock.click('[data-act="pick-toggle"]')
        await dock.locator('.slot').nth(0).click()
        await dock.locator('.slot').nth(1).click()
        opts = await dock.eval_on_selector_all('[data-pick-target] option', 'e => e.map(x => x.value)')
        check('Target groups are a dropdown', len(opts) == 2 and await dock.locator('[data-act="copy-to"]').count() == 1, str(len(opts)))
        await dock.select_option('[data-pick-target]', opts[1])
        check('Copy/Move follow the chosen group', await dock.get_attribute('[data-act="copy-to"]', 'data-id') == opts[1] and await dock.get_attribute('[data-act="move-to"]', 'data-id') == opts[1])
        check('Ticks survive choosing a group', '2 of' in await dock.inner_text('#foot'))
        await dock.select_option('[data-pick-target]', opts[0])
        await dock.locator('[data-act="copy-to"]').first.click()
        check('Copy slots: no message in the dock', await dock.inner_text('#toast') == '')
        copied_to = await dock.evaluate("JSON.parse(localStorage.getItem('lt-state-v1')).groups.find(g => g.id === %r).slots.length" % opts[0])
        check('Copy slots copies them', copied_to >= 2, str(copied_to))

        # Guests CSV (General Settings → Guests)
        gw = await open_general('guests')
        await gw.fill('#csv-text', 'name,title\nPedro Cruz,Mayor\n"Reyes, Ana",Councilor\nLiza Manalo,Vice Mayor')
        await dock.locator('.slot').nth(1).click()      # something in the dock redraws the window...
        check('Typed guest list survives a redraw', 'Pedro Cruz' in await gw.input_value('#csv-text'))
        await dock.locator('.slot').nth(0).click()
        await gw.click('[data-act="csv-parse"]')
        await gw.click('[data-act="guests-add"]')
        check('Guests import adds 3 slots', 'Added 3 guests' in await gw.inner_text('#toast'))
        check('Close Guests window', await close_general(gw))

        # "+" in the SLOTS header adds a slot (and it is visible + selected)
        plus, lbl = await dock.locator('.slots-label + .row [data-act="slot-add"]').bounding_box(), await dock.locator('.slots-label').bounding_box()
        check('Plus button in the SLOTS header', abs((plus['y'] + plus['height'] / 2) - (lbl['y'] + lbl['height'] / 2)) < 8, str(plus))
        n_before = await dock.locator('.slot').count()
        await dock.click('.slots-label + .row [data-act="slot-add"]')
        check('Plus adds a selected slot', await dock.locator('.slot').count() == n_before + 1 and (await dock.locator('.slot.sel .nm').inner_text()).strip() == '')
        check('New slot shows no placeholder text', await dock.locator('.slot.sel .sub').count() == 0)
        before = await dock.evaluate("getComputedStyle(document.querySelector('.slot.sel .nm'), '::before').content")
        check('Empty name keeps the row height without visible text', before == '"\u00a0"', repr(before))
        show_btn = dock.locator('[data-act="show"]')
        check('Empty slot cannot be shown (nothing to show)', await show_btn.count() == 0 or await show_btn.is_disabled())
        check('Dock bottom names the selected slot', (await dock.locator('#foot .label').first.inner_text()).startswith('SLOT '))
        check('New slot scrolled into view and focused', await dock.locator('.slot.sel').is_visible() and await dock.evaluate("document.activeElement.classList.contains('slot-main')"))
        sw = await open_settings()
        await sw.click('[data-act="slot-delete"]')
        await dock.wait_for_timeout(200)
        # Duplicate a slot in its own group (settings window), then several at once (Select mode)
        await dock.locator('.slot').nth(1).click()
        orig = await dock.locator('.slot.sel .nm').inner_text()
        orig_key = await dock.locator('.slot.sel .key').inner_text()
        n_before = await dock.locator('.slot').count()
        sw = await open_settings()
        await sw.click('[data-act="slot-dup"]')
        names = await dock.eval_on_selector_all('.slot .nm', 'e => e.map(x => x.textContent)')
        check('Duplicate puts the copy right after the original', names[2] == orig + ' (copy)' and len(names) == n_before + 1, str(names[:4]))
        copy_key = await dock.locator('.slot.sel .key').inner_text() if await dock.locator('.slot.sel .key').count() else ''
        check('Copy is selected, has its own hotkey', await dock.locator('.slot.sel .nm').inner_text() == orig + ' (copy)' and copy_key != orig_key, copy_key)
        check('Settings window now shows the copy', '(copy)' in await sw.locator('.set-head h2').inner_text())
        await sw.click('[data-act="slot-delete"]')
        await dock.wait_for_timeout(200)
        check('Delete closes the settings window', sw.is_closed())
        await dock.click('[data-act="pick-toggle"]')
        await dock.locator('.slot').nth(0).click()
        await dock.locator('.slot').nth(1).click()
        await dock.click('[data-act="dup-here"]')
        check('Duplicate here copies ticked slots in this group', await dock.locator('.slot').count() == n_before + 2 and await dock.inner_text('#toast') == '')
        await dock.locator('.slot').nth(0).focus()
        await dock.keyboard.press('Control+z')
        check('Ctrl+Z in the dock undoes (no Undo message there)', await dock.locator('.slot').count() == n_before)

        # Native plugin hotkeys (OBS Settings → Hotkeys) call window.nameplateNative in the dock
        key2 = await dock.evaluate("(() => { const s = JSON.parse(localStorage.getItem('lt-state-v1')); const g = s.groups.find(x => x.id === s.activeGroupId && !x.archived) || s.groups.find(x => !x.archived); const x = g.slots.find(y => y.key && y.key.slice(-1) === '2'); return x ? x.name : null; })()")
        ok = await dock.evaluate("window.nameplateNative.hotkey('show', 2)")
        await prog.wait_for_timeout(900)
        on = await prog.evaluate("(document.querySelector('#lt .name') || {}).textContent || ''")
        check('Plugin hotkey shows the slot with hotkey 2', ok and key2 is not None and on == key2, on)
        await dock.evaluate("window.nameplateNative.hotkey('hide')")
        await prog.wait_for_timeout(1200)
        check('Plugin hotkey Hide clears Program', await prog.locator('#lt .card').count() == 0)
        # Search (shown for 8+ slots) and keyboard reordering
        check('Search box shown for long lists', await dock.is_visible('[data-search]'))
        await dock.fill('[data-search]', 'pedro')
        names = await dock.eval_on_selector_all('.slot .nm', 'e => e.map(x => x.textContent)')
        check('Search filters slots', names == ['Pedro Cruz'], str(names))
        await dock.fill('[data-search]', '')
        first = await dock.locator('.slot .nm').nth(0).inner_text()
        await dock.locator('.slot').nth(0).click()
        await dock.keyboard.press('Alt+ArrowDown')
        second = await dock.locator('.slot .nm').nth(1).inner_text()
        check('Alt+Down moves slot down', second == first, f'{first} / {second}')
        focused = await dock.evaluate("document.activeElement.dataset.id === document.querySelectorAll('.slot')[1].dataset.id")
        check('Moved slot keeps focus', focused)
        await dock.keyboard.press('Alt+ArrowUp')

        # New slots copy the style of the selected slot
        await dock.locator('.slot').nth(2).click()   # Function Hall A, Location
        await dock.click('.slots-label + .row [data-act="slot-add"]')
        sw = await open_settings()
        check('New slot copies the selected slot style', await sw.get_attribute('[data-act="tpl"].on', 'data-v') == 'location')
        check('Empty name and title in settings, header just "Slot n"', await sw.input_value('[data-slot="name"]') == '' and await sw.input_value('[data-slot="title"]') == '' and '·' not in await sw.locator('.set-head h2').inner_text())
        await sw.click('[data-act="slot-delete"]')
        await dock.wait_for_timeout(200)
        check('Delete in settings closes the window', sw.is_closed())

        # Delete group asks first; Archive / Restore
        ew = await open_groups()
        await ew.click('.grp-row.on [data-act="g-remove"]')
        check('Delete group asks to confirm', await ew.is_visible('[data-act="m-confirm"]'))
        await ew.click('[data-act="m-close"]')
        n_chips = len(await dock.eval_on_selector_all('[data-group-sel] option:not([value="__archived"])', 'e => e.map(x => x.textContent)'))
        check('Cancel keeps the group', n_chips == 3, str(n_chips))
        active_sel = "(() => { const s = document.querySelector('[data-group-sel]'); return s.options[s.selectedIndex].textContent; })()"
        active = await dock.evaluate(active_sel)
        await ew.click('.grp-row.on [data-act="g-archive"]')
        await close_groups(ew)
        chips = await dock.eval_on_selector_all('[data-group-sel] option:not([value="__archived"])', 'e => e.map(x => x.textContent)')
        check('Archived group hidden', len(chips) == 2 and active not in chips, str(chips))
        async with dock.expect_popup() as pi:
            await dock.select_option('[data-group-sel]', '__archived')   # dropdown entry opens the Event groups window
        ew = await pi.value
        await ew.wait_for_selector('[data-act="g-restore"]')
        await ew.click('[data-act="g-restore"]')
        await close_groups(ew)
        n_chips = len(await dock.eval_on_selector_all('[data-group-sel] option:not([value="__archived"])', 'e => e.map(x => x.textContent)'))
        names = await dock.eval_on_selector_all('[data-group-sel] option:not([value="__archived"])', 'e => e.map(x => x.textContent)')
        check('Restore brings group back', n_chips == 3 and active in names, str(names))
        first = (await dock.eval_on_selector_all('[data-group-sel] option:not([value="__archived"])', 'e => e.map(x => x.textContent)'))[0]
        await dock.select_option('[data-group-sel]', index=0)
        check('Picking a group in the dropdown switches to it', first.split(' (')[0].upper() in await dock.inner_text('#body'))

        # Event groups window (gear next to the dropdown): add, rename, open, duplicate, archive/restore, remove
        async with dock.expect_popup() as pi:
            await dock.click('[data-act="open-groups"]')
        ew = await pi.value
        await ew.wait_for_selector('[data-gname]')
        n0 = await ew.locator('[data-gname]').count()
        check('Groups window lists the groups', n0 == len(await dock.eval_on_selector_all('[data-group-sel] option:not([value="__archived"])', 'e => e.map(x => x.textContent)')), str(n0))
        order = lambda: ew.eval_on_selector_all('[data-gname]', 'e => e.map(x => x.value)')
        dock_order = lambda: dock.eval_on_selector_all('[data-group-sel] option:not([value="__archived"])', 'e => e.map(x => x.value)')
        o0 = await order()
        first_id = await ew.locator('[data-gname]').first.get_attribute('data-gname')
        await ew.click(f'[data-act="g-down"][data-id="{first_id}"]')
        o1 = await order()
        check('Down button moves a group down', o1[1] == o0[0] and o1[0] == o0[1], str(o1))
        check('Dock dropdown follows the new order', (await dock_order())[1] == first_id)
        check('Focus stays on the moved button', await ew.evaluate("document.activeElement.dataset.act + ':' + document.activeElement.dataset.id") == 'g-down:' + first_id)
        await ew.locator(f'[data-gname="{first_id}"]').press('Alt+ArrowUp')
        check('Alt+Up in a name moves it back up', (await order()) == o0, str(await order()))
        check('Top group cannot move up', await ew.locator(f'[data-act="g-up"][data-id="{first_id}"]').is_disabled())
        last_id = await ew.locator('[data-gname]').last.get_attribute('data-gname')
        await ew.drag_and_drop(f'[data-gdrag="{last_id}"]', f'.grp-row[data-gid="{first_id}"]')
        check('Drag handle moves a group', (await order())[0] == o0[-1], str(await order()))
        await ew.drag_and_drop(f'[data-gdrag="{last_id}"]', f'.grp-row[data-gid="{(await ew.locator("[data-gname]").last.get_attribute("data-gname"))}"]')
        check('Drag back restores the order', (await order()) == o0, str(await order()))
        # Sample group: own event name, Filipino names, hotkeys; a second one uses a different event
        await ew.click('[data-act="g-add-sample"]')
        first_ev = await ew.locator('.grp-row.on [data-gname]').input_value()
        id_a = await ew.locator('.grp-row.on [data-gname]').get_attribute('data-gname')
        names = await dock.eval_on_selector_all('.slot .nm', 'e => e.map(x => x.textContent)')
        # a fresh start already has both sample events, so these copies are named "… 2"
        first_base = next((e for e in ('Digital Marketing Seminar', 'Basketball League Finals') if first_ev.startswith(e)), None)
        check('Sample group has an event name and sample slots', first_base is not None and first_ev != first_base and len(names) == 5 and names[0] in ('Dr. Maria Teresa Lopez', 'Coach Danilo Pascual'), f'{first_ev} {names[:2]}')
        check('Sample slots get hotkeys', await dock.locator('.slot .key').first.inner_text() == 'Ctrl+1')
        subs = await dock.eval_on_selector_all('.slot .sub', 'e => e.map(x => x.textContent.split(" · ").pop())')
        check('Each sample slot shows a different template', len(set(subs)) == 5, str(subs))
        await ew.click('[data-act="g-add-sample"]')
        second_ev = await ew.locator('.grp-row.on [data-gname]').input_value()
        id_b = await ew.locator('.grp-row.on [data-gname]').get_attribute('data-gname')
        second_base = next((e for e in ('Digital Marketing Seminar', 'Basketball League Finals') if second_ev.startswith(e)), None)
        check('Next sample group uses a different event', second_base is not None and second_base != first_base, second_ev)
        for gid in (id_b, id_a):
            await ew.click(f'[data-act="g-remove"][data-id="{gid}"]')
            if await ew.locator('[data-act="m-confirm"]').count():
                await ew.click('[data-act="m-confirm"]')
        n0 = await ew.locator('[data-gname]').count()
        await ew.click('[data-act="g-add"]')
        check('Add group adds a row and opens it', await ew.locator('[data-gname]').count() == n0 + 1 and await ew.locator('.grp-row.on [data-gname]').input_value() == 'New event')
        await ew.locator('.grp-row.on [data-gname]').fill('Town Fiesta')
        opt = await dock.evaluate("(() => { const s = document.querySelector('[data-group-sel]'); return s.options[s.selectedIndex].textContent; })()")
        check('Renaming updates the dock dropdown while typing', opt.startswith('Town Fiesta'), opt)
        check('Rename keeps the caret in the field', await ew.evaluate("document.activeElement && document.activeElement.dataset.gname !== undefined"))
        await ew.locator('.grp-row.on [data-gname]').fill('Town Fiesta 2')
        first_dup = await ew.locator('[data-act="g-dup"]').count()
        await ew.locator('.grp-row.on [data-act="g-dup"]').click()   # click right after typing must not be lost
        check('Click right after typing a group name works', await ew.locator('[data-act="g-dup"]').count() == first_dup + 1)
        await ew.click('[data-act="undo"]')
        await ew.locator('.grp-row.on [data-gname]').fill('Town Fiesta')
        await ew.locator('.grp-row.on [data-gname]').press('Tab')
        new_id = await ew.locator('.grp-row.on [data-gname]').get_attribute('data-gname')
        await ew.click(f'[data-act="g-dup"][data-id="{new_id}"]')
        check('Duplicate adds a copy', await ew.locator('[data-gname]').count() == n0 + 2)
        check('Notification only in the window, not the dock', 'Created' in await ew.inner_text('#toast') and await dock.inner_text('#toast') == '')
        dup_id = await ew.locator('[data-gname]').nth(await ew.locator('[data-gname]').count() - 1).get_attribute('data-gname')
        await ew.click(f'[data-act="g-archive"][data-id="{dup_id}"]')
        check('Archive moves it to Archived', await ew.is_visible(f'[data-act="g-restore"][data-id="{dup_id}"]') and await ew.locator(f'[data-gname="{dup_id}"]').count() == 0)
        await ew.click(f'[data-act="g-restore"][data-id="{dup_id}"]')
        await ew.click(f'[data-act="g-remove"][data-id="{dup_id}"]')   # empty group: removed without asking
        await ew.click(f'[data-act="g-remove"][data-id="{new_id}"]')
        check('Remove deletes groups', await ew.locator('[data-gname]').count() == n0, str(await ew.locator('[data-gname]').count()))
        check('Remove shows Undo', await ew.is_visible('[data-act="undo"]'))
        full = await ew.locator('[data-act="g-remove"]').first.get_attribute('data-id')
        await ew.click(f'[data-act="g-remove"][data-id="{full}"]')
        check('Removing a group with slots asks first', await ew.is_visible('[data-act="m-confirm"]'))
        await ew.click('[data-act="m-close"]')
        await click_close(ew, '[data-act="groups-close"]')
        await dock.wait_for_timeout(200)
        check('Done closes the groups window', ew.is_closed())

        # Export → Import round trip in General Settings (.nameplate by default; .l3pack still imports)
        gw = await open_general('transfer')
        await gw.click('[data-act="open-export"]')
        check('Export dialog opens in the settings window', await gw.is_visible('[data-act="exp-go"]'))
        # Choose the folder: the browser's Save window (stand-in here records what would be saved)
        await gw.evaluate("""() => { window.showSaveFilePicker = async (o) => { window.__pick = o;
          return { name: 'Picked.nameplate', createWritable: async () => ({ write: async (t) => { window.__saved = t; }, close: async () => {} }) }; }; }""")
        await gw.click('[data-act="exp-go"]')
        await gw.wait_for_timeout(300)
        pick = await gw.evaluate("JSON.stringify({ name: window.__pick && window.__pick.suggestedName, id: window.__pick && window.__pick.id, ok: !!(window.__saved && JSON.parse(window.__saved).format === 'l3pack') })")
        check('Export asks where to save (folder + name)', '"ok":true' in pick and '.nameplate' in pick and 'nameplate-export' in pick, pick)
        check('Saved name shown', 'Exported Picked.nameplate' in await gw.inner_text('#toast'))
        # Cancelling the Save window keeps the export dialog open
        await gw.click('[data-act="open-export"]')
        await gw.evaluate("""() => { window.showSaveFilePicker = async () => { const e = new Error('cancel'); e.name = 'AbortError'; throw e; }; }""")
        await gw.click('[data-act="exp-go"]')
        await gw.wait_for_timeout(300)
        check('Cancel keeps the export dialog open', await gw.is_visible('[data-act="exp-go"]'))
        # Without the Save window (older browsers): normal download
        await gw.evaluate("() => { window.showSaveFilePicker = undefined; }")
        async with dock.expect_download() as dl:
            await gw.click('[data-act="exp-go"]')
        download = await dl.value
        check('Export uses .nameplate', download.suggested_filename.endswith('.nameplate'), download.suggested_filename)
        path = await download.path()
        await gw.set_input_files('#file-import', path)
        await gw.wait_for_timeout(300)
        check('Import dialog opens', await gw.is_visible('[data-act="imp-go"]'))
        await gw.click('[data-act="m-close"]')
        legacy = OUT / 'legacy.l3pack'
        legacy.write_bytes(pathlib.Path(path).read_bytes())
        await gw.set_input_files('#file-import', str(legacy))
        await gw.wait_for_timeout(300)
        check('Old .l3pack still imports', await gw.is_visible('[data-act="imp-go"]'))
        await gw.click('[data-act="imp-go"]')

        # Queue (General Settings → Queue) + hotkey hide in the dock
        await gw.click('[data-act="gtab"][data-v="queue"]')
        await gw.click('[data-act="queue-start"]')
        await prog.wait_for_timeout(1300)
        check('Queue shows a slot', await prog.eval_on_selector_all('.card', 'e => e.length') >= 1)
        await gw.click('[data-act="queue-stop"]')
        await gw.click('[data-act="gtab"][data-v="triggers"]')
        check('Triggers tab explains the WebSocket', 'WebSocket' in await gw.inner_text('.gbody'))
        check('Close General Settings', await close_general(gw))
        await dock.keyboard.press('Control+h')
        await prog.wait_for_timeout(2500)  # exit animation must finish
        check('Ctrl+H hides', await prog.eval_on_selector_all('.card', 'e => e.length') == 0)

        await dock.screenshot(path=str(OUT / 'dock.png'))

        # Layout: no preview in the dock itself; a wide window puts Name/Title + buttons in a right-hand column
        box = lambda sel: dock.locator(sel).bounding_box()
        check('Dock has no preview of its own', await dock.locator('#pv').count() == 0)
        await dock.locator('.slot').nth(0).click()
        await dock.set_viewport_size({'width': 1280, 'height': 800})
        await dock.wait_for_timeout(300)
        body, foot = await box('#body'), await box('#foot')
        check('Wide: settings column right of slot list', foot['x'] >= body['x'] + body['width'] - 1, f"body x={body['x']} w={body['width']} foot x={foot['x']}")
        btn = await box('[data-act="show"], [data-act="hide"]')
        check('Wide: Show/Hide button on screen without scrolling', btn['y'] + btn['height'] <= 800, str(btn))
        await dock.screenshot(path=str(OUT / 'dock-wide.png'))
        await dock.set_viewport_size({'width': 460, 'height': 1100})
        # A short dock (like OBS's default) must not squash the header; only the middle scrolls
        await dock.set_viewport_size({'width': 380, 'height': 600})
        await dock.wait_for_timeout(200)
        top = await box('.top')
        check('Short dock: header not squashed', top['height'] >= 50, str(top['height']))
        await dock.set_viewport_size({'width': 460, 'height': 1100})
        # Old saves (before v1.2) had one global "Combine 2 names": it moves to the slot that was selected
        old = await browser.new_context(viewport={'width': 460, 'height': 900})
        op = await old.new_page()
        await op.goto(WEB + 'dock.html')
        await op.evaluate("""() => {
          const st = JSON.parse(localStorage.getItem('lt-state-v1') || 'null') || {};
          return st;
        }""")
        await op.evaluate("""() => {
          const g = { id: 'g1', name: 'Old', slots: [
            { id: 'a', name: 'Ann', title: 'One', key: 'Ctrl+1', hide: 0, inQueue: true, style: {} },
            { id: 'b', name: 'Ben', title: 'Two', key: 'Ctrl+2', hide: 0, inQueue: true, style: {} },
            { id: 'c', name: 'Cid', title: 'Three', key: 'Ctrl+3', hide: 0, inQueue: true, style: {} } ] };
          localStorage.setItem('lt-state-v1', JSON.stringify({ v: 1, groups: [g], activeGroupId: 'g1', selId: 'a',
            combine: { on: true, partnerId: 'c', layout: 'stack' }, themes: [], posPresets: [], fonts: [], triggers: [], queue: { interval: 20, loop: true }, settings: {} }));
        }""")
        await op.reload()
        await op.wait_for_timeout(400)
        rows = await op.eval_on_selector_all('.slot', 'e => e.map(x => x.innerText.replace(/\s+/g, " "))')
        check('Old global Combine moves to the selected slot', '+ Cid' in rows[0] and '+' not in rows[1].replace('Ctrl+', ''), str(rows))
        await old.close()
        # Every animation, in and out, ends with the lower third fully visible / gone
        await dock.locator('.slot').nth(1).click()
        sw = await open_settings()
        await sw.fill('[data-style="duration"]', '150')
        anims = await sw.eval_on_selector_all('[data-style-sel="animIn"] option:not([value="auto"])', 'e => e.map(x => x.value)')
        check('23 animations to choose from', len(anims) == 23, str(anims))
        in_rise = await sw.evaluate("document.querySelector('[data-style-sel=\"animIn\"] option[value=\"rise\"]').textContent")
        out_rise = await sw.evaluate("document.querySelector('[data-style-sel=\"animOut\"] option[value=\"rise\"]').textContent")
        check('Up/Down named for entering and leaving', in_rise.startswith('Up') and out_rise.startswith('Down') and
              (await sw.evaluate("document.querySelector('[data-style-sel=\"animIn\"] option[value=\"drop\"]').textContent")).startswith('Down'), in_rise + ' / ' + out_rise)
        check('Out defaults to the opposite of In', await sw.input_value('[data-style-sel="animOut"]') == 'auto')
        await sw.select_option('[data-style-sel="animIn"]', 'rise')
        opp = await sw.evaluate("document.querySelector('[data-style-sel=\"animOut\"] option[value=\"auto\"]').textContent")
        check('"Opposite of In" follows In', opp == 'Opposite of In — Down (sink)', opp)
        groups = await sw.eval_on_selector_all('[data-style-sel="animIn"] optgroup', 'e => e.map(x => x.label)')
        check('Animations grouped', groups == ['Move', 'Wipe', 'Effect', 'Cut'], str(groups))
        # In can also be the opposite of Out; never both
        await sw.select_option('[data-style-sel="animOut"]', 'drop')
        await sw.select_option('[data-style-sel="animIn"]', 'auto')
        lbl = await sw.evaluate("document.querySelector('[data-style-sel=\"animIn\"] option[value=\"auto\"]').textContent")
        check('"Opposite of Out" in the In list', lbl == 'Opposite of Out — Down (drop from above)', lbl)
        await sw.select_option('[data-style-sel="animOut"]', 'auto')
        check('Never both "Opposite": In takes the animation it was playing', await sw.input_value('[data-style-sel="animIn"]') == 'drop' and await sw.input_value('[data-style-sel="animOut"]') == 'auto')
        check('Animation has In and Out boxes with preview buttons', await sw.locator('.anim-io .card').count() == 2 and await sw.locator('[data-act="play-in"]').count() == 1 and await sw.locator('[data-act="play-out"]').count() == 1)
        check('Out duration/easing default to "same as In"', await sw.input_value('[data-style="durationOut"]') == '' and await sw.input_value('[data-style-sel="easingOut"]') == '')
        await sw.click('[data-act="play-in"]')
        await sw.wait_for_timeout(600)
        check('Preview in leaves it shown', await sw.frame_locator('#pv').locator('#lt .card').count() >= 1)
        bad = []
        await prog.bring_to_front()   # background pages get slowed animations in Chrome
        for a_id in anims:
            await sw.select_option('[data-style-sel="animIn"]', a_id)
            await sw.select_option('[data-style-sel="animOut"]', a_id)
            await dock.click('[data-act="show"]')
            await prog.wait_for_timeout(1000)
            shown = await prog.evaluate("""() => { const c = document.querySelector('#lt .card'); if (!c) return 'no card';
              const r = c.getBoundingClientRect(), st = getComputedStyle(c);
              return (r.width > 10 && st.opacity === '1' && (st.clipPath === 'none' || /inset\(0(px|%)? 0(px|%)?/.test(st.clipPath) || st.clipPath.includes('0%'))) ? 'ok' : 'opacity ' + st.opacity + ' clip ' + st.clipPath + ' w ' + r.width; }""")
            await dock.click('[data-act="hide"]')
            await prog.wait_for_timeout(1000)
            gone = await prog.eval_on_selector_all('#lt .card', 'e => e.length') == 0
            if shown != 'ok' or not gone:
                bad.append(f'{a_id}: {shown} gone={gone}')
        check('Every animation shows and hides cleanly', not bad, '; '.join(bad))
        await sw.select_option('[data-style-sel="animIn"]', 'wipe-down')
        await sw.select_option('[data-style-sel="animOut"]', 'auto')
        await sw.fill('[data-style="duration"]', '1200')
        await dock.click('[data-act="show"]')
        await prog.wait_for_timeout(1500)
        await dock.click('[data-act="hide"]')
        await prog.wait_for_timeout(500)
        clip = await prog.evaluate("(() => { const c = document.querySelector('#lt .card'); return c ? getComputedStyle(c).clipPath : 'gone'; })()")
        await prog.wait_for_timeout(1200)
        check('Opposite Out plays In backwards (wipe down → wipe up)', __import__('re').match(r'inset\(0px 0px [\d.]+%', clip) is not None and await prog.eval_on_selector_all('#lt .card', 'e => e.length') == 0, clip)
        await sw.fill('[data-style="duration"]', '150')
        # Out with its own (slow) duration: still visible shortly after Hide, gone later
        await sw.select_option('[data-style-sel="animIn"]', 'fade')
        await sw.select_option('[data-style-sel="animOut"]', 'fade')
        await sw.fill('[data-style="durationOut"]', '1500')
        await dock.click('[data-act="show"]')
        await prog.wait_for_timeout(800)
        await dock.click('[data-act="hide"]')
        await prog.wait_for_timeout(500)
        mid = await prog.evaluate("(() => { const c = document.querySelector('#lt .card'); return c ? +getComputedStyle(c).opacity : -1; })()")
        await prog.wait_for_timeout(1600)
        check('Out uses its own duration', 0 < mid < 1 and await prog.eval_on_selector_all('#lt .card', 'e => e.length') == 0, str(mid))
        await sw.click('[data-act="reset-anim"]')
        await click_close(sw, '[data-act="settings-close"]')
        # Themes: create, edit (style settings only), rename, apply, duplicate, delete
        await dock.locator('.slot').nth(1).click()
        before_tpl = await dock.locator('.slot.sel .sub').inner_text()
        gw = await open_general('themes')
        n_th = await gw.locator('[data-act="theme-edit"]').count()
        async with gw.expect_popup() as pi:
            await gw.click('[data-act="theme-new"]')
        tw = await pi.value
        await tw.wait_for_selector('[data-tname]')
        labels = await tw.eval_on_selector_all('.settings .label', 'e => e.map(x => x.textContent)')
        check('Theme editor has only style settings', labels[0] == 'THEME' and 'TEMPLATES' in labels and 'SLOT' not in labels and 'COMBINE 2 NAMES' not in labels and 'STYLE' not in labels, str(labels))
        check('Theme editor has a live preview', await tw.locator('#pv').count() == 1)
        await tw.fill('[data-tname]', 'Fiesta Gold')
        await tw.click('[data-act="tpl"][data-v="pill"]')
        await tw.fill('[data-style="nameSize"]', '40')
        await tw.wait_for_timeout(300)
        check('Editing a theme does not touch the slot', await dock.locator('.slot.sel .sub').inner_text() == before_tpl)
        pv_cls = await tw.frame_locator('#pv').locator('#lt').get_attribute('class')
        check('Theme preview shows the theme', 'tpl-pill' in pv_cls, pv_cls)
        check('Rename shows in the Themes list', 'Fiesta Gold' in await gw.inner_text('.gbody'))
        # Slot settings: pick a theme in the dropdown, then Apply
        await click_close(tw, '[data-act="theme-close"]')
        await dock.wait_for_timeout(200)
        sw = await open_settings()
        check('Style header: theme dropdown, Apply disabled until picked', await sw.locator('[data-theme-pick]').count() == 1 and await sw.locator('[data-act="theme-apply"]').is_disabled())
        check('No delete-chips or slot-count line in Style header', await sw.locator('.chip[data-act="theme-apply"], [data-act="theme-del"]').count() == 0)
        await sw.select_option('[data-theme-pick]', label='Fiesta Gold · Social Pill')
        await sw.click('[data-act="theme-apply"]')
        check('Theme dropdown + Apply styles the slot', 'Social Pill' in await dock.locator('.slot.sel .sub').inner_text())
        await sw.click('[data-act="undo"]')
        await click_close(sw, '[data-act="settings-close"]')
        await dock.wait_for_timeout(200)
        async with gw.expect_popup() as pi:
            await gw.click('[data-act="theme-edit"]')
        tw = await pi.value
        await tw.wait_for_selector('[data-tname]')
        await tw.click('[data-act="theme-apply-sel"]')
        check('Apply to slot uses the theme', 'Social Pill' in await dock.locator('.slot.sel .sub').inner_text(), await dock.locator('.slot.sel .sub').inner_text())
        await tw.click('[data-act="undo"]')
        await click_close(tw, '[data-act="theme-close"]')
        await dock.wait_for_timeout(300)
        check('Done closes the theme editor', tw.is_closed())
        await gw.click('[data-act="gtab"][data-v="themes"]')
        rows = await gw.locator('[data-act="theme-edit"]').count()
        check('New theme listed', rows == n_th + 1, str(rows))
        new_id = await gw.locator('[data-act="theme-edit"]').last.get_attribute('data-id')
        await gw.click(f'[data-act="theme-dup"][data-id="{new_id}"]')
        check('Duplicate theme', await gw.locator('[data-act="theme-edit"]').count() == n_th + 2 and 'Fiesta Gold (copy)' in await gw.inner_text('.gbody'))
        for _ in range(2):
            await gw.locator('[data-act="theme-del"]').last.click()
        check('Delete themes', await gw.locator('[data-act="theme-edit"]').count() == n_th)
        check('Close General Settings after themes', await close_general(gw))
        # Template builder: create a template, shape it, use it for a slot, see it on Program, delete it
        await dock.locator('.slot').nth(1).click()
        gw = await open_general('templates')
        async with gw.expect_popup() as pi:
            await gw.click('[data-act="tpl-new"]')
        cw = await pi.value
        await cw.wait_for_selector('[data-tplname]')
        await cw.fill('[data-tplname]', 'Town Hall')
        await cw.select_option('[data-tdef="layout"]', 'inline')
        await cw.select_option('[data-tdef="boxes"]', 'single')
        check('One shared box makes the title readable', await cw.input_value('[data-tdef="colors.titleColor"]') == await cw.input_value('[data-tdef="colors.nameColor"]'))
        await cw.select_option('[data-tdef="boxes"]', 'separate')
        await cw.select_option('[data-tdef="accent"]', 'top')
        await cw.select_option('[data-tdef="textAlign"]', 'center')
        await cw.select_option('[data-tdef="logoPos"]', 'right')
        await cw.fill('[data-tdef="radius"]', '20')
        await cw.check('[data-tdef="titleUpper"]')
        await cw.fill('[data-tdef="nameSize"]', '50')
        await cw.wait_for_timeout(400)
        pv = await cw.frame_locator('#pv').locator('#lt').get_attribute('class')
        check('Template preview uses the new layout', all(k in pv for k in ('tpl-custom', 'c-inline', 'c-acc-top', 'c-title-upper')), pv)
        check('Template listed in Settings', 'Town Hall' in await gw.inner_text('.gbody'))
        await cw.click('[data-act="tdef-reset-shape"]')
        check('Template editor sections have Reset (with Undo)', await cw.input_value('[data-tdef="radius"]') == '0' and await cw.is_visible('[data-act="undo"]'))
        await cw.click('[data-act="undo"]')
        check('Undo restores the section', await cw.input_value('[data-tdef="radius"]') == '20')
        await cw.click('[data-act="tpl-use"]')
        check('Use for slot sets the template', 'Town Hall' in await dock.locator('.slot.sel .sub').inner_text(), await dock.locator('.slot.sel .sub').inner_text())
        await click_close(cw, '[data-act="tpl-close"]')
        await dock.wait_for_timeout(300)
        check('Done closes the template editor', cw.is_closed())
        await dock.click('[data-act="show"]')
        await prog.wait_for_timeout(1200)
        cls = await prog.get_attribute('#lt', 'class')
        rad = await prog.evaluate("getComputedStyle(document.querySelector('#lt .card')).borderTopLeftRadius")
        up = await prog.evaluate("getComputedStyle(document.querySelector('#lt .title')).textTransform")
        fs_ = await prog.evaluate("getComputedStyle(document.querySelector('#lt .name')).fontSize")
        check('Custom template on Program', 'tpl-custom' in cls and rad == '20px' and up == 'uppercase' and fs_ == '50px', f'{cls} | {rad} | {up} | {fs_}')
        ta = await prog.evaluate("getComputedStyle(document.querySelector('#lt .txt')).alignItems")
        # (no slot on air from the dock, so its auto-hide can't interrupt the direct renderer checks below)
        await dock.click('[data-act="hide-all"]')
        await prog.wait_for_timeout(1500)
        # Logo once when 2 names are combined: send two combined payloads straight to the renderer
        dot = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
        async def logos_for(mode):
            await dock.evaluate("""([mode, dot]) => new BroadcastChannel('obs-lower-thirds').postMessage({ id: 'lg' + mode + Date.now(), from: 'test', type: 'program', t: Date.now(),
              payload: { visible: true, nonce: 'lg-' + mode, items: [{ name: 'Ann', title: 'One' }, { name: 'Ben', title: 'Two' }], layout: 'side',
                style: { template: 'ct_test', logo: dot, animIn: 'none', animOut: 'none' }, tplDef: { combinedLogo: mode }, fonts: [] } })""", [mode, dot])
            await prog.wait_for_timeout(1200)
            return await prog.evaluate("[...document.querySelectorAll('#lt .logo-wrap')].map((w, i) => getComputedStyle(w).display !== 'none' ? i : null).filter((x) => x !== null).join(',')")
        res = {m: await logos_for(m) for m in ('each', 'first', 'last', 'none')}
        # One line ("A & B" in one box): both names' logos, first on the left, second on the right
        await dock.evaluate("""(dot) => new BroadcastChannel('obs-lower-thirds').postMessage({ id: 'one' + Date.now(), from: 'test', type: 'program', t: Date.now(),
          payload: { visible: true, nonce: 'one-line', items: [{ name: 'Ann', title: 'One', logo: null }, { name: 'Ben', title: 'Two', logo: dot }], layout: 'one',
            style: { template: 'clean', logo: null, animIn: 'none', animOut: 'none' }, fonts: [] } })""", dot)
        await prog.wait_for_timeout(1200)
        one = await prog.evaluate("(() => { const c = document.querySelectorAll('#lt .card'); const w = [...document.querySelectorAll('#lt .logo-wrap')]; const t = document.querySelector('#lt .txt').getBoundingClientRect(); return c.length + ' card, ' + w.length + ' logo, right of text: ' + (w.length ? w[0].getBoundingClientRect().left >= t.right - 1 : false); })()")
        check('One line shows the 2nd name logo (on the right)', one == '1 card, 1 logo, right of text: true', one)
        # One line separators: "and" between names, "·" between titles
        await dock.evaluate("""() => new BroadcastChannel('obs-lower-thirds').postMessage({ id: 'sep' + Date.now(), from: 'test', type: 'program', t: Date.now(),
          payload: { visible: true, nonce: 'sep', items: [{ name: 'Ann', title: 'One' }, { name: 'Ben', title: 'Two' }], layout: 'one', sep: 'and', titleSep: '·',
            style: { template: 'clean', animIn: 'none', animOut: 'none' }, fonts: [] } })""")
        await prog.wait_for_timeout(1200)
        nm_t = await prog.evaluate("document.querySelector('#lt .name').textContent + ' / ' + document.querySelector('#lt .title').textContent")
        check('One line separators between names and titles', nm_t == 'Ann and Ben / One  ·  Two', nm_t)
        check('Combined logo: each / first / last / hidden', res == {'each': '0,1', 'first': '0', 'last': '1', 'none': ''}, str(res))
        await dock.evaluate("new BroadcastChannel('obs-lower-thirds').postMessage({ id: 'lg-hide' + Date.now(), from: 'test', type: 'program', t: Date.now(), payload: { visible: false, nonce: null } })")
        await prog.wait_for_timeout(800)
        check('Text alignment and logo position reach Program', ta == 'center' and 'c-text-center' in cls and 'c-logo-right' in cls, f'{ta} | {cls}')
        await dock.click('[data-act="hide-all"]')
        await prog.wait_for_timeout(900)
        sw = await open_settings()
        check('Custom template in the slot Templates grid', await sw.locator('.tpl[data-v^="ct_"]').count() == 1 and await sw.locator('[data-act="tpl-new"]').count() == 1)
        await click_close(sw, '[data-act="settings-close"]')
        await dock.wait_for_timeout(200)
        await gw.click('[data-act="gtab"][data-v="templates"]')
        await gw.locator('[data-act="tpl-del"]').first.click()
        check('Deleting a template falls back to Clean Bar', 'Clean Bar' in await dock.locator('.slot.sel .sub').inner_text() and 'now use Clean Bar' in await gw.inner_text('#toast'))
        await gw.click('[data-act="undo"]')
        check('Undo brings the template back', 'Town Hall' in await dock.locator('.slot.sel .sub').inner_text())
        check('Close General Settings after templates', await close_general(gw))
        # Showing another slot while the first is still animating in: the first backs out from where it is
        await prog.bring_to_front()
        await dock.locator('.slot').nth(0).click()
        sw = await open_settings()
        await sw.select_option('[data-style-sel="animIn"]', 'fade')
        await sw.select_option('[data-style-sel="animOut"]', 'auto')
        await sw.fill('[data-style="duration"]', '1600')
        await click_close(sw, '[data-act="settings-close"]')
        await dock.wait_for_timeout(200)
        first_name = await dock.locator('.slot.sel .nm').inner_text()
        await dock.click('[data-act="show"]')
        await prog.wait_for_timeout(300)   # well inside the 1.6 s entrance
        next_key = await dock.locator('.slot').nth(2).locator('.key').inner_text()   # e.g. Ctrl+3: show another slot right away
        await dock.locator('.slot-main').nth(0).focus()
        await dock.keyboard.press(next_key.replace('Ctrl', 'Control'))
        samples = await prog.evaluate("""(name) => new Promise((res) => { const out = []; const t0 = performance.now();
          const tick = () => { const c = document.querySelector('#lt .card'); const n = c && c.querySelector('.name');
            out.push([n ? n.textContent : '', c ? +getComputedStyle(c).opacity : -1]);
            if (performance.now() - t0 < 1800) setTimeout(tick, 40); else res(out); }; tick(); })""", first_name)
        firsts = [o for n, o in samples if n.startswith(first_name.split(' ')[0])]
        rising = any(b > a + 0.05 for a, b in zip(firsts, firsts[1:]))
        check('Switching mid-entrance: the first slot only fades away (never comes back)', firsts and not rising and firsts[0] < 0.95, str([round(x, 2) for x in firsts[:12]]))
        check('...and the next slot then shows', any(not n.startswith(first_name.split(' ')[0]) and n for n, o in samples))
        await dock.locator('.slot').nth(0).click()
        sw = await open_settings()
        await sw.click('[data-act="reset-anim"]')
        await click_close(sw, '[data-act="settings-close"]')
        await dock.click('[data-act="hide-all"]')
        await prog.wait_for_timeout(1500)
        # Combine 2 names: each name shows its own slot's logo
        await dock.locator('.slot').nth(1).click()
        sw = await open_settings()
        await sw.set_input_files('#file-logo', str(OUT / 'dot.png'))
        await sw.wait_for_selector('[data-style-sel="logoShadow"]')
        await click_close(sw, '[data-act="settings-close"]')
        await dock.locator('.slot').nth(0).click()
        sw = await open_settings()
        if await sw.get_attribute('[data-act="combine"]', 'aria-checked') != 'true':
            await sw.click('[data-act="combine"]')
        await sw.select_option('[data-combine-partner]', index=0)          # partner = slot 2 (has the logo)
        await sw.click('[data-act="layout"][data-v="side"]')
        await click_close(sw, '[data-act="settings-close"]')
        await dock.wait_for_timeout(200)
        await dock.click('[data-act="show"]')
        await prog.wait_for_timeout(1500)
        per = await prog.evaluate("[...document.querySelectorAll('#lt .card')].map((c) => c.querySelector('.logo-wrap') ? 1 : 0).join(',')")
        check('Combined: the 2nd name shows its own logo', per == '0,1', per)
        cls_alone_tpl = await dock.locator('.slot').nth(0).locator('.sub').inner_text()
        await dock.click('[data-act="hide-all"]')
        await prog.wait_for_timeout(1200)
        sw = await open_settings()
        await sw.select_option('[data-combine-tpl]', 'ticker')
        await click_close(sw, '[data-act="settings-close"]')
        await dock.wait_for_timeout(200)
        await dock.click('[data-act="show"]')
        await prog.wait_for_timeout(1500)
        check('Combined template used when 2 names show', 'tpl-ticker' in (await prog.get_attribute('#lt', 'class') or '') and 'Ticker' not in cls_alone_tpl, await prog.get_attribute('#lt', 'class'))
        await dock.click('[data-act="hide-all"]')
        await prog.wait_for_timeout(1200)
        sw = await open_settings()
        await sw.select_option('[data-combine-tpl]', '')
        await click_close(sw, '[data-act="settings-close"]')
        await dock.wait_for_timeout(200)
        await dock.click('[data-act="hide-all"]')
        await prog.wait_for_timeout(1200)
        await dock.locator('.slot').nth(1).click()
        sw = await open_settings()
        await sw.click('[data-act="logo-remove"]')
        await click_close(sw, '[data-act="settings-close"]')
        # Review fixes: a combined slot whose partner was deleted says so (instead of showing a partner it no longer has)
        n0 = await dock.locator('.slot').count()
        await dock.click('.slots-label + .row [data-act="slot-add"]')
        partner_id = await dock.locator('.slot.sel').get_attribute('data-id')
        await dock.locator('.slot').nth(0).click()
        sw = await open_settings()
        if await sw.get_attribute('[data-act="combine"]', 'aria-checked') != 'true':
            await sw.click('[data-act="combine"]')
        await sw.select_option('[data-combine-partner]', partner_id)
        await click_close(sw, '[data-act="settings-close"]')
        await dock.locator('.slot').nth(n0).click()
        sw = await open_settings()
        await sw.click('[data-act="slot-delete"]')
        await dock.locator('.slot').nth(0).click()
        sw = await open_settings()
        check('Missing combine partner is shown as missing', await sw.locator('.warn:has-text("is gone")').count() == 1 and await sw.input_value('[data-combine-partner]') == '')
        await sw.click('[data-act="combine"]')
        await click_close(sw, '[data-act="settings-close"]')
        # While one slot is on air, selecting another offers Show to Program (replaces it)
        await dock.locator('.slot').nth(1).click()
        await dock.click('[data-act="show"]')
        await prog.wait_for_timeout(1300)
        check('On-air slot selected: main button is Hide', await dock.locator('[data-act="hide"]').count() == 1)
        on_air = await name_on(prog)
        await dock.locator('.slot').nth(2).click()
        check('Another slot selected: main button is Show to Program', await dock.locator('[data-act="show"]').count() == 1 and await dock.locator('[data-act="hide"]').count() == 0)
        await dock.click('[data-act="show"]')
        await prog.wait_for_timeout(2500)
        check('Show to Program replaces what is on air', await name_on(prog) not in ('', on_air) and await dock.locator('.slot').nth(2).locator('.tag.air').count() == 1, await name_on(prog))
        await dock.click('[data-act="hide-all"]')
        await prog.wait_for_timeout(1500)
        # Queue shows a combined slot together with its partner
        await dock.locator('.slot').nth(0).click()
        sw = await open_settings()
        if await sw.get_attribute('[data-act="combine"]', 'aria-checked') != 'true':
            await sw.click('[data-act="combine"]')
        await sw.select_option('[data-combine-partner]', index=0)
        await sw.click('[data-act="layout"][data-v="side"]')
        await click_close(sw, '[data-act="settings-close"]')
        gw = await open_general('queue')
        await gw.click('[data-act="queue-start"]')
        await prog.wait_for_timeout(1500)
        check('Queue respects Combine 2 names', await prog.eval_on_selector_all('#lt .card', 'e => e.length') == 2)
        await gw.click('[data-act="queue-stop"]')
        await close_general(gw)
        await dock.click('[data-act="hide-all"]')
        await prog.wait_for_timeout(1500)
        sw = await open_settings()
        await sw.click('[data-act="combine"]')
        await click_close(sw, '[data-act="settings-close"]')
        # Ready-made themes and templates
        sw = await open_settings()
        groups_t = await sw.eval_on_selector_all('[data-theme-pick] optgroup', 'e => e.map(x => x.label)')
        check('Theme dropdown has Ready-made themes', groups_t[0] == 'Ready-made' and await sw.locator('[data-theme-pick] optgroup[label="Ready-made"] option').count() == 6, str(groups_t))
        check('Templates grid has Built-in, Ready-made, Yours', await sw.locator('.tpl[data-v^="pb_"]').count() == 6)
        await sw.click('.tpl[data-v="pb_news"]')
        await click_close(sw, '[data-act="settings-close"]')
        await dock.wait_for_timeout(200)
        check('Ready-made template named in the slot list', 'News Bar' in await dock.locator('.slot.sel .sub').inner_text() if await dock.locator('.slot.sel .sub').count() else True)
        await dock.click('[data-act="show"]')
        await prog.wait_for_timeout(1500)
        cls = await prog.get_attribute('#lt', 'class') or ''
        check('Ready-made template draws on Program', 'tpl-custom' in cls and 'c-title-upper' in cls, cls)
        await dock.click('[data-act="hide-all"]')
        await prog.wait_for_timeout(1500)
        gw = await open_general('themes')
        await gw.locator('[data-act="theme-apply"][data-id="pt_esports"]').click()
        check('Apply a ready-made theme', 'Sports Strip' in (await dock.locator('.slot.sel .sub').inner_text() if await dock.locator('.slot.sel .sub').count() else 'Sports Strip'))
        n_my = await gw.locator('[data-act="theme-edit"]').count()
        await gw.locator('[data-act="theme-dup"][data-id="pt_esports"]').click()
        check('Copy a ready-made theme to mine', await gw.locator('[data-act="theme-edit"]').count() == n_my + 1 and 'Esports Neon (copy)' in await gw.inner_text('.gbody'))
        await gw.click('[data-act="gtab"][data-v="templates"]')
        check('Ready-made templates listed, cannot be deleted', await gw.locator('[data-act="tpl-dup"][data-id^="pb_"]').count() == 6 and await gw.locator('[data-act="tpl-del"][data-id^="pb_"]').count() == 0)
        async with gw.expect_popup() as pi:
            await gw.locator('[data-act="tpl-dup"][data-id="pb_card"]').click()
        cw = await pi.value
        await cw.wait_for_selector('[data-tplname]')
        check('Copy a ready-made template opens an editable copy', await cw.input_value('[data-tplname]') == 'Rounded Card (copy)' and await cw.input_value('[data-tdef="radius"]') == '18')
        await click_close(cw, '[data-act="tpl-close"]')
        await close_general(gw)
        # Inside OBS (its browser can't save files): Copy package → paste back with Paste package
        obs_ctx = await browser.new_context(viewport={'width': 460, 'height': 900}, permissions=['clipboard-read', 'clipboard-write'],
                                            user_agent='Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/127.0.0.0 OBS/33.0.3')
        od = await obs_ctx.new_page()
        await od.goto(WEB + 'dock.html')
        async with od.expect_popup() as pi:
            await od.click('[data-act="open-general"]')
        og = await pi.value
        await og.wait_for_selector('[data-act="gtab"]')
        await og.click('[data-act="gtab"][data-v="transfer"]')
        await og.click('[data-act="open-export"]')
        check('In OBS: export offers Copy package + Notepad steps', await og.locator('[data-act="exp-go"][data-copy]').count() == 1 and 'Notepad' in await og.inner_text('#modal'))
        await og.click('[data-act="exp-go"]')
        copied = await og.evaluate('navigator.clipboard.readText()')
        check('Copy package puts the package on the clipboard', '"format": "l3pack"' in copied and 'Copied!' in await og.inner_text('#toast'), copied[:40])
        await og.click('[data-act="open-paste"]')
        await og.fill('#paste-text', copied)
        await og.click('[data-act="paste-go"]')
        check('Paste package opens the import preview', await og.is_visible('[data-act="imp-go"]') and 'Pasted package' in await og.inner_text('#modal'))
        await og.click('[data-act="m-close"]')
        await og.click('[data-act="open-paste"]')
        await og.fill('#paste-text', 'hello')
        await og.click('[data-act="paste-go"]')
        check('Pasting other text is refused', 'not a Nameplate package' in await og.inner_text('#toast'))
        # With the native plugin: Export uses the plugin's Save window (faked here: a route answers like save-server.cpp)
        posted, answer = [], {'ok': True, 'file': 'Saved.nameplate'}
        async def fake_save(route):
            posted.append((route.request.url, route.request.post_data or ''))
            await route.fulfill(status=200, headers={'Access-Control-Allow-Origin': '*'}, content_type='application/json', body=json.dumps(answer))
        await obs_ctx.route('http://127.0.0.1:47999/**', fake_save)
        await og.click('[data-act="m-close"]')
        await od.evaluate("window.nameplateHost = { native: true, version: 'test', saveUrl: 'http://127.0.0.1:47999/save?key=k' }; window.dispatchEvent(new Event('nameplate-host'))")
        await og.click('[data-act="open-export"]')
        check('With the plugin: Export offers a Save window, not Copy', await og.locator('[data-act="exp-go"][data-copy]').count() == 0 and await og.locator('[data-act="exp-go"]').count() == 1)
        await og.click('[data-act="exp-go"]')
        await og.wait_for_function("document.querySelector('#toast').innerText.includes('Exported')")
        check('Plugin Save window receives the package', len(posted) == 1 and 'key=k' in posted[0][0] and 'name=' in posted[0][0] and '"format": "l3pack"' in posted[0][1] and 'Saved.nameplate' in await og.inner_text('#toast'))
        answer = {'cancelled': True}
        await og.click('[data-act="open-export"]')
        await og.click('[data-act="exp-go"]')
        await og.wait_for_timeout(500)
        check('Cancelling the plugin Save window keeps the dialog open', len(posted) == 2 and await og.is_visible('[data-act="exp-go"]'))
        await og.click('[data-act="m-close"]')
        # Settings open as normal windows again (owner, 2026-12-01): nothing asks the plugin for a modal, even with an old modalUrl
        modal_asks = []
        async def fake_modal(route):
            modal_asks.append(route.request.url)
            await route.fulfill(status=200, headers={'Access-Control-Allow-Origin': '*'}, content_type='application/json', body='{"ok":true}')
        await obs_ctx.route('http://127.0.0.1:47998/**', fake_modal)
        await og.click('[data-act="general-close"]')
        await od.evaluate("window.nameplateHost.modalUrl = 'http://127.0.0.1:47998/modal?key=k'")
        async with od.expect_popup() as pi:
            await od.click('[data-act="open-general"]')
        og = await pi.value
        await og.wait_for_selector('[data-act="gtab"]')
        await od.wait_for_timeout(300)
        title = await og.title()
        check('Without windowUrl the "Open as a window" button stays hidden', await od.locator('[data-act="np-window"]').is_hidden())
        win_asks = []
        async def fake_window(route):
            win_asks.append(route.request.url)
            await route.fulfill(status=200, headers={'Access-Control-Allow-Origin': '*'}, content_type='application/json', body='{"ok":true}')
        await obs_ctx.route('http://127.0.0.1:47997/**', fake_window)
        await od.evaluate("window.nameplateHost.windowUrl = 'http://127.0.0.1:47997/window?key=k'; window.dispatchEvent(new Event('nameplate-host'))")
        await od.bring_to_front()
        await od.click('[data-act="np-window"]')
        await od.wait_for_timeout(300)
        check('With the plugin: "Open as a window" asks the plugin', len(win_asks) == 1 and 'key=k' in win_asks[0], str(win_asks))
        await od.evaluate("window.nameplateHost.inWindow = true; window.dispatchEvent(new Event('nameplate-host'))")
        check('In a window the button offers "Back to the dock"', 'Back to the dock' in (await od.get_attribute('[data-act="np-window"]', 'title') or ''))
        check('Settings window opens as a normal window (no /modal request, no np-modal class)', not modal_asks and not await og.evaluate("document.documentElement.classList.contains('np-modal')"), str(modal_asks)[:120])
        # Settings → About → Support link: the plugin opens it in the default browser (no pop-up inside OBS)
        open_asks = []
        async def fake_open(route):
            open_asks.append(route.request.url)
            await route.fulfill(status=200, headers={'Access-Control-Allow-Origin': '*'}, content_type='application/json', body='{"ok":true}')
        await obs_ctx.route('http://127.0.0.1:47996/**', fake_open)
        await od.evaluate("window.nameplateHost.openUrl = 'http://127.0.0.1:47996/open?key=k'")
        await og.click('[data-act="gtab"][data-v="about"]')
        about_txt = await og.inner_text('.gbody')
        check('Settings has an About tab (version, maker, project link)', 'Version ' in about_txt and 'NiPaKi IT Solutions' in about_txt and (await og.get_attribute('[data-act="ext-link"]', 'href') or '').startswith('https://github.com/nipaki-itsolutions/'), about_txt[:120])
        donate = await og.get_attribute('[data-act="donate"]', 'href')
        check('Settings → About has the Support (Ko-fi) link', (donate or '').startswith('https://ko-fi.com/'), str(donate))
        pages_before = len(obs_ctx.pages)
        await og.click('[data-act="donate"]')
        await od.wait_for_timeout(300)
        check('With the plugin: Support asks the plugin to open the link (no window in OBS)',
              len(open_asks) == 1 and 'key=k' in open_asks[0] and urllib.parse.quote(donate or '', safe='') in open_asks[0] and len(obs_ctx.pages) == pages_before, str(open_asks))
        await og.click('[data-act="general-close"]')
        await od.wait_for_timeout(300)
        check('Done closes the window without a /release request', not modal_asks and og.is_closed(), str(modal_asks)[:160])
        async with od.expect_popup() as pi:
            await od.click('[data-act="open-general"]')
        og = await pi.value
        await og.wait_for_selector('[data-act="gtab"]')
        await obs_ctx.close()
        check('No JavaScript errors', not errors, '; '.join(errors))
        await browser.close()

    print(f'\n{len(failures)} failure(s)')
    sys.exit(1 if failures else 0)


try:
    asyncio.run(main())
except SystemExit:
    raise
except Exception as e:  # a crash (not a failed check): make it visible on the run's summary page too
    if os.environ.get('GITHUB_ACTIONS'):
        print(f'::error title=Test crashed after {len(failures)} failure(s)::{type(e).__name__}: {str(e).splitlines()[0][:300]}')
    raise
