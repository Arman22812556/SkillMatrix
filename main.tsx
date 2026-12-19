import React,{useEffect as effect,useState as state,useRef as ref} from 'react'
import {createRoot} from 'react-dom/client'
import * as ec from 'echarts'
import {ReactFlow,Controls,Background,MarkerType,Handle,Position} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import {Server,PanelsTopLeft,List,CircleHelp,ArrowRight,ArrowUpRight,ArrowDown,Sun,Moon,ChartNoAxesCombined,LayoutDashboard,Grid2X2,ScanLine,GitFork,FlaskConical,Route,Settings,BookOpen,LogOut,Download,Target,Activity,History,Menu,Check,Plus,X,Compass,Maximize2,SlidersHorizontal,Layers,ChevronRight,Play,Brain,UserRound,Code2,RefreshCw,Search} from 'lucide-react'
import './style.css'
import './entry.css'
import './study.css'
type Row={id:number,name:string,C:number,R:number,W:number,D:number,G:number,K:number,T:number,P:number,S:number,B:number,priority:number,parents:number[],links:Record<string,number>,[key:string]:any}
const names={17:'Обучение',0:'Главная',1:'Диагностика',2:'Матрица компетенций',7:'План развития',9:'Эксперименты',11:'История проверок',13:'Отчёт',14:'Матрица компетенций',15:'Помощь'}
const menuItems=[0,1,2,17,7,9]
const icons={17:BookOpen,0:LayoutDashboard,1:ScanLine,2:Grid2X2,7:Route,9:FlaskConical}

const levels=['Junior','Middle','Senior'],roles=['Backend','Frontend','Fullstack']
let d:any,rows:Row[]=[],ordered:Row[]=[],navigate,refresh,notice,detail,light=false
let palette:string[]=[]
const fmt=(x,n=1)=>x==null?'—':Number(x.toFixed(n)).toLocaleString('ru-RU'),pct=x=>x==null?'—':fmt(x)+'%',score=i=>rows.find(r=>r.id==i)
const tone=r=>r.G==null?'var(--sub)':r.G>.4?'var(--red)':r.G>0?'var(--gold)':'var(--green)'
const err=e=>{notice(e.message||'Ошибка соединения');return null}
async function api(url,body?,retry=true){
 const headers={'Content-Type':'application/json',...(d&&!['select','goals','state'].includes(url)?{'X-Matrix-Profile':d.profile}:{})}
 let r=await fetch('/api/'+url,{headers,...(body==null?{}:{method:'POST',body:JSON.stringify(body)})})
 if(r.status==401&&retry&&!url.startsWith('auth')){await api('auth/refresh',{},false);return api(url,body,false)}
 const v=await r.json();if(!r.ok)throw Error(typeof v.detail=='string'?v.detail:'Проверьте значения полей');return v
}
async function send(url,body={},to?){try{let v=await api(url,body);await refresh(to);return v}catch(e){err(e)}}
function Logo(){return <button className="brand" title="О приложении" onClick={()=>navigate(-1)}>SkillMatrix</button>}
function Tabs({items,value,set}:any){return <div className="tabs">{items.map((t,i)=><button type="button" key={i} aria-pressed={value===i} className={value==i?'active':''} onClick={()=>set(i)}>{t}</button>)}</div>}
function Box({title,extra=null,children,className=''}:any){return <section className={'box '+className}>{title&&<div className="line"><h3>{title}</h3>{extra}</div>}{children}</section>}
function Chart({o,h=340,tap=null}:any){
 const el=ref(null),instance=ref<any>(null)
 effect(()=>{let c=instance.current=ec.init(el.current,null,{renderer:'svg'}),obs=new ResizeObserver(()=>c.resize());obs.observe(el.current);return ()=>{obs.disconnect();c.dispose()}},[])
 effect(()=>{let c=instance.current;c.off('click');if(tap)c.on('click',tap)
 c.setOption({color:palette,textStyle:{color:palette[5],fontFamily:getComputedStyle(document.documentElement).fontFamily},animationDuration:matchMedia("(prefers-reduced-motion: reduce)").matches?0:550,tooltip:{trigger:'item',confine:true,renderMode:'richText',valueFormatter:v=>typeof v=='number'?fmt(v,2):v},...o},true)},[o,light])
 return <div ref={el} className="chart" style={{height:h}}/>
}
const gridColor=()=>getComputedStyle(document.documentElement).getPropertyValue('--grid').trim()
function Radar({data=rows,home=false}:any){
 const [hidden,toggle]=state(''),[hover,set]=state<number|null>(null)
 const n=data.length
 const axes=data.map((r,i)=>{
  const a=2*Math.PI*i/n-Math.PI/2
  const x=Math.cos(a),y=Math.sin(a)
  return {r,x,y,label:r.name}
 })
 const polygon=fn=>axes.map(({x,y,r})=>[x*fn(r),y*fn(r)].join(',')).join(' ')
 return <div className="chart radar">
 <svg viewBox="-320 -243 640 486" role="img" aria-label="Профиль навыков по шкале от 0 до 5">
 <g stroke="var(--grid)" fill="none">
 {[1,2,3,4,5].map(k=><polygon key={k} points={polygon(()=>40*k)}/>)}
 {axes.map(({r,x,y})=><line key={r.id} x2={x*200} y2={y*200}/> )}
 </g>
 {['R','C'].map(k=><polygon key={k} className={'shape '+(k=='R'?'goal':'actual')+(hidden==k?' muted':'')} points={polygon(r=>40*r[k])}/>)}
 {axes.map(({x,y,r,label},i)=>{
 const anchor=Math.abs(x)<.1?'middle':x<0?'end':'start'
 const edge=320-215*Math.abs(x)-4
 const size=anchor=='middle'?18:Math.min(18,edge/(label.length*.55))
 return <g key={r.id} onMouseEnter={()=>set(i)} onMouseLeave={()=>set(null)}>
 <text x={215*x} y={223*y} style={{fontSize:size}} textAnchor={anchor} dominantBaseline="central" fill={hover==i?'var(--v)':'var(--fg)'}>{label}</text>
 <line x2={x*200} y2={y*200} stroke="transparent" strokeWidth="21"/>
 {hover===i&&hidden!='C'&&<circle cx={x*r.C*40} cy={y*r.C*40} r="5" fill="var(--v)"/>}
 </g>})}
 </svg>
 <div className="legend">{['C','R'].map((k,i)=><button key={k} aria-pressed={hidden!=k} onClick={()=>toggle(hidden==k?'':k)}><i/>{i?'Цель':'Результат'}</button>)}</div>
 {hover!=null&&<div className="readout">{data[hover].name} — {fmt(data[hover].C)} из 5 — цель {fmt(data[hover].R)}</div>}
 </div>
}
function TargetPlot({skills}){
 const at=(i,n)=>{
  const a=i*2*Math.PI/skills.length
  return [Math.sin(a)*n,-Math.cos(a)*n]
 }
 const path=f=>skills.map((s,i)=>at(i,f(s)).join(',')).join(' ')
 return <svg className="plot" viewBox="-422 -272 844 544" role="img" aria-label={'Целевые баллы из пяти. '+skills.map(r=>r.name+' '+fmt(r.goal)).join(', ')}>
 <g fill="none" stroke="currentColor">
 {[1,2,3,4,5].map(n=><polygon key={n} points={path(()=>n*42)} opacity={n===5?.62:.28}/>)}
 {skills.map((s,i)=>{const [x,y]=at(i,210);return <line key={s.name} x2={x} y2={y} opacity=".32"/>})}
 <polygon points={path(s=>42*s.goal)} fill="currentColor" fillOpacity=".18" strokeWidth="2.5"/>
 </g>
 {skills.map((s,i)=>{
 const [x,y]=at(i,242),[cx,cy]=at(i,42*s.goal)
 return <g key={s.name} fill="currentColor"><circle cx={cx} cy={cy} r="4.5"/>
 <text x={x} y={y+6} fontSize="18" textAnchor={Math.abs(x)<10?'middle':x>0?'start':'end'}>{s.name} <tspan fontWeight="700">{fmt(s.goal)}</tspan></text></g>
 })}
 </svg>
}
function Landing({theme,setup}){
 const [goals,setGoals]=state<any>(null),[profile,choose]=state('Backend Middle')
 const [busy,lock]=state(false),[error,warn]=state(''),[list,setList]=state(false)
 async function load(){
  warn('')
  try{const g=await api('goals');choose(g.selected||'Backend Middle');setGoals(g)}
  catch(e){warn('Не удалось загрузить направления. Проверьте подключение к приложению.')}
 }
 effect(()=>{load()},[])
 const target=goals?.items[profile],skills=target?.skills||[]
 const [role,level]=profile.split(' ')
 async function resetDraft(){
  if(!confirm('Сбросить незавершённую проверку '+profile+'? Ответы этой попытки будут удалены. История, уроки и план сохранятся.'))return
  lock(true);warn('')
  try{
   await api('reset-draft',{profile,revision:target.revision})
   setGoals({...goals,items:{...goals.items,[profile]:{...target,draft:false,revision:null}}})
   notice('Проверка '+profile+' сброшена')
   await refresh()
  }catch(e){warn(e.message||'Не удалось сбросить проверку')}
  finally{lock(false)}
 }
 const resetButton=target?.draft&&<button type="button" className="resetDraft" disabled={busy} onClick={resetDraft}><RefreshCw/>Сбросить</button>
 async function browse(page=17){
  lock(true);warn('')
  try{
   if(!goals?.selected)await api('select',{profile,start:false})
   await refresh(page)
  }catch(e){warn(e.message||'Не удалось открыть уроки')}
  finally{lock(false)}
 }
 async function enter(start=true){
  lock(true);warn('')
  try{await api('select',{profile,start});await refresh(start?1:0)}
  catch(e){warn(e.message||'Не удалось начать проверку')}
  finally{lock(false)}
 }
 return <div className="shell entry"><header className="mast"><Logo/><div className="entryTools">
 {setup&&<button onClick={()=>navigate(-1)}>О приложении</button>}
 <button disabled={busy||!goals} onClick={()=>browse()}><BookOpen/>Обучение</button>
 {goals?.history>0&&<button onClick={()=>navigate(11)}><History/>История</button>}{theme}</div></header>
 <main className={'setup '+(setup?'selecting':'intro')}>
 <section className="picker">
 {!setup?<><h1>Матрица <br/>компетенций<br/>программиста</h1>
 <p>Пройдите диагностику, чтобы получить подборку уроков и план занятий, или начните с любой темы.</p>
 <div className="launch">
 {target?.draft&&<button className="primary" disabled={busy} onClick={()=>enter()}>Продолжить проверку</button>}
 {resetButton}
 <button className={target?.draft?'link':'primary'} disabled={busy} onClick={()=>navigate(16)}>{target?.draft?'Сменить направление или уровень':'Выбрать направление'}</button>
 {target?.completed&&!target.draft&&<button className="link" disabled={busy} onClick={()=>enter(false)}>Мои результаты</button>}
 </div>
 {target?.draft&&<small>Открытая проверка — {profile}</small>}
 {goals?.topics&&<section className="quickLessons">
 <div className="line"><h2>Открытые уроки</h2><button className="link" disabled={busy} onClick={()=>browse()}>Все {goals.topics.length} урока</button></div>
 {goals.topics.filter(t=>[8,9,18].includes(t.id)).map(t=><button className="quickLesson" key={t.id} disabled={busy} onClick={()=>browse(100+t.id)}><b>{t.name}</b><span>{t.title}</span><ChevronRight/></button>)}
 </section>}</>:<>
 <h1>Выберите профиль</h1>
 {target?<><fieldset disabled={busy}><legend>Направление</legend>
 {roles.map((name,i)=>{const Icon=[Server,PanelsTopLeft,Layers][i];return <button className="track" key={name} aria-pressed={name===role} onClick={()=>choose(name+' '+level)}>
 <Icon/><span><b>{name}</b><small>{['Серверная логика, базы данных и API','Вёрстка, JavaScript и интерфейсы','Клиентская и серверная разработка'][i]}</small></span>
 <span className="radio"/></button>})}</fieldset>
 <fieldset disabled={busy}><legend>Целевой уровень</legend><Tabs items={levels} value={levels.indexOf(level)} set={i=>choose(role+' '+levels[i])}/></fieldset>
 <div className="checkActions"><button className="primary begin" disabled={busy} onClick={()=>enter()}>{target.draft?'Продолжить проверку':'Начать проверку'}</button>{resetButton}</div>
 {target.completed&&<button className="link recent" disabled={busy} onClick={()=>enter(false)}>Открыть последний результат</button>}
 <small>Ответы сохраняются автоматически в этом браузере.</small></>:!error&&<p role="status">Загружаем направления…</p>}</>}
 {error&&<p role="alert">{error} <button className="link" onClick={load}>Повторить</button></p>}</section>
 {target&&<section className="targets" aria-live="polite">
 <div className="line"><h2>{profile}</h2><button className="togglePlot" aria-pressed={list} onClick={()=>setList(!list)}>{list?<ChartNoAxesCombined/>:<List/>}{list?'Диаграмма':'Список'}</button></div>
 <p>Целевые баллы по шкале от 0 до 5</p>
 {!list&&<TargetPlot skills={skills}/>}
 <div className={'targetRows '+(!list?'compactOnly':'')} aria-label="Требования к навыкам">{skills.map(r=><div className="target" key={r.name}><span>{r.name}</span><meter value={r.goal} min="0" max="5" aria-label={r.name}/><b>{fmt(r.goal)}</b></div>)}</div>
 <div className="plotFoot"><span><b>{skills.length}</b> навыков</span><span><b>{skills.length}</b> вопросов</span><span><b>{skills.length}</b> практических заданий</span></div>
 </section>}</main></div>
}

function Modal({title,close,children}){return <div className="shade" onMouseDown={e=>{if(e.target==e.currentTarget)close()}}><section className="modal"><div className="line"><h2>{title}</h2><button aria-label="Закрыть" onClick={close}><X/></button></div>{children}</section></div>}
function Metric({label,value,i=0,note=''}){return <Box><small>{label}</small><strong style={{color:palette[i]}}>{value}</strong><small>{note}</small></Box>}
function Metrics(){return <div className="four"><Metric label="Соответствие цели" value={pct(d.K)} note={d.profile}/><Metric label="Согласованность" value={pct(d.A)} i={1} note="Самооценка и проверка"/><Metric label="Навыки на цели" value={rows.filter(r=>r.K>=99.999).length+' / '+rows.length} i={2} note={'Проверено '+pct(d.coverage)}/><Metric label="Дефициты" value={rows.filter(r=>r.D>0).length} i={3} note={rows.filter(r=>r.G>.4).length+' с разрывом более 40%'}/></div>}
function Trend({h=260}){return <Chart h={h} o={{grid:{left:35,right:25,bottom:28,top:15},xAxis:{type:'category',data:d.history.map(x=>x.date.slice(5,10)),boundaryGap:false},yAxis:{type:'value',scale:true,splitLine:{lineStyle:{color:gridColor()}}},series:[{name:'Соответствие, %',type:'line',symbolSize:8,smooth:true,areaStyle:{opacity:.12},data:d.history.map(x=>x.K)}]}}/>}

function Graph(){
 let [focus,set]=state(null),[phase,step]=state(0),[hover,highlight]=state(null)
 let list=rows
 let edges=d.edges,counts={},last=Math.max(...list.map(r=>r.depth)),selected=list.find(r=>r.id==focus)
 let related=i=>hover==null||hover==i||edges.some(([a,b])=>a==hover&&b==i||a==i&&b==hover)
 let nodes=list.map(r=>{let col=r.depth,idx=counts[col]||0;counts[col]=idx+1
 let t=phase==3&&ordered.slice(0,3).includes(r)&&r.D>0?'var(--v)':tone(r)
 return {id:String(r.id),position:{x:col*206,y:idx*89+((Math.max(...Array.from({length:last+1},(_,x)=>list.filter(v=>v.depth==x).length))-list.filter(x=>x.depth==col).length)*44)},sourcePosition:Position.Right,targetPosition:Position.Left,data:{label:<><b>{r.name}</b>{<small>{fmt(r.C)} / {r.R}</small>}</>},style:{opacity:related(r.id)&&(!phase||r.D)?1:.32,width:133+8*r.W,background:'var(--card)',color:'var(--fg)',borderRadius:4,border:'1.5px solid '+t,boxShadow:focus==r.id||phase==3&&t=='var(--v)'?'0 0 0 2px var(--v)':'none',transition:'opacity .25s'}}})
 function analyse(){step(1);setTimeout(()=>step(2),650);setTimeout(()=>{step(3);set(ordered.find(r=>r.D>0)?.id??null)},1350)}
 return <Box title="От базовых навыков к прикладным" extra={<button className="primary" onClick={analyse}><GitFork/> Найти причины пробелов</button>}>
 <div className="flow"><ReactFlow fitView minZoom={.12} nodesDraggable={false} nodesConnectable={false}
 nodes={nodes} onNodeMouseEnter={(_,n)=>highlight(+n.id)} onNodeMouseLeave={()=>highlight(null)} onNodeClick={(_,n)=>set(+n.id)}
 edges={edges.map(([a,b,w],i)=>({id:String(i),source:String(a),target:String(b),animated:phase>=2||hover==a||hover==b,markerEnd:{type:MarkerType.ArrowClosed},style:{strokeWidth:1+w*2,stroke:phase>=2||hover==a||hover==b?palette[0]:'var(--sub)',opacity:related(a)&&related(b)?1:.18}}))}><Background color={gridColor()}/><Controls showInteractive={false}/></ReactFlow>
 {selected&&<div className="nodeinfo"><div className="line"><h3>{selected.name}</h3><button onClick={()=>set(null)}><X/></button></div><p>{selected.D==null?'Нет оценки':selected.D>0?'До цели '+fmt(selected.D)+' балла':'Цель достигнута'}</p><p>{dependencies(selected)}</p><button className="primary" onClick={()=>detail(selected)}>Проверить </button></div>}</div>
 <div className="line"><small>{'Зелёный • цель достигнута　 Жёлтый • разрыв до 40%　 Красный • выше 40%'}</small>{<small>Выберите навык на схеме, чтобы увидеть его связи.</small>}</div></Box>}
function Detail({r,close}){return <Modal title={r.name} close={close}><div className="duo"><Metric label="Результат / цель" value={fmt(r.C)+' / '+r.R}/><Metric label={r.status} value={'Δ '+fmt(r.B)} i={2}/></div>
 <p>Самооценка {fmt(r.S)} • теория {fmt(r.T)} • практика {fmt(r.P)}. </p>
 {r.G!=null&&<div><h3>Как рассчитан приоритет</h3>
 <p>До цели осталось {fmt(r.D,2)} из {fmt(r.R)} балла. Доля пробела с учётом веса равна {fmt(r.G*100,2)} % × {r.W} = {fmt(r.G*r.W,3)}.</p>
 <p>Вклад связей — {fmt(r.root-r.G*r.W,3)}. Итоговый приоритет — {fmt(r.root,3)}.</p>
 {Object.entries(r.links).map(([id,factor])=>{const child=score(id)
 const add=r.G*d.params.beta*Number(factor)*child.W*child.G
 return add>0?<small key={id}>{child.name}　+{fmt(add,4)}<br/></small>:null})}</div>}
 <p>Динамика по попыткам　{d.history.map(x=>fmt(x.scores[rows.indexOf(r)])).join(' → ')}</p>
 <p>Предварительные навыки　{r.parents.map(i=>score(i).name).join(', ')||'нет'}</p>
 <h3>Практикум • {r.module}</h3>{r.notes.map(t=><p key={t}>{t.replace('=',' — ')}</p>)}
 {d.answers.filter(a=>a.skill==r.id).map(a=><details key={a.id}><summary>{a.correct?'✓':'×'} {a.title}</summary><p>{a.why}</p></details>)}
 {d.courses[r.id]&&<button className="soft" onClick={()=>openLesson(r.id)}>Открыть урок</button>}
 <button className="primary" onClick={()=>{if(d.question){notice('Сначала завершите текущую проверку.');return;}close();send('diagnose/start',{focus:r.id,mode:'full'},1)}}>Проверить навык </button></Modal>}
function Questions({q,hold}){
 let [selected,set]=state<number[]>([]),[busy,lock]=state(false),[feedback,show]=state<any>(null)
 async function checkAnswer(){
  lock(true);hold(q)
  try{
   const result=await api('diagnose/answer',{id:q.id,choice:selected})
   show(result)
   await refresh().catch(err)
  }catch(e){hold(null);err(e)}
  finally{lock(false)}
 }
 async function advance(){
  lock(true)
  try{
   if(d.question?.id===q.id)await refresh()
   show(null);set([]);hold(null)
   window.scrollTo(0,0);if(q.num+1===q.total)navigate(0)
  }catch(e){err(e)}
  finally{lock(false)}
 }
 if(!q)return <Start/>
 if(q.stage=='self'){let i=q.ids.find(i=>q.selfs[i]==null),r=score(i);return <Box title="Самооценка" extra={<small>{Object.keys(q.selfs).length+1} / {q.ids.length}</small>}><progress value={Object.keys(q.selfs).length} max={q.ids.length}/><h2>{r.name}</h2><p>Насколько самостоятельно вы справитесь с заданием «{r.module}»?</p>{['Не знаком с темой','Узнаю основные понятия','Решу с подсказкой','Справлюсь самостоятельно','Объясню альтернативы','Разберу сложные случаи и научу других'].map((t,v)=><button key={v} disabled={busy} className="option" onClick={async()=>{lock(true);await send('diagnose/self',{selfs:{[i]:v}});window.scrollTo(0,0);lock(false)}}><b className="num">{v}</b>{t}<ChevronRight/></button>)}</Box>}
 let practical=q.stage=='practice'
 return <><Box title={practical?'Практическое задание':'Теоретический тест'} extra={<small>{q.num+1} / {q.total}</small>}><progress max={q.total} value={q.num}/></Box><div className="duo"><Box><div className="tag">{score(q.skill).name} • Сложность {q.level}/3</div><h2 className="task">{q.title}</h2><p>{q.kind} — {q.count} {q.count==1?'ответ':q.count<5?'ответа':'ответов'}. {q.count>1?(q.kind==='Несколько'?'Порядок не важен.':'Соберите ответ по порядку.')+' Нажмите повторно, чтобы снять выбор.':''}</p>
 </Box>
 <Box title={practical?'Рабочая область':'Варианты ответа'} className={feedback?(feedback.correct?'graded correct':'graded incorrect'):''}>
 {q.options.map(([i,t])=>{
  const picked=selected.includes(i)
  return <button className={'option '+(picked?'picked':'')} key={i} disabled={busy||!!feedback} aria-pressed={picked}
   onClick={()=>set(picked?selected.filter(x=>x!=i):q.count==1?[i]:selected.length<q.count?[...selected,i]:selected)}>
   <b className="num">{feedback&&picked&&q.count===1?(feedback.correct?<Check/>:<X/>):picked?selected.indexOf(i)+1:'+'}</b><code>{t}</code>
  </button>
 })}
 {feedback?<><div className="answerNote" role="status"><strong>{feedback.correct?'Верно':q.count>1?'Комбинация неверна':'Неверно'}</strong><p>{feedback.why}</p></div>
 <button className="primary" disabled={busy} onClick={advance}>{q.num+1<q.total?'Дальше':'Показать результаты'} </button></>:
 <button className="primary" disabled={selected.length!=q.count||busy} onClick={checkAnswer}>Проверить ответ <Check/></button>}</Box></div></>}

function PaperGraph(){
 let counts={},max=Math.max(...rows.map(r=>r.depth))
 const coords=Object.fromEntries(rows.map(r=>{let col=r.depth,idx=counts[col]||0;counts[col]=idx+1;return [r.id,[col*180,idx*62]]}))
 return <Box title="Предварительные знания и зависимости"><svg width="100%" viewBox={'-2 -2 '+(max*180+160)+' '+(Math.max(...Object.values<number>(counts))*62+4)}>
 {d.edges.map(([a,b,w],i)=>{let [x,y]=coords[a],[u,v]=coords[b];return <path key={i} d={'M'+(x+140)+' '+(y+20)+' C'+(x+168)+' '+(y+20)+' '+(u-28)+' '+(v+20)+' '+u+' '+(v+20)} stroke="var(--sub)" strokeWidth={w*2} fill="none"/>})}
 {rows.map(r=><g key={r.id} transform={'translate('+coords[r.id].join(' ')+')'}><rect width="140" height="40" rx="8" fill="var(--card)" stroke={tone(r)}/><text x="70" y="24" fontSize="12" textAnchor="middle" fill="var(--fg)">{r.name}</text></g>)}</svg><small>Связи читаются слева направо. Для проверки откройте причину в приложении.</small></Box>}
function Next(){return <button className="primary" onClick={()=>navigate(1)}>{d.question?'Продолжить диагностику':'Пройти диагностику'}</button>}
function Empty(){return <Box className="empty"><ScanLine/><h2>{d.question?'Продолжите с места остановки':'Начните с диагностики'}</h2><p>Выберите направление, оцените свои навыки и выполните задания. По ответам мы составим матрицу и план занятий.</p><Next/></Box>}
function dependencies(r){
 const names=Object.keys(r.links).filter(i=>score(i)?.D>0).map(i=>score(i).name)
 return names.length?'Пробел в этом навыке может влиять на другие темы — '+names.join(', ')+'.':'Среди зависимых тем пока нет выявленных пробелов.'
}
function Start(){
 return <Box title={d.profile}><p>Предыдущие результаты останутся в истории. После новой проверки план нужно будет составить заново.</p>
 <div className="row"><button className="primary" onClick={()=>send('diagnose/start',{mode:'quick'},1)}>Пройти ещё раз</button><button className="soft" onClick={()=>navigate(16)}>Выбрать другой уровень</button></div></Box>
}
function Diagnosis(){
 const [held,hold]=state(null)
 const q=held??d.question
 return <div className="diagnosis">{q&&<div className="steps">{['Самооценка','Теория','Практика'].map((x,i)=><span key={x} aria-current={q.stage===['self','theory','practice'][i]?'step':undefined} className={q.stage==['self','theory','practice'][i]?'current':''}>{i+1}. {x}</span>)}</div>}<Questions q={q} hold={hold}/></div>
}
const stageLabel={new:'Начать',read:'Материал',practice:'Тренировка',ready:'К проверке',test:'Продолжить проверку',done:'Результат'}
const openLesson=id=>navigate(100+id)
function recommendations(){
 const all=ordered.filter(r=>d.courses[r.id])
 const active=all.filter(r=>d.courses[r.id].personal&&!['new','done'].includes(d.courses[r.id].stage)).sort((a,b)=>d.courses[b.id].updated.localeCompare(d.courses[a.id].updated))
 const gaps=all.filter(r=>r.D>0)
 const fresh=gaps.filter(r=>d.courses[r.id].stage==='new')
 const planned=d.saved?.outdated?null:d.saved?.seq.find((x,i)=>!d.done.includes(i)&&fresh.some(r=>r.id===x.id))
 const next=active[0]??(planned?score(planned.id):fresh[0]??gaps[0])
 return {all,active,next,planned}
}
function Suggestion(){
 const {next:r,active,planned}=recommendations()
 if(!r)return <div className="learningLead"><h2>Цель по проверенным навыкам достигнута</h2><button className="soft" onClick={()=>navigate(17)}>Все уроки</button></div>
 const c=d.courses[r.id],resume=active.length>0
 const other=Object.keys(r.links).map(score).filter(v=>v?.D>0).slice(0,2)
 return <section className="learningLead"><div>
 <small>{resume?'Вы остановились на этапе «'+stageLabel[c.stage]+'»':planned?'Следующая тема плана':r.D>0?'Рекомендуем начать с этой темы':'Закрепление материала'}</small>
 <h2>{r.name}. {c.title}</h2>
 <p>Ваш результат — {fmt(r.C)} из 5, цель — {fmt(r.R)}. {r.T<r.P?'Начните с теории.':r.P<r.T?'Особое внимание уделите практике.':''} {other.length?'Этот навык пригодится и в других темах ('+other.map(x=>x.name).join(', ')+').':''}</p>
 </div><button className="primary" onClick={()=>openLesson(r.id)}>{resume?'Продолжить урок':c.stage==='done'?'Разобрать результат':'Начать урок'}</button></section>
}
function Courses(){
 const {all}=recommendations()
 const [filter,F]=state(0)
 const graded=d.K!=null
 const free=d.library.filter(r=>!d.courses[r.id])
 const list=graded?[...all,...free].filter(r=>filter===0||filter===1&&r.D>0||filter===2&&d.courses[r.id]?.stage==='done'):free.filter(r=>!filter||r.group===['','База','Сервер','Клиент'][filter])
 return <div className="courses">{graded?<Suggestion/>:<section className="learningLead"><div><h2>Выберите тему для тренировки</h2><p>Все уроки доступны сразу. После диагностики здесь появятся рекомендации по вашим ошибкам.</p></div><button className="primary" onClick={()=>navigate(d.question?1:16)}>{d.question?'Продолжить диагностику':'Выбрать направление'}</button></section>}
 <div className="line"><Tabs items={graded?['Все темы','Ниже цели','Пройдены']:['Все темы','Основы','Backend','Frontend']} value={filter} set={F}/><small>{graded?'Пройдено по профилю '+all.filter(r=>d.courses[r.id].stage==='done').length+' из '+all.length:'Тем в списке — '+list.length}</small></div>
 {list.map(r=>{const c=d.courses[r.id]||r;return <button className="courseRow" key={r.id} onClick={()=>openLesson(r.id)}><span><b>{r.name}</b><small>{c.title}</small></span><span>{r.C==null?r.group:<>{fmt(r.C)} из 5<small>Цель — {fmt(r.R)}</small></>}</span><span>{r.C==null&&c.stage==='ready'?'Тренировка пройдена':stageLabel[c.stage]}</span><ChevronRight/></button>})}
 {!list.length&&<p>{filter===2?'Здесь появятся уроки после контрольной проверки.':'По всем проверенным навыкам цель достигнута.'}</p>}
 </div>
}
function Comparison({result:x}){
 return <div className="comparison">
 <div><small>{x.skill} до занятия</small><b>{fmt(x.before)} из 5</b></div>
 <div><small>После проверки</small><b>{fmt(x.after)} из 5</b></div>
 <div><small>Соответствие профилю</small><b>{pct(x.start)} → {pct(x.end)}</b></div>
 </div>
}
function Lesson(){
 const i=hashPage()-100,r=score(i)??d.library.find(x=>x.id===i),free=!d.courses[i]
 const [s,set]=state<any>(null),[busy,B]=state(false),[error,E]=state(''),[choice,pick]=state<number[]>([])
 const live=ref(true)
 async function act(action){
  if(busy)return
  B(true);E('')
  try{
   const next=await api('learn/'+i,{action,choice,token:s?.token??''})
   if(!live.current)return
   set(next);pick([])
   if(!next.feedback||next.feedback.correct)window.scrollTo(0,0)
   await refresh()
  }catch(e){if(live.current)E(e.message)}
  finally{if(live.current)B(false)}
 }
 effect(()=>{live.current=true;if(r)act('open');return()=>{live.current=false}},[])
 if(!r)return <button className="soft" onClick={()=>navigate(17)}>Вернуться к списку уроков</button>
 if(error)return <p role="alert">{error} <button className="link" onClick={()=>act('open')}>Открыть заново</button></p>
 if(!s)return <p role="status">Загружаем урок…</p>
 const {stage,question:q,feedback:f}=s,exam=stage==='test',finished=stage==='done'
 const current={read:0,practice:1,ready:2,test:2,done:3}[stage]
 const result=s.results.at(-1),next=recommendations().all.find(v=>v.id!==i&&v.D>0&&d.courses[v.id].stage!=='done')
 const button=(label,action,disabled=false)=><button className="primary" disabled={busy||disabled} onClick={()=>act(action)}>{label}</button>
 const steps=free?['Материал','Тренировка','Итог']:['Материал','Тренировка','Проверка','Итог']
 return <div className="lesson">
 <div className="line"><button className="link" disabled={busy} onClick={()=>navigate(17)}>Все уроки</button><small>{r.name} / {['Основы','Применение','Углублённый разбор'][s.tier]}</small></div>
 <div className="lessonSteps">{steps.map((x,j)=><span key={j} aria-current={j===current?'step':undefined}>{x}</span>)}</div>
 {stage==='read'&&<article><h2>{s.title}</h2>
 {s.errors.length>0&&<details className="mistakes" open><summary>Что вызвало трудности</summary>{s.errors.map((a,j)=><div key={j}><b>{a.title}</b><p>{a.why}</p></div>)}</details>}
 <p>{s.body}</p><h3>Разбор примера</h3><p className="worked">{s.example}</p>
 <details open={s.tier>0}><summary>На что обратить внимание</summary><p>{s.advanced}</p></details>
 <details open={s.tier===0}><summary>Основные понятия</summary>{r.notes.map(t=><p key={t}>{t.replace('=',' — ')}</p>)}</details>
 {button('Перейти к тренировке','practice')}</article>}
 {(stage==='practice'||exam)&&<article>
 <div className="line"><b>{exam?(q.practice?'Практическое задание':'Теория'):'Тренировка без оценки'}</b><small>{s.index+1} из {s.total}</small></div>
 <progress max={s.total} value={s.index}/><h2 className="task">{q.title}</h2>
 {q.count>1&&<p>Выберите {q.count} варианта по порядку. Повторное нажатие отменяет выбор.</p>}
 {q.options.map((o,j)=>{const k=choice.indexOf(j);return <button className="option" disabled={busy||f?.correct} aria-pressed={k>=0} key={j} onClick={()=>pick(k>=0?choice.filter(x=>x!==j):q.count===1?[j]:choice.length<q.count?[...choice,j]:choice)}><span className="num">{k>=0?k+1:''}</span><code>{o}</code></button>})}
 {f&&<div role="status" className="studyFeedback"><b>{f.correct?'Верно':'Попробуйте ещё раз'}</b><p>{f.why}</p></div>}
 {f?.correct?button(s.index+1===s.total?'Подвести итог тренировки':'Следующее задание','next'):button(exam?(s.index+1===s.total?'Завершить проверку':'Принять ответ'):'Проверить ответ','answer',choice.length!==q.count)}
 {stage==='practice'&&<details><summary>Вернуться к объяснению</summary><p>{s.body}</p><p>{s.example}</p><p>{s.advanced}</p>{r.notes.map(t=><p key={t}>{t.replace('=',' — ')}</p>)}</details>}
 </article>}
 {stage==='ready'&&free&&<article><h2>Тренировка завершена</h2><p>Вы решили оба задания. Чтобы сравнить баллы до и после обучения, пройдите диагностику по направлению, в которое входит тема «{r.name}».</p>
 <div className="row"><button className="primary" onClick={()=>navigate(d.question&&score(i)?1:16)}>{d.question&&score(i)?'Продолжить диагностику':'Выбрать направление'}</button><button className="soft" disabled={busy} onClick={()=>act('repeat')}>Повторить урок</button></div></article>}
 {stage==='ready'&&!free&&<article><h2>Тренировка завершена</h2><p>Оба задания решены. Сейчас у вас {fmt(r.C)} из 5 по теме «{r.name}». Дальше — два вопроса и два практических задания без подсказок. Их результат заменит текущий балл и может оказаться ниже.</p>
 {d.question?<><p>Сначала завершите начатую диагностику. Тренировка сохранена.</p><Next/></>:button('Начать контрольную проверку','test')}</article>}
 {finished&&<article><h2>{result.skill}. Верно {result.correct} из {result.total}</h2><Comparison result={result}/>
 <p>{result.after>=r.R?'На этой проверке вы достигли цели по теме.':'До цели на этой проверке не хватило '+fmt(r.R-result.after)+' балла.'} В матрице учтена последняя проверка навыка.</p>
 {d.saved?.outdated&&<p>Баллы изменились после расчёта плана. В разделе «План развития» можно пересчитать его.</p>}
 <div className="row">{next&&<button className="primary" onClick={()=>openLesson(next.id)}>Далее — {next.name}</button>}<button className="soft" onClick={()=>navigate(result.attempt==null?11:1000+result.attempt)}>Разобрать ответы</button><button className="link" disabled={busy} onClick={()=>act('repeat')}>Повторить урок</button></div>
 {s.results.length>1&&<details><summary>Предыдущие результаты</summary>{s.results.slice(0,-1).reverse().map((x,j)=><div key={j}><p>{new Date(x.date).toLocaleString('ru-RU')}</p><Comparison result={x}/></div>)}</details>}
 </article>}
 </div>
}


function Dashboard(){
 if(d.K==null)return <Empty/>
 const good=rows.filter(r=>r.C!=null).sort((a,b)=>b.K-a.K||b.C-a.C)
 const weak=ordered.filter(r=>r.D>0).slice(0,3)
 const best=good.filter(r=>!weak.includes(r)).slice(0,3)
 return <div className="dashboard"><Suggestion/>
 <div className="overview">
 <section className="summary">
 <h1>{d.profile}</h1>
 <p>Соответствие цели</p><strong>{pct(d.K)}</strong>
 <span>Проверено {good.length} из {rows.length} навыков</span>
 {d.preliminary&&<small>Предварительная оценка</small>}
 <button className="primary" onClick={()=>navigate(2)}>Посмотреть матрицу</button>
 </section>
 <section className="overviewPlot">
 <h2><button aria-label="Открыть диаграмму" title="Открыть диаграмму" onClick={()=>navigate(14)}>Профиль навыков</button></h2>
 {good.length>=3?<Radar home data={rows.filter(r=>r.C!=null)}/>:<p>Для диаграммы нужны результаты хотя бы по трём навыкам. <button className="link" onClick={()=>navigate(2)}>К матрице </button></p>}
 </section></div>
 <div className="highlights">{[best,weak].map((list,i)=><section key={i}>
 <h2>{i?'Что подтянуть':'Сильные стороны'}</h2>
 {list.length?list.map((r,j)=><button key={r.id} className="minirow" onClick={()=>detail(r)}>
 <span>{j+1}.</span><span>{r.name}</span><progress max="5" value={r.C}/><b>{fmt(r.C)} <small>из 5</small></b></button>):<p>{i?'По проверенным навыкам цель достигнута.':'Нужно проверить больше навыков.'}</p>}
 </section>)}</div>
 <div className="planLink"><button className="link" onClick={()=>navigate(7)}>Открыть план развития </button></div>
 </div>
}
function SkillTable({list=rows,self=false,ranking=null}:any){
 return <div className="scroll"><table className="skills"><thead><tr><th>Навык</th>{self?<th>Самооценка</th>:<th className="hideSmall">До цели</th>}<th>Результат</th><th>{self?'Разница':'Цель'}</th><th className="hideSmall">{self?'Сравнение':'Статус'}</th>{ranking&&<th>Приоритет</th>}<th/></tr></thead>
 <tbody>{list.map(r=><tr key={r.id} onClick={()=>detail(r)}><td><button>{r.name}</button></td>{self?<td>{fmt(r.S)}</td>:<td className="hideSmall">{r.D==null?'—':r.D>0?fmt(r.D)+' б.':'✓'}</td>}<td><b>{fmt(r.C)}</b></td><td>{self?(r.B>0?'+':'')+fmt(r.B):fmt(r.R)}</td><td className="hideSmall"><span className="status" style={{color:self?r.B==null?'var(--sub)':Math.abs(r.B)<=d.params.close?'var(--green)':'var(--v)':tone(r)}}>{self?r.B==null?'Нет оценки':Math.abs(r.B)<=d.params.close?'Близко':r.B>0?'Оценили выше':'Оценили ниже':r.C==null?'Нет данных':r.D>0?'Есть разрыв':'Цель достигнута'}</span></td>{ranking&&<td>{fmt(ranking(r),3)}</td>}<td><ChevronRight/></td></tr>)}</tbody></table></div>
}
function RankedSkills(){
 const [mode,choose]=state(2),[only,filter]=state(false)
 const priority=r=>r.G==null?null:[r.D,r.W*r.G,r.root][mode]
 const list=rows.filter(r=>!only||r.D>0).sort((a,b)=>(priority(b)??-1)-(priority(a)??-1))
 return <Box title="Результаты по навыкам">
 <div className="line" style={{flexWrap:'wrap',gap:12}}>
 <label>Сортировка　<select value={mode} onChange={e=>choose(Number(e.target.value))}>
 <option value="0">По недостающим баллам</option>
 <option value="1">По доле пробела с весом</option>
 <option value="2">С учётом связей</option></select></label>
 <button className="soft" aria-pressed={only} onClick={()=>filter(!only)}>{only?'Показать все навыки':'Только с пробелами'}</button></div>
 <p>{['Приоритет равен числу баллов до цели.','Делим недостающие баллы на цель и умножаем на вес навыка.','К взвешенной доле пробела добавляем вклад зависимых тем.'][mode]} Выберите навык, чтобы увидеть расчёт.</p>
 {list.length?<SkillTable list={list} ranking={priority}/>:<p>Среди проверенных навыков пробелов нет.</p>}</Box>
}
const matrixViews=[2,3,4,14]
function Matrix(){const view=matrixViews.indexOf(hashPage())
 const focus=ordered.filter(r=>r.D>0&&Object.keys(r.links).some(i=>score(i).D>0)).slice(0,3)
 return <><div className="matrixTabs line"><Tabs items={['Навыки','Диаграмма','Самооценка','Связи навыков']} value={[0,2,3,1][view]} set={i=>navigate([2,14,3,4][i])}/><button className="soft" onClick={()=>navigate(7)}>{d.saved?'Открыть план':'Составить план'}</button></div>
 {view==3&&<Diagram/>}
 {view==0&&<RankedSkills/>}
 {view==1&&<><Box title="Насколько точно вы себя оценили"><h2 className="accent">{pct(d.A)} согласованности</h2><p>Вы оценили себя выше результата по {d.over} навыкам, ниже — по {d.under}. Близких оценок — {d.near}.</p><small>Плюс означает, что самооценка выше результата проверки. Минус — ниже.</small></Box><Box><SkillTable self list={rows.slice().sort((a,b)=>Math.abs(b.B)-Math.abs(a.B))}/></Box></>}
 {view==2&&<><p>Стрелки ведут от базовых навыков к темам, в которых они нужны. Выберите навык на схеме или начните с подсказок под ней.</p><Graph/>
 <Box title="Что проверить в первую очередь">{focus.length?focus.map(r=><button key={r.id} className="option" onClick={()=>detail(r)}><div><b>{r.name}</b><small>{dependencies(r)}</small></div><ChevronRight/></button>):<p>Связанных пробелов пока не выявлено.</p>}</Box></>}</>
}
function useForecast(hours){
 const [result,set]=state<any>(null)
 effect(()=>{let active=true
 set(null)
 if(hours<5||hours>300||!Number.isInteger(hours))return
 const t=setTimeout(()=>api('plan',{hours}).then(z=>{if(active)set(z.results[4])}).catch(e=>{if(active){set({error:true});err(e)}}),210)
 return()=>{active=false;clearTimeout(t)}},[hours,d.profile,d.K])
 return result
}
function moduleName(step){
 const title=d.courses[step.id]?.title||score(step.id).module
 return step.step===1?title:score(step.id).module+' (самостоятельная работа, блок '+step.step+')'
}
function Plan({print=false}:any){
 const initial=d.saved?.settings?.hours??d.hours
 const [value,set]=state(String(initial)),[busy,B]=state(false)
 const hours=Number(value),valid=Number.isInteger(hours)&&hours>=5&&hours<=300
 const forecast=useForecast(hours),saved=!!d.saved&&!d.saved.outdated&&initial==hours,active=saved
 const plan=saved?d.saved:forecast
 const [pending,mark]=state<number|null>(null)
 const done=active?d.done.filter(i=>i<plan?.seq?.length):[]
 if(active&&pending!=null){if(done.includes(pending))done.splice(done.indexOf(pending),1);else done.push(pending)}
 async function save(){
  if(d.done.length&&d.saved&&!confirm('Заменить план и сбросить выполненные занятия?'))return
  B(true)
  if(await send('plan',{hours,save:4}))notice('План сохранён')
  B(false)
 }
 return <>{!print&&d.saved?.outdated&&<details><summary>Предыдущий план и отметки о выполнении</summary><p>После проверки прогноз пересчитан. Предыдущий план останется здесь до сохранения нового.</p>{d.saved.seq.map((x,j)=><p key={j}>{d.done.includes(j)?'Выполнено':'В плане'} — {score(x.id).name}, {x.hours} ч</p>)}</details>}{!print&&<Box className="budget"><div className="grow"><h3>Сколько часов у вас есть на обучение?</h3><small>Укажите общее время. Одно занятие занимает {d.params.block} ч. {valid&&hours%5!==0?'В план войдёт '+(hours-hours%5)+' ч.':null}</small></div>
 <div className="row"><input aria-label="Бюджет часов" type="number" min={5} max={300} step="1" value={value} onChange={e=>set(e.target.value)}/> ч
 {initial!=hours&&<button onClick={()=>set(String(initial))}>Вернуть {initial} ч</button>}</div></Box>}
 {!valid?<p>Введите целое число от 5 до 300.</p>:!plan?<p>Подбираем занятия…</p>:plan.error?<p>Не удалось рассчитать план. Проверьте подключение и повторите попытку.</p>:!plan.seq.length?<Box title="Нет доступных занятий"><p>{rows.every(r=>r.D===0)?'Все требования выполнены. Можно выбрать более высокий уровень.':'Проверьте базовые навыки или увеличьте доступное время.'}</p><Next/></Box>:<>
 <Box className="forecast"><div className="line"><div><small>Прогноз соответствия цели</small><h2>{pct(plan.start)} → <span className="green">{pct(plan.end)}</span></h2><small>{plan.seq.length} занятий — {plan.hours} ч из {hours} ч — результат подтвердит повторная проверка</small></div>
 {!print&&!active&&<button disabled={busy} className="primary" onClick={save}>{d.saved?'Заменить план':'Сохранить план'}</button>}</div>
 {active&&<><progress max={plan.seq.length} value={done.length}/><small>Выполнено {done.length} из {plan.seq.length}</small></>}</Box>
 <Box title="Порядок занятий">{!print&&<small>Время блока включает урок и самостоятельную работу. Открытие урока не отмечает весь блок выполненным.</small>}{!active&&!print&&<p>Сохраните план, чтобы отмечать выполненные занятия.</p>}
 {plan.seq.map((step,i)=><div className="session" key={i}>
 {active&&!print?<input type="checkbox" aria-label={'Занятие '+(i+1)} checked={done.includes(i)} disabled={busy} onChange={async()=>{B(true);mark(i);await send('done/'+i);mark(null);B(false)}}/>:<b className="num">{done.includes(i)?'✓':i+1}</b>}
 <div className="grow"><small>{score(step.id).name} — {step.hours} ч</small><b className={done.includes(i)?'checked':''}>{moduleName(step)}</b></div>
 {!print&&<button className="link" onClick={()=>openLesson(step.id)}>К уроку <ChevronRight/></button>}</div>)}</Box></>}</>
}
const experiments=[
 ['Самооценка','Что изменится, если завысить свою оценку на один балл?','MAE',1000],
 ['Связи навыков','Помогает ли граф находить исходные пробелы?','Recall',1000],
 ['План обучения','Как лучше распределить 50 часов между темами?','gain',100]
]
function Findings({data}){
 const k=data.kind,i=k-1
 const conditions=[['0','1'],['Связанные','Независимые'],['50']][i]
 const labels=[['Без смещения','Завышение на 1 балл'],['Связанные пробелы','Независимые пробелы'],['50 часов']][i]
 const methods=[['Самооценка','Среднее','Смешанная','Тесты'],['Дефицит','С весом','Исходный'],['Равномерно','Дефицит','С весом','По графу','Оптимум']][i]
 const titles={'WG':'По доле пробела с весом','Дефицит':'По величине пробела','С весом':'С учётом важности','Исходный':'С учётом связей','Среднее':'Среднее трёх оценок','Смешанная':'Смешанная оценка','Тесты':'Теория и практика','Оптимум':'Оптимальный план','По графу':'По связям навыков'}
 if(i===1&&data.results.some(r=>r.method==='WG'))methods.push('WG')
 const series=conditions.map(c=>methods.map(m=>data.results.find(r=>r.method==m&&r.metric==experiments[i][2]&&r.scenario==c)?.mean*(k==2?100:1)))
 const max=Math.max(...series.flat()),unit=[' балла','%',' п. п.'][i]
 const best=values=>Math[k==1?'min':'max'](...values)
 const winner=values=>methods[values.indexOf(best(values))]
 const name=m=>titles[m]||m
 const [x,y]=series
 const conclusion=k==1?'Без смещения наименьшую ошибку даёт метод «'+name(winner(x))+'». При завышении на один балл лучший результат у метода «'+name(winner(y))+'». Оценка по заданиям не зависит от самооценки.':k==2?'При связанных пробелах граф находит '+fmt(x[2],2)+'% исходных пробелов, при независимых — '+fmt(y[2],2)+'%. В независимом сценарии лучше всего сработал метод «'+name(winner(y))+'».':'За 50 часов модель прогнозирует прирост на '+fmt(x[4],3)+' п. п. при оптимизации и на '+fmt(x[0],3)+' п. п. при равномерном распределении. Разница — '+fmt(x[4]-x[0],3)+' п. п.'
 return <><Box className="finding" title="Вывод"><p>{conclusion}</p><small>Это расчёт на искусственных данных. Эффект у студентов не измерялся.</small></Box>
 <Box title={['Средняя ошибка в баллах — меньше лучше','Доля найденных пробелов в первых трёх рекомендациях — больше лучше','Прогнозируемый прирост соответствия — больше лучше'][i]}>
 <div className={k==3?'':'duo'}>{series.map((values,j)=><div className="bars" key={j}><b>{labels[j]}</b>{values.map((v,l)=><div key={l}><div className="line"><span>{name(methods[l])}</span><b>{fmt(v,k==1?3:2)}{unit}</b></div><progress style={{'--bar':v==best(values)?'var(--green)':'var(--v)'} as any} value={v} max={max||1}/></div>)}</div>)}</div>
 <small>{data.profile} — {data.n} профилей на сценарий — лучший результат выделен зелёным</small></Box></>
}
function Lab(){
 const [choice,select]=state(0),[job,J]=state<any>(null),[busy,B]=state(false)
 const info=experiments[choice]
 const key='lab-'+d.profile+'-'+choice
 effect(()=>{let active=true,t
 const poll=async id=>{try{
 const r=await api('lab/'+id)
 if(!active)return
 J(r)
 if(r.data||r.error){B(false);return}
 B(true);t=setTimeout(()=>poll(id),800)
 }catch(e){if(active){B(false);sessionStorage.removeItem(key);J(null)}}}
 J(null);B(false)
 const id=sessionStorage.getItem(key)
 if(id)poll(id)
 window.addEventListener('skill-run',reload)
 function reload(){poll(sessionStorage.getItem(key))}
 return()=>{active=false;clearTimeout(t);window.removeEventListener('skill-run',reload)}},[key])
 async function run(){
 B(true);J(null)
 try{let id=await api('lab',{kind:choice+1,n:info[3],seed:42,beta:d.params.beta});sessionStorage.setItem(key,String(id));window.dispatchEvent(new Event('skill-run'))}catch(e){B(false);err(e)}
 }
 return <><Tabs items={experiments.map(x=>x[0])} value={choice} set={i=>{if(!busy){J(null);select(i)}else notice('Дождитесь окончания расчёта')}}/>
 <Box><h2>{info[1]}</h2><p>{['Сравним четыре способа оценки с заранее известным уровнем знаний.','Зададим по два исходных пробела и проверим, попали ли они в первые три рекомендации.','Сравним пять способов распределения одного и того же времени.'][choice]}</p>
 <div className="line"><small>{info[3]} синтетических профилей — {d.profile} — без ваших ответов</small><button className="primary" disabled={busy} onClick={run}><Play/>{busy?'Идёт расчёт…':job?.data?'Повторить эксперимент':'Запустить эксперимент'}</button></div>
 {busy&&<><progress max="100" value={job?.progress||0}/><small>{pct(job?.progress||0)} выполнено</small></>}
 {job?.error&&<p>{job.error}</p>}</Box>{job?.data&&job.data.kind==choice+1&&<Findings data={job.data}/>}</>
}
function Profile(){
 const [items,set]=state<any[]>(null),[error,warn]=state(''),[answers,show]=state<any[]>(null)
 const selected=hashPage()>=1000?hashPage()-1000:null
 const [wrong,filter]=state(false),[retry,reload]=state(0)
 effect(()=>{
  let active=true
  warn('');show(null);filter(false)
  Promise.all([api('history'),selected==null?null:api('history/'+selected)]).then(([history,details])=>{
   if(active){set(history);show(details)}
  }).catch(e=>{if(active)warn(e.message)})
  return()=>{active=false}
 },[selected,retry])
 const current=items?.find(x=>x.id===selected)
 const stamp=x=>new Date(x.date).toLocaleString('ru-RU',{dateStyle:'medium',timeStyle:'short'})
 function view(id){navigate(id==null?11:1000+id)}
 if(selected!=null&&!current)return <section className="archive"><button className="link" onClick={()=>view(null)}>Все попытки</button>{error?<p role="alert">{error} <button onClick={()=>reload(retry+1)}>Повторить</button></p>:<p role="status">Загружаем ответы…</p>}</section>
 async function results(profile){try{await api('select',{profile,start:false});await refresh(0)}catch(e){err(e)}}
 return <section className="archive">
 {selected==null?<><div className="line"><p>Все завершённые проверки в этом браузере</p><button className="soft" onClick={()=>navigate(16)}>Выбрать уровень</button></div>
 {d.history.length>1&&<details><summary>Динамика по профилю {d.profile}</summary><Trend h={210}/></details>}
 {items?.map(x=><button key={x.id} className="record" onClick={()=>view(x.id)}>
 <span><b>{x.profile}</b><small>{stamp(x)}</small></span>
 <span>{x.mode==='learning'?'После урока — '+x.comparison.skill:x.mode==='full'?'Проверка навыка':'Проверка профиля'}<small>Верно {x.correct} из {x.count}</small></span>
 <span><b>{pct(x.K)}</b><small>Соответствие цели</small></span><ChevronRight/></button>)}
 {items?.length===0&&<Empty/>}</>:<>
 <button className="link" onClick={()=>view(null)}>Все попытки</button>
 <div className="line"><h2>{current.profile}</h2><span>{stamp(current)}</span></div>
 {current.comparison&&<Comparison result={current.comparison}/>}<p>Верных ответов {current.correct} из {current.count}. Соответствие профилю на момент проверки — {pct(current.K)}.</p>
 <div className="line"><Tabs items={['Все задания','Только ошибки']} value={Number(wrong)} set={i=>filter(!!i)}/>
 <button className="soft" onClick={()=>results(current.profile)}>Последний результат по профилю</button></div>
 {answers&&wrong&&current.correct===current.count&&<p>Все задания выполнены верно.</p>}
 {answers?.map((a,i)=>wrong&&a.correct?null:<details key={i}><summary>{i+1}. {a.skill}. {a.practice?'Практика':'Теория'} <span style={{color:a.correct?'var(--green)':'var(--red)'}}>{a.correct?'Верно':'Ошибка'}</span></summary>
 <small>Самооценка по теме — {fmt(a.selfScore)} из 5</small>
 <h3 className="task">{a.title}</h3>
 {a.options.map((o,j)=><div className="reviewChoice" key={j}><code>{o}</code>{a.choice.includes(j)&&<b>Ваш ответ{a.choice.length>1?' № '+(a.choice.indexOf(j)+1):''}</b>}</div>)}
 {!a.correct&&<p>Правильный ответ</p>}{!a.correct&&a.answer.map(j=><code className="solution" key={j}>{a.options[j]}</code>)}<p>{a.why}</p></details>)}</>}
 {error?<p role="alert">{error} <button onClick={()=>reload(retry+1)}>Повторить</button></p>:!(selected==null?items:answers)&&<p role="status">Загружаем историю…</p>}
 </section>
}


function Report(){
 return <><Box title={'SkillMatrix — '+d.profile}><p>{'Результаты проверки'} — {d.history.at(-1)?.date} {d.preliminary?' — Предварительно':''}</p>
 <button className="primary" onClick={()=>window.print()}><Download/>Печать / Сохранить PDF</button><p className="noPrint">В окне печати выберите «Сохранить как PDF».</p></Box>
 <Metrics/>{d.coverage==100&&<Box><Radar/></Box>}<Box title="Матрица компетенций"><SkillTable/></Box><Box title="Самооценка"><SkillTable self/></Box><PaperGraph/>
 <Box title="Что проверить">{ordered.filter(r=>r.D>0).slice(0,3).map(r=><p key={r.id}>{r.name} — {dependencies(r)}</p>)}</Box>
 <Plan print/></>
}
function Diagram(){
 const measured=rows.filter(r=>r.C!=null)
 const gap=measured.filter(r=>r.D>0).sort((a,b)=>b.D-a.D)[0]
 return <div className="diagramLayout">
  <Box title="Профиль навыков" extra={<small>{d.profile}</small>}>
   {measured.length>=3?<Radar data={measured} h={innerWidth<660?365:480}/>:<p>Для диаграммы нужны результаты хотя бы по трём навыкам. Сейчас проверено {measured.length}.</p>}
   {measured.length<rows.length&&<><p>Непроверенные навыки не показаны.</p><Next/></>}
  </Box>
  <div><Box title="Как читать диаграмму">
    <p>Каждый луч — один навык. Чем дальше точка от центра, тем выше оценка по шкале от 0 до 5.</p>
    <div className="keyline"><i/>Ваш результат</div><div className="keyline"><i/>Цель для {d.profile}</div>
    <p>Если пунктир проходит дальше от центра, этот навык стоит подтянуть.</p>
    <button className="link" onClick={()=>navigate(2)}>Посмотреть баллы </button>
  </Box>
  {gap&&<Box title="Самый большой разрыв"><h2 className="accent">{gap.name}</h2><p>Ваш результат — {fmt(gap.C)} из 5. Для выбранной цели нужно {fmt(gap.R)}.</p><button className="soft" onClick={()=>detail(gap)}>Разобрать навык </button></Box>}
  </div></div>
}
function Help(){
 const topics=[
  [0,'Главная','Посмотрите, насколько вы близки к цели, что уже получается и какие темы требуют внимания.'],
  [1,'Диагностика','Выберите направление и уровень. Оцените себя, ответьте на вопросы и выполните задания. Ответы сохраняются автоматически.'],
  [2,'Матрица компетенций','Сравните баллы с целью. Нажмите на название навыка, чтобы посмотреть разбор или пройти дополнительную проверку.'],
  [17,'Обучение','После диагностики откройте рекомендованный урок. Изучите разбор, потренируйтесь и пройдите контрольную проверку. Сравнение баллов останется в истории.'],
  [7,'План развития','Введите общее количество часов. Сохраните предложенный план и отмечайте выполненные занятия.'],
  [9,'Эксперименты','Выберите вопрос и нажмите «Запустить эксперимент». Графики и выводы строятся на искусственных профилях.'],
  [11,'История проверок','Откройте попытку, чтобы посмотреть свои ответы и разобрать ошибки. Для смены уровня нажмите «Выбрать уровень».']
 ] as const
 return <>
 <Box className="guideStart"><div><h3>{d.question?'Продолжите диагностику':d.K==null?'Начните с диагностики':'Где найти диаграмму?'}</h3>
 <p>{d.question?'Ответы сохранены. Вы вернётесь к следующему заданию.':d.K==null?'После проверки появятся матрица навыков, план занятий и отчёт PDF.':'Откройте «Матрица компетенций» → «Диаграмма». Здесь можно сравнить свой результат с целью.'}</p></div>
 {d.question||d.K==null?<Next/>:<button className="primary" onClick={()=>navigate(14)}>Открыть диаграмму </button>}</Box>
 <div className="guideLinks">{topics.map(([id,title,copy])=>{const Icon=icons[id]||UserRound
 return <button key={id} onClick={()=>navigate(id)}><span className="num"><Icon/></span><span><b>{title}</b><small>{copy}</small></span><ChevronRight/></button>})}</div>
 <Box title="Частые вопросы">
 <details><summary>Что означает процент на главной?</summary><p>Это соответствие проверенных навыков выбранной цели. Например, 80% означает, что в среднем выполнено четыре пятых требований с учётом важности навыков. Непроверенные темы не получают нулевой балл.</p></details>
 <details><summary>Чем самооценка отличается от результата?</summary><p>Самооценку вы ставите сами. Результат складывается из ответов на теоретические вопросы и практические задания. Сравнить их можно в матрице на вкладке «Самооценка».</p>{d.K!=null&&<button className="link" onClick={()=>navigate(3)}>Сравнить оценки </button>}</details>
 <details><summary>Как узнать, с какой темы начать?</summary><p>В матрице откройте «Связи навыков» и нажмите «Найти причины пробелов». Например, сложности с React могут быть связаны с JavaScript. Проверьте этот навык, чтобы уточнить причину.</p>{d.K!=null&&<button className="link" onClick={()=>navigate(4)}>Открыть связи </button>}</details>
 <details><summary>Почему после занятия баллы не изменились?</summary><p>Галочка отмечает выполнение занятия. Прогноз показывает возможный результат. Чтобы обновить оценки, пройдите проверку повторно.</p></details>
 <details><summary>Как скачать PDF?</summary><p>После диагностики нажмите «Отчёт PDF» вверху, затем «Печать / Сохранить PDF». В окне печати выберите «Сохранить как PDF».</p>{d.K!=null&&<button className="link" onClick={()=>navigate(13)}>Открыть отчёт </button>}</details>
 </Box></>
}
const routes={17:Courses,0:Dashboard,1:Diagnosis,2:Matrix,7:Plan,9:Lab,11:Profile,13:Report,3:Matrix,4:Matrix,14:Matrix,15:Help,16:Landing}
function hashPage(){
 const n=location.hash.match(/^#view(\d+)$/)
 if(!n)return -1
 const id=+n[1];if((id>=100&&id<124)||(id>=1000&&Number.isSafeInteger(id)))return id
 return id in routes?id:({3:2,4:2,5:2,6:7,8:11,10:9,12:11}[id]??0)
}
function App(){
 const [page,P]=state(hashPage),[data,set]=state<any>(null),[theme,toggle]=state(localStorage.getItem('matrix-theme')!=='dark'),[toast,msg]=state(''),[chosen,choose]=state(null),[menu,open]=state(false),[ready,readySet]=state(false)
 light=theme||page==13
 document.documentElement.className=light?'light':''
 palette=['--v','--green','--plot','--gold','--red','--sub'].map(k=>getComputedStyle(document.documentElement).getPropertyValue(k).trim())
 function show(i){P(i);open(false);choose(null);window.scrollTo(0,0)}
 navigate=i=>{show(i);if(location.hash!='#view'+i)history.pushState(null,'',location.pathname+(i<0?'':'#view'+i))}
 refresh=async(to?)=>{set(await api('state'));if(to!=null)navigate(to)}
 notice=msg;detail=choose
 d=data;rows=d?.rows||[];ordered=rows.slice().sort((a,b)=>b.priority-a.priority)
 effect(()=>{
 refresh().catch(()=>{}).finally(()=>readySet(true))
 const handler=e=>{if(e.key=='Escape'){choose(null);open(false)}}
 const back=()=>show(hashPage())
 window.addEventListener('keydown',handler);window.addEventListener('popstate',back)
 return()=>{window.removeEventListener('keydown',handler);window.removeEventListener('popstate',back)}},[])
 effect(()=>{let t=setTimeout(()=>msg(''),4400);return()=>clearTimeout(t)},[toast])
 let themeButton=<button aria-label="Сменить тему" title="Сменить тему" onClick={()=>{localStorage.setItem('matrix-theme',theme?'dark':'light');toggle(!theme)}}>{theme?<Moon/>:<Sun/>}</button>
 const Page=page>=1000?Profile:page>=100?Lesson:routes[page],section=page>=1000?11:page>=100?17:matrixViews.includes(page)?2:page
 if(!ready)return <div className="loading">SkillMatrix</div>
 return <>{toast&&<div role="alert">{toast}</div>}{page<0||page===16||!d?<Landing setup={page===16} theme={themeButton}/>:<div className="shell">
 <header className="mast">
 <button className="mobile" aria-label="Меню" aria-expanded={menu} onClick={()=>open(!menu)}>{menu?<X/>:<Menu/>}</button>
 <Logo/>
 <nav className={menu?'open':''}>{menuItems.filter(i=>d.K!=null||[1,17,9].includes(i)).map(i=><button key={i} onClick={()=>navigate(i===1&&d.K==null&&!d.question?16:i)} aria-current={section==i?'page':undefined}>{names[i]}</button>)}</nav>
 <div className="actions">
 <button aria-label="Помощь" title="Помощь" aria-current={page==15?'page':undefined} onClick={()=>navigate(15)}><CircleHelp/><span>Помощь</span></button>
 {page!=13&&themeButton}
 {d.K!=null&&page!=13&&<button aria-label="Отчёт PDF" title="Отчёт PDF" onClick={()=>navigate(13)}><Download/><span>Отчёт PDF</span></button>}
 <button title="История проверок" aria-label="История проверок" aria-current={page==11?'page':undefined} onClick={()=>navigate(11)}><History/></button>
 </div></header>
 {menu&&<div className="backdrop" onClick={()=>open(false)}/>}
 <main><div className={'page view'+page} key={page}>
 {(page!=0||d.K==null)&&<div className="line heading"><h1>{names[section]}</h1>{page==13&&<button onClick={()=>navigate(0)}>На главную </button>}{page!==13&&<button className="link" onClick={()=>navigate(16)}>{d.profile} <SlidersHorizontal/></button>}</div>}
 {d.K==null&&[2,7,13].includes(section)?<Empty/>:<Page/>}</div></main>
 {chosen&&<Detail r={chosen} close={()=>choose(null)}/>}</div>}</>
}
createRoot(document.getElementById('root')).render(<App/>)




