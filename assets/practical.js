(() => {
  'use strict'
  const panel = document.querySelector('[data-practical]')
  if (!panel) return
  const one = query => panel.querySelector(query)
  const all = query => Array.from(panel.querySelectorAll(query))
  const kind = panel.dataset.practical
  const rows = all('[data-pp-row]')
  const choices = all('[data-pp-choice]')
  const output = one('[data-pp-result]')
  const empty = one('[data-pp-empty]')
  const text = element => element.textContent.trim().replace(/\s+/g, ' ')
  const hm = minutes => {
    const h = Math.floor(minutes/60)
    const m = minutes%60
    if (!h) return m + ' min'
    return h + ' h' + (m ? ' ' + m + ' min' : '')
  }
  const amount = el => Number(el.dataset.amount)
  const rowOf = input => input.closest('[data-pp-row]')
  const matches = () => rows.filter(row => !row.hidden)
  const set = message => { if (output) output.textContent = message }

  function refresh() {
    const minutes = Number(one('[data-pp-min]')?.value || 0)
    const marked = choices.filter(input => input.checked).map(rowOf)
    if (kind === 'week') {
      const total = marked.reduce((sum, item) => sum + amount(item)*60, 0)
      set(marked.length ? 'Izvēlētas darba dienas: ' + marked.length + '. Projektam paliek ' + hm(total - marked.length*minutes) + '.' : 'Izvēlies darba dienas sarakstā.')
    } else if (kind === 'work' || kind === 'course') {
      const current = marked[0]
      if (!current) return
      const amountMin = amount(current)*minutes
      const label = text(current.querySelector('.fieldbook-row-label'))
      if (kind === 'work') {
        set(label + '. Sapulču skaits: ' + amount(current) + '. Kopā ' + hm(amountMin) + '. Citiem darbiem paliek ' + hm(Number(output.dataset.total)*60 - amountMin) + '.')
      } else {
        set(label + '. Nodarbību skaits: ' + amount(current) + '. Kopējais ilgums: ' + hm(amountMin) + '.')
      }
    } else if (kind === 'light') {
      const clock = one('[data-pp-from]').value
      const [hour, minute] = clock.split(':').map(Number)
      const start = hour*60 + minute
      let count = 0
      for (const row of rows) {
        const before = Number(row.dataset.start)-start
        const left = amount(row)-start-minutes
        const ok = Boolean(clock) && before <= 0 && left >= 0
        if (ok) count++
        row.classList.toggle('fieldbook-hit', ok)
        row.querySelector('[data-light-result]').textContent = !clock ? '' :
          before > 0 ? 'Jāiziet ' + hm(before) + ' vēlāk vai pēc saullēkta' :
            start >= amount(row) ? 'Iziešana saulrietā vai vēlāk' :
              left < 0 ? 'Pēc saulrieta vēl jāiet ' + hm(-left) :
                left > 0 ? 'Pēc pastaigas vēl ' + hm(left) + ' gaismas' : 'Atgriešanās tieši saulrietā'
      }
      set(clock ? 'Pastaigai no plkst. ' + clock + ' pilnībā pietiek gaismas ' + count + ' no ' + rows.length + ' parauga dienām.' : 'Ievadi iziešanas laiku.')
    } else if (kind === 'view') {
      for (const row of rows) row.hidden = amount(row) < minutes
      set(minutes ? 'Izvēlētajam ilgumam derīgo vakaru skaits sarakstā: ' + matches().length + '.' : 'Vakari ar atbilstošu novērojumu laiku: ' + rows.filter(row => amount(row) > 0).length + '.')
    } else if (kind === 'breaks') {
      const budget = Number(one('[data-pp-budget]').value)
      for (const row of rows) row.hidden = amount(row) > budget
      set('Atbilstošo variantu skaits šajā sarakstā: ' + matches().length + '.')
    } else if (output) {
      output.hidden = true
    }
    if (empty) empty.hidden = matches().length > 0
    if (rows.length) {
      one('[data-pp-save]').disabled = !matches().length || (choices.length > 0 && marked.length === 0) ||
        (kind === 'light' && !one('[data-pp-from]').value)
    }
  }

  function download() {
    const lines = [document.title, location.origin + location.pathname, '', text(one('.fieldbook-topic')), text(one('h2')), text(one('p'))]
    all('select').forEach(control => lines.push(control.labels[0].textContent.trim() + ': ' + control.selectedOptions[0].textContent))
    if (output?.textContent) lines.push(output.textContent)
    for (const item of matches()) {
      const box = item.querySelector('[data-pp-choice]')
      if (box && !box.checked) continue
      if (kind === 'week' && !box) continue
      lines.push(Array.from(item.querySelectorAll('.fieldbook-row > span, .fieldbook-row > strong'), text).join(' · '))
    }
    all('[data-pp-task]').forEach(task => lines.push((task.checked ? '[x] ' : '[ ] ') + text(task.closest('label'))))
    const note = one('[data-pp-note]')?.value.trim()
    if (note) lines.push('', 'Mana piezīme', note)
    const help = one('.fieldbook-help')
    if (help) lines.push('', text(help))
    const href = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\r\n') + '\r\n'], {type:'text/plain;charset=utf-8'}))
    const file = document.createElement('a')
    file.href = href
    file.download = 'Kalendars365-' + (location.pathname.split('/').filter(Boolean).join('-') || 'mans-plans') + '.txt'
    panel.append(file)
    file.click()
    file.remove()
    setTimeout(() => URL.revokeObjectURL(href), 30000)
  }
  for (const target of all('input:not([data-pp-task]), select')) {
    target.addEventListener('change', refresh)
    target.addEventListener('input', refresh)
  }
  one('[data-pp-save]')?.addEventListener('click', download)
  refresh()
  all('[data-pp-enhance]').forEach(el => { el.hidden = false })
})()
