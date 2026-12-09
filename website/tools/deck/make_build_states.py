"""Make build-state copies of the deck: variant k shows what is on screen after k clicks.
Works on an unpacked COPY; the original file is never written."""
import re, json, sys, os, shutil, subprocess
from lxml import etree
P='http://schemas.openxmlformats.org/presentationml/2006/main'; ns={'p':P}
plan={}
for i in range(1,19):
    r=etree.parse(f'x/ppt/slides/slide{i}.xml').getroot()
    main=r.find('.//p:timing//p:cTn[@nodeType="mainSeq"]',ns)
    clicks=[]
    if main is not None:
        for par in main.find('p:childTnLst',ns):
            effs=[c for c in par.iter('{%s}cTn'%P) if c.get('presetClass')]
            if not effs: continue
            ids={s.get('spid') for c in effs for s in c.iter('{%s}spTgt'%P)}
            if effs[0].get('nodeType')=='clickEffect': clicks.append(sorted(ids,key=int))
    plan[i]=clicks
json.dump(plan,open('builds.json','w'),indent=1)
maxc=max(len(v) for v in plan.values()); print('max clicks',maxc,{k:len(v) for k,v in plan.items()})
for k in range(maxc):
    d=f'v{k}'; shutil.rmtree(d,ignore_errors=True); shutil.copytree('x',d)
    for i in range(1,19):
        path=f'{d}/ppt/slides/slide{i}.xml'; r=etree.parse(path).getroot()
        hide={s for ids in plan[i][k:] for s in ids}; removed=0
        for el in list(r.iter()):
            if etree.QName(el).localname=='cNvPr' and el.get('id') in hide:
                shape=el.getparent().getparent(); shape.getparent().remove(shape); removed+=1
        assert removed==len(hide),(i,k,removed,hide)
        t=r.find('p:timing',ns)
        if t is not None: r.remove(t)
        open(path,'wb').write(etree.tostring(r,xml_declaration=True,encoding='UTF-8',standalone=True))
    out=os.path.abspath(f'variant{k}.pptx')
    if os.path.exists(out): os.remove(out)
    subprocess.run(['zip','-X','-q','-r',out,'[Content_Types].xml'],cwd=d,check=True)
    subprocess.run(['zip','-X','-q','-r',out,'.','-x','[Content_Types].xml','-x','.DS_Store'],cwd=d,check=True)
