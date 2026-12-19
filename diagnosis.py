from random import Random
from datetime import datetime,timedelta
from model import assess,grades
from optimizer import plan
def initial(profile='Backend Middle',demo=False):
    return dict(name='Демо' if demo else 'Мой профиль',profile=profile,demo=demo,hours=50,weekly=10,done=[],history=[],draft=None,saved=None)
def demo_state(cfg,profile):
    state=initial(profile,True);rng=Random(profile)
    for k in range(3):
        data={};answers=[]
        for r in cfg['profiles'][profile]:
            i=r['id'];c=min(5,max(0,r['R']-rng.uniform(.1,1.9)+k*.38))
            if profile.startswith('Backend') and i in (9,10):c=.8+.24*k
            if profile.startswith('Frontend') and i in (18,19,20):c=.6+.35*k
            if profile.startswith('Fullstack') and i>=16:c*=.55
            s=min(5,round(c+rng.uniform(-1.5,1.6),1))
            if i in (9,10,18):s=4.5
            vals=[]
            for practice in (False,True):
                qs=[q for q in cfg['bank'] if q['skill']==i and q['practice']==practice]
                count=round(min(5,max(0,c+rng.uniform(-.6,.6)))*len(qs)/5)
                rng.shuffle(qs)
                for j,q in enumerate(qs):answers.append(dict(id=q['id'],choice=q['answer'] if j<count else [],correct=j<count,confidence=70))
                vals.append(5*count/len(qs))
            data[str(i)]=[s,*vals]
        state['history'].append(dict(profile=profile,data=data,date=(datetime.now()-timedelta(days=(2-k)*21)).isoformat()[:10],answers=answers))
    state['done']=[0,1]
    return state
def begin(cfg,state,mode,focus=None):
    ids=[r['id'] for r in cfg['profiles'][state['profile']]]
    if focus!=None:
        if focus not in ids:raise ValueError('Навык вне профиля')
        ids=[focus]
    rng=Random()
    qs=[]
    for pr in [False,True]:
        for i in ids:
            pool=[q['id'] for q in cfg['bank'] if q['skill']==i and q['practice']==pr]
            qs+=rng.sample(pool,1) if mode=='quick' else pool
    state['draft']=dict(ids=ids,qs=qs,mode=mode,answers=[],selfs={},focus=focus)
def question(cfg,draft):
    if not draft:return None
    if len(draft['selfs'])<len(draft['ids']):return dict(stage='self',ids=draft['ids'],selfs=draft['selfs'])
    num=len(draft['answers']);q=cfg['bank'][draft['qs'][num]]
    opts=list(enumerate(q['options']));Random(draft['salt']+str(num)).shuffle(opts)
    return dict(stage='practice' if q['practice'] else 'theory',num=num,total=len(draft['qs']),options=opts,count=len(q['answer']),**{k:q[k] for k in ('id','title','level','kind','skill')})
def submit(cfg,state,choice,confidence,qid):
    d=state['draft'];view=question(cfg,d)
    if view.get('id')!=qid:raise ValueError('Обновите задание')
    q=cfg['bank'][qid]
    if len(set(choice))!=len(choice) or not set(choice)<=set(range(len(q['options']))):raise ValueError('Проверьте ответ')
    ok=sorted(choice)==sorted(q['answer']) if q['kind']=='Несколько' else choice==q['answer']
    d['answers'].append(dict(id=qid,choice=choice,correct=ok,confidence=confidence))
    if len(d['answers'])==len(d['qs']):
        prev=next((x for x in reversed(state['history']) if x['profile']==state['profile']),None)
        data=prev['data'].copy() if prev and d['focus']!=None else {}
        for i in d['ids']:
            vals=[d['selfs'][str(i)]]
            for pr in (False,True):
                checks=[a['correct'] for a in d['answers'] if cfg['bank'][a['id']]['skill']==i and cfg['bank'][a['id']]['practice']==pr]
                vals.append(5*sum(checks)/len(checks))
            data[str(i)]=vals
        state['history'].append(dict(date=datetime.now().isoformat(timespec='minutes'),profile=state['profile'],data=data,answers=d['answers'],mode=d['mode'],forecast=state['saved']))
        state.update(draft=None,done=[],saved=None)
    return dict(correct=ok,why=q['why'])
def dashboard(cfg,state):
    hist=[x for x in state['history'] if x['profile']==state['profile']]
    data=hist[-1]['data'] if hist else {}
    a=assess(cfg,state['profile'],data)
    records=[]
    for x in hist:
        m=assess(cfg,x['profile'],x['data'])
        records.append(dict(date=x['date'],K=m['K'],A=m['A'],scores=[r['C'] for r in m['rows']],prediction=(x.get('forecast') or {}).get('end')))
    answers=[]
    if hist:
        for ans in hist[-1]['answers']:
            q=ans.get('snapshot') or cfg['bank'][ans['id']]
            answers.append(dict(id=ans['id'],choice=ans['choice'],correct=ans['correct'],title=q['title'],skill=q['skill'],why=q['why'],practice=q['practice']))
    return dict(**{k:v for k,v in state.items() if k not in ('history','draft','learning','parked')},**a,history=records,answers=answers,grades=grades(cfg,state['profile'],data),params=cfg['params'],question=question(cfg,state['draft']),profiles=list(cfg['profiles']),preliminary=not hist or hist[-1].get('mode') in ('quick','learning') or a['coverage']<100)

