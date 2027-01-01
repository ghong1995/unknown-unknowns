const $ = id => document.getElementById(id)
const key = 'systemDesign-v1'
const cards = modules.flatMap(([title, brief, rows], group) =>
  rows.map(([term, question, a, b, right, why, recall]) =>
    ({title, brief, group, term, question, choices:[a,b], right, why, recall})))
const state = {items:{}, docs:[], inbox:'', current:''}
const warn = () => $('status').textContent = '無法儲存進度，離開前請匯出筆記。'
try { Object.assign(state, JSON.parse(localStorage.getItem(key))) } catch { warn() }
const save = () => {
  try { localStorage.setItem(key, JSON.stringify(state)) } catch { warn() }
}
const record = card => state.items[card.term] ??= {score:0, note:''}
const correct = card => record(card).answer === card.right
const missed = card => record(card).answer != null && !correct(card)
const levels = ['沒聽過','聽過','能解釋']
let index = Math.max(0, cards.findIndex(c => c.term === state.current))
function updateProgress() {
  const count = cards.filter(correct).length
  $('stats').textContent = '答對 '+count+' / '+cards.length+' · 能解釋 '+cards.filter(c=>record(c).score===2).length
  $('bar').max = cards.length
  $('bar').value = count
  $('review').disabled = !cards.some(missed)
  $('review').textContent = '複習錯題 ('+cards.filter(missed).length+')'
  $('topic').replaceChildren(...cards.map((c,i) => new Option(
    (i+1)+' · '+c.title+' / '+c.term+(correct(c)?' ✓':missed(c)?' ↻':''),i)))
  $('topic').value = index
}
function go(i) {
  index = i
  state.current = cards[i].term
  save()
  render()
  window.scrollTo(0,0)
}
function cycle(test) {
  for(let step=1; step<=cards.length; step++){
    const i=(index+step)%cards.length
    if(test(cards[i])) return go(i)
  }
}
$('review').onclick = () => cycle(missed)
$('topic').onchange = e => go(Number(e.target.value))
for(const field of ['inbox','audit']){
  $(field).value = state[field] || ''
  $(field).oninput = e => {state[field]=e.target.value; save()}
}
function render() {
  const c = cards[index], item = record(c)
  $('lesson').innerHTML = `
    <div class="tag">第 ${c.group+1} 階段 ／ ${c.title}</div>
    <h1>${c.term}</h1>
    <section><strong>${c.question}</strong>
    ${c.choices.map(x=>'<button class="answer">'+x+'</button>').join('')}
    <p id="feedback" role="status"></p></section>
    <div id="reflection">
      <label for="note">試著用自己的話解釋</label>
      <div>${c.recall}</div>
      <textarea id="note" rows="2" placeholder="我的答案與理由"></textarea>
    </div>
    <fieldset><legend>自評</legend>
    ${levels.map((x,i)=>'<button>'+i+' '+x+'</button>').join(' ')}
    </fieldset>
    <nav><button id="prev">← 上一題</button><button class="primary" id="next"></button></nav>`
  const answers = [...document.querySelectorAll('.answer')]
  const scores = [...document.querySelectorAll('fieldset button')]
  function refresh(){
    updateProgress()
    answers.forEach((b,i)=>b.setAttribute('aria-pressed',i===item.answer))
    scores.forEach((b,i)=>b.setAttribute('aria-pressed',i===item.score))
    $('feedback').textContent = item.answer==null ? '' : (correct(c)?'答對了。':'再試一次。')+c.why
    $('reflection').hidden = item.answer==null
    $('next').textContent = index<cards.length-1?'下一題 →':cards.every(correct)?'回到第一題':'繼續未答對的題目'
  }
  answers.forEach((b,i)=>b.onclick=()=>{item.answer=i; save(); refresh()})
  scores.forEach((b,i)=>b.onclick=()=>{item.score=i; save(); refresh()})
  $('note').value = item.note
  $('note').oninput = e => {item.note=e.target.value; save()}
  $('brief').textContent = c.brief
  $('doc').value = state.docs[c.group] || ''
  $('doc').oninput = e => {state.docs[c.group]=e.target.value; save()}
  $('prev').disabled = !index
  $('prev').onclick = () => go(index-1)
  $('next').onclick = () => index<cards.length-1 ? go(index+1) :
    cards.every(correct) ? go(0) : cycle(x=>!correct(x))
  refresh()
}
$('import').onchange = async e => {
  const file=e.target.files[0]
  if(!file) return
  try {
    const rows=(await file.text()).split(/\r?\n/)
    const found=new Set()
    for(const row of rows){
      const [,name,start,score]=row.split('|').map(x=>x.trim())
      const card=cards.find(c=>c.term===name)
      if(!card || !/^[012]$/.test(start) || !/^[012]$/.test(score)) continue
      const item=record(card)
      item.score=Math.max(item.score, Number(score))
      found.add(name)
    }
    $('result').textContent='符合 '+found.size+' / '+cards.length+' 個詞。'
    if(found.size){ save(); render() }
  } catch { $('result').textContent='讀取失敗，請確認檔案。' }
  e.target.value=''
}
$('export').onclick = () => {
  const lines = ['# System Design 練習', '## 新遇到的詞', state.inbox,
    '## AI Code Review · 重複匯入', state.audit || '']
  modules.forEach(([title,brief],i)=>{
    lines.push('## '+title, brief, state.docs[i] || '')
    for(const c of cards.filter(x=>x.group===i)){
      const item=record(c)
      lines.push('### '+c.term+' · '+levels[item.score], c.question,
        '我的選擇：'+(c.choices[item.answer]??'未作答')+(correct(c)?' ✓':missed(c)?'（待複習）':''),
        c.recall, item.note)
    }
  })
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([lines.join('\n\n')],{type:'text/markdown;charset=utf-8'}))
  link.download='system-design.md'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
render()
