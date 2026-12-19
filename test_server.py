import os
import tempfile
from pathlib import Path
from fastapi.testclient import TestClient
import secrets
folder=tempfile.TemporaryDirectory()
os.environ['DATABASE_URL']='sqlite:///'+Path(folder.name,'test.db').as_posix()
from server import app
from storage import engine
def test_flow():
    a,b=TestClient(app),TestClient(app)
    def post(path,payload={}):
        r=a.post('/api/'+path,json=payload);assert r.status_code==200,r.text;return r.json()
    def state():return a.get('/api/state').json()
    assert a.get('/api/state').status_code==401
    cred=dict(email='test@example.invalid',password=secrets.token_urlsafe())
    assert a.post('/api/auth/register',json=cred).status_code==400
    assert a.post('/api/auth/demo',json={}).status_code==400
    assert len(a.get('/api/goals').json()['items'])==9
    post('select',dict(profile='Frontend Junior',start=False))
    assert not state()['history']
    post('profile',dict(profile='Frontend Junior',name='Тест',hours=50,weekly=10))
    assert a.get('/api/admin').status_code==403
    post('diagnose/start')
    q=state()['question']
    post('diagnose/self',{'selfs':{str(i):3 for i in q['ids']}})
    for i in range(32):
        q=state()['question']
        assert 'answer' not in q and 'why' not in q
        post('diagnose/answer',dict(id=q['id'],choice=[x[0] for x in q['options'][:q['count']]]))
    assert state()['coverage']==100
    k=state()['K'];post('plan',dict(save=4))
    assert state()['K']==k
    post('diagnose/start',dict(mode='full',focus=18))
    post('diagnose/self',dict(selfs={'18':4}))
    while q:=state()['question']:post('diagnose/answer',dict(id=q['id'],choice=[0]))
    assert len(state()['history'])==2
    b.post('/api/select',json=dict(profile='Backend Junior'))
    assert b.get('/api/history/0').status_code==404
    assert len(a.get('/api/history/0').json())==32
    assert len(a.get('/api/history').json())==2
    post('select',dict(profile='Backend Senior'))
    post('diagnose/self',{'selfs':{'0':3}})
    post('select',dict(profile='Frontend Junior',start=False))
    assert state()['K'] is not None
    post('select',dict(profile='Backend Senior'))
    assert state()['question']['selfs']=={'0':3}
    old=a.get('/api/goals').json()['items']['Backend Senior']['revision']
    post('diagnose/self',{'selfs':{'1':2}})
    assert a.post('/api/reset-draft',json=dict(profile='Backend Senior',revision=old)).status_code==409
    revision=a.get('/api/goals').json()['items']['Backend Senior']['revision']
    post('select',dict(profile='Frontend Junior'))
    previous=state()
    post('reset-draft',dict(profile='Backend Senior',revision=revision))
    assert state()==previous
    assert not a.get('/api/goals').json()['items']['Backend Senior']['draft']
    active=a.get('/api/goals').json()['items']['Frontend Junior']['revision']
    post('reset-draft',dict(profile='Frontend Junior',revision=active))
    assert state()==dict(previous,question=None)
    for i in (1,2,3):
        eid=post('lab',dict(n=2,kind=i))
        assert a.get('/api/lab/'+str(eid)).json()['data']['results']
        assert b.get('/api/lab/'+str(eid)).status_code==404
    reopened=TestClient(app,cookies=a.cookies)
    assert len(reopened.get('/api/history').json())==2
    post('logout');assert a.get('/api/state').status_code==401
    engine.dispose()

