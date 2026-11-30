import json,re,sys
R=json.load(open(sys.argv[1]))
fix=lambda s:re.sub(r'\s+',' ',re.sub(r'(\d)([א-ת])',r'\1 \2',s)).strip()
J=lambda s:fix(' '.join(p.strip() for p in s.split('|')))
PH=re.compile(r'0\d{1,2}-?\d{6,7}(?:/\d)?')
EM=re.compile(r'[\w.\-]+@[\w.\-]+\w')
out=[];sec='';prices={}
pricemode=False
for row in R:
    pg,*c=row
    if c[:2]==['פירוט ההנחה','שם החנות']: pricemode=True;continue
    if pricemode:
        prices[J(c[1]).lstrip('- ').strip()]=[fix(x) for x in c[0].split('|')];continue
    if len(c)<7: continue
    num=c[6]
    if not re.match(r'^\.\d+$',num):
        if c[0] and not any(c[1:]) and 'אין אחריות' not in c[0]: sec=c[0]
        continue
    notes,method,disc,addr,name,cat=c[:6]
    n=int(num[1:])
    name=J(name); name=re.sub(r'^-\s*','',name); 
    m=re.match(r"^(.*?)\s*[-–]\s*(.*)$",name)
    subcat=J(cat)
    pcts=[int(x) for x in re.findall(r'\d+',disc.replace('ש"ח','')) if int(x)<=60] if '%' in disc or re.search(r'\d+-',disc) else []
    dtext=''
    if pcts:
        lo,hi=min(pcts),max(pcts); dtext=f'{lo}%' if lo==hi else f'{lo}%–{hi}%'
    elif 'הנחה' in disc: dtext=J(disc)
    alines=[fix(x) for x in addr.split('|') if x.strip()]
    phones=[];streets=[]
    for a in alines:
        ps=PH.findall(a.replace(' ',''))
        if ps and len(a.replace(' ',''))<=14: phones+=ps
        else: streets.append(a)
    address=' '.join(streets)
    address=re.sub(r'\(\s*','(',address); address=re.sub(r'\s*\)',')',address)
    city='בני ברק'
    if re.search(r'\d\s*ירושלים$',address) or address.startswith('הישיבה'): city='ירושלים'; address=re.sub(r'\s*ירושלים$','',address)
    if 'פתח תקווה' in address: city='פתח תקווה'
    if 'ת"א' in address: city='תל אביב'
    if address=='פרטים במייל': address=''
    if not address and not streets: city='בני ברק' if not phones else ''
    nlines=[fix(x) for x in notes.split('|') if x.strip()]
    emails=[e for l in nlines for e in EM.findall(l)]
    nlines=[l for l in nlines if not EM.fullmatch(l)]
    nlines=[EM.sub('',l).strip(' -') for l in nlines]
    terms=' · '.join(l for l in nlines if l)
    meth=J(method)
    offer=(f'{dtext} הנחה' if pcts else (dtext or (nlines[0] if nlines else 'הטבה למחזיקי הכרטיס')))
    o=dict(id=f'avrech-{n}',demo=False,card='avrech',name=name,category=sec if sec!='כללי' else subcat,subcategory=subcat,city=city,address=address,
           phone=' / '.join(dict.fromkeys(phones)),email=' / '.join(emails),discount=max(pcts) if pcts else 0,discountText=dtext,type='הנחה',
           offer=offer,terms=terms,method=meth,regulations='',source='',logo='',num=n)
    out.append(o)
for o in out:
    for k,v in prices.items():
        if k.split()[0] in o['name'] and (k[:4] in o['name']):
            o['prices']=v
json.dump(out,open(sys.argv[2],'w'),ensure_ascii=False,indent=0)
print(len(out),'prices:',[o['name'] for o in out if o.get('prices')])
