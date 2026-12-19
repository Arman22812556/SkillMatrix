"""Local practice and graded follow-up. Only the latter writes a diagnostic result."""
from datetime import datetime
from copy import deepcopy
from random import SystemRandom
from secrets import token_hex
from course import MATERIAL
from challenges import EXTRA
from model import assess

rng=SystemRandom()
lessons={}
for block in MATERIAL.split('\n\n'):
    heading,body,example,advanced,practice,exam=block.splitlines()
    name,title=heading.split('|')
    lessons[name]=dict(title=title,body=body,example=example,advanced=advanced,
                       practice=practice,exam=exam)

def progress(st):
    return st.get('learning',{}).get(st['profile'],{})

def library(cfg,st):
    free=st.get('learning',{}).get('library',{})
    return [dict(id=i,name=r['name'],notes=r['notes'],group=r['group'],
                 title=lessons[r['name']]['title'],stage=free.get(str(i),{}).get('stage','new'))
            for i,r in enumerate(cfg['skills']) if r['name'] in lessons]

def course_map(st,rows):
    saved=progress(st)
    out={}
    for r in rows:
        key=str(r['id'])
        if r['name'] not in lessons or r['C'] is None:continue
        lesson=lessons[r['name']]
        item=saved.get(key) or st.get('learning',{}).get('library',{}).get(key,{})
        out[key]=dict(title=lesson['title'],stage=item.get('stage','new'),personal=key in saved,
                      results=item.get('results',[]),updated=item.get('updated',''))
    return out

def find_row(cfg,st,skill):
    last=next((x for x in reversed(st['history']) if x['profile']==st['profile']),None)
    if not last:raise ValueError('Пройдите диагностику')
    a=assess(cfg,st['profile'],last['data'])
    r=next((x for x in a['rows'] if x['id']==skill),None)
    if not r or r['name'] not in lessons or r['C'] is None:raise ValueError('Навык недоступен')
    return last,a,r

def quiz(title,opts,indices,why,practical):
    order=list(range(len(opts)))
    rng.shuffle(order)
    return dict(title=title,options=[opts[i] for i in order],answer=[order.index(i) for i in indices],
                why=why,practice=practical)

def scenario(text):
    title,a,b,c,why=text.split('|')
    return quiz(title,[a,b,c],[0],why,True)

def terms(r):
    return [v.split('=',1) for v in r['notes']]

def match(r,ids,reverse=False,practical=False):
    pairs=terms(r)
    clues=[pairs[i][int(reverse)] for i in ids]
    opts=[p[int(not reverse)] for p in pairs]
    ask='Выберите термины' if reverse else 'Выберите значения'
    if len(ids)==1:ask='Найдите термин по описанию' if reverse else 'Что означает термин?'
    else:ask+=' в указанном порядке'
    return quiz(ask+'\n'+'\n'.join(f'{i+1}. {v}' for i,v in enumerate(clues)),opts,ids,
                '\n'.join(' — '.join(pairs[i]) for i in ids),practical)

def new_session(cfg,st,r,old):
    # Start with prerequisites on a low score even for a senior target.
    tier=min(['Junior','Middle','Senior'].index(st['profile'].split()[-1]),
             0 if r['C']<2 else 1 if r['C']<3 else 2)
    lesson=lessons[r['name']]
    training=[scenario(lesson['practice'])]
    if tier==0:training.insert(0,match(r,[0]))
    else:training.append(match(r,rng.sample(range(5),tier+1),True,True))
    errors=[]
    for h in reversed(st['history']):
        if h['profile']!=st['profile']:continue
        for a in h['answers']:
            q=a.get('snapshot') or cfg['bank'][a['id']]
            if q['skill']==r['id'] and not a['correct']:
                errors.append(dict(title=q['title'],why=q['why']))
        if any((a.get('snapshot') or cfg['bank'][a['id']])['skill']==r['id'] for a in h['answers']):break
    return dict(stage='read',tier=tier,results=old.get('results',[]),training=training,
                index=0,errors=errors,answers=[],feedback=None,tries=0)

def test_questions(r,session):
    order=rng.sample(range(5),5)
    # Reverse the prompt direction used for each term in the original quick test.
    tests=[match(r,[i],bool(i%2)) for i in order[:2]]
    alternate=(len(session['results'])+int(session['tier']==2))%2
    tests.append(scenario(EXTRA[r['name']] if alternate else lessons[r['name']]['exam']))
    tests.append(match(r,order[2:],True,True))
    return tests

def view(r,session):
    lesson=lessons[r['name']]
    stage=session['stage']
    result={k:session[k] for k in ('stage','tier','index','results','errors','feedback','tries','token')}
    if stage!='test':
        result.update({k:lesson[k] for k in ('title','body','example','advanced')})
    else:result['errors']=[]
    if stage in ('practice','test'):
        tasks=session['training' if stage=='practice' else 'test']
        q=tasks[session['index']]
        result.update(question=dict(title=q['title'],options=q['options'],count=len(q['answer']),
                                    practice=q['practice']),total=len(tasks))
    return result

def finish(cfg,st,r,last,a,session):
    data=last['data'].copy()
    i=r['id']
    scores=[]
    for practice in (False,True):
        group=[ans['correct'] for ans in session['answers'] if ans['snapshot']['practice']==practice]
        scores.append(5*sum(group)/len(group))
    data[str(i)]=[r['S'],*scores]
    after=assess(cfg,st['profile'],data)
    value=next(x['C'] for x in after['rows'] if x['id']==i)
    date=datetime.now().isoformat(timespec='seconds')
    result=dict(date=date,attempt=len(st['history']),before=r['C'],after=value,start=a['K'],end=after['K'],skill=r['name'],
                correct=sum(ans['correct'] for ans in session['answers']),total=len(session['answers']))
    session['results'].append(result)
    st['history'].append(dict(profile=st['profile'],date=date,data=data,answers=session.pop('answers'),
                              mode='learning',comparison=result))
    if st.get('saved'):st['saved']['outdated']=True
    session.update(stage='done',index=0,feedback=None)
    session.pop('test')

def advance(cfg,st,skill,action,token,choice,free=False):
    if free:
        if not 0<=skill<len(cfg['skills']) or cfg['skills'][skill]['name'] not in lessons:
            raise ValueError('Урок недоступен')
        if action=='test':raise ValueError('Сначала пройдите диагностику по этому направлению.')
        r=dict(cfg['skills'][skill],id=skill,C=0)
    else:
        last,a,r=find_row(cfg,st,skill)
    shelf=st.setdefault('learning',{}).setdefault('library' if free else st['profile'],{})
    key=str(skill)
    s=shelf.get(key)
    if not s and action=='open':
        s=shelf[key]=new_session(cfg,st,r,{})
        previous=st['learning'].get('library',{}).get(key)
        if not free and previous and previous['stage'] in ('practice','ready'):
            for field in ('stage','training','index','tries','feedback'):
                s[field]=deepcopy(previous[field])
    elif not s or (action!='open' and s['token']!=token):
        raise ValueError('Урок изменился. Откройте его заново.')
    elif action=='open':return view(r,s)
    elif action=='repeat' and (s['stage']=='done' or (free and s['stage']=='ready')):
        s=shelf[key]=new_session(cfg,st,r,s)
    elif action=='practice' and s['stage']=='read':
        s.update(stage='practice',index=0)
    elif action=='answer' and s['stage'] in ('practice','test'):
        exam=s['stage']=='test'
        if exam and st.get('draft'):raise ValueError('Сначала завершите начатую диагностику.')
        tasks=s['test' if exam else 'training']
        q=tasks[s['index']]
        if len(set(choice))!=len(choice) or len(choice)!=len(q['answer']) or any(i<0 or i>=len(q['options']) for i in choice):
            raise ValueError('Проверьте выбранные варианты')
        ok=choice==q['answer']
        if exam:
            s['answers'].append(dict(id=-1-s['index'],choice=choice,correct=ok,snapshot=dict(q,skill=skill)))
            s['index']+=1
            if s['index']==len(tasks):finish(cfg,st,r,last,a,s)
        else:
            if s['feedback'] and s['feedback']['correct']:raise ValueError('Ответ уже принят')
            s['tries']+=1
            s['feedback']=dict(correct=ok,why=q['why'])
    elif action=='next' and s['stage']=='practice' and (s['feedback'] or {}).get('correct'):
        s['index']+=1
        s['feedback']=None
        if s['index']==len(s['training']):
            s.update(stage='ready',index=0)
    elif action=='test' and s['stage']=='ready':
        if st.get('draft'):raise ValueError('Сначала завершите начатую диагностику.')
        s.update(stage='test',test=test_questions(r,s),index=0,answers=[])
    else:raise ValueError('Этот этап уже завершён. Откройте урок заново.')
    s.update(token=token_hex(12),updated=datetime.now().isoformat())
    return view(r,s)

