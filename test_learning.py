from copy import deepcopy
import pytest
from catalog import seed
from diagnosis import initial, dashboard
from learning import advance, progress, course_map, lessons
from challenges import EXTRA

cfg=seed()

def base(profile,grade):
    st=initial(profile)
    ids=[r['id'] for r in cfg['profiles'][profile]]
    st['history'].append(dict(profile=profile,data={str(i):[2,grade,grade] for i in ids},
                              answers=[],date='2026-01-01',mode='quick'))
    return st

def complete(st,i,perfect=True):
    seq=[None]
    def act(name,choice=None):
        token=seq[-1]['token'] if seq[-1] else ''
        v=advance(cfg,st,i,name,token,choice or [])
        seq.append(v)
        return v
    def answer(k):
        s=progress(st)[str(i)]
        return s[k][s['index']]['answer']
    v=act('open')
    if v['stage']=='done':v=act('repeat')
    tier=v['tier']
    original=deepcopy(st['history'])
    act('practice')
    with pytest.raises(ValueError):
        advance(cfg,st,i,'answer','invalid',[0])
    for n in range(2):
        good=answer('training')
        wrong=[(x+1)%len(seq[-1]['question']['options']) for x in good]
        assert not act('answer',wrong)['feedback']['correct']
        assert act('answer',good)['feedback']['correct']
        act('next')
    assert original==st['history']
    v=act('test')
    for j in range(4):
        assert v['stage']=='test' and v['index']==j
        assert 'answer' not in v['question'] and not v['feedback']
        assert act('open')==v
        good=answer('test')
        v=act('answer',good if perfect else [(x+1)%len(v['question']['options']) for x in good])
    assert v['stage']=='done' and v['results'][-1]['attempt']==len(original)
    assert original==st['history'][:-1]
    result=st['history'][-1]
    assert len(result['answers'])==4
    for key,vals in original[-1]['data'].items():
        if int(key)!=i:assert result['data'][key]==vals
    assert result['data'][str(i)]==[2,5,5] if perfect else result['data'][str(i)]==[2,0,0]
    assert 'learning' not in dashboard(cfg,st)
    return tier

@pytest.mark.parametrize('profile',list(cfg['profiles']))
def test_every_profile(profile):
    assert set(lessons)==set(EXTRA)=={r['name'] for r in cfg['skills']}
    st=base(profile,3)
    overview=course_map(st,dashboard(cfg,st)['rows'])
    assert len(overview)==len(cfg['profiles'][profile])
    for key in overview:
        assert complete(st,int(key))==['Junior','Middle','Senior'].index(profile.split()[-1])

def test_retake_and_history():
    st=base('Backend Senior',0)
    st['saved']=dict(seq=[],end=90)
    assert complete(st,9)==0
    assert st['saved']['outdated']
    assert complete(st,9,False)==2
    assert len(progress(st)['9']['results'])==2
    assert st['history'][-1]['comparison']['after']==0
    st['profile']='Frontend Junior'
    assert not progress(st)
    with pytest.raises(ValueError):advance(cfg,st,9,'open','',[])

def test_library_before_diagnosis():
    from learning import library
    st=initial('Backend Junior')
    assert len(library(cfg,st))==24
    for i in range(24):
        lesson=advance(cfg,st,i,'open','',[],free=True)
        assert lesson['stage']=='read'
    v=advance(cfg,st,9,'open','',[],free=True)
    v=advance(cfg,st,9,'practice',v['token'],[],free=True)
    for task in st['learning']['library']['9']['training']:
        v=advance(cfg,st,9,'answer',v['token'],task['answer'],free=True)
        v=advance(cfg,st,9,'next',v['token'],[],free=True)
    assert not st['history'] and not st['draft'] and v['stage']=='ready'
    with pytest.raises(ValueError):advance(cfg,st,9,'test',v['token'],[],free=True)
    st['history']=base(st['profile'],2)['history']
    v=advance(cfg,st,9,'open','',[])
    assert v['stage']=='ready'
    assert advance(cfg,st,9,'test',v['token'],[])['stage']=='test'

