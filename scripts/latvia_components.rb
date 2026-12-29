# frozen_string_literal: true

def verified_source_link(id)
  source = LATVIA_VERIFIED.fetch('sources', []).find { |item| item['id'] == id }
  return '' unless source && source['url'].to_s.start_with?('https://')
  %(<a href="#{h(source['url'])}" target="_blank" rel="noopener noreferrer">#{h(source['title'])}</a>)
end

def verified_sources_panel(ids, note = '')
  links = ids.uniq.map { |id| verified_source_link(id) }.reject(&:empty?)
  return '' if links.empty? && note.empty?
  %(<aside class="source-panel"><strong>Avoti un datu tvērums</strong>#{note.empty? ? '' : "<p>#{h(note)}</p>"}<ul>#{links.map { |link| "<li>#{link}</li>" }.join}</ul></aside>)
end

def breadcrumb_markup(path, current_title)
  '{% include breadcrumbs.html %}'
end

def memorial_month_markup(month)
  records = HOLIDAYS.select do |item|
    date = Date.parse(item['date'])
    date.month == month && date.year.between?(2027, 2030) && item['dayOff'] == false
  end.sort_by { |item| item['date'] }
  if records.empty?
    return '<section class="content-card"><p>Avotā nav šim periodam atzīmētu ierakstu.</p></section>'
  end
  rows = records.map do |item|
    date = Date.parse(item['date'])
    day = %w[Svētdiena Pirmdiena Otrdiena Trešdiena Ceturtdiena Piektdiena Sestdiena][date.wday]
    type = { 'commemoration' => 'Atceres diena', 'observance' => 'Atzīmējama diena', 'holiday' => 'Svētku diena' }.fetch(item['type'], item['type'])
    %(<tr><td><time datetime="#{date.iso8601}">#{date.strftime('%d.%m.%Y.')}</time></td><td>#{day}</td><td>#{h(item['title'] || item['name'])}</td><td>#{type}</td></tr>)
  end.join
  %(<section class="content-card"><p>Datumi uzskaitīti tikai pēc publicētajiem ierakstiem par 2027.–2030. gadu. Šajā lapā atceres un atzīmējamās dienas netiek pasniegtas kā brīvdienas.</p><div class="table-scroll" tabindex="0" role="region" aria-label="Atceres un atzīmējamās dienas"><table class="data-table"><thead><tr><th>Datums</th><th>Diena</th><th>Notikums</th><th>Kategorija</th></tr></thead><tbody>#{rows}</tbody></table></div></section>)
end

def day_of_year_markup
  today = [Date.today, Date.new(2027,1,1)].max.iso8601
  %(<section class="tool-panel extra-tool" data-day-of-year><h2>Nosaki datuma vietu gadā</h2><form class="extra-tool-form"><label>Datums pēc Latvijas laika<input type="date" name="date" data-riga-today value="#{today}" required></label><button class="primary">Aprēķināt</button></form><div class="extra-result" aria-live="polite"></div><p class="print-hint">Dienas kārtas numurs tiek skaitīts no 1. janvāra. Atlikušajā dienu skaitā izvēlēto datumu neieskaita.</p></section>)
end

def leap_year_markup
  %(<section class="tool-panel extra-tool" data-leap-year><h2>Pārbaudi jebkuru Gregora kalendāra gadu</h2><form class="extra-tool-form"><label>Gads<input type="number" name="year" min="1" max="9999" value="#{[Date.today.year, 2027].max}" required></label><button class="primary">Pārbaudīt gadu</button></form><div class="extra-result" aria-live="polite"></div><p class="print-hint">Gads dalās ar 4, izņemot gadsimta gadus, kas dalās ar 100; gadsimta gads ir garais tikai tad, ja tas dalās arī ar 400.</p></section>)
end

def payment_reminder_markup(kind)
  title = kind == 'pension' ? 'Pensijas atgādinājums' : 'Pabalsta atgādinājums'
  %(<section class="tool-panel extra-tool" data-payment-reminder="#{kind}"><h2>Izveido savu privāto atgādinājumu</h2><p>Norādi datumu no sava VSAA lēmuma vai cita personīga paziņojuma. Kalendārs nepiedāvā visiem saņēmējiem kopīgu izmaksas dienu.</p><form class="extra-tool-form"><label>Atgādinājuma nosaukums<input name="title" maxlength="90" value="#{h(title)}" required></label><label>Personīgais datums<input type="date" name="date" required></label><button class="primary">Saglabāt šajā pārlūkā</button></form><div class="extra-result" aria-live="polite"></div><div class="payment-reminder-list"></div><button type="button" data-reminder-export>Lejupielādēt atgādinājumus (.ics)</button><p class="print-hint">Datumu un nosaukumu saglabā tavā pārlūkā. Tie netiek nosūtīti Kalendārs365 vai VSAA. Sākotnējā izmaksas diena un vēlākā regulārā diena var atšķirties; pārlasi individuālo lēmumu.</p></section>)
end

def clock_change_markup
  rows = LATVIA_VERIFIED.fetch('clockChange').fetch('rows').select { |row| row['year'] >= 2027 }
  options = rows.map { |row| %(<option value="#{row['year']}"#{row['year'] == [Date.today.year, 2027].max ? ' selected' : ''}>#{row['year']}</option>) }.join
  embedded_rows = rows.map do |row|
    status = 'Eiropas Komisijas vasaras laika grafiks'
    %(<span hidden data-dst-row data-year="#{row['year']}" data-start-date="#{row['startDate']}" data-start-before="#{row['startBefore']}" data-start-after="#{row['startAfter']}" data-end-date="#{row['endDate']}" data-end-before="#{row['endBefore']}" data-end-after="#{row['endAfter']}" data-status="#{status}"></span>)
  end.join
  %(<section class="tool-panel extra-tool" data-clock-change>#{embedded_rows}<div class="field-grid"><label>Gads<select name="year">#{options}</select></label><button type="button" data-clock-export>Lejupielādēt pārejas atgādinājumus (.ics)</button></div><div class="clock-change-result" aria-live="polite"></div><p>Vasaras laika pāreja: marta pēdējā svētdienā plkst. 03.00 pulkstenis pārlec uz 04.00. Ziemas laika pāreja: oktobra pēdējā svētdienā plkst. 04.00 tas atgriežas uz 03.00. Visa Latvija lieto vienu Europe/Riga laika joslu.</p><p class="print-hint">2027.–2030. gada datumus vari pārbaudīt <a href="https://eur-lex.europa.eu/legal-content/LV/TXT/?uri=CELEX:52026XC01660">Eiropas Komisijas vasaras laika grafikā</a>. Latvijā laiks mainās naktī no sestdienas uz svētdienu.</p></section>)
end

def school_calendar_markup
  %(<section class="content-card"><h2>Kad sākas un beidzas semestri?</h2><p>Pēc ziemas brīvlaika skolēni klasēs atgriežas 4. janvārī. Otrā semestra pēdējā mācību diena 1.–8. un 10.–11. klasei ir 31. maijs. 9. klase mācās līdz 11. jūnijam, bet 12. klase līdz 18. jūnijam.</p><p>Jaunais mācību gads sākas trešdien, 1. septembrī. Pirmais semestris beidzas 17. decembrī. Mācības pēc ziemas brīvlaika atsākas 2028. gada 3. janvārī.</p><p>#{a('/skolas-brivlaiki/2027/', 'Visi skolēnu brīvlaiki 2027. gadā')} · #{a('/skolas-brivlaiki/2027-28/', '2027./2028. mācību gada brīvlaiki')}</p></section>) +
    SchoolTerms.seasonal_cards(DATA['school'].select { |s| s['start'].start_with?('2027-') }, school_years: DATA.fetch('schoolYears')) +
    %(<section class="content-card"><h2>Kas jānoskaidro savā skolā?</h2><p>1. klases papildu brīvlaika laiks var atšķirties. Pārbaudi konkrētās skolas paziņojumu. 9. un 12. klasei atsevišķi ieplāno #{a('/valsts-parbaudes-darbi/','eksāmenus')} un konsultācijas.</p><p>Avoti. #{a(SchoolTerms::SPRING, 'IZM pavasara semestra datumi')} · #{a(SchoolTerms::DECISION,'IZM lēmums par jauno mācību gadu')}</p></section>)
end

def exam_calendar_markup
  exams = LATVIA_VERIFIED.fetch('education').fetch('exams')
  records = exams.flat_map do |exam|
    one_off = exam.fetch('dates', []).map { |date| { 'start' => date, 'end' => date, 'range' => false } }
    range = exam['start'] ? [{ 'start' => exam['start'], 'end' => exam['end'] || exam['start'], 'range' => true }] : []
    choices = exam.fetch('dateOptions', []).map do |date|
      { 'start' => date, 'end' => date, 'range' => false, 'choice' => Digest::SHA256.hexdigest(JSON.generate(exam))[0, 16] }
    end
    raise "Pārbaudes darbam nav datuma: #{exam.inspect}" if (one_off + range + choices).empty?
    (one_off + range + choices).map do |date|
      exam.merge(date).merge('id' => Digest::SHA1.hexdigest(JSON.generate([exam, date]))[0, 14])
    end
  end.sort_by { |item| [item['start'], item['end'], item['grade'].to_i, item['subject'], item['level'].to_s, item['session'], item['part'].to_s, item['id']] }
  rows = records.map do |item|
    date_label = item['range'] ? "#{Date.parse(item['start']).strftime('%d.%m.%Y.')}–#{Date.parse(item['end']).strftime('%d.%m.%Y.')}" : Date.parse(item['start']).strftime('%d.%m.%Y.')
    scope = item['grade'] ? "#{item['grade']}. klase" : (item['scope'].start_with?('Profesionālā') ? 'Profesionālā vidējā izglītība' : 'Vidējā izglītība')
    grade = item['grade'] || (scope.start_with?('Profesionālā') ? 'professional' : 'secondary')
    title = [item['subject'], (item['level'] && "#{item['level'].downcase} līmenis"), item['part'], item['component']].compact.join(' · ')
    alternative = item['dateOptions']&.find { |date| date != item['start'] }
    note = alternative ? %(<small>Alternatīva: #{Date.parse(alternative).strftime('%d.%m.%Y.')} Izvēlies vienu.</small>) : ''
    label = [title, scope, item['session'], date_label].join(', ')
    %(<tr data-exam-row data-id="#{item['id']}" data-start="#{item['start']}" data-end="#{item['end']}" data-grade="#{grade}" data-kind="#{h(item['kind'])}" data-session="#{h(item['session'])}" data-choice="#{item['choice']}" data-search="#{h([item['scope'], scope, title, item['kind'], item['session'], date_label].join(' '))}"><td><input aria-label="Iekļaut kalendārā: #{h(label)}" type="checkbox" data-exam-select></td><td><time datetime="#{item['start']}">#{date_label}</time>#{note}</td><td>#{h(scope)}</td><td>#{h(title)}</td><td>#{h(item['kind'])}</td><td>#{h(item['session'])}</td></tr>)
  end.join
  grades = exams.filter_map { |exam| exam['grade'] }.uniq.sort.map { |grade| %(<option value="#{grade}">#{grade}. klase</option>) }.join
  kinds = records.map { |item| item['kind'] }.uniq.sort.map { |kind| "<option>#{h(kind)}</option>" }.join
  sessions = records.map { |item| item['session'] }.uniq.sort.map { |period| "<option>#{h(period)}</option>" }.join
  <<~HTML
    <section class="content-card extra-tool" data-exam-table>
      <h2>Atrodi savu pārbaudes darbu un tā daļu</h2>
      <p class="lead">Piemēram, 9. klases franču valodas monitoringa darba rakstu daļa ir 2027. gada 6. aprīlī. Mutvārdu daļai paredzēts laiks no 6. līdz 30. aprīlim. Savu dienu un ierašanās laiku noskaidro skolā.</p>
      <p>Vidusskolas programmās izvēlies apguves līmeni pēc priekšmeta. Profesionālajā vidējā izglītībā optimālā un augstākā līmeņa pārbaudījumu laiki sakrīt ar vispārējās vidējās izglītības grafiku. Šos ierakstus meklē pie vidējās izglītības.</p>
      <div class="exam-filter-grid">
        <label>Meklēt priekšmetu vai daļu<input type="search" data-exam-search placeholder="Piemēram, mutvārdu"></label>
        <label>Klase vai programma<select data-exam-grade><option value="">Visas klases un programmas</option>#{grades}<option value="secondary">Vidējā izglītība</option><option value="professional">Profesionālā, vispārīgais līmenis</option></select></label>
        <label>Darba veids<select data-exam-kind><option value="">Visi veidi</option>#{kinds}</select></label>
        <label>Norise<select data-exam-session><option value="">Visi periodi</option>#{sessions}</select></label>
      </div>
      <p data-exam-count role="status">Parādīti #{records.length} ieraksti.</p>
      <div class="table-scroll" tabindex="0" role="region" aria-label="Pārbaudes darbu datumi">
        <table class="data-table exam-table">
          <thead><tr><th scope="col">Iekļaut</th><th scope="col">Datums vai periods</th><th scope="col">Klase vai programma</th><th scope="col">Priekšmets un daļa</th><th scope="col">Darba veids</th><th scope="col">Norise</th></tr></thead>
          <tbody>#{rows}</tbody>
        </table>
      </div>
      <p>Attaisnota kavējuma gadījumā vācu un franču valodas centralizētajiem eksāmeniem vidējā izglītībā norādīts 17. jūnijs vai 6. jūlijs. Atzīmē tikai skolā apstiprināto datumu. Ja mainīsi izvēli, iepriekšējā atzīme šim pārbaudījumam tiks noņemta.</p>
      <div class="actions">
        <button type="button" data-exam-export>Eksportēt atlasītos ierakstus (.ics)</button>
        <button type="button" data-exam-select-all>Atlasīt redzamos bez alternatīvām</button>
        <button type="button" data-exam-clear>Noņemt visas atzīmes</button>
      </div>
      <p class="print-hint" data-exam-selected role="status">Failā iekļaus arī iepriekš atzīmētās rindas, kuras pašlaik slēpj filtrs.</p>
    </section>
    #{verified_sources_panel(['exam-2027','exam-programs'],'Dažiem pārbaudījumiem ir vairākas daļas vai iespējamās norises dienas. Dienu intervāls kalendārā atspoguļo visu oficiālo norises periodu. Konkrēto stundu nosaka skola.')}
  HTML
end

def study_calendar_markup
  university_explorer_markup(study_page: true)
end

def lunar_print_gallery(year, month=nil)
  path = 'downloads/meness/manifest.json'
  return '' unless File.file?(path)
  items = JSON.parse(File.read(path)).fetch('items').select { |item| item['year'] == year && item['month'] == month }.sort_by { |item| item['design'] }
  raise "Incomplete lunar prints for #{year}/#{month}" unless items.length == 4
  arrow = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>'
  file_icon = '<img src="/assets/file-pdf.svg" width="26" height="26" alt="" aria-hidden="true">'
  image_icon = '<img src="/assets/file-image.svg" width="26" height="26" alt="" aria-hidden="true">'
  cards = items.each_with_index.map do |item,index|
    orientation = item['orientation'] == 'portrait' ? 'Vertikāli' : 'Horizontāli'
    mb = format('%.1f', item['pdfBytes'] / 1_000_000.0).tr('.', ',')
    %(<article class="moon-print-card"><a class="moon-print-preview" href="#{h(item['image'])}" target="_blank" rel="noopener">#{preview_image(item, alt: "#{item['name']} · #{month ? MONTHS[month-1]+' ' : ''}#{year}. gada Mēness kalendārs", loading: 'lazy', priority: false)}<span>Priekšskatīt ↗</span></a><div class="moon-print-details"><h3>#{h(item['name'])}</h3><p>#{item['paper']} · #{orientation} · 600 dpi</p><div class="moon-print-downloads"><a href="#{h(item['pdf'])}" download aria-label="Lejupielādēt PDF: #{h(item['name'])}">#{file_icon}<span>PDF</span>#{arrow}</a><a href="#{h(item['image'])}" download aria-label="Attēls, lejupielādēt: #{h(item['name'])}">#{image_icon}<span>Attēls</span>#{arrow}</a></div><small>PDF #{mb} MB · Attēls #{item['width']} × #{item['height']} px</small></div></article>)
  end.join
  catalog=%(<header class="moon-print-heading"><div><span class="eyebrow">SAGLABĀ UN IZDRUKĀ</span><h2 id="moon-print-title">#{month ? 'Mēneša' : 'Gada'} Mēness kalendārs drukai</h2><p>Četri dizaini. PDF vai augstas izšķirtspējas attēls.</p></div><span class="moon-print-quality">600 dpi</span></header>#{sheet_showcase(items, year, month, lunar: true)}<div class="moon-print-grid" id="visas-veidnes">#{cards}</div><p class="moon-print-note">Mēness izskats aprēķināts katrai dienai plkst. 12.00 pēc Latvijas laika; debess ziemeļi augšā. Virsma: <a href="https://svs.gsfc.nasa.gov/4720/" target="_blank" rel="noopener">NASA SVS / LRO / LROC</a>. <a href="/avoti-un-metodika/">Aprēķinu avoti</a>.</p>)
  %(<section class="moon-print-section" id="meness-drukai" aria-labelledby="moon-print-title">#{catalog}</section>)
end

def lunar_month_markup(year, month)
  data = JSON.parse(File.read('assets/calendar-data.json'))
  all_phases = data.fetch('moon', [])
  start_date = Date.new(year, month, 1)
  end_date = Date.new(year, month, -1)
  phases = all_phases.select do |event|
    date = Date.parse(event.fetch('date'))
    date >= (start_date << 1) && date <= (end_date >> 1)
  end
  phase_by_date = all_phases.select { |event| event['date'].start_with?(format('%04d-%02d', year, month)) }.to_h { |event| [event['date'], event] }
  blanks = Array.new(start_date.cwday - 1) { '<span class="lunar-day-empty" aria-hidden="true"></span>' }
  lunar_notes = []
  days = (1..end_date.day).map do |day|
    date = Date.new(year, month, day)
    key = date.iso8601
    event = phase_by_date[key]
    holiday = HOLIDAYS.find { |item| item['date'] == key && item['dayOff'] }
    phase_short = event && { 'Jaunmēness' => 'Jaunmēness', 'Pirmais ceturksnis' => '1. ceturksnis', 'Pilnmēness' => 'Pilnmēness', 'Pēdējais ceturksnis' => 'Pēd. ceturksnis' }.fetch(event['phase'], event['phase'])
    notes = [event && "#{event.fetch('phase')} · #{event.fetch('time')}", holiday && (holiday['title'] || holiday['name'] || 'Brīvdiena')].compact
    unless notes.empty?
      lunar_notes << %(<li><time datetime="#{key}">#{date.strftime('%d.%m.')}</time><span>#{h(notes.join(' · '))}</span></li>)
    end
    phase_mark = event ? %(<span class="lunar-phase-mark" title="#{h(event['phase'])} · #{h(event['time'])}">#{h(phase_short)}</span>) : ''
    holiday_mark = holiday ? %(<span class="lunar-holiday-mark" title="#{h(holiday['title'] || holiday['name'])}">Brīvdiena</span>) : ''
    label = "#{day}. #{MONTHS[month - 1]} #{year}."
    %(<button type="button" class="lunar-day#{date.cwday > 5 ? ' is-weekend' : ''}#{event ? ' has-exact-phase' : ''}" data-lunar-day="#{key}" aria-pressed="false" aria-label="#{h([day, '—%', phase_short, holiday ? 'Brīvdiena' : nil].compact.join(' '))}. #{h(label)}" title="#{h([event && "#{event['phase']} · #{event['time']} Rīgas laikā", holiday && (holiday['title'] || holiday['name'])].compact.join(' · '))}"><span class="lunar-day-number">#{day}</span> <canvas class="lunar-day-moon" width="90" height="90" data-moon-canvas data-moon-date="#{key}" aria-hidden="true"></canvas><span class="lunar-day-percent" data-lunar-percent>—%</span> #{phase_mark} #{holiday_mark}</button>)
  end
  day_names = %w[P. O. T. C. Pk. S. Sv.].map { |name| %(<span class="lunar-weekday">#{name}</span>) }.join
  month_slug = SLUGS[month - 1]
  previous_date = start_date << 1
  next_date = start_date >> 1
  previous_path = "/meness-kalendars/#{previous_date.year}/#{SLUGS[previous_date.month - 1]}/"
  next_path = "/meness-kalendars/#{next_date.year}/#{SLUGS[next_date.month - 1]}/"
  previous_link = previous_date.year >= 2027 ? a(previous_path, '← Iepriekšējais mēnesis', 'lunar-nav-button') : %(<span class="lunar-nav-button is-disabled" aria-disabled="true" title="Pieejamie Mēness kalendāri sākas 2027. gadā">← Iepriekšējais mēnesis</span>)
  next_link = next_date.year <= 2030 ? a(next_path, 'Nākamais mēnesis →', 'lunar-nav-button') : %(<span class="lunar-nav-button is-disabled" aria-disabled="true" title="Pieejamie Mēness kalendāri beidzas 2030. gadā">Nākamais mēnesis →</span>)
  year_path = "/meness-kalendars/#{year}/"
  city_options = CITIES.map { |city| %(<option value="#{h(city['id'])}"#{city['id'] == 'riga' ? ' selected' : ''}>#{h(city['name'])}</option>) }.join
  phases_json = JSON.generate(phases)
  %(<section class="lunar-page" data-lunar-calendar data-lunar-year="#{year}" data-lunar-month="#{month}" data-lunar-source="/assets/moon-lro-mosaic.jpg">
    <div class="lunar-action-banner"><span class="lunar-action-icon" aria-hidden="true">↓</span><div><strong>Mēness kalendārs PDF un attēla formātā.</strong><p>Četras drukas veidnes 600 dpi kvalitātē.</p></div><a class="lunar-template-link" href="#meness-drukai">Drukas veidnes ↓</a></div>
    <nav class="lunar-month-nav" aria-label="Mēneša navigācija">#{previous_link}#{a(year_path, 'Gada pārskats', 'lunar-nav-button lunar-nav-year')}#{next_link}</nav>
    <div class="lunar-calendar-layout">
      <section class="lunar-calendar-card" aria-label="#{h(MONTHS[month - 1])} #{year}. gada Mēness kalendārs">
        <header class="lunar-calendar-heading"><div><span class="eyebrow">MĒNESS CIKLS · EUROPE/RIGA</span><h2>#{h(MONTHS[month - 1].capitalize)} #{year}</h2></div><span class="lunar-calendar-clock" data-lunar-local-label>Plkst. 12.00 · Rīga</span></header>
        <div class="lunar-weekdays" aria-hidden="true">#{day_names}</div>
        <div class="lunar-day-grid" role="group" aria-label="#{h(MONTHS[month - 1])} kalendāra dienas">#{(blanks + days).join}</div>
        <ul class="calendar-cell-notes" aria-label="Mēness fāzes un brīvdienas">#{lunar_notes.join}</ul>
        <div class="lunar-legend"><span><i class="lunar-legend-phase"></i> Precīzs fāzes brīdis</span><span><i class="lunar-legend-holiday"></i> Latvijas brīvdiena</span></div>
      </section>
      <aside class="lunar-detail-card" data-lunar-detail aria-live="polite" aria-label="Izvēlētās dienas Mēness fāze">
        <span class="eyebrow">IZVĒLĒTĀ DIENA</span><h2 data-lunar-date-label>#{h(start_date.strftime('%d.'))} #{h(MONTHS[month - 1])} #{year}</h2>
        <div class="lunar-moon-scene"><canvas class="lunar-detail-moon" width="420" height="420" data-lunar-large-moon role="img" aria-label="Mēness virsmas fotomozaīka; izvēlētā datuma fāze ielādējas"></canvas><span class="lunar-scene-star lunar-scene-star-a"></span><span class="lunar-scene-star lunar-scene-star-b"></span><span class="lunar-scene-star lunar-scene-star-c"></span><span class="lunar-scene-caption">NASA LRO · LROC</span></div>
        <div class="lunar-phase-reading"><div><span class="eyebrow">FĀZE</span><strong data-lunar-phase-label>Aprēķina…</strong></div><b class="lunar-illumination" data-lunar-illumination>—%</b></div>
        <p class="lunar-phase-description" data-lunar-description>Izvēlētās dienas Mēness apgaismojums tiek aprēķināts Rīgas vietējā laikā.</p>
        <label class="lunar-city-picker">Pilsēta Mēness aprēķinam<select data-lunar-city>#{city_options}</select></label>
        <dl class="lunar-event-details"><div><dt>Nākamā galvenā fāze</dt><dd data-lunar-next-phase>—</dd></div><div><dt>Mēness lēkts</dt><dd data-lunar-rise>—</dd></div><div><dt>Mēness riets</dt><dd data-lunar-set>—</dd></div></dl>
        
      </aside>
    </div>
    <script type="application/json" data-lunar-exact-phases>#{phases_json}</script>
  </section>)
end

def lunar_cover(year)
  key = {2026=>'moon-apollo8-earthrise',2027=>'moon-apollo17',2028=>'moon-keeler',2029=>'moon-bruce',2030=>'moon-artemis-earthrise'}.fetch(year, 'moon-apollo17')
  JSON.parse(File.read('_data/astronomy-photos.json')).fetch('photos').find { |photo| photo['id'] == key }
end

def lunar_year_markup(year)
  data = JSON.parse(File.read('assets/calendar-data.json'))
  phases = data.fetch('moon', []).select { |event| event['date'].start_with?(year.to_s) }
  return '<section class="content-card"><h2>Šī gada Mēness dati vēl nav pieejami.</h2><p>Precīzus fāžu brīžus pievienojam tikai pēc avota datu pārbaudes.</p></section>' if phases.empty?
  months = (1..12).map do |month|
    month_phases = phases.select { |event| Date.parse(event['date']).month == month }
    new_moons = month_phases.count { |event| event['phase'] == 'Jaunmēness' }
    full_moons = month_phases.count { |event| event['phase'] == 'Pilnmēness' }
    path = "/meness-kalendars/#{year}/#{SLUGS[month - 1]}/"
    %(<a class="lunar-year-month" href="#{path}"><span class="lunar-month-index">#{format('%02d', month)}</span><strong>#{h(MONTHS[month - 1].capitalize)}</strong><span>#{Date.new(year, month, -1).day} #{Date.new(year, month, -1).day == 31 ? 'diena' : 'dienas'}</span><small>#{new_moons} jaunmēness · #{full_moons} pilnmēness</small><b>Atvērt mēnesi <i aria-hidden="true">↗</i></b></a>)
  end.join
  days = Date.gregorian_leap?(year) ? 366 : 365
  cover = lunar_cover(year)
  %(<section class="lunar-year-page" data-lunar-year-overview><nav class="lunar-year-switch" aria-label="Gada izvēle">#{(2027..2030).map { |item| a("/meness-kalendars/#{item}/", item.to_s, item == year ? 'is-current' : '') }.join}</nav><header class="lunar-year-hero" data-cover="#{h(cover['id'])}"><img src="#{h(cover['src'])}" alt="#{h(cover['alt'])}" width="#{cover['width']}" height="#{cover['height']}"><div class="lunar-year-hero-copy"><span class="eyebrow">GADA MĒNESS PĀRSKATS · LATVIJA</span><h2>#{year}</h2><p>#{days} dienas · #{phases.length} precīzi galveno fāžu brīži</p><a href="#lunar-months-#{year}">Izvēlies mēnesi ↓</a></div><span class="lunar-year-source">#{h(cover['credit'])}</span></header><section class="lunar-year-months" id="lunar-months-#{year}"><div class="lunar-year-section-heading"><div><span class="eyebrow">Dienu pa dienai</span><h2>Izvēlies mēnesi</h2></div><p>Atver kalendāru, lai izvēlētos jebkuru dienu un apskatītu tās Mēness fāzi.</p></div><div class="lunar-year-grid">#{months}</div></section></section>)
end

def lunar_year_index_markup
  data = JSON.parse(File.read('assets/calendar-data.json'))
  years = data.fetch('moon', []).map { |event| Date.parse(event['date']).year }.uniq.sort.select { |year| year >= 2027 }
  cards = years.map do |year|
    phases = data.fetch('moon', []).select { |event| event['date'].start_with?(year.to_s) }
    cover = lunar_cover(year)
    %(<article class="lunar-year-card"><a class="lunar-year-card-image" data-cover="#{h(cover['id'])}" href="/meness-kalendars/#{year}/" aria-label="Atvērt #{year}. gada Mēness pārskatu"><img src="#{h(cover['src'])}" alt="#{h(cover['alt'])}" loading="lazy" width="#{cover['width']}" height="#{cover['height']}"><span>#{h(cover['credit'])}</span><b>#{year}</b></a><div class="lunar-year-card-body"><p>#{Date.gregorian_leap?(year) ? 366 : 365} dienas <i></i> #{phases.length} precīzi fāžu brīži</p><a href="/meness-kalendars/#{year}/" class="lunar-year-open">Atvērt gada pārskatu <span aria-hidden="true">↗</span></a><h3>Izvēlies mēnesi</h3><nav aria-label="#{year}. gada mēneši" class="lunar-year-mini-months">#{(1..12).map { |month| %(<a class="lunar-mini-month" href="/meness-kalendars/#{year}/#{SLUGS[month - 1]}/" aria-label="#{year}. gada #{h(GEN[month - 1])} Mēness kalendārs"><span class="lunar-mini-number" aria-hidden="true">#{format('%02d',month)}</span><i class="lunar-mini-divider" aria-hidden="true"></i><span class="lunar-mini-name">#{h(MONTHS[month - 1].capitalize)}</span></a>) }.join}</nav></div></article>)
  end.join
  %(<section class="lunar-year-index"><p class="lead">Izvēlies gadu, tad mēnesi. Katrā kalendāra dienā redzams attiecīgā datuma aprēķinātais Mēness apgaismojums; pieskaries dienai, lai atvērtu plašāku skatu.</p><div class="lunar-year-index-grid">#{cards}</div></section>)
end

def observance_collection_markup
  statutory = JSON.parse(File.read('_data/occasions.json')).select { |article| article['verified'] }
  cultural = LATVIA_EXTRA.fetch('culturalPages')
  statutory_cards = statutory.map do |article|
    photo = article['photo'] || {}
    image = photo['src'] ? %(<img src="#{h(photo['src'])}" alt="#{h(photo['alt'])}" loading="lazy" width="#{photo['width'] || 640}" height="#{photo['height'] || 640}">) : ''
    caption = photo['caption'] ? %(<small>#{h(photo['caption'])}</small>) : ''
    %(<a class="observance-card" href="/svetki-un-tradicijas/#{h(article['slug'])}/">#{image}<span><strong>#{h(article['title'])}</strong><small>#{article['dayOff'] ? 'Likumā noteikta brīvdiena' : 'Latvijas kalendāra ieraksts'}</small>#{caption}</span></a>)
  end.join
  cultural_cards = cultural.map do |article|
    photo = tradition_card_photo(tradition_photo_for(article.fetch('url').split('/').last))
    %(<a class="observance-card cultural-card" href="#{h(article['url'])}"><img src="#{h(photo.fetch('src'))}" srcset="#{h(photo['srcset'])}" sizes="(max-width: 640px) 94vw, (max-width: 960px) 44vw, 360px" alt="#{h(photo.fetch('alt'))}" loading="lazy" decoding="async" width="#{photo.fetch('width')}" height="#{photo.fetch('height')}"><span><strong>#{h(article['h1'])}</strong><small>#{h(ReadingCases::ALL.dig(article['url'], 'question') || article.fetch('description'))}</small></span></a>)
  end.join
  %(<section class="content-card"><p class="lead">Atrodi Latvijas svētku dienas, gadskārtu notikumus un citas nozīmīgas tēmas. Likumā noteiktās brīvdienas, piemiņas dienas un kultūras tradīcijas ir nodalītas pēc to faktiskā statusa.</p><label class="observance-filter-label">Meklēt nosaukumu<input type="search" data-observance-search placeholder="Meklē Latvijas svētku kalendārā"></label><h2>Latvijas svētki un atzīmējamās dienas</h2><div class="observance-grid" data-observance-grid>#{statutory_cards}#{cultural_cards}</div><p class="print-hint">Fotoattēlu paraksti norāda, vai redzams konkrētais notikums, vēsturisks arhīvs vai ilustratīvs attēls.</p></section>)
end

def advent_sundays(year)
  last = Date.new(year,12,24)
  last -= last.wday
  (0..3).map { |i| last - 21 + 7*i }
end

def cultural_calendar_dates(article,year)
  OccasionGuide.dates(article,year,seasons:DATA.fetch('seasons',[]))
end

def cultural_page_markup(article)
  slug = article.fetch('url').split('/').last
  notes = article.fetch('factNotes',[]).each_with_index.map do |note,index|
    %(<p>#{tradition_text_markup(slug,note,"factNotes[#{index}]")}</p>)
  end.join
  tools = TRADITION_LINKING.tools(slug).map { |tool| a(tool.fetch('url'),tool.fetch('label'),'button') }.join
  <<~HTML
    <article class="occasion-story occasion-guide" data-occasion-guide="#{h(slug)}">
      <section class="occasion-introduction"><span class="eyebrow">TRADĪCIJA UN TĀS DATUMS</span><h2>#{h(article['h1'])}</h2><p>#{tradition_text_markup(slug,article['intro'],'intro')}</p><div class="occasion-actions">#{tools}</div></section>
      #{occasion_dates_markup(article)}
      #{occasion_practical_markup(article)}
      <div class="occasion-reading"><section><h2>Kas jāzina par šo tradīciju?</h2>#{notes}</section><aside><span class="eyebrow">PRECĪZS KONTEKSTS</span><h2>Ko svarīgi nejaukt?</h2><p>#{h(OccasionGuide.copy(article).fetch('distinction'))}</p>#{tradition_sources_markup(slug)}</aside></div>
      #{occasion_faq_markup(article)}
      #{tradition_context_markup(slug)}
      #{tradition_related_markup(slug)}
    </article>
  HTML
end

def astronomy_event_markup(slug)
  kind = { 'saules-aptumsums' => 'solar', 'meness-aptumsums' => 'lunar', 'perseidas' => 'perseids' }.fetch(slug)
  catalog_revision = Digest::SHA256.file('assets/latvia-astronomy.json').hexdigest[0, 16]
  heading, description, source_ids = case kind
  when 'solar' then ['Saules aptumsumi', 'Aprēķinātie vietējie kontakti tiek rādīti tikai tad, ja Saules disks attiecīgajā pilsētā ir virs modelētā horizonta.', %w[nasa-solar usno-solar-local]]
  when 'lunar' then ['Mēness aptumsumi', 'Globāla aptumsuma fāze nav automātiski redzama Latvijā. Pilsētas skatā redzami tikai virs horizonta esošie intervāli.', %w[nasa-lunar usno-lunar-local]]
  else ['Perseīdu novērošanas naktis', 'Augusta vidus ir plānošanas periods, nevis precīzs ikgadējs maksimums vai garantēts meteoru skaits.', %w[nasa-perseids nasa-sky-2026-08]]
  end
  year_options = (2027..2030).map { |year| %(<option value="#{year}"#{year == [Date.today.year, 2027].max ? ' selected' : ''}>#{year}</option>) }.join
  city_options = CITIES.map { |city| %(<option value="#{h(city['id'])}"#{city['id'] == 'riga' ? ' selected' : ''}>#{h(city['name'])}</option>) }.join
  %(<section class="tool-panel extra-tool astronomy-event-tool" data-astronomy-tool="#{kind}" data-source="/assets/latvia-astronomy.json?v=#{catalog_revision}"><div class="astronomy-controls"><label>Pilsēta Latvijā<select data-astro-city>#{city_options}</select></label><label>Gads<select data-astro-year>#{year_options}</select></label><button type="button" data-astro-export>Lejupielādēt pilsētas notikumus (.ics)</button></div><p data-astro-status class="muted" role="status">Ielādē aprēķinātos datus…</p><div data-astro-results class="astronomy-event-list"></div><p class="print-hint">#{h(description)} Novērojamību var mainīt reljefs, ēkas, augstums, atmosfēra un mākoņi. Aprēķins izmanto pilsētas centra koordinātas, 0 m augstumu, standarta refrakciju un plakanu, neaizsegtu horizontu.</p></section>)+verified_sources_panel(source_ids,'Aprēķinu dzinējs un laika joslas modelis norādīts pie atvērtiem datiem; globāls kataloga tips nav pielīdzināts lokālai novērojamībai.')
end

def latvia_special_markup(path, metadata)
  return AdventCalendar.page(path.split('/')[2]&.to_i) if path.start_with?('/adventes-kalendars/')
  slug = path.split('/').reject(&:empty?).last
  case slug
  when 'gada-diena'
    day_of_year_markup + verified_sources_panel(['leap-usno'])
  when 'garais-gads'
    leap_year_markup + verified_sources_panel(['leap-usno'])
  when 'pulkstena-pargriesana'
    clock_change_markup + verified_sources_panel(['dst-latvia'])
  when 'dienas-garums'
    '{% include sky-tool.html %}' + city_photo_directory('sun','Dienas garums un Saules laiki Latvijas pilsētās') + verified_sources_panel(['usno-services','usno-api'])
  when 'adventes-kalendars'
    AdventCalendar.page
  when 'copes-kalendars'
    FishingGuide.page
  when 'nodoklu-kalkulators'
    TaxGuide.page
  when 'pensiju-izmaksas'
    PensionGuide.page(payment_reminder_markup('pension'))
  when 'pabalstu-izmaksas'
    BenefitGuides.hub + %(<div id="mans-atgadinajums"></div>#{payment_reminder_markup('benefit')}#{verified_sources_panel(['vsaa-faq','vsaa-parent-payments','vsaa-holidays-2025'],'Pirmā izmaksa var atšķirties no regulārās; dažus pabalstus izmaksā par iepriekšējo, citus par pašreizējo mēnesi.')})
  when 'skolas-kalendars'
    school_calendar_markup
  when 'valsts-parbaudes-darbi'
    exam_calendar_markup
  when 'studiju-kalendars'
    study_calendar_markup
  when 'darba-dienu-kalkulators'
    planning_panel('work', [Date.today.year, 2027].max) + verified_sources_panel(['holiday-law'])
  when 'nozimigas-dienas'
    observance_collection_markup
  when 'redakcijas-politika'
    %(<section class="editorial-policy-grid"><article class="content-card"><h2>Datums un avots ir sasaistīti</h2><p>Likuma noteiktu brīvdienu, piemiņas dienu, kultūras tradīciju, skolas termiņu un astronomisku notikumu statuss tiek glabāts atsevišķi. Avota neesamību neaizstājam ar minējumu.</p></article><article class="content-card"><h2>Nākotnes datumi</h2><p>Publicējam tikai attiecīgās iestādes izziņotus datumus vai skaidri marķētus aprēķinus pēc spēkā esoša noteikuma. Neizziņotu mācību gadu, VSAA maksājumu vai pasākumu datumus nepārceļam no iepriekšējā gada.</p></article><article class="content-card"><h2>Personīgs saturs</h2><p>Kalendāra un plānotāju ieraksti tiek apstrādāti pārlūkā. Ārēju fotoattēlu izcelsmi, autorus un licences var pārbaudīt, izmantojot pie attēla vai raksta beigās norādīto saiti. Arhīva attēls var ilustrēt raksta tēmu vai vietu citā laikā.</p></article><article class="content-card"><h2>Automātiski sagatavots saturs</h2><p>Dienas horoskops tiek automātiski atlasīts un rediģēts no vietnes Kalendārs365 tematiskā satura krājuma. Tas ir izklaidei paredzēts teksts. Automātiskās datumu maiņas un avotu pārbaudes aprakstītas pie attiecīgās funkcijas.</p></article>
    <article class="content-card" id="zinas"><h2>Kā veidojam ziņas</h2><p>Ziņu sadaļu publicē <a href="/zinas/">Kalendārs365</a>. Pie raksta redzamais nosaukums “Kalendārs365” apzīmē izdevēju, kas sagatavojis materiālu. Vietnes īpašnieks ir <a href="/par-projektu/#silvis-balodis">Silvis Balodis</a>. Viņa vārds pie publikācijas norāda atbildīgo par vietni. Ziņas gatavojam pēc publiskiem dokumentiem, iestāžu paziņojumiem, mediju ziņojumiem un atvērtajiem datiem. Raksta beigās sadaļā “Avoti” ir saites uz izmantotajiem materiāliem. Ja ziņās aprakstām izmeklēšanu, iestādes apstiprinātos faktus nošķiram no citu personu pieņēmumiem.</p><p>Materiālu atlasē, apkopošanā un tekstu sagatavošanā izmantojam arī mākslīgo intelektu. Automātiski publicētus apskatus marķējam. Pie katra raksta norādām pirmās publicēšanas datumu un laiku pēc Latvijas laika. Ja rakstu būtiski papildinām, līdzās norādām arī atjaunināšanas laiku. Sākotnējais publicēšanas laiks nemainās.</p><p>Arhīva foto var būt uzņemts citā laikā vai vietā. Parakstā paskaidrojam, kas redzams attēlā. Saiti uz autora un licences datiem atradīsi pie attēla un raksta beigās. Ar izdevēju vari sazināties <a href="/kontakti/">kontaktu lapā</a>.</p></article>
    <article class="content-card"><h2>Kā lasīt dienas apskatus</h2><p>Pilsētu salīdzinājumus aprēķinām no laika prognozēm. Maču apskatos salīdzinām spēles protokolu ar rezultātu un vārtu secību. Mediju pārskatos skaitām tematu pieminējumus publiskajās ziņu plūsmās. Tie nerāda lasītāju skaitu vai sabiedrības viedokli.</p><p>Ja avots precizē ziņu vai pamani kļūdu, izmanto <a href="/labojumi/">labojumu lapu</a>. Iekļauj saiti uz rakstu, precizējamo vietu un, ja iespējams, dokumentu, kurā to var pārbaudīt.</p></article></section><p>Par kļūdu vai precizējumu raksti <a href="mailto:kalendars365@gmail.com">kalendars365@gmail.com</a> un pievieno attiecīgo adresi un pirmavota saiti.</p>)
  when 'saules-aptumsums', 'meness-aptumsums', 'perseidas'
    astronomy_event_markup(slug)
  else
    '<section class="content-card"><p>Šīs tēmas dati tiek pārbaudīti.</p></section>'
  end
end
