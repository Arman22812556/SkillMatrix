import networkx as nx
from statistics import mean

def graph(cfg,ids):
    g=nx.DiGraph()
    g.add_nodes_from(ids)
    g.add_weighted_edges_from((i,j,w) for i,j,w in cfg['edges'] if i in ids and j in ids)
    if not nx.is_directed_acyclic_graph(g): raise ValueError('Циклическая зависимость')
    return g

def strengths(g,decay):
    order=list(nx.topological_sort(g))
    paths={}
    for i in order:
        d={}
        for u in order:
            if u!=i and u not in d: continue
            for v,a in g[u].items():
                d[v]=max(d.get(v,0),a['weight']*(1 if u==i else decay*d[u]))
        paths[i]=d
    return paths

def rank(rows,links,beta):
    values={r['id']:r['G']*r['W'] for r in rows if r['G']!=None}
    for r in rows:
        i=r['id']
        r['root']=None if i not in values else values[i]+r['G']*beta*sum(l*values.get(j,0) for j,l in links[i].items())
    top=max((r['root'] or 0 for r in rows),default=0) or 1
    for r in rows:r['priority']=100*r['root']/top if r['root']!=None else None

def assess(cfg,profile,data):
    p=cfg['params']; rows=[]
    for req in cfg['profiles'][profile]:
        i=req['id'];R=req['R']; s,t,q=data.get(str(i),[None]*3)
        r=dict(**req,**cfg['skills'][i],S=s,T=t,P=q,C=None,D=None,G=None,B=None,alt=None,K=None,status='Нет данных')
        if R>0 and t!=None and q!=None:
            c=p['theory']*t+(1-p['theory'])*q
            d=max(0,R-c);b=s-c if s!=None else None
            r.update(C=c,D=d,G=d/R,K=100*(1-d/R),gap=t-q)
            if b!=None:
                r.update(B=b,E=abs(b),percent=b*20,alt=.1*s+.4*t+.5*q,status='Близко' if abs(b)<=p['close'] else ('Сильная ' if abs(b)>p['large'] else 'Умеренная ')+('переоценка' if b>0 else 'недооценка'))
        rows.append(r)
    g=graph(cfg,[r['id'] for r in rows]);links=strengths(g,p['decay'])
    rank(rows,links,p['beta'])
    for i,r in enumerate(rows):
        r.update(depth=0,parents=list(g.predecessors(r['id'])),links=links[r['id']])
    for u in nx.topological_sort(g):
        r=next(x for x in rows if x['id']==u)
        r['depth']=max((x['depth']+1 for x in rows if x['id'] in r['parents']),default=0)
    good=[r for r in rows if r['C']!=None];paired=[r for r in good if r['B']!=None]
    def weight(a):return sum(r['W'] for r in a if r['R']>0)
    def avg(a,k):return sum(r['W']*r[k] for r in a)/weight(a) if weight(a) else None
    e=avg(paired,'E')
    return dict(rows=rows,K=avg(good,'K'),coverage=100*weight(good)/(weight(rows) or 1),
        A=None if e==None else 100-20*e,E=None if e==None else 20*e,bias=avg(paired,'B'),
        over=sum(r['B']>p['close'] for r in paired),under=sum(r['B']< -p['close'] for r in paired),
        near=sum(abs(r['B'])<=p['close'] for r in paired),maximum=max((r['E'] for r in paired),default=None),
        edges=[(u,v,d['weight']) for u,v,d in g.edges(data=True)])
def grades(cfg,profile,data):
    results={}
    for name in cfg['profiles']:
        a=assess(cfg,name,data);p=cfg['params']
        results[name]=dict(K=a['K'],coverage=a['coverage'],passed=a['coverage']>=p['coverage'] and (a['K'] or 0)>=p['threshold'] and all(r['W']<3 or (r['K'] or 0)>=100*p['base'] for r in a['rows']))
    return results

