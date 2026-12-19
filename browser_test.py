from pathlib import Path
from playwright.sync_api import sync_playwright
import csv, math, os

with sync_playwright() as p:
    browser=p.chromium.launch(channel=os.getenv('BROWSER_CHANNEL'))
    page=browser.new_page()
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto(Path('index.html').resolve().as_uri())
    assert '18 Hz' in page.inner_text('#groups')
    assert page.input_value('#start')=='1'
    page.set_default_timeout(5000)
    page.click('#pin')
    assert page.locator('article').count()==1
    signal='t,a\n'+'\n'.join(f'{i/256},{math.sin(2*math.pi*32*i/256)}' for i in range(1024))
    page.set_input_files('#file',dict(name='test.csv',mimeType='text/csv',buffer=signal.encode()))
    page.wait_for_selector('article:nth-child(2)')
    assert '32 Hz' in page.inner_text('#groups')
    with page.expect_download() as download:
        page.click('#save')
    with open(download.value.path()) as f:
        rows=list(csv.DictReader(f))
    assert len(rows)==513+1025
    assert rows[128]['frequency_Hz']=='32' and rows[513+72]['frequency_Hz']=='18'
    page.locator('article button').click()
    assert page.locator('article').count()==1
    box=page.locator('#wave').bounding_box()
    page.mouse.move(box['x']+120,box['y']+60)
    page.mouse.down()
    page.mouse.move(box['x']+420,box['y']+65)
    page.mouse.up()
    assert 0<float(page.input_value('#start'))<float(page.input_value('#end'))<4
    page.fill('#end','0')
    page.click('#run')
    assert page.is_disabled('#save')
    page.click('#full')
    assert page.is_enabled('#save')
    page.set_viewport_size(dict(width=375,height=812))
    assert page.evaluate('document.documentElement.scrollWidth<=375')
    assert not errors,errors
    print('Browser checks passed')
    page.click('#demo')
    page.click('#auto')
    page.click('#pin')
    def recording(name,amp):
        values='t,a\n'+'\n'.join(f'{i/512},{4+amp*(2*math.sin(36*math.pi*i/512)+.4*math.sin(92*math.pi*i/512))}' for i in range(2048))
        page.set_input_files('#file',dict(name=name,mimeType='text/csv',buffer=values.encode()))
        page.get_by_text(name,exact=True).wait_for()
    recording('half.csv',.5)
    assert '50%' in page.inner_text('#change') and '6.0206 dB' in page.inner_text('#change')
    assert page.evaluate('document.documentElement.scrollWidth<=375')
    page.click('#pin')
    recording('quiet.csv',0)
    assert '∞' in page.inner_text('#change')
    page.click('#pin')
    recording('after.csv',.25)
    page.select_option('#baseline',index=1)
    assert '50%' in page.inner_text('#change')
    assert page.inner_text('#baseline option:checked').startswith('第 3 组')
    assert 'half.csv' in page.inner_text('article:nth-child(3)')
    page.select_option('#baseline',index=2)
    assert '无法计算' in page.inner_text('#change')
    assert not errors,errors
    print('Comparison checks passed')

    page.reload()
    # Only the first second is attenuated. Including the rest reverses the result.
    data = ['t,before,after,other_time,bad']
    for i in range(512):
        x = math.sin(math.pi * i / 4)
        data.append(f'{i/256},{x},{x * (.5 if i < 256 else 3)},{i/512},')
    page.set_input_files('#file', dict(name='channels.csv', mimeType='text/csv',
                                       buffer='\n'.join(data).encode()))
    page.get_by_text('channels.csv', exact=True).wait_for()
    page.fill('#end', str(255/256))
    page.click('#run')
    page.click('#pin')
    page.select_option('#signal', label='after')
    assert page.input_value('#end') == str(255/256)
    assert '50%' in page.inner_text('#change')
    assert '256 点' in page.inner_text('#result')
    with page.expect_download() as download:
        page.click('#save')
    with open(download.value.path()) as f:
        rows = list(csv.DictReader(f))
    assert len(rows) == 2 * 129
    assert {float(row['end_s']) for row in rows} == {255/256}
    page.select_option('#signal', label='bad')
    assert '第 2 行' in page.inner_text('#status')
    assert all(page.is_disabled('#' + key) for key in ('full', 'auto', 'run', 'pin', 'save'))
    page.select_option('#signal', label='after')
    assert '50%' in page.inner_text('#change')
    page.select_option('#signal', label='t')
    assert '不同的列' in page.inner_text('#status')
    assert page.is_disabled('#full')
    page.select_option('#signal', label='after')
    assert '50%' in page.inner_text('#change')
    page.select_option('#time', label='other_time')
    assert page.input_value('#end') == str(511/512)
    assert '512 点' in page.inner_text('#result')
    page.select_option('#signal', label='before')
    page.fill('#end', str(255/256))
    page.click('#run')
    assert page.locator('article').count() == 2
    assert '采样率不同' in page.inner_text('#change')
    assert 'other_time' in page.inner_text('#groups')
    quoted = '"time","beam, X"\n' + '\n'.join(f'"{i/128}","{i%2}"' for i in range(128))
    page.set_input_files('#file', dict(name='quoted.csv', mimeType='text/csv',
                                       buffer=quoted.encode()))
    page.get_by_text('quoted.csv', exact=True).wait_for()
    assert '128 点' in page.inner_text('#result')
    assert 'beam, X' in page.inner_text('#groups')
    assert page.evaluate('document.documentElement.scrollWidth<=375')
    assert not errors, errors
    print('Channel switching, export and quoted CSV checks passed')

    browser.close()
