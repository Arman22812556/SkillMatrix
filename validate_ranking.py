"""Paired comparisons on the saved ranking series. Does not change research files."""
from pathlib import Path
import json
from collections import Counter
from random import Random
import numpy as np
from catalog import seed
from model import graph, strengths, rank

def compare():
    run=json.loads(Path(__file__).with_name('research').joinpath('run2.json').read_text('utf8'))
    cfg=seed()
    req=cfg['profiles'][run['profile']]
    ids=[r['id'] for r in req]
    links=strengths(graph(cfg,ids),run['params']['decay'])
    rng=Random(42)
    groups={'Связанные':[],'Независимые':[],'Перестановка':[]}
    def hits(g,roots):
        rows=[dict(**r,G=g[r['id']],D=r['R']*g[r['id']]) for r in req]
        rank(rows,links,run['params']['beta'])
        keys=[lambda r:r['D'],lambda r:r['W']*r['D'],lambda r:r['W']*r['G'],lambda r:r['root']]
        return [len(roots & {r['id'] for r in sorted(rows,key=key,reverse=True)[:3]}) for key in keys]
    for case in run['source']:
        roots=set(case['roots'])
        g={int(i):v for i,v in case['G'].items()}
        groups[case['mode']].append(hits(g,roots))
        if case['mode']=='Связанные':
            free=[i for i in ids if i not in roots]
            perm=free.copy()
            rng.shuffle(perm)
            groups['Перестановка'].append(hits({**g,**{i:g[j] for i,j in zip(free,perm)}},roots))
    for label,group in groups.items():
        data=np.asarray(group)
        diff=(data[:,3]-data[:,2])*50.
        boot=np.random.default_rng(42).choice(diff,(10000,len(diff))).mean(axis=1)
        print(label,'D WD WG Q',data.mean(axis=0)/2,'both',Counter(data[:,3]),'paired',Counter(np.sign(diff)),diff.mean(),np.percentile(boot,[2.5,97.5]))
if __name__=='__main__':compare()
