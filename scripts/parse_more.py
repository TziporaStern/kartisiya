"""python3 parse_more.py <kaspa|gifta|goldcard|cardshop> <output.json>"""
import json, pathlib, re, collections, sys
R = pathlib.Path(__file__).resolve().parent.parent
RAW, DATA = R / 'raw', R / 'data'
clean = lambda d: {k: v for k, v in d.items() if v not in ('', None, [])}
WANT, OUT = sys.argv[1], sys.argv[2]
def save(name, rows):
    json.dump([clean(o) for o in rows], open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
def addr_join(br, multi):
    return ' · '.join(x for x in (f"{a}{f' ({c})' if multi and c else ''}" for a, c in br) if x.strip())

if WANT == 'kaspa':
    # Kaspa (Isracard credit card of Tomchei Torah): automatic discount on the monthly statement
    out = []
    for i, biz in enumerate(json.load(open(RAW / 'kaspa.json'))):
        br = biz.get('branches') or []
        cities = list(dict.fromkeys(b['cityName'] for b in br if b.get('cityName')))
        pct = [b['discountPercent'] for b in br if b.get('discountPercent')]
        desc = '; '.join(dict.fromkeys(b['description'] for b in br if b.get('description')))
        lo, hi = (min(pct), max(pct)) if pct else (0, 0)
        dt = (f'{lo}%' if lo == hi else f'{lo}%–{hi}%') if pct else ''
        out.append(dict(id=f'kaspa-{i}', card='kaspa', name=biz['name'].strip(), category=(br[0].get('categoryName') if br else '') or 'כללי',
            city=cities[0] if len(cities) == 1 else (f'רשת · {len(cities)} ערים' if cities else ''), cities=cities,
            address=addr_join([(b.get('address') or '', b.get('cityName')) for b in br], len(cities) > 1),
            phone=' / '.join(dict.fromkeys(b['phone'] for b in br if b.get('phone'))),
            discount=hi, discountText=dt, type='הנחה', offer=f'{dt} הנחה אוטומטית בחיוב' if pct else 'הטבה למחזיקי הכרטיס', terms=desc,
            method='תשלום בכרטיס האשראי כספא. ההנחה יורדת אוטומטית בחיוב החודשי', source='https://tomcheitora.org.il/kaspa'))
    save('kaspa', out)

if WANT == 'gifta':
    # Gifta (gift card): accepted as payment.
    # The site's feed is {"stores": [...]} (one row per legal entity, grouped here by trade name);
    # older snapshots were {"chains": [...]}.
    def gifta_chains(d):
        if 'chains' in d:
            return d['chains']
        g = collections.OrderedDict()
        for s in d.get('stores', []):
            name = (s.get('commercial_name') or s.get('store_name') or '').strip()
            if not name: continue
            c = g.setdefault(name, dict(name=name, category=s.get('category') or '', website=s.get('website') or '', branches=[]))
            c['category'] = c['category'] or s.get('category') or ''
            c['website'] = c['website'] or s.get('website') or ''
            for b in s.get('branches') or []:
                row = dict(city=(b.get('city') or '').strip(), street=(b.get('street') or '').strip())
                if row not in c['branches']: c['branches'].append(row)
        return list(g.values())
    out = []
    for i, c in enumerate(gifta_chains(json.load(open(RAW / 'gifta.json')))):
        br = c.get('branches') or []
        cities = list(dict.fromkeys(b['city'] for b in br if b.get('city')))
        out.append(dict(id=f'gifta-{i}', card='gifta', name=c['name'].strip(), category=c.get('category') or 'כללי',
            city=cities[0] if len(cities) == 1 else (f'רשת · {len(cities)} ערים' if cities else ''), cities=cities,
            address=addr_join([(' '.join(x for x in (b.get('street'), b.get('location')) if x), b.get('city')) for b in br], len(cities) > 1),
            phone=' / '.join(dict.fromkeys(b['phone'] for b in br if b.get('phone'))),
            discount=0, type='מכבד', offer='מכבד את כרטיס המתנה', terms=' · '.join(x for x in (c.get('note'), c.get('under')) if x),
            method='תשלום בכרטיס המתנה גיפטא', logo=c.get('logo', ''), site=c.get('website', ''), source='https://gifta.co.il/'))
    save('gifta', out)

if WANT == 'goldcard':
    # Gold Card (gift card): chain names only
    out = [dict(id=f'goldcard-{i}', card='goldcard', name=x['t'][0].strip(), category='רשתות מכבדות', type='מכבד', discount=0,
                offer='מכבד את כרטיס המתנה', method='תשלום בכרטיס המתנה גולד קארד', logo=x.get('img', ''), source='https://goldcard-gift.com/')
           for i, x in enumerate(json.load(open(RAW / 'goldcard.json'))) if x.get('t')]
    save('goldcard', out)

if WANT == 'cardshop':
    # Card Shop (gift card): branch rows city | name | address | phone
    g = collections.OrderedDict()
    for x in json.load(open(RAW / 'cardshop.json')):
        t = x['t']
        if len(t) < 2: continue
        city, name = t[0], t[1]
        rest = t[2:]
        phone = next((r for r in rest if re.fullmatch(r'[\d\-\s*]{7,}', r)), '')
        addr = ' '.join(r for r in rest if r != phone)
        g.setdefault(name.strip(), []).append((city, addr, phone))
    out = []
    for i, (name, br) in enumerate(g.items()):
        cities = list(dict.fromkeys(c for c, _, _ in br if c))
        out.append(dict(id=f'cardshop-{i}', card='cardshop', name=name, category='כללי',
            city=cities[0] if len(cities) == 1 else f'רשת · {len(cities)} ערים', cities=cities,
            address=addr_join([(a, c) for c, a, _ in br], len(cities) > 1), phone=' / '.join(dict.fromkeys(p for _, _, p in br if p)),
            discount=0, type='מכבד', offer='מכבד את כרטיס המתנה', method='תשלום בכרטיס כארד-שופ', source='https://card-shop.co.il/stores/'))
    save('cardshop', out)
