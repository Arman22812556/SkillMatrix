"""Дополнительная проверка с неизменными метками и перестановкой фоновых дефицитов."""
from model import graph,strengths,rank
from catalog import seed
import json,csv
from pathlib import Path
from statistics import mean
from random import Random
folder=Path('research')
run=json.loads((folder/'run2.json').read_text(encoding='utf8'))
cfg=seed();req=cfg['profiles'][run['profile']]
ids=[r['id'] for r in req]
links=strengths(graph(cfg,ids),run['params']['decay'])
rng=Random(42)
result=[]
for case in run['source']:
    if case['mode']!='Связанные':continue
    roots=set(case['roots'])
    g={int(i):v for i,v in case['G'].items()}
    free=[i for i in ids if i not in roots]
    shuffled=free[:];rng.shuffle(shuffled)
    h=g.copy()
    for i,j in zip(free,shuffled):h[i]=g[j]
    record={}
    for mode,data in [('base',g),('shuffle',h)]:
        rows=[dict(**r,G=data[r['id']],D=r['R']*data[r['id']]) for r in req]
        rank(rows,links,run['params']['beta'])
        for key,fn in [('D',lambda r:r['D']),('WD',lambda r:r['W']*r['D']),('WG',lambda r:r['W']*r['G']),('Q',lambda r:r['root'])]:
            record[mode+'_'+key]=len(roots & {r['id'] for r in sorted(rows,key=fn,reverse=True)[:3]})/2
    result.append(record)
with (folder/'control.csv').open('w',newline='') as f:
    writer=csv.DictWriter(f,fieldnames=result[0]);writer.writeheader();writer.writerows(result)
for k in result[0]:print(k,mean(r[k] for r in result))

