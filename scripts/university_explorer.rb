# frozen_string_literal: true

# Only the common timetables belong in the HTML. A faculty or class schedule
# is loaded on demand and never treated as campus-wide teaching dates.
module UniversityExplorer
  extend self
  KINDS = {
    'study' => 'Studijas', 'holiday' => 'Brīvlaiks vai brīvdiena',
    'exam' => 'Sesija vai pārbaudījums', 'registration' => 'Uzņemšana un reģistrācija',
    'graduation' => 'Izlaidums', 'consultation' => 'Konsultācija'
  }.freeze

  def esc(value)
    CGI.escapeHTML(value.to_s)
  end

  def date_label(event)
    start = event.fetch('start')
    last = event['end'] || start
    # Semester dates that began in the previous academic year stay intact in exports.
    ongoing = start < '2027-01-01'
    d = ->(iso) { %(<time datetime="#{esc(iso)}">#{Date.iso8601(iso).strftime('%d.%m.%Y.')}</time>) }
    label = ongoing ? "Līdz #{d.call(last)}" : d.call(start)
    label += " – #{d.call(last)}" unless ongoing || last == start
    label += " plkst. #{[event['timeStart'], event['timeEnd']].compact.join('–').tr(':', '.')}" if event['timeStart']
    label
  end

  def row(event, sources)
    kind = event.fetch('kind')
    source = sources.fetch(event.fetch('sourceIndex'))
    raise 'Public calendar source must use HTTPS' unless source.fetch('url').start_with?('https://')
    <<~HTML
      <li class="school-uni-event school-uni-event--#{kind}" data-uni-event-kind="#{kind}">
        <span>#{KINDS.fetch(kind)}</span>
        <strong>#{esc(event.fetch('label'))}</strong>
        <div class="uni-date">#{date_label(event)}</div>
        #{event['scope'] ? "<small>#{esc(event['scope'])}</small>" : ''}
        <a class="uni-evidence" href="#{esc(source['url'])}" target="_blank" rel="noopener" aria-label="Avots. #{esc(event['label'])}">Avots</a>
      </li>
    HTML
  end

  def panel(calendar, hidden, share, download)
    id = esc(calendar.fetch('id'))
    rows = calendar.fetch('events').map { |event| row(event, calendar.fetch('sources')) }.join
    <<~HTML
      <div data-uni-variant="#{id}"#{hidden ? ' hidden' : ''}>
        <p class="school-uni-scope">#{esc(calendar['scope'])}</p>
        <ul class="school-uni-events" id="university-dates-#{id}">#{rows}</ul>
        <button type="button" class="school-more-dates" data-more-dates hidden aria-controls="university-dates-#{id}" aria-expanded="false">Visi datumi</button>
        <p class="school-uni-filter-empty" hidden>Atlasītā veida datumi šajā grafikā nav norādīti.</p>
        <div class="school-uni-actions">
          <a href="#{esc(calendar.fetch('source').fetch('url'))}" target="_blank" rel="noopener">Oficiālais grafiks</a>
          <button type="button" data-uni-export="#{id}">#{download} Lejupielādēt ICS</button>
          #{share}
        </div>
      </div>
    HTML
  end

  def picker(school, calendars)
    files = school['programmes']
    return '' if calendars.one? && !files
    options = calendars.map do |calendar|
      %(<option value="#{esc(calendar['id'])}">#{esc(calendar['variantLabel'] || 'Vispārējais grafiks')}</option>)
    end.join
    fetch = if files
      <<~HTML
        <button type="button" class="uni-load" data-programmes-url="#{esc(files.fetch('url'))}" aria-expanded="false" aria-controls="uni-filters-#{school.fetch('id')}" hidden>Programmu grafiki (#{Integer(files.fetch('count'))})</button>
        <p class="uni-message" role="status" data-programme-status></p>
      HTML
    end
    <<~HTML
      #{fetch}
      <div class="uni-programmes" id="uni-filters-#{school.fetch('id')}"#{calendars.one? ? ' hidden' : ''}>
        <label class="school-uni-variant-label" hidden data-programme-filter>Meklēt programmu vai grupu<input type="search" data-programme-search autocomplete="off"></label>
        <label class="school-uni-variant-label">Izvēlies grafiku<select data-uni-variant-picker>#{options}</select></label>
      </div>
    HTML
  end

  def card(school, data, media, icons)
    id = school.fetch('id')
    schedules = data.fetch('calendars').select { |item| item['id'] == id || item['id'].start_with?(id + '-') }
    primary = schedules.fetch(0)
    photo = primary.fetch('photo')
    image = media.fetch(photo.fetch('src'))
    legend = case id
             when 'lka' then 'Eduarda Smiļģa Teātra muzejs'
             when 'naa' then 'Melnās kafijas vakars, 2022'
             end
    credit = [legend, photo.fetch('author')].compact.join(' · ')
    periods = schedules.each_with_index.map { |cal, i| panel(cal, i.positive?, icons[:share], icons[:download]) }.join
    has_break = primary['events'].any? { |event| event['kind'] == 'holiday' }
    <<~HTML
      <article class="school-uni-card" id="study-#{id}" data-university="#{id}" data-uni-verified="#{has_break}" data-uni-search="#{esc([school['name'],school['city'],id,school['shortName']].compact.join(' '))}">
        <figure class="school-campus">
          <img src="#{esc(image['src'])}" srcset="#{esc(image['srcset'])}" sizes="(max-width:700px) 96vw, (max-width:1100px) 46vw, 430px" alt="#{esc(photo['alt'])}" width="#{image['width']}" height="#{image['height']}" loading="lazy" decoding="async">
          <figcaption><a href="/pilsetas-un-fotografijas/#university-photo-#{id}">#{esc(credit)}</a></figcaption>
        </figure>
        <div class="school-uni-body">
          <div class="school-uni-meta"><span>#{icons[:pin]} #{esc(school['city'])}</span><span>#{id == 'naa' ? 'Uzņemšana' : 'Studijas'} · 2027</span></div>
          <h3>#{esc(school['name'])}</h3>
          #{picker(school, schedules)}
          #{periods}
        </div>
      </article>
    HTML
  end

  def section(icons, study_page: false)
    data = JSON.parse(File.read('_data/university-calendars.json'))
    media = JSON.parse(File.read('_data/university-card-images.json')).fetch('photos').to_h { |img| [img['source'], img] }
    schools = data.fetch('stateUniversities')
    cards = schools.map { |s| card(s, data, media, icons) }.join
    opts = schools.map { |s| %(<option value="#{s['id']}">#{esc(s['name'])}</option>) }.join
    kinds = KINDS.map { |key, text| %(<option value="#{key}">#{text}</option>) }.join
    payload = JSON.generate(kinds: KINDS, calendars: data['calendars'].map { |c|
      {id:c['id'], institution:c['institution'], scope:c['scope'], variantLabel:c['variantLabel'], events:c['events'], sources:c['sources'].map { |s| {'url'=>s['url']} }}
    }).gsub('<','\u003c')
    <<~HTML
      <section class="school-universities" id="augstskolas" data-university-explorer aria-labelledby="school-uni-title">
        <div class="school-section-heading">
          <div><span class="hub-kicker">STUDENTIEM</span>
            <h2 id="school-uni-title">Augstskolu kalendāri 2027. gadam</h2>
            <p>Izvēlies kādu no #{schools.length} valsts augstskolām. Pie katra datuma vari atvērt tā avotu. Atsevišķām programmām pievienots arī savs nodarbību vai pārbaudījumu grafiks.</p>
          </div>
          #{study_page ? '<a href="/skolas-brivlaiki/">Skolēnu brīvlaiki</a>' : '<a href="/studiju-kalendars/">Studiju kalendāra pārskats</a>'}
        </div>
        <div class="school-uni-toolbar">
          <label>Augstskola<select data-uni-choice><option value="all">Visas augstskolas</option>#{opts}</select></label>
          <label>Meklēt pēc nosaukuma vai pilsētas<input type="search" data-uni-search-input placeholder="Piemēram, Jelgava vai LU"></label>
          <label>Perioda veids<select data-uni-kind><option value="all">Visi periodi</option>#{kinds}</select></label>
          <label class="school-uni-check"><input type="checkbox" data-uni-verified-only> Ar brīvlaiku vai brīvdienu datumiem</label>
        </div>
        <div class="uni-result-bar"><p class="school-uni-result" data-uni-result role="status">Parādītas #{schools.length} augstskolas</p><button type="button" data-university-reset hidden>Visas augstskolas</button></div>
        <div class="school-uni-grid">#{cards}</div>
        <button type="button" data-uni-back hidden>Skatīt visas augstskolas</button>
        <p class="school-empty" data-uni-empty hidden>Šai atlasei datumu nav. Maini meklējumu vai perioda veidu.</p>
        <aside class="school-uni-note"><strong>Studiju grafiks var atšķirties pat vienā fakultātē.</strong>
          <p>Sesija ir pārbaudījumu laiks. Ja augstskola nav norādījusi brīvlaiku, to neaprēķinām no pārtraukumiem starp semestriem. Nacionālajai aizsardzības akadēmijai norādīti publiskie uzņemšanas termiņi. Lejupielādētajā ICS failā ir atlasītā grafika un perioda veida datumi. Pēc izmaiņām avotā fails jālejupielādē no jauna.</p>
          <p><a href="#{esc(data['directorySource']['url'])}" target="_blank" rel="noopener">IZM valsts augstskolu saraksts</a> · <a href="#{esc(data['directorySource']['registerUrl'])}" target="_blank" rel="noopener">Augstskolu un koledžu reģistrs</a></p>
        </aside>
        <script type="application/json" data-university-data>#{payload}</script>
      </section>
    HTML
  end
end
