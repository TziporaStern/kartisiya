import pdfplumber,json,sys,subprocess,re
pdfp=sys.argv[1]
def txt(pg,b):
    x0,t,x1,bt=b
    o=subprocess.run(['pdftotext','-f',str(pg),'-l',str(pg),'-x',str(int(x0)),'-y',str(int(t)),'-W',str(int(x1-x0)+1),'-H',str(int(bt-t)+1),'-layout',pdfp,'-'],capture_output=True,text=True).stdout
    o=re.sub('[‎‏‪-‮\f]','',o)
    lines=[re.sub(r'\s+',' ',l).strip() for l in o.split('\n')]
    return ' | '.join(l for l in lines if l)
rows=[]
with pdfplumber.open(pdfp) as pdf:
    for i,p in enumerate(pdf.pages):
        for t in p.find_tables():
            for r in t.rows:
                rows.append([i+1]+[txt(i+1,c) if c else '' for c in r.cells])
json.dump(rows,open(sys.argv[2],'w'),ensure_ascii=False)
print(len(rows))
