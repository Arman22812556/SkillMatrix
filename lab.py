from model import assess,graph,rank,strengths
from optimizer import plan
import numpy as np
from copy import deepcopy
from datetime import datetime,timezone
def experiment(cfg,kind=1,n=100,seed=42,profile='Backend Middle',progress=lambda x:None,noise=.55,beta=None,curve='exp',speed=1.,top=3):
    cfg=deepcopy(cfg);params=cfg['params']
    if beta!=None:params['beta']=beta
    rng=np.random.default_rng(seed)
    req=cfg['profiles'][profile];ids=[r['id'] for r in req]
    g=graph(cfg,ids);groups={};source=[]
    def record(label,method,**stats):
        dest=groups.setdefault((str(label),method),{})
        for k,v in stats.items():dest.setdefault(k,[]).append(float(v))
    def clip(x):return np.clip(x,0,5)
    if kind==1:
        for i in range(n):
            x=rng.uniform(.5,4.5,len(ids));t=clip(x+rng.normal(0,noise,len(ids)));p=clip(x+rng.normal(0,noise*.8,len(ids)))
            u=rng.normal(0,noise,len(ids));source.append(dict(x=x.tolist(),T=t.tolist(),P=p.tolist(),u=u.tolist()))
            for shift in [-1.5,-1,-.5,0,.5,1,1.5,'Шум','Точно']:
                s=clip(x+(u*2 if shift=='Шум' else 0 if shift=='Точно' else u+shift))
                for method,y in [('Самооценка',s),('Среднее',(s+t+p)/3),('Смешанная',.1*s+.4*t+.5*p),('Тесты',params['theory']*t+(1-params['theory'])*p)]:
                    record(shift,method,MAE=np.abs(y-x).mean(),RMSE=np.sqrt(((y-x)**2).mean()),bias=(y-x).mean())
            if i%50==0: progress(i*100//n)
    elif kind==2:
        cand=[v for v in ids if g.out_degree(v)>0]
        if len(cand)<2:raise ValueError('Нужно два базовых узла')
        variants={'Исходный':g}
        for label in ('Вес × 0,5','Пропуски','Лишние связи'):
            m=g.copy()
            for u,v in list(g.edges):
                if label.startswith('Вес'):m[u][v]['weight']*=.5
                if label=='Пропуски' and rng.random()<.5:m.remove_edge(u,v)
            if label=='Лишние связи':
                import networkx as nx
                order=list(nx.topological_sort(m))
                for j,u in enumerate(order[:-1]):
                    v=int(rng.choice(order[j+1:]))
                    if not m.has_edge(u,v):m.add_edge(u,v,weight=.9)
            variants[label]=m
        maps={k:strengths(v,params['decay']) for k,v in variants.items()}
        for i in range(n):
            for mode in ['Связанные','Независимые']:
                roots=set(map(int,rng.choice(cand if mode=='Связанные' else ids,2,replace=False)))
                deficit={j:float(rng.uniform(.02,.58)) for j in ids}
                for j in sorted(roots):
                    deficit[j]=float(rng.uniform(.35,.8))
                    if mode=='Связанные':
                        for v in g[j]:deficit[v]=max(deficit[v],float(rng.uniform(.4,.95)))
                rows=[dict(**r,G=deficit[r['id']],D=r['R']*deficit[r['id']]) for r in req]
                source.append(dict(mode=mode,roots=sorted(roots),G=deficit))
                for label,lnk in maps.items():
                    rank(rows,lnk,params['beta'])
                    for method,key in [('Дефицит',lambda r:r['D']),('С весом',lambda r:r['W']*r['D']),('WG',lambda r:r['W']*r['G']),(label,lambda r:r['root'])]:
                        if label!='Исходный' and method!=label:continue
                        hit=len(roots & {r['id'] for r in sorted(rows,key=key,reverse=True)[:top]})
                        record(mode,method,Precision=hit/top,Recall=hit/2,FP=top-hit)
            if i%50==0:progress(i*100//n)
    else:
        for i in range(n):
            data={str(r['id']):[None,v,v] for r in req for v in [float(rng.uniform(.2,1.1)*r['R'])]}
            source.append(data);a=assess(cfg,profile,data)
            for h in (10,25,50,100,200):
                for m in range(5):
                    z=plan(a,params,h,m,speed,curve)
                    record(h,z['method'],**{k:z[k] for k in ('gain','closed','residual','eff','ms','start','end','hours')})
            if i%max(1,n//100)==0:progress((i+1)*100//n)
    out=[]
    for (scenario,method),metrics in groups.items():
        for metric,vals in metrics.items():
            q=np.percentile(vals,[0,25,50,75,100]).tolist()
            out.append(dict(scenario=scenario,method=method,metric=metric,mean=float(np.mean(vals)),sd=float(np.std(vals)),low=q[0],q1=q[1],median=q[2],q3=q[3],high=q[4],values=vals))
    return dict(time=datetime.now(timezone.utc).isoformat(),version='1.0',kind=kind,n=n,seed=seed,profile=profile,noise=noise,params=params,curve=curve,speed=speed,top=top,source=source,results=out)
if __name__=='__main__':
    from catalog import seed
    import json,pathlib,csv
    folder=pathlib.Path('research');folder.mkdir(exist_ok=True)
    records=[]
    for i,(kind,n,curve,speed) in enumerate([(1,1000,'exp',1),(2,1000,'exp',1),(3,100,'exp',1),(3,100,'rational',1),(3,100,'exp',.7),(3,100,'exp',1.3)]):
        result=experiment(seed(),kind,n,curve=curve,speed=speed)
        (folder/f'run{i+1}.json').write_text(json.dumps(result,ensure_ascii=False),encoding='utf8')
        for row in result['results']:
            row.pop('values');records.append(dict(run=i+1,**row))
        print(i+1,flush=True)
    with (folder/'summary.csv').open('w',encoding='utf-8-sig',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=records[0],delimiter=';');writer.writeheader();writer.writerows(records)
