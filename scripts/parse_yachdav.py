"""Yachdav regional PDF tables (from pdf_tables.py) -> data/yachdav.json
usage: parse_yachdav.py <dir with region .json tables> <out.json>"""
import json, re, sys, pathlib, collections

SRC = pathlib.Path(sys.argv[1])
REG = {'jerusalem': ('ירושלים והסביבה', 'ירושלים'), 'bneibrak': ('בני ברק והסביבה', 'בני ברק'),
       'beitshemesh': ('בית שמש והסביבה', 'בית שמש'), 'beitar': ('ביתר והסביבה', 'ביתר עילית'),
       'modiin': ('מודיעין עילית והסביבה', 'מודיעין עילית'), 'center': ('מרכז', ''), 'north': ('צפון', ''), 'south': ('דרום', '')}
CITIES = ['ירושלים', 'בני ברק', 'בית שמש', 'ביתר עילית', 'מודיעין עילית', 'אלעד', 'אשדוד', 'פתח תקווה', 'פתח תקוה', 'רמת גן',
          'גבעתיים', 'תל אביב', 'חולון', 'בת ים', 'ראשון לציון', 'רחובות', 'נתניה', 'חדרה', 'חיפה', 'רכסים', 'צפת', 'טבריה',
          'עפולה', 'כרמיאל', 'באר שבע', 'נתיבות', 'אופקים', 'אשקלון', 'קרית גת', 'קריית גת', 'ערד', 'דימונה', 'רמלה', 'לוד',
          'חריש', 'עמנואל', 'טלזסטון', 'קרית יערים', 'כפר חב"ד', 'קרית מלאכי', 'גבעת זאב', 'קרית אתא', 'קרית ביאליק',
          'מגדל העמק', 'בית שאן', 'יבנה', 'גדרה', 'הרצליה', 'רעננה', 'כפר סבא', 'ראש העין', 'יהוד', 'אור יהודה', 'קרית אונו',
          'מודיעין', 'שוהם', 'חשמונאים', 'מתתיהו', 'נוף הגליל', 'ביתר']
NORM = {'פתח תקוה': 'פתח תקווה', 'ביתר': 'ביתר עילית', 'קריית גת': 'קרית גת'}


def fix(s):
    s = re.sub(r'(\d)([א-ת])', r'\1 \2', s)
    s = re.sub(r'([א-ת])([A-Za-z])', r'\1 \2', s)
    s = re.sub(r'([A-Za-z])([א-ת])', r'\1 \2', s)
    return re.sub(r'\s+', ' ', s).strip()


J = lambda s: fix(' '.join(p.strip() for p in (s or '').split('|')))
out, seen = [], {}
for key, (region, city0) in REG.items():
    f = SRC / f'{key}.json'
    if not f.exists():
        continue
    for r in json.load(open(f)):
        # the national page holds four tables side by side, and a row cut across them mixes different stores
        if len(r) > 12:
            continue
        c = r[1:]
        while c and c[-1] == '' and len(c) > 8:
            c.pop()
        if len(c) < 8:
            continue
        town = ''
        if len(c) >= 9:  # regional files: ... name, town, category
            hol, notes, phone, addr, cb, disc, name, town, cat = c[:9]
        else:
            hol, notes, phone, addr, cb, disc, name, cat = c[:8]
        if name.strip() in ('', 'שם חנות', 'שם החנות') or 'קטגוריה' in cat:
            continue
        name = J(name).strip('- ').strip()
        cat, addr, notes, disc = J(cat), J(addr), J(notes), J(disc).replace(' ', '')
        if not name:
            continue
        pct = [float(x) for x in re.findall(r'\d+(?:\.\d+)?', disc) if float(x) <= 70]
        n = lambda v: int(v) if float(v).is_integer() else v
        dtext = ((f'{n(pct[0])}%' if len(set(pct)) == 1 else f'{n(min(pct))}%–{n(max(pct))}%') if pct else disc)
        town = J(town)
        city = city0 or ('' if town == 'ארצי' else NORM.get(town, town))
        if town == 'ארצי':
            addr = (addr + ' · משלוחים / שירות ארצי').strip(' ·')
        for ct in ([] if town else CITIES):
            if ct != city0 and (re.search(r'(^|\s)' + re.escape(ct) + r'($|\s)', addr) or (not city0 and ct in notes)):
                city = NORM.get(ct, ct)
                break
        terms = [notes] if notes else []
        if J(cb):
            terms.append(f'מתוכם {J(cb)}% קאשבק (החזר לכרטיס)')
        if hol.strip():
            terms.append('הנחה מוגדלת בחגים')
        k = (name, addr)
        if k in seen:
            if region not in seen[k]['region']:
                seen[k]['region'] += ' · ' + region
            continue
        o = dict(id=f'yachdav-{len(out) + 1}', card='yachdav', name=name, category=cat or 'כללי', city=city, region=region,
                 address=addr, phone=J(phone), discount=n(max(pct)) if pct else 0, discountText=dtext, type='הנחה',
                 offer=(f'{dtext} הנחה' if pct else 'הטבה למחזיקי הכרטיס'), terms=' · '.join(terms),
                 method='הצגת כרטיס יחדיו החדש (הונפק באלול תשפ"ה)')
        seen[k] = o
        out.append(o)
for o in out:
    for k in [k for k, v in o.items() if v == '']:
        del o[k]
json.dump(out, open(sys.argv[2], 'w'), ensure_ascii=False, indent=0)
print('yachdav', len(out))
print(collections.Counter(o.get('city', '?') for o in out).most_common(12))
print(collections.Counter(o['category'] for o in out).most_common(30))
