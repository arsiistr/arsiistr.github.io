const $ = q => document.querySelector(q)
const all = q => document.querySelectorAll(q)
const en = document.documentElement.lang === 'en'
const motion = matchMedia('(prefers-reduced-motion: reduce)')
let reduced = motion.matches
motion.addEventListener('change',()=> { reduced=motion.matches })

// No input values or visitor IDs are sent to the counter.
function countEvent(a) {
  if (!location.hostname.endsWith('.chatgpt.site') || navigator.doNotTrack === '1') return
  const p = location.pathname.replace(/index\.html$/,'').replace(/\.html$/,'')
  navigator.sendBeacon?.('/event?' + new URLSearchParams({a,p}), '')
}
countEvent('view')
all('a').forEach(a => a.addEventListener('click', () => {
  if (a.hash === '#contact') countEvent('contact')
  if (a.hasAttribute('download')) countEvent('cv')
  if (a.protocol === 'mailto:') countEvent('email')
  if (a.hostname === 't.me') countEvent('telegram')
}))

const header = $('.header'), menu = $('#menu'), toggle = $('#toggle')
function setMenu(open) {
  menu.classList.toggle('open',open)
  toggle.setAttribute('aria-expanded',String(open))
}
function headerState() { header.classList.toggle('scrolled',scrollY > 50) }
addEventListener('scroll', headerState, {passive:true})
headerState()
toggle.onclick = () => setMenu(!menu.classList.contains('open'))
document.addEventListener('click',e => { if (!toggle.contains(e.target)) setMenu(false) })
document.addEventListener('keydown',e => {
  if (e.key === 'Escape' && menu.classList.contains('open')) {setMenu(false); toggle.focus()}
})
matchMedia('(max-width:1000px)').addEventListener('change',()=>setMenu(false))
all('.lang-switch a').forEach(link => {
  link.addEventListener('click',() => {
    link.hash = location.hash
  })
})

// Match the original 6px point and the trailing ring. Stop drawing once the ring arrives.
const root = document.documentElement
const dot = $('.cursor-dot'), ring = $('.cursor-outline')
const mouseAllowed = matchMedia('(any-pointer:fine) and (forced-colors:none)')
let x=0, y=0, ox=0, oy=0, frame=0, active=false
function position(el,left,top) {
  el.style.transform = `translate3d(${left}px,${top}px,0) translate(-50%,-50%)`
}
function hidePointer() {
  if (!active && !frame) return
  active=false
  cancelAnimationFrame(frame)
  frame=0
  root.classList.remove('mouse')
  ring.classList.remove('grow')
}
function follow() {
  const lag = reduced ? 1 : .15
  ox += (x-ox)*lag
  oy += (y-oy)*lag
  const done = Math.abs(x-ox)+Math.abs(y-oy)<.1
  position(ring,done?x:ox,done?y:oy)
  frame=done ? 0 : requestAnimationFrame(follow)
}
function point(e) {
  if (e.pointerType !== 'mouse' || !mouseAllowed.matches ||
      e.target.closest('input,textarea,select,dialog,article video,summary,[contenteditable]') ||
      e.clientX >= root.clientWidth || $('dialog[open]')) return hidePointer()
  x=e.clientX
  y=e.clientY
  if (!active) {
    active=true
    ox=x
    oy=y
    root.classList.add('mouse')
  }
  position(dot,x,y)
  ring.classList.toggle('grow',Boolean(e.target.closest('a,button')))
  if (!frame) follow()
}
document.addEventListener('pointermove',point,{passive:true})
document.addEventListener('pointerover',point,{passive:true})
document.addEventListener('pointerdown',e=>{ if(e.pointerType!=='mouse')hidePointer() })
root.addEventListener('pointerleave',hidePointer)
document.addEventListener('keydown',e=>{ if(e.key==='Tab') hidePointer() })
document.addEventListener('visibilitychange',hidePointer)
addEventListener('blur',hidePointer)
addEventListener('pagehide',hidePointer)
mouseAllowed.addEventListener('change',hidePointer)

const cover = $('#cover'),dialog=$('dialog'),film=$('dialog video'),pause=$('.hero .pause')
if (cover) {
  let stopped = Boolean(reduced || navigator.connection?.saveData), visible = true
  function update() {
    pause.classList.toggle('paused',cover.paused)
    pause.setAttribute('aria-label',cover.paused?(en?'Play background':'Включить фон'):(en?'Pause background':'Остановить фон'))
  }
  function run() {
    if (visible && !stopped && !dialog.open && !document.hidden) cover.play().catch(update)
    else cover.pause()
  }
  motion.addEventListener('change',()=>{stopped=reduced||Boolean(navigator.connection?.saveData);run()})
  pause.hidden=false
  cover.onplay=cover.onpause=update
  update()
  run()
  pause.onclick=()=>{stopped=!cover.paused;run()}
  document.addEventListener('visibilitychange',run)
  if ('IntersectionObserver' in window) {
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;run()})
    observer.observe(cover)
  }
  all('.watch').forEach(a=>a.addEventListener('click',e=>{
    if (e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!dialog.showModal)return
    e.preventDefault()
    hidePointer()
    dialog.showModal()
    cover.pause()
    film.play().catch(()=>{})
    countEvent('reel')
  }))
  if (!('commandForElement' in HTMLButtonElement.prototype)) $('.close').onclick=()=>dialog.close()
  if (!('closedBy' in HTMLDialogElement.prototype)) dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
  dialog.onclose=()=>{film.pause();run()}
  addEventListener('pagehide',()=>{if(dialog.open)dialog.close()})
}
const player=$('#film')
if(player) {
  const choices=Array.from(all('.clip-choice'))
  const recorded=new Set()
  player.addEventListener('play',()=>{
    if(!recorded.has(player.src)){recorded.add(player.src);countEvent('play')}
  })
  addEventListener('pagehide',()=>player.pause())
  function revealPlayer(){
    const box=player.getBoundingClientRect()
    if(box.top<header.offsetHeight || box.bottom>window.innerHeight)
      player.scrollIntoView({block:'start',behavior:reduced?'instant':'smooth'})
  }
  function selectMedia(choice) {
    if(!choice || choice.getAttribute('aria-current')==='true')return
    player.pause()
    for(const other of choices)other.removeAttribute('aria-current')
    choice.setAttribute('aria-current','true')
    player.classList.toggle('portrait',choice.dataset.vertical==='true')
    player.setAttribute('aria-label',choice.dataset.label)
    player.poster=choice.querySelector('img').src
    player.src=choice.href
    player.load()
  }
  let pending=null
  function cancelSeek(){
    if(!pending)return
    for(const k of ['loadedmetadata','progress','canplay','playing','timeupdate','error'])player.removeEventListener(k,pending)
    pending=null
  }
  for(const button of all('.moment')) {
    button.hidden=false
    button.addEventListener('click',()=>{
      cancelSeek()
      selectMedia(choices[0])
      const seconds=Number(button.dataset.time)
      let firstAttempt=true
      pending=e=>{
        if(e?.type==='error')return cancelSeek()
        if(player.readyState<1)return
        const ranges=player.seekable
        const target=Math.min(seconds,player.duration)
        if(!firstAttempt && player.currentTime>=target-.08)return cancelSeek()
        for(let i=0;i<ranges.length;i++) {
          if(ranges.start(i)<=target && ranges.end(i)>=target) {
            player.currentTime=target
            return cancelSeek()
          }
        }
        if(firstAttempt){firstAttempt=false;player.currentTime=target}
      }
      for(const k of ['loadedmetadata','progress','canplay','playing','timeupdate','error'])player.addEventListener(k,pending)
      pending()
      player.play().catch(()=>{})
      player.focus({preventScroll:true})
      revealPlayer()
    })
  }
  for(const choice of choices) choice.addEventListener('click',e=>{
    if(e.ctrlKey||e.shiftKey||e.metaKey||e.altKey||e.button!==0)return
    e.preventDefault()
    cancelSeek()
    selectMedia(choice)
    player.play().catch(()=>{})
    revealPlayer()
  })
}
for (const slider of all('.story input[type="range"]')) {
  const panel=slider.closest('figure')
  const refresh=()=>{
    const val=Number(slider.value)
    if(slider.closest('.wipe')) {
      panel.style.setProperty('--divide',val+'%')
      slider.setAttribute('aria-valuetext',slider.dataset.left+' '+val+'%, '+slider.dataset.right+' '+(100-val)+'%')
    } else {
      panel.style.setProperty('--margin',(3-val)*100/6+'%')
      slider.setAttribute('aria-valuetext',Math.round(val*100/3)+(en?'% of the screen':'% ширины экрана'))
    }
  }
  slider.oninput=refresh
  refresh()
}

// Static numbers stay readable with JavaScript off or reduced motion enabled.
const stats=$('.stats')
if (stats && !reduced && 'IntersectionObserver' in window) {
  const observer=new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting||reduced)return
    observer.disconnect()
    const nums=Array.from(all('.stat-num'))
    const start=performance.now()
    const step=time=>{
      const progress=reduced?1:Math.min(1,Math.max(0,(time-start)/950))
      nums.forEach(n=>n.textContent=Math.round(+n.dataset.count*(1-Math.pow(1-progress,3))))
      if(progress<1)requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  },{threshold:.12})
  observer.observe(stats)
}

all('[data-filter]').forEach(btn=>btn.onclick=()=>{
  function filter(){
    const tag=btn.dataset.filter
    all('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)))
    const grid=$('.work-grid')
    grid.classList.toggle('filtered',Boolean(tag))
    const cards=Array.from(grid.querySelectorAll('.work-card'))
    const visible=cards.filter(a=>!tag||a.dataset.tags.split(' ').includes(tag))
    cards.forEach(a=>{
      a.hidden=!visible.includes(a)
      a.classList.toggle('single',a===visible[0]&&visible.length%2===1)
      if(a.hidden){a.querySelector('video').pause();a.classList.remove('playing')}
    })
  }
  if(document.startViewTransition&&!reduced&&!matchMedia('(max-width:1000px)').matches)document.startViewTransition(filter)
  else filter()
})
if(!navigator.connection?.saveData && matchMedia('(any-hover:hover)').matches) all('.work-card').forEach(a=>{
  const v=a.querySelector('video')
  v.onplaying=()=>{if(!v.paused)a.classList.add('playing')}
  function start(){if(!reduced)v.play().catch(()=>{})}
  function stop(){v.pause();a.classList.remove('playing')}
  motion.addEventListener('change',()=>{if(reduced)stop()})
  a.onpointerenter=e=>{if(e.pointerType==='mouse')start()}
  a.onfocus=()=>{if(a.matches(':focus-visible'))start()}
  a.onpointerleave=a.onblur=stop
  addEventListener('pagehide',stop)
})
function cleanText(value,max) {
  return Array.from(value.normalize('NFC').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim()).slice(0,max).join('')
}
const form=$('form')
if(form)form.onsubmit=e=>{
  e.preventDefault()
  const name=cleanText($('#who').value,60),task=cleanText($('textarea').value,650)
  if(!name||!task){(!name?$('#who'):$('textarea')).focus();return}
  const text=(en?'Hello! I’m ':'Привет! Меня зовут ')+name+'.\n'+task+'\n'+(en?'Budget: ':'Бюджет: ')+$('select').value
  countEvent('brief')
  const dest=new URL(form.action)
  dest.searchParams.set('text',text)
  window.open(dest.href,'_blank','noopener,noreferrer')
}

// Each block enters once. Hidden tabs, anchors, keyboard focus and restored pages
// always get visible content, even if this observer never runs.
function initReveals() {
  if (!('IntersectionObserver' in window) || reduced) return
  const selector = [
    '.stat', '.section-head', '.work-filters', '.work-card',
    '.about-media', '.about .section-title', '.about-p', '.about-actions',
    '.process-step', '.services', '.skills h2', '.marquee-wrap',
    '.contact-title', '.contact-direct', '.contact-form', '.footer-bottom',
    '.case-facts > div', '.case-next-label', '.story h2', '.story > p', '.strip figure', '.story > figure', '.moment'
  ].join(',')
  const seen = new WeakSet()
  const finish = el => {
    el.classList.remove('enter-view')
    el.style.removeProperty('--enter-delay')
  }
  const compact = matchMedia('(max-width:1000px)')
  const io = new IntersectionObserver(entries=>{
    const groups = new Map()
    for (const {target:el, isIntersecting, boundingClientRect:box} of entries) {
      if (!isIntersecting || seen.has(el)) continue
      seen.add(el)
      io.unobserve(el)
      if (reduced || document.hidden || box.top < 70 || el.matches(':focus-within')) continue
      const group = el.parentElement
      const order = groups.get(group) || 0
      groups.set(group, order+1)
      el.style.setProperty('--enter-delay',Math.min(order * (compact.matches ? 38 : 65),compact.matches ? 114 : 195)+'ms')
      el.classList.add('enter-view')
    }
  },{rootMargin:'0px',threshold:0})
  all(selector).forEach(el=>{
    if (el.getBoundingClientRect().top >= window.innerHeight - 1 || el.hidden) io.observe(el)
  })
  document.addEventListener('animationend',e=>{if(['block-in','controls-in'].includes(e.animationName))finish(e.target)})
  document.addEventListener('animationcancel',e=>{if(['block-in','controls-in'].includes(e.animationName))finish(e.target)})
  document.addEventListener('focusin',e=>{
    const block=e.target.closest(selector)
    if (block && e.target.matches(':focus-visible')) {seen.add(block);io.unobserve(block);finish(block)}
  })
  function endAll(){ all('.enter-view').forEach(finish) }
  motion.addEventListener('change',()=>{ if (reduced) {io.disconnect();endAll()} })
  addEventListener('pagehide',endAll)
}
initReveals()

const ticker=$('.ticker-pause')
if(ticker) {
  let paused=false
  const updateTicker=()=>{
    ticker.hidden=reduced
    ticker.classList.toggle('paused',paused)
    ticker.setAttribute('aria-label',paused?
      (en?'Resume scrolling tools':'Запустить бегущую строку'):
      (en?'Pause scrolling tools':'Приостановить бегущую строку'))
  }
  const track=$('.marquee-track')
  if ('IntersectionObserver' in window) {
    const observeTrack=new IntersectionObserver(([entry])=>track.classList.toggle('offscreen',!entry.isIntersecting))
    observeTrack.observe($('.marquee-wrap'))
  }
  ticker.onclick=()=>{paused=!paused;updateTicker()}
  motion.addEventListener('change',updateTicker)
  updateTicker()
}
