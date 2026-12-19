from math import exp
from time import perf_counter
from scipy.optimize import milp,LinearConstraint,Bounds
from scipy.sparse import coo_matrix
import numpy as np

methods=['Равномерно','Дефицит','С весом','По графу','Оптимум']
def plan(a,p,H=50,method=4,speed=1.,curve='exp',exclude=(),manual=None):
    start=perf_counter()
    b=p['block'];N=H//b
    allrows={r['id']:r for r in a['rows'] if r['C']!=None}
    rows={i:r for i,r in allrows.items() if r['D']>0 and i not in exclude}
    def value(i,n):
        r=allrows[i];x=n*b*r['k']*speed
        return r['C']+r['D']*(1-exp(-x) if curve=='exp' else x/(1+x))
    def ready(i,h):
        return all(j in allrows and value(j,h.get(j,0))>=allrows[j]['R']*p['base'] for j in rows[i]['parents'])
    def gain(i,n):return (value(i,n+1)-value(i,n))*rows[i]['W']/rows[i]['R']
    h={i:0 for i in rows};seq=[]
    limits=dict.fromkeys(rows,N)
    if manual is not None:
        limits={i:manual.get(i,0)//b for i in rows}
    if method==4 and N and rows:
        # x[i,t] означает, что модуль с номером t+1 выбран
        idx={(i,n):k*N+n for k,i in enumerate(rows) for n in range(N)}
        rr=[];cc=[];vv=[];upper=[]
        def constrain(items,limit):
            for j,v in items: rr.append(len(upper));cc.append(j);vv.append(v)
            upper.append(limit)
        constrain([(j,1) for j in idx.values()],N)
        for i in rows:
            for n in range(1,N):constrain([(idx[i,n],1),(idx[i,n-1],-1)],0)
            for j in rows[i]['parents']:
                if j in allrows and value(j,0)>=allrows[j]['R']*p['base']:continue
                need=next((k for k in range(N) if j in rows and value(j,k+1)>=allrows[j]['R']*p['base']),None)
                constrain([(idx[i,0],1)]+([] if need==None else [(idx[j,need],-1)]),0)
        mat=coo_matrix((vv,(rr,cc)),shape=(len(upper),len(idx))).tocsc()
        sol=milp([-gain(i,n) for i,n in idx],integrality=1,bounds=Bounds(0,1),constraints=LinearConstraint(mat,-np.inf,upper),options={'mip_rel_gap':0})
        if not sol.success:raise ValueError('Не найдено оптимальное решение')
        limits={i:sum(int(sol.x[idx[i,n]]>.5) for n in range(N)) for i in rows}
    for _ in range(N):
        choices=[i for i in rows if h[i]<limits[i] and ready(i,h)]
        if not choices:break
        def key(i):
            r=rows[i];d=r['R']-value(i,h[i])
            return [-h[i],d,d*r['W'],r['root']*d/r['D'],r['root']][method],gain(i,h[i])
        i=max(choices,key=key);h[i]+=1;seq.append(dict(id=i,hours=b,after=value(i,h[i]),step=h[i]))
    after={i:value(i,h.get(i,0)) for i in allrows}
    gainK=100*sum(r['W']*(after[i]-r['C'])/r['R'] for i,r in allrows.items())/(sum(r['W'] for r in allrows.values()) or 1)
    return dict(method='Вручную' if manual!=None else methods[method],hours=len(seq)*b,start=a['K'],end=(a['K'] or 0)+gainK,gain=gainK,
        closed=sum(r['D']>p['tolerance'] and r['R']-after[i]<=p['tolerance'] for i,r in allrows.items()),
        residual=sum(max(0,r['R']-after[i]) for i,r in allrows.items()),eff=gainK/(len(seq)*b or 1),
        ms=(perf_counter()-start)*1000,seq=seq,after=after)

