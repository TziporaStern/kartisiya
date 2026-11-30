import json,re,sys
d=json.load(open(sys.argv[1]))
out=[]
for s in d['stores']:
    if not s.get('accepts_card',True): continue
    bt=(s.get('benefit_text') or '').strip()
    lines=[l.strip() for l in bt.split('\n') if l.strip()]
    pct=[int(x) for x in re.findall(r'(\d{1,2})\s*%',bt) if int(x)<=70]
    typ='החזר' if re.search('קאשבק|החזר',bt) else ('זיכוי' if re.search('שובר|זיכוי',bt) and not pct else 'הנחה')
    dtext=(f'{pct[0]}%' if len(set(pct))==1 else f'{min(pct)}%–{max(pct)}%') if pct else ''
    br=s.get('branches') or []
    cities=list(dict.fromkeys([b['city'] for b in br if b.get('city')] or s.get('cities') or []))
    addr=' · '.join(f"{b.get('address') or b.get('name')}" + (f" ({b['city']})" if len(cities)>1 and b.get('city') else '') for b in br if (b.get('address') or b.get('name')))
    o=dict(id=f"kehilot-{s['store_id']}",card='kehilot',name=s['name'].strip(),category=s.get('category_name') or 'כללי',
           city=cities[0] if len(cities)==1 else ('רשת · '+str(len(cities))+' ערים' if cities else ''),cities=cities,address=addr,
           discount=max(pct) if pct else 0,discountText=dtext,type=typ,offer=lines[0] if lines else 'הטבה למחזיקי הכרטיס',
           terms=' · '.join(lines[1:]),method='תשלום בכרטיס קהילות קארד',
           logo=('https://kehilotcard.co.il'+s['logo_url']) if s.get('logo_url') else '',source='https://kehilotcard.co.il/')
    for k in list(o):
        if o[k] in ('',[]): del o[k]
    out.append(o)
json.dump(out,open(sys.argv[2],'w'),ensure_ascii=False,indent=0)
print('kehilot',len(out))
