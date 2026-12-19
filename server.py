import os,secrets,time,hashlib,jwt
from collections import defaultdict,deque
from datetime import datetime
from copy import deepcopy
from fastapi import FastAPI,HTTPException,Request,Response,Depends,BackgroundTasks
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware
from pydantic import BaseModel,Field
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from sqlalchemy import select,func

from sqlalchemy.orm.attributes import flag_modified
from storage import Session,User,Version,Event,setup
from diagnosis import initial,demo_state,begin,question,submit,dashboard
from model import graph,assess
from optimizer import plan
from lab import experiment
from learning import advance,course_map,library
setup()
app=FastAPI(title='SkillMatrix',version='1.0')
app.add_middleware(TrustedHostMiddleware,allowed_hosts=['localhost','127.0.0.1','testserver'])
key=os.getenv('JWT_KEY') or secrets.token_hex(32)
ph=PasswordHasher()
limits=defaultdict(deque)
@app.middleware('http')
async def guard(req:Request,call_next):
    if req.method=='POST' and (req.headers.get('content-type','').split(';')[0]!='application/json' or req.headers.get('sec-fetch-site')=='cross-site'):
        return JSONResponse({'detail':'Неверный формат'},403)
    res=await call_next(req)
    if req.url.path.startswith('/api'):res.headers['Cache-Control']='no-store'
    return res
def db():
    with Session() as s:yield s
def fail(msg,status=400):raise HTTPException(status,msg)
def latest(s):return s.scalar(select(Version).order_by(Version.id.desc()))
def issue(res,u):
    u.nonce=secrets.token_urlsafe()
    for typ,age in [('access',3600),('refresh',604800)]:
        res.set_cookie(typ,jwt.encode(dict(uid=u.id,typ=typ,nonce=u.nonce,exp=int(time.time())+age),key,algorithm='HS256'),max_age=age,httponly=True,samesite='strict')
def resolve(req,s,typ):
    try:d=jwt.decode(req.cookies.get(typ,''),key,algorithms=['HS256'])
    except jwt.InvalidTokenError:fail('Войдите в систему',401)
    u=s.get(User,d['uid'])
    if not u or u.state.get('demo') or d['typ']!=typ or u.nonce!=d['nonce']:fail('Сессия истекла',401)
    return u
def local_user(req,s):
    token=req.cookies.get('matrix_device')
    if not token:return None
    address='local-'+hashlib.sha256(token.encode()).hexdigest()
    return s.scalar(select(User).where(User.email==address,User.password.is_(None)))
def current(req:Request,s=Depends(db)):
    u=local_user(req,s)
    if not u:return resolve(req,s,'access')
    if req.headers.get('x-matrix-profile',u.state['profile'])!=u.state['profile']:
        fail('В другой вкладке изменился уровень. Обновите страницу.',409)
    return u
def admin(u):return bool(u.password) and u.email==os.getenv('ADMIN_EMAIL') and not u.state['demo']
def config(s,u):return s.get(Version,u.state['version']).config
def store(s,u):
    flag_modified(u,'state');s.commit()
def throttle(req,k,n):
    q=limits[req.client.host,k];now=time.monotonic()
    while q and q[0]<now-60:q.popleft()
    if len(q)>=n:fail('Слишком много попыток. Подождите минуту.',429)
    q.append(now)
class Login(BaseModel):
    email:str=Field('',max_length=200)
    password:str=Field('',max_length=200)
    profile:str='Backend Middle'
@app.post('/api/auth/{action}')
def auth(action:str,x:Login,res:Response,req:Request,s=Depends(db)):
    throttle(req,action,30)
    email=x.email.strip().lower()
    if action=='refresh':u=resolve(req,s,'refresh')
    elif action=='login':
        u=s.scalar(select(User).where(User.email==email))
        try:
            if not u or not u.password or not ph.verify(u.password,x.password):fail('Проверьте почту и пароль',401)
        except VerificationError:fail('Проверьте почту и пароль',401)
    else:fail('Неизвестный запрос')
    issue(res,u);s.commit();return True
def switch_profile(st,profile):
    if profile==st['profile']:return
    parked=st.setdefault('parked',{})
    parked[st['profile']]={k:st[k] for k in ('draft','saved','done','hours','weekly')}
    st.update(profile=profile,draft=None,saved=None,done=[],hours=50,weekly=10)
    st.update(parked.pop(profile,{}))

def draft_revision(draft):
    if not draft:return None
    key=f"{draft['salt']}:{len(draft['selfs'])}:{len(draft['answers'])}"
    return hashlib.sha256(key.encode()).hexdigest()

class ResetDraft(BaseModel):
    profile:str
    revision:str

@app.post('/api/reset-draft')
def reset_draft(x:ResetDraft,u=Depends(current),s=Depends(db)):
    st=u.state
    target=st if x.profile==st['profile'] else st.get('parked',{}).get(x.profile,{})
    if draft_revision(target.get('draft'))!=x.revision:
        fail('Попытка изменилась. Обновите страницу и повторите действие.',409)
    target['draft']=None
    store(s,u)
    return True

@app.get('/api/goals')
def goals(req:Request,s=Depends(db)):
    u=local_user(req,s)
    cfg=config(s,u) if u else latest(s).config
    st=u.state if u else {}
    items={}
    for profile,skills in cfg['profiles'].items():
        target=st if st.get('profile')==profile else st.get('parked',{}).get(profile,{})
        items[profile]=dict(draft=bool(target.get('draft')),revision=draft_revision(target.get('draft')),completed=any(h['profile']==profile for h in st.get('history',[])),skills=[
            dict(name=cfg['skills'][r['id']]['name'],goal=r['R'],weight=r['W']) for r in skills])
    return dict(items=items,selected=st.get('profile'),history=len(st.get('history',[])),
                topics=[dict(id=r['id'],name=r['name'],title=r['title']) for r in library(cfg,st)])

class Selection(BaseModel):
    profile:str
    start:bool=True

@app.post('/api/select')
def select_goal(x:Selection,req:Request,res:Response,s=Depends(db)):
    throttle(req,'select',60)
    u=local_user(req,s)
    version=s.get(Version,u.state['version']) if u else latest(s)
    if x.profile not in version.config['profiles']:fail('Выберите направление и уровень')
    if not u:
        token=secrets.token_urlsafe(32)
        u=User(email='local-'+hashlib.sha256(token.encode()).hexdigest(),state=initial(x.profile))
        u.state['version']=version.id
        s.add(u)
    else:token=req.cookies['matrix_device']
    switch_profile(u.state,x.profile)
    if x.start and not u.state['draft']:
        begin(version.config,u.state,'quick')
        u.state['draft']['salt']=secrets.token_hex()
    store(s,u)
    res.set_cookie('matrix_device',token,max_age=31536000,httponly=True,samesite='strict')
    return True

@app.get('/api/history')
def history(u=Depends(current),s=Depends(db)):
    cfg=config(s,u)
    return [dict(id=i,profile=h['profile'],date=h['date'],count=len(h['answers']),
                 correct=sum(a['correct'] for a in h['answers']),mode=h.get('mode'),comparison=h.get('comparison'),
                 K=assess(cfg,h['profile'],h['data'])['K'])
            for i,h in reversed(list(enumerate(u.state['history'])))]

@app.get('/api/history/{index}')
def attempt(index:int,u=Depends(current),s=Depends(db)):
    if not 0<=index<len(u.state['history']):fail('Попытка не найдена',404)
    h=u.state['history'][index]
    cfg=config(s,u)
    out=[]
    for a in h['answers']:
        q=a.get('snapshot') or cfg['bank'][a['id']]
        out.append(dict(title=q['title'],skill=cfg['skills'][q['skill']]['name'],
                        selfScore=h['data'][str(q['skill'])][0],practice=q['practice'],
                        correct=a['correct'],why=q['why'],options=q['options'],
                        choice=a['choice'],answer=q['answer']))
    return out

@app.post('/api/logout')
def logout(res:Response,u=Depends(current),s=Depends(db)):
    u.nonce=None;s.commit()
    for k in ('access','refresh','matrix_device'):res.delete_cookie(k)
    return True
@app.get('/api/state')
def state(u=Depends(current),s=Depends(db)):
    data=dashboard(config(s,u),u.state)
    data.pop('parked',None)
    return dict(**data,admin=admin(u),courses=course_map(u.state,data['rows']),library=library(config(s,u),u.state))

class StudyAction(BaseModel):
    action:str
    token:str=''
    choice:list[int]=[]

@app.post('/api/learn/{skill}')
def learn(skill:int,x:StudyAction,u=Depends(current),s=Depends(db)):
    try:
        cfg=config(s,u)
        last=next((h for h in reversed(u.state['history']) if h['profile']==u.state['profile']),None)
        free=not last or str(skill) not in last['data']
        result=advance(cfg,u.state,skill,x.action,x.token,x.choice,free=free)
    except ValueError as exc:
        fail(str(exc))
    store(s,u)
    return result
class Change(BaseModel):
    profile:str
    name:str=Field(min_length=1,max_length=64)
    hours:int=Field(ge=5,le=300)
    weekly:int=Field(ge=1,le=60)
    old:str=Field('',max_length=200)
    password:str=Field('',max_length=200)
@app.post('/api/profile')
def profile(x:Change,res:Response,u=Depends(current),s=Depends(db)):
    if x.profile not in config(s,u)['profiles']:fail('Неизвестная цель')
    if x.password:
        try:
            if not u.password or not ph.verify(u.password,x.old) or len(x.password)<10:fail('Проверьте пароли')
        except VerificationError:fail('Неверный пароль')
        u.password=ph.hash(x.password);issue(res,u)
    switch_profile(u.state,x.profile)
    u.state.update(x.model_dump(exclude={'old','password'}));store(s,u)
    return True
class Answer(BaseModel):
    mode:str='quick'
    focus:int|None=None
    selfs:dict[str,float]={}
    choice:list[int]=[]
    confidence:int=Field(50,ge=0,le=100)
    id:int=-1
@app.post('/api/diagnose/{action}')
def diagnose(action:str,x:Answer,u=Depends(current),s=Depends(db)):
    cfg=config(s,u);st=u.state;d=st['draft'];result={}
    if action=='start':
        if x.mode not in ['quick','full']:fail('Проверьте режим')
        try:begin(cfg,st,x.mode,x.focus)
        except ValueError as e:fail(str(e))
        st['draft']['salt']=secrets.token_hex()
    elif not d:fail('Начните диагностику')
    elif action=='self':
        if d['answers'] or any(k not in map(str,d['ids']) or not 0<=v<=5 for k,v in x.selfs.items()):fail('Некорректная самооценка')
        d['selfs'].update(x.selfs)
    elif action=='answer':
        try:result=submit(cfg,st,x.choice,x.confidence,x.id)
        except ValueError as e:fail(str(e))
    else:fail('Неизвестный этап')
    store(s,u);return result
class Scenario(BaseModel):
    hours:int=Field(50,ge=1,le=300)
    speed:float=Field(1,ge=.2,le=3)
    curve:str=Field('exp',pattern='^(exp|rational)$')
    exclude:list[int]=[]
    manual:dict[int,int]={}
    save:int=Field(-1,ge=-1,le=5)
@app.post('/api/plan')
def simulate(x:Scenario,u=Depends(current),s=Depends(db)):
    cfg=config(s,u);a=dashboard(cfg,u.state)
    if a['K']==None:fail('Сначала завершите диагностику')
    def run(m,speed):return plan(a,cfg['params'],x.hours,m,speed,x.curve,x.exclude)
    results=[run(i,x.speed) for i in range(5)]
    if sum(x.manual.values())>x.hours or any(v<0 for v in x.manual.values()):fail('Превышен бюджет')
    results.append(plan(a,cfg['params'],x.hours,3,x.speed,x.curve,x.exclude,x.manual))
    if x.save>=0:
        u.state.update(done=[],saved=dict(**results[x.save],settings=x.model_dump(),at=datetime.now().isoformat()))
        store(s,u)
    return dict(results=results,bounds=[run(4,x.speed*f)['end'] for f in (.75,1.25)])
@app.post('/api/done/{index}')
def done(index:int,u=Depends(current),s=Depends(db)):
    st=u.state;ls=st['done']
    if not st['saved'] and not st['demo']:fail('Сохраните план')
    if index<0 or index>=len((st['saved'] or {'seq':range(60)})['seq']):fail('Нет такого модуля')
    if index in ls:ls.remove(index)
    else:ls.append(index)
    store(s,u);return True
class Run(BaseModel):
    kind:int=Field(1,ge=1,le=3)
    seed:int=Field(42,ge=0,le=2147483647)
    n:int=Field(10,ge=1,le=10000)
    noise:float=Field(.55,ge=0,le=2)
    beta:float=Field(1.2,ge=0,le=10)
    speed:float=Field(1,ge=.2,le=3)
    top:int=Field(3,ge=1,le=10)
    curve:str=Field('exp',pattern='^(exp|rational)$')
def job(eid,cfg,args):
    def save(obj):
        with Session.begin() as s:s.get(Event,eid).payload=obj
    try:
        data=experiment(cfg,**args,progress=lambda i:save(dict(progress=i,args=args)))
        save(dict(progress=100,args=args,data=data))
    except Exception:save(dict(error='Расчёт прерван. Проверьте конфигурацию.',args=args))
@app.post('/api/lab')
def launch(x:Run,bg:BackgroundTasks,req:Request,u=Depends(current),s=Depends(db)):
    throttle(req,'lab',8)
    args=dict(**x.model_dump(),profile=u.state['profile'])
    e=Event(owner=u.id,kind='lab',version=u.state['version'],payload=dict(progress=0,args=args))
    s.add(e);s.commit();bg.add_task(job,e.id,config(s,u),args);return e.id
@app.get('/api/lab')
def runs(u=Depends(current),s=Depends(db)):
    return [dict(id=e.id,args=e.payload['args']) for e in s.scalars(select(Event).where(Event.owner==u.id).order_by(Event.id.desc()).limit(25))]
@app.get('/api/lab/{eid}')
def load(eid:int,u=Depends(current),s=Depends(db)):
    e=s.get(Event,eid)
    if not e or e.owner!=u.id:fail('Запуск не найден',404)
    return e.payload
@app.get('/api/admin')
def get_admin(u=Depends(current),s=Depends(db)):
    if not admin(u):fail('Нет доступа',403)
    return dict(config=latest(s).config,count=s.scalar(select(func.count(User.id))),version=latest(s).id)
@app.post('/api/admin')
def update(cfg:dict,u=Depends(current),s=Depends(db)):
    if not admin(u):fail('Нет доступа',403)
    try:
        ids=list(range(len(cfg['skills'])));p=cfg['params']
        graph(cfg,ids)
        if any(i not in ids or j not in ids or not 0<w<=1 for i,j,w in cfg['edges']):raise ValueError('Проверьте связи')
        if not (0<p['decay']<=1 and 0<=p['theory']<=1 and 0<=p['beta']<=10 and 0<p['base']<1 and 1<=p['block']<=20 and type(p['block'])==int and 0<=p['close']<=p['large']<=5):raise ValueError('Проверьте коэффициенты')
        for n,q in enumerate(cfg['bank']):
            if n!=q['id'] or not q['answer'] or not set(q['answer'])<=set(range(len(q['options']))):raise ValueError('Неверные ответы')
        for name,rows in cfg['profiles'].items():
            for r in rows:
                if r['W']<=0 or not 0<r['R']<=5 or cfg['skills'][r['id']]['k']<=0:raise ValueError('Неверное требование')
                if not all(any(q['skill']==r['id'] and q['practice']==t for q in cfg['bank']) for t in (True,False)):raise ValueError('Нужны теория и практика')
            demo_state(cfg,name)
    except Exception as e:fail('Ошибка модели. '+str(e))
    v=Version(config=cfg);s.add(v);s.commit();return v.id
app.mount('/',StaticFiles(directory='dist',html=True),name='ui')

