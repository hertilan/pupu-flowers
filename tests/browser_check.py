"""Run against the isolated production preview on 127.0.0.1:3100 only."""
from pathlib import Path
from datetime import datetime, timedelta, timezone
import json
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:3100'
OUT = Path('test-results')
OUT.mkdir(exist_ok=True)
pages = ['/', '/shop', '/weddings-events', '/corporate-subscriptions', '/funeral-sympathy', '/booking', '/delivery', '/about', '/gallery-reviews', '/blog', '/contact', '/checkout', '/tracking', '/newsletter', '/offers', '/privacy', '/terms', '/returns', '/occasions/christmas']
results = []
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    context = browser.new_context(viewport={'width': 1440, 'height': 1000})
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    for route in pages:
        response = page.goto(BASE + route, wait_until='networkidle')
        assert response.status == 200, (route, response.status)
        assert page.locator('h1').count() >= 1, route
        assert page.get_by_role('navigation', name='Footer navigation').count() == 1, route
        results.append({'route': route, 'status': response.status})
    for width in [1440, 768, 390]:
        page.set_viewport_size({'width': width, 'height': 900})
        page.goto(BASE, wait_until='networkidle')
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), f'Horizontal overflow at {width}'
        page.screenshot(path=str(OUT / f'home-{width}.png'), full_page=True)
    page.set_viewport_size({'width': 390, 'height': 844})
    page.get_by_role('button', name='Open all pages').click()
    page.get_by_role('navigation', name='All pages').get_by_role('link', name='Booking', exact=True).click()
    page.wait_for_url('**/booking')
    page.get_by_role('button', name='Hindura ururimi mu Kinyarwanda').click()
    assert page.locator('html').get_attribute('lang') == 'rw'
    assert page.get_by_role('heading', name='Gufata gahunda').count() == 1
    page.reload(wait_until='networkidle')
    assert page.locator('html').get_attribute('lang') == 'rw'
    page.get_by_role('button', name='Switch to English').click()
    page.set_viewport_size({'width': 1440, 'height': 1000})
    page.goto(BASE + '/shop?q=Browser%20Test%20Roses', wait_until='networkidle')
    page.get_by_role('button', name='Add Browser Test Roses to bag', exact=True).click()
    page.reload(wait_until='networkidle')
    page.get_by_role('button', name='Open shopping bag, 1 items').click()
    assert page.get_by_role('dialog').get_by_text('Browser Test Roses', exact=True).count() == 1
    page.get_by_role('link', name='Continue to checkout').click()
    page.wait_for_url('**/checkout')
    page.get_by_role('link', name='Sign in', exact=True).first.click()
    page.get_by_label('Email', exact=True).fill('user@browser.example.test')
    page.get_by_label('Password', exact=True).fill('BrowserTest-2026!')
    page.get_by_role('button', name='Sign In', exact=True).click()
    page.wait_for_url('**/checkout')
    cookie = next(c for c in context.cookies() if c['name'] == 'pupu_session')
    assert cookie['httpOnly'] is True
    assert page.evaluate("localStorage.getItem('authToken')") == 'cookie-session'
    page.get_by_label('Your name', exact=True).fill('Browser Buyer')
    page.get_by_label('Email', exact=True).fill('user@browser.example.test')
    page.get_by_label('Phone', exact=True).fill('+250780000000')
    page.get_by_label('Recipient name', exact=True).fill('Browser Recipient')
    page.get_by_label('Recipient phone', exact=True).fill('+250780000001')
    page.get_by_label('Street address and directions').fill('Test street, Kigali')
    zone = page.locator('select[name=zoneId] option').filter(has_text='Browser test zone').get_attribute('value')
    page.get_by_label('Delivery zone', exact=True).select_option(zone)
    day = (datetime.now(timezone(timedelta(hours=2))) + timedelta(days=3)).strftime('%Y-%m-%d')
    page.get_by_label('Requested delivery date').fill(day)
    page.get_by_label('Gift message (optional)').fill('Thank you from the isolated browser test.')
    page.locator('input[type=checkbox]').check()
    page.get_by_role('button', name='Send unpaid order request', exact=True).click()
    page.get_by_role('heading', name='Your request is with us.').wait_for()
    page.get_by_role('link', name='Track your request').click()
    page.wait_for_url('**/tracking')
    page.get_by_role('heading', name='REQUESTED', exact=True).first.wait_for()
    page.screenshot(path=str(OUT / 'order-tracking.png'), full_page=True)
    # A normal customer must not be able to read administrator data.
    assert context.request.get(BASE + '/api/shop/admin/products').status == 403
    assert context.request.post(BASE + '/api/shop/payments', data={'paid': True}).status == 503
    page.goto(BASE + '/booking', wait_until='networkidle')
    page.get_by_label('Your name', exact=True).fill('Browser Buyer')
    page.get_by_label('Email', exact=True).fill('user@browser.example.test')
    page.get_by_label('Phone', exact=True).fill('+250780000000')
    page.get_by_label('Preferred date', exact=True).fill(day)
    page.get_by_label('Your message', exact=True).fill('Please discuss flowers for our test event.')
    page.get_by_role('button', name='Submit', exact=True).click()
    page.get_by_text('Your booking request was received. We will confirm availability with you.', exact=True).wait_for()
    # Administrator sign-in uses the same preserved authentication service.
    context.request.post(BASE + '/api/auth/logout', headers={'Origin': BASE})
    page.goto(BASE + '/login?next=/flower-admin', wait_until='networkidle')
    page.get_by_label('Email', exact=True).fill('admin@browser.example.test')
    page.get_by_label('Password', exact=True).fill('BrowserTest-2026!')
    page.get_by_role('button', name='Sign In', exact=True).click()
    page.wait_for_url('**/flower-admin')
    page.get_by_role('button', name='products', exact=True).click()
    page.get_by_role('heading', name='Browser Test Roses', exact=True).wait_for()
    page.get_by_role('button', name='orders', exact=True).click()
    card = page.locator('article').filter(has=page.get_by_role('heading', name='Browser Buyer', exact=True)).first
    card.get_by_label('Next status').select_option('CONFIRMED')
    card.get_by_label('Customer-visible update').fill('Your test request has been confirmed.')
    card.get_by_role('button', name='Update order').click()
    page.get_by_text('Saved.', exact=True).wait_for()
    page.screenshot(path=str(OUT / 'admin-orders.png'), full_page=True)
    assert not errors, errors
    (OUT / 'browser-results.json').write_text(json.dumps({'pages': results, 'viewports': [1440,768,390], 'flows': ['mobile navigation', 'language persistence', 'cart persistence', 'cookie login', 'checkout', 'tracking', 'booking', 'customer authorization', 'payment fail-closed', 'admin order update'], 'pageErrors': errors}, indent=2), encoding='utf-8')
    print(json.dumps({'pages': len(results), 'viewports': 3, 'flows': 10, 'pageErrors': len(errors)}))
    browser.close()
