import pytest
from catalog import seed
from model import graph,strengths,assess
from optimizer import plan
from lab import experiment
from diagnosis import demo_state,dashboard
cfg=seed();profile='Backend Middle'
def test_bank():
    assert len(cfg['skills'])==24 and len(cfg['profiles'])==9
    for i in range(24):
        qs=[q for q in cfg['bank'] if q['skill']==i]
        assert sum(not q['practice'] for q in qs)>=5 and sum(q['practice'] for q in qs)>=2
        for q in qs:assert set(q['answer'])<=set(range(len(q['options'])))
def test_coverage():
    m=assess(cfg,profile,{'0':[4,1,2],'1':[5,None,5]})
    assert m['K']==pytest.approx(100*1.6/4) and m['A']==pytest.approx(52)
    assert m['coverage']<10 and m['rows'][1]['C']==None
    assert assess(cfg,profile,{})['K']==None
def test_boundaries():
    a=assess(cfg,profile,{'0':[2.5,2,2],'1':[.5,2,2],'2':[5,5,5]})
    assert a['near']==2 and a['under']==1 and a['rows'][2]['K']==100
def test_graph():
    c=dict(edges=[[0,1,.8],[0,2,.7],[1,3,.9],[2,3,.8]])
    assert strengths(graph(c,range(4)),.8)[0][3]==pytest.approx(.576)
    c['edges'].append([3,0,.4])
    with pytest.raises(ValueError):graph(c,range(4))
@pytest.mark.parametrize('name',['Backend Middle','Frontend Middle','Fullstack Senior'])
def test_demo(name):
    a=dashboard(cfg,demo_state(cfg,name))
    assert len(a['history'])==3 and a['coverage']==100
    for h in [10,25,50,100,200]:
        plans=[plan(a,cfg['params'],h,i) for i in range(5)]
        assert all(p['hours']<=h and p['gain']<=plans[-1]['gain']+1e-5 for p in plans)
        for p in plans:
            step={r['id']:r['C'] for r in a['rows']}
            for entry in p['seq']:
                r=next(r for r in a['rows'] if r['id']==entry['id'])
                assert all(step[parent]>=next(j['R'] for j in a['rows'] if j['id']==parent)*.5 for parent in r['parents'])
                step[r['id']]=entry['after']
def test_seed():
    for k in (1,2,3):
        def run():return [r['values'] for r in experiment(cfg,k,2)['results'] if r['metric']!='ms']
        assert run()==run()

