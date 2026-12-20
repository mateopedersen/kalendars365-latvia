# frozen_string_literal: true
require 'cgi'
require 'date'
require 'json'
require 'digest'

module LatviaTopics
  module_function
  CONFIG = JSON.parse(File.read('_data/lv-topics.json')).freeze
  INFORMATION = JSON.parse(File.read('_data/lv-answers.json')).freeze
  DETAILS = INFORMATION.fetch('topics').freeze
  REFERENCES = CONFIG.fetch('sources').merge(INFORMATION.fetch('sources')).freeze
  ITEMS = CONFIG.fetch('pages')
  PAGES = ITEMS.values.to_h { |item| [item.fetch('url'),item] }.freeze
  FILES = JSON.parse(File.read('downloads/veidnes/manifest.json')).freeze
  ACTIVITIES = JSON.parse(File.read('_data/lv-activities.json')).freeze
  DAYS = %w[pirmdiena otrdiena trešdiena ceturtdiena piektdiena sestdiena svētdiena].freeze
  MONTH = %w[janvārī februārī martā aprīlī maijā jūnijā jūlijā augustā septembrī oktobrī novembrī decembrī].freeze
  MONTH_NAMES = %w[Janvāris Februāris Marts Aprīlis Maijs Jūnijs Jūlijs Augusts Septembris Oktobris Novembris Decembris].freeze
  EXAM_IDS = %w[grade9 grade12 monitor].freeze
  CROPS = {'pepper'=>['2027-05-20',90,'Stādīšana siltumnīcā'],'pumpkin'=>['2027-06-01',21,'Stādīšana dobē'],'petunia'=>['2027-05-21',84,'Iznešana ārā']}.freeze
  DIRECTORY = {
    '/pdf-kalendari/'=>%w[hub annual school], '/pdf-kalendari/2027/'=>%w[annual timesheet school],
    '/kalendars/2027/'=>%w[annual quarter town], '/stundu-saraksts/'=>%w[ab homework school],
    '/skolas-brivlaiki/'=>%w[school grade9 grade12 monitor], '/skolas-brivlaiki/2027/'=>%w[school grade9 grade12 homework],
    '/skolas-brivlaiki/2027-28/'=>%w[school ab books], '/skolas-kalendars/'=>%w[school grade9 monitor homework],
    '/studiju-kalendars/'=>%w[study admission opendays], '/valsts-parbaudes-darbi/'=>EXAM_IDS,
    '/darba-dienu-kalendars/'=>%w[timesheet quarter leave accounting], '/darba-dienu-kalendars/2027/'=>%w[timesheet leave quarter],
    '/atvalinajuma-planotajs/'=>%w[leave quarter], '/darba-laika-kalendars/'=>%w[hours hourly timesheet],
    '/nodoklu-kalkulators/'=>%w[raise hourly accounting], '/pabalstu-izmaksas/'=>%w[gmi budget],
    '/pabalstu-izmaksas/gmi-pabalsts/'=>%w[gmi], '/datumu-kalkulators/'=>%w[age weeks hours zones],
    '/dienas-garums/'=>%w[golden zones], '/saullekts-saulriets/'=>%w[golden],
    '/pulkstena-pargriesana/'=>%w[zones hours], '/gimenes-kalendars/'=>%w[meals chores budget habits],
    '/sejas-kalendars/'=>%w[pepper pumpkin petunia garden], '/adventes-kalendars/'=>%w[advent],
    '/adventes-kalendars/2027/'=>%w[advent], '/nozimigas-dienas/'=>%w[hockey town fair graves],
    '/kalendars/2027/maijs/'=>%w[hockey unlisted], '/kalendars/2027/julijs/'=>%w[town admission],
    '/varda-dienas/'=>%w[unlisted nameday surname], '/dzimsanas-dienu-kalendars/'=>%w[birthday age],
    '/varda-dienas/maijs/'=>%w[unlisted nameday]
  }.freeze

  def sync_routes(rows)
    keep=rows.reject { |row| row['Page family'].start_with?('lv_') }
    urls=keep.map { |row| row['URL path'] }
    raise 'Topic path collision' unless PAGES.length==ITEMS.length && (urls & PAGES.keys).empty?
    raise 'Unknown discovery page' unless (DIRECTORY.keys-urls).empty?
    FILES.each do |key,items|
      raise "Unassigned printable: #{key}" unless ITEMS.key?(key)
      items.each do |f|
        [f,*f['images']].each do |file|
          path=file['src']||file['pdf']
          raise "Invalid printable: #{path}" unless path.start_with?('/downloads/veidnes/') && !path.include?('..') && Digest::SHA256.file('.'+path).hexdigest==file['sha256']
        end
      end
    end
    keep + PAGES.map do |url,t|
      raise "Unlinked page #{url}" unless DIRECTORY.values.flatten.include?(t['id']) || t['kind']=='print'
      refs=t['references'].map { |key| CONFIG['sources'].fetch(key).last }
      {'URL path'=>url, 'Page family'=>'lv_'+t['kind'], 'Latvian title/topic'=>t['title'],
       'Year'=>t['title'].include?('2027') ? '2027' : '', 'Month'=>'', 'Template'=>'planning resource',
       'Index rule'=>'YES if fully checked','Source reference'=>refs.empty? ? 'Original planning worksheet or calculation' : refs.join(', '),
       'Required behavior'=>t['description']}
    end
  end

  def h(t); CGI.escapeHTML(t.to_s); end
  def source(key,label=nil)
    title,url=CONFIG['sources'].fetch(key)
    %(<a href="#{h(url)}">#{h(label||title)}</a>)
  end
  def notes(url)
    t=PAGES.fetch(url)
    names=ROUTES.to_h { |r| [r['URL path'],r['Latvian title/topic']] }
    {'heading'=>t['notes'].first,'paragraphs'=>t['notes'].drop(1),'icon'=>t['icon'],
     'related'=>t['related'].map { |dest| {'title'=>names.fetch(dest),'url'=>dest} },
     'sources'=>t['references'].map { |ref| name,link=CONFIG['sources'].fetch(ref);{'title'=>name,'url'=>link} }}
  end
  def example(url)
    t=PAGES.fetch(url);title,lead,a,b=t['example']
    {kind:'check',kicker:t['group'],title:title,lead:lead,items:[a,b]}
  end
  def connections(path)
    if path=='/visi-riki/'
      sections=ITEMS.values.reject { |v| v['kind']=='hub' }.group_by { |v| v['group'] }.map do |label,rows|
        %(<div><h3>#{h(label)}</h3>#{rows.map { |t| %(<a href="#{h(t['url'])}">#{h(t['label'])}</a>) }.join}</div>)
      end.join
      return %(<section class="lv-connections lv-directory" id="tematiskie-riki"><h2>Kalendāri, veidnes un aprēķini</h2><p><a href="/drukajamas-veidnes/">Visas A4 veidnes drukāšanai</a></p><div class="lv-link-columns">#{sections}</div></section>)
    end
    ids=DIRECTORY[path]
    return '' unless ids
    cards=ids.map do |id|
      t=ITEMS.fetch(id)
      %(<a href="#{h(t['url'])}"><span>#{h(t['label'])}</span><small>#{h(t['stat'])}</small></a>)
    end.join
    label={'/valsts-parbaudes-darbi/'=>'Eksāmeni un monitorings pa klasēm','/nozimigas-dienas/'=>'Vēl 2027. gada notikumu kalendāri','/sejas-kalendars/'=>'Sējas datums pēc plānotās izstādīšanas','/skolas-brivlaiki/'=>'Mācību gada plāns un pārbaudījumi','/nodoklu-kalkulators/'=>'Algas salīdzinājums un termiņi'}[path]||'Noderēs plānošanai'
    %(<section class="lv-connections"><h2>#{h(label)}</h2><div class="lv-link-grid">#{cards}</div></section>)
  end

  # Only local, published pages and reviewed reference IDs can be used in copy.
  def linked_copy(text)
    text.split(/(\[[^\]]+\]\([^)]+\))/).map do |part|
      link = part.match(/\A\[([^\]]+)\]\(([^)]+)\)\z/)
      next h(part) unless link
      label, target = link.captures
      if target.start_with?('@')
        _, url = REFERENCES.fetch(target.delete_prefix('@'))
        raise "Reference needs HTTPS: #{url}" unless url.start_with?('https://')
      else
        raise "Unknown internal page: #{target}" unless target.start_with?('/') && ROUTES.any? { |row| row['URL path']==target }
        url = target
      end
      %(<a href="#{h(url)}">#{h(label)}</a>)
    end.join
  end

  def topic_intro(t, detail)
    art = detail.fetch('art')
    raise "Missing topic art #{art}" unless File.file?("assets/#{art}.svg")
    links = [['darbs',detail.fetch('jump')]]
    links << ['drukat','Rezultātu lapa'] if t['id']=='hockey'
    links << ['atlikums','Aprēķināt atlikumu'] if t['id']=='budget'
    links << ['velejumi','Vēlējumi'] if %w[nameday birthday].include?(t['id'])
    links << ['kartites','24 uzdevumi'] if t['id']=='advent'
    links << ['fieldbook-title','Piemērs'] if links.size == 1
    links << ['jautajumi','Jautājumi']
    navigation = links.map { |target,title| %(<a href="##{target}">#{h(title)}</a>) }.join
    %(<header class="lv-intro">
      <div class="lv-label">#{h(t['group'])} <span aria-hidden="true">/</span> #{h(t['stat'])}</div>
      <h1>#{h(t['title'])}</h1>
      <p>#{h(t['intro'])}</p>
      <img class="lv-topic-art" width="320" height="#{art.start_with?('tools-art/') ? 280 : 260}" alt="" src="/assets/#{art}.svg?v={{ site.data.build.asset_version }}">
      <nav class="lv-topic-nav" aria-label="Šajā lapā">#{navigation}</nav>
    </header>)
  end

  def answers(detail)
    items = detail.fetch('faq').map do |q|
      %(<details><summary><h3>#{h(q.fetch('question'))}</h3></summary><p>#{linked_copy(q.fetch('answer'))}</p></details>)
    end.join
    %(<section class="lv-faq" id="jautajumi" aria-labelledby="lv-faq-title"><h2 id="lv-faq-title">Biežāk uzdotie jautājumi</h2><div>#{items}</div></section>)
  end

  def reading_tip(detail)
    %(<section class="lv-context" aria-labelledby="lv-context-title"><h2 id="lv-context-title">#{h(detail.fetch('title'))}</h2><p>#{linked_copy(detail.fetch('tip'))}</p></section>)
  end

  def topic_body(t,content)
    id = t.fetch('id')
    detail = DETAILS.fetch(id)
    section = %(<div class="lv-action-area" id="darbs">#{content}</div>)
    section += reading_tip(detail) unless %w[surname unlisted].include?(id)
    %(<article class="lv-topic" data-lv-topic="#{id}">
      #{topic_intro(t,detail)}#{section}</article>
      {% include practical.html %}
      {% include page-guide.html %}
      #{answers(detail)})
  end

  def render(t)
    id=t['id']
    content = case id
    when 'hub' then gallery
    when *EXAM_IDS then exams(id)
    when 'nameday','birthday' then greeting(id)
    when 'graves' then graves+reminder(id)
    when 'unlisted','surname' then names(id)+reminder(id)
    when 'quarter' then quarters
    when 'accounting' then accounting
    when *ACTIVITIES['events'].keys then event_list(id)
    when *CROPS.keys then calculation(id)
    else t['kind']=='tool' ? calculation(id) : ''
    end
    if FILES[id]
      sheet=prints(t)
      content = id=='hockey' ? content+sheet : sheet+content
      content+=calculation(id) if id=='budget'
      content+=advent if id=='advent'
    end
    raise "Missing activity #{id}" if content.empty?
    return topic_body(t,content) unless id=='hub'
    %(<article class="lv-topic" data-lv-topic="#{id}">
      <header class="lv-intro"><div class="lv-label">#{h(t['group'])} <span aria-hidden="true">/</span> #{h(t['stat'])}</div>
      <h1>#{h(t['title'])}</h1><p>#{h(t['intro'])}</p></header>#{content}
      </article>)
  end

  def photo(asset,alt,extra='')
    %(<img src="#{h(asset['src'])}" width="#{asset['width']}" height="#{asset['height']}" alt="#{h(alt)}" #{extra}>)
  end
  def gallery
    cards=ITEMS.values.select { |t| t['kind']=='print' }.map.with_index do |t,i|
      file=FILES.fetch(t['id']).first
      %(<a class="lv-sample" data-group="#{h(t['group'])}" href="#{h(t['url'])}"><div>#{photo(file['images'].first,t['label']+' A4 paraugs',i<3 ? '' : 'loading="lazy"')}</div>
      <span>#{h(t['group'])}</span><h2>#{h(t['label'])}</h2><p>#{h(t['stat'])} · #{file['width']>file['height'] ? 'Horizontāli' : 'Vertikāli'}</p></a>)
    end.join
    groups=ITEMS.values.select { |t| t['kind']=='print' }.map { |t| t['group'] }.uniq
    %(<div class="lv-controls" data-lv-groups hidden>#{(['Visas']+groups).map.with_index{|v,i| %(<button type="button" aria-pressed="#{i.zero?}" data-group-button="#{h(v)}">#{h(v)}</button>)}.join}</div><div class="lv-gallery">#{cards}</div>)
  end
  PRINT_TITLES = {
    'annual'=>'Gada pārskats vienā lapā', 'timesheet'=>'Darba laika tabele PDF un Excel formātā',
    'leave'=>'Komandas atvaļinājumi pa dienām', 'study'=>'Semestra lapa deviņiem kursiem',
    'ab'=>'Abu nedēļu saraksts vienā lapā', 'books'=>'Viena lapa katrai grāmatai',
    'homework'=>'Nedēļas uzdevumi un termiņi', 'budget'=>'Plānotie un faktiskie izdevumi',
    'meals'=>'Ēdienreizes un pirkumi septiņām dienām', 'habits'=>'Mēneša lapa paradumu uzskaitei',
    'garden'=>'Pieraksti no sējas līdz ražai', 'chores'=>'Darbu sadalījums pa nedēļas dienām',
    'advent'=>'Izgriežamas kartītes divās A4 lapās', 'school'=>'Abi semestri vienā lapā',
    'hockey'=>'Spēļu lapa rezultātiem'
  }.freeze

  def prints(t)
    all=FILES.fetch(t['id'])
    selector=all.size==1 ? '' : select_input('sheet',all.size==12 ? 'Mēnesis' : 'Lapas virziens',all.map.with_index { |f,i| [i.to_s, f['label']] })
    files=all.map.with_index do |file,i|
      name=t['label']+(all.size>1 ? ' · '+file['label'] : '')
      visual=file['images'].map.with_index { |img,j| photo(img,name+" — #{j+1}. lapa",i.zero? ? '' : 'loading="lazy"') }.join
      extra=t['id']=='timesheet' ? '<a class="button" download href="/downloads/veidnes/timesheet/darba-laiks-2027.xlsx">Excel · viss gads</a>' : ''
      note=file['width']>file['height'] ? 'Horizontāli' : 'Vertikāli'
      %(<div class="lv-sheet" data-sheet="#{i}" #{'hidden' if i>0}>
        <a class="lv-paper" href="#{h(file['pdf'])}" aria-label="Atvērt PDF, #{h(name)}" target="_blank" rel="noopener">#{visual}</a>
        <div class="lv-sheet-actions"><p class="lv-file-title">#{h(name)}</p><p class="lv-file-meta">A4 · #{note} · #{file['pages']==1 ? '1 lapa' : '2 lapas'} · #{(file['bytes']/1024.0).ceil} KB</p>
        <div class="lv-buttons"><a class="button primary" href="#{h(file['pdf'])}" download>Lejupielādēt PDF</a><a class="button" href="#{h(file['pdf'])}" target="_blank" rel="noopener">Atvērt drukāšanai</a>#{extra}</div>
        <p class="lv-sub">#{t['id']=='hockey' ? 'Rezultātu ailēs pirmais ir Latvijas izlases vārtu skaits.' : 'Drukājot izvēlies A4 formātu. Ja trūkst malas, pielāgo mērogu lapai.'}</p></div></div>)
    end.join
    fallback=all.size==1 ? '' : '<noscript>'+all.map{|v|%(<a href="#{v['pdf']}">#{v['label']} · PDF</a>)}.join(' · ')+'</noscript>'
    %(<section class="lv-workbench lv-download" id="drukat"><div class="lv-top"><h2>#{h(PRINT_TITLES.fetch(t['id']))}</h2>#{selector}</div>#{files}#{fallback}</section>)
  end
  def advent
    %(<details class="lv-workbench"><summary id="kartites">Visi 24 uzdevumi</summary><ol>#{ACTIVITIES['tasks'].map{|line|"<li>#{h(line)}</li>"}.join}</ol></details>)
  end
  def select_input(name,label,choices)
    %(<label>#{h(label)}<select name="#{h(name)}">#{choices.map { |key,value| %(<option value="#{h(key)}">#{h(value||key)}</option>) }.join}</select></label>)
  end
  def input(name,label,value,type='text',params='')
    %(<label>#{h(label)}<input type="#{type}" name="#{name}" value="#{h(value)}" #{params} required></label>)
  end
  def money(name,label,value,max=1_000_000)
    input(name,label,value,'number',%(step="0.01" min="0" max="#{max}" inputmode="decimal"))
  end
  def number(name,label,value,min,max)
    input(name,label,value,'number',%(step="1" min="#{min}" max="#{max}"))
  end
  def day(name,label,value)
    input(name,label,value,'date','min="1901-01-01" max="2099-12-31"')
  end
  def output(fallback)
    %(<output aria-live="polite" class="lv-result" data-lv-result>#{h(fallback)}</output>)
  end
  def calculation(id)
    fields,heading,example=case id
    when 'budget'
      [money('pay','Ienākumi, €',1800)+money('housing','Mājoklis, €',670)+money('expense','Citi izdevumi, €',800)+money('save','Uzkrājumi, €',150),'Mēneša atlikums','Piemērs: no 1800 € pēc izdevumiem un uzkrājumiem paliek 180 €.']
    when 'gmi'
      [number('people','Cilvēku skaits',3,1,100)+money('income','Izvērtētie ienākumi, €',350),'Salīdzini ienākumus ar slieksni','Trīs cilvēkiem slieksnis ir 497 €. Ja ienākumi ir 350 €, starpība ir 147 €.']
    when 'hourly'
      [select_input('mode','Aprēķināt',[['hour','Stundas likmi'],['pay','Mēneša algu']])+money('gross','Bruto alga, €',1600)+money('rate','Stundas likme, €',10)+number('hours','Apmaksātās stundas',160,0,744)+number('minutes','Papildu minūtes',0,0,59),'Samaksa par nostrādāto laiku','1600 € par 160 stundām ir 10 € stundā.']
    when 'raise'
      [money('before','Pašreizējā bruto alga, €',1500,8775)+money('after','Piedāvātā bruto alga, €',1700,8775)+select_input('book','Algas nodokļa grāmatiņa',[['yes','Iesniegta'],['no','Nav iesniegta']])+number('dependents','Apgādājamie',0,0,10),'Divu mēnešalgu salīdzinājums','Ja bruto alga palielinās no 1500 līdz 1700 €, standarta piemēra neto starpība ir 133,36 €.']
    when 'hours'
      [input('from','Sākums','08:30','time')+input('to','Beigas','17:00','time')+select_input('next','Beigu diena',[['0','Tajā pašā dienā'],['1','Nākamajā dienā']])+number('pause','Pārtraukums minūtēs',30,0,1440),'Laika starpība','No 08.30 līdz 17.00 bez 30 minūšu pauzes ir astoņas stundas.']
    when 'weeks'
      [select_input('mode','Darbība',[['between','Laiks starp datumiem'],['add','Pieskaitīt nedēļas'],['subtract','Atņemt nedēļas']])+day('start','Sākuma datums','2027-03-01')+day('end','Beigu datums','2027-03-15')+select_input('inclusive','Skaitīšana',[['no','Datumu starpība'],['yes','Ieskaitot abas dienas']])+number('weeks','Nedēļu skaits',2,0,10000),'Datumi un nedēļas','No 1. līdz 15. martam paiet divas nedēļas.']
    when 'age'
      [day('birth','Dzimšanas datums','2000-05-20')+day('compare','Vecums datumā','2027-05-20')+'<button data-today type="button">Šodien</button>','Pilni gadi, mēneši un dienas','Norādi datumu, kurā aprēķināt vecumu.']
    when 'zones'
      zones={'Europe/London'=>'Londona','Europe/Helsinki'=>'Helsinki','Europe/Berlin'=>'Berlīne','Europe/Vilnius'=>'Viļņa','Europe/Tallinn'=>'Tallina','Europe/Ljubljana'=>'Ļubļana','Europe/Warsaw'=>'Varšava','Europe/Stockholm'=>'Stokholma','Europe/Dublin'=>'Dublina','Europe/Madrid'=>'Madride','Europe/Paris'=>'Parīze','America/New_York'=>'Ņujorka','America/Chicago'=>'Čikāga','America/Los_Angeles'=>'Losandželosa','Asia/Tokyo'=>'Tokija','Asia/Kolkata'=>'Deli','Asia/Dubai'=>'Dubaija','Australia/Sydney'=>'Sidneja'}
      [day('day','Datums Rīgā','2027-01-15')+input('time','Laiks Rīgā','09:00','time')+select_input('city','Salīdzināt ar',zones)+'<button data-now type="button">Tagad</button>','Vietējais laiks citā pilsētā','15. janvārī plkst. 09.00 Rīgā ir plkst. 07.00 Londonā.']
    when 'golden'
      cities=CITIES.map { |c| [c['lat'].to_s+','+c['lon'].to_s,c['name']] }
      [select_input('city','Pilsēta',cities)+day('day','Datums','2027-01-01')+'<div class="lv-buttons"><button data-today type="button">Šodien</button><button data-tomorrow type="button">Rīt</button></div>','Gaisma fotografēšanai','Izvēlies pilsētu un dienu, lai salīdzinātu rīta un vakara gaismu.']
    else
      initial,delay,caption=CROPS.fetch(id)
      [day('target',caption,initial)+number('days','Dienu skaits dēstiem',delay,1,365),'Sējas datuma aprēķins',"No izstādīšanas datuma atskaiti #{delay} dienas. Tas ir orientieris, nevis salnu prognoze."]
    end
    %(<section class="lv-workbench lv-calculation"#{' id="atlikums"' if id=='budget'}><h2>#{heading}</h2><form data-lv-calc method="dialog" autocomplete="off"><div class="lv-fields">#{fields}</div>
      #{output(example)}<div class="lv-buttons"><button type="submit" class="primary">Aprēķināt</button><button type="reset">Atjaunot piemēru</button></div></form></section>)
  end

  def table(caption,headings,rows)
    # Repeat the column labels within cells only when the layout stacks on a phone.
    n = headings.length - 1
    columns = headings.drop(1).cycle
    raise "Incomplete rows for #{caption}" unless rows.scan('<td>').length == rows.scan('<tr ').length * n
    rows = rows.gsub('<td>') { %(<td><span class="lv-mobile-label" aria-hidden="true">#{h(columns.next)}</span>) }
    %(<div class="lv-table-wrap" role="region" tabindex="0" aria-label="#{h(caption)}"><table class="lv-table"><caption>#{h(caption)}</caption><thead><tr>#{headings.map{|s|%(<th scope="col">#{h(s)}</th>)}.join}</tr></thead><tbody>#{rows}</tbody></table></div>)
  end
  def cells(values,attrs='')
    %(<tr #{attrs}>#{values.map.with_index { |v,i| i.zero? ? %(<th scope="row">#{v}</th>) : "<td>#{v}</td>" }.join}</tr>)
  end
  def dmy(iso); Date.iso8601(iso).strftime('%d.%m.%Y.');end
  def datelabel(start,finish=nil)
    a=Date.iso8601(start)
    b=Date.iso8601(finish||start)
    range=a==b ? "#{a.day}." : "#{a.day}.–#{b.day}."
    label=a.month==b.month ? "#{range} #{MONTH[a.month-1]}" : "#{dmy(start)}–#{dmy(finish)}"
    %(<time datetime="#{start}">#{h(label)}</time>#{a==b ? "<small>#{DAYS[a.cwday-1]}</small>" : ''})
  end
  def meta_json(hash)
    h(JSON.generate(hash))
  end
  def calendar_action(label)
    %(<div class="lv-buttons"><button class="primary" type="button" data-lv-ics hidden>#{h(label)} · ICS</button><span role="status" data-lv-status></span></div>)
  end
  def event_list(id)
    hockey=id=='hockey'
    title={'hockey'=>'A grupas spēles Manheimā','town'=>'Pilsētu svētku nedēļas nogales','opendays'=>'Izstāde un atvērto durvju diena','fair'=>'Tirdziņi un izstādes','admission'=>'Latvijas Universitātes uzņemšanas termiņi'}.fetch(id)
    head=hockey ? ['Datums','Spēle','Latvijā','Manheimā'] : ['Datums','Norise',id=='admission' ? 'Kas jāņem vērā' : 'Vieta']
    entries=ACTIVITIES['events'].fetch(id)
    selector=select_input('eventIndex',hockey ? 'Spēle' : 'Norise',[['','Visi datumi']]+entries.map.with_index { |row,i| [i.to_s,row[2]] })
    rows=entries.map.with_index do |(start,finish,title_text,place,key,hour,code),i|
      first=datelabel(start,finish)
      if hockey
        other=(DateTime.parse(start+'T'+hour+'+03:00')-Rational(1,24)).strftime('%H.%M')
        values=[first, "#{h(title_text)}<small>LAT · #{h(code)}</small>","<strong>#{hour.tr(':','.')}</strong>",other]
      else
        first+="<strong>#{hour.tr(':','.')}</strong>" if hour
        values=[first,source(key,title_text),h(place)]
      end
      event={day:start,end:finish,title:title_text,time:hour}
      if id=='admission'
        event[:title]='LU · '+title_text
        event[:note]=place
      else
        event[:place]=place
      end
      cells(values,%(data-event-index="#{i}" data-lv-event="#{meta_json(event)}"))
    end.join
    caption=hockey ? '2027. gada maijs · spēļu sākuma laiki' : '2027. gads · Latvijas laiks'
    detail=hockey ? 'Spēles ilgums nav fiksēts. Saglabāti sākuma laiki.' : 'Pirms došanās pārbaudi rīkotāja ziņas. Lejupielādētais fails neatjaunojas automātiski.'
    %(<section class="lv-workbench"><h2>#{h(title)}</h2><div data-lv-filters class="lv-fields" hidden>#{selector}</div><p data-lv-count role="status"></p>#{table(caption,head,rows)}#{calendar_action(hockey ? 'Saglabāt spēļu laikus' : 'Saglabāt datumus')}<p class="lv-sub">#{detail}</p></section>)
  end

  def exams(id)
    data=LATVIA_VERIFIED.fetch('education').fetch('exams')
    records=data.select do |r|
      case id
      when 'grade9' then r['grade']==9 && r['kind']=='Centralizētais eksāmens'
      when 'grade12' then !r.key?('grade') && r['scope']=='Vispārējā vidējā izglītība' && r['kind']=='Centralizētais eksāmens'
      when 'monitor' then r['kind']=='Monitoringa darbs'
      end
    end
    levels=records.filter_map { |v| v['level'] }.uniq
    extra=if id=='grade12'
      select_input('level','Līmenis',[['','Visi līmeņi']]+levels)
    elsif id=='monitor'
      select_input('grade','Klase',[['','Visas klases']]+records.map { |e| e['grade'] }.uniq.sort.map { |v| [v.to_s,"#{v}. klase"] })
    else '' end
    extra+=select_input('subject','Priekšmets',[['','Visi priekšmeti']]+records.map { |r| r['subject'] }.uniq.sort)
    extra+=select_input('session','Norise',[['','Visas norises']]+records.map { |r| r['session'] }.uniq)
    # Keep the official order for sessions and levels sharing the same date and subject.
    ordered=records.each_with_index.sort_by do |v,index|
      [(v['dates']||v['dateOptions']||[v['start']]).first,v['subject'],v['part'].to_s,index]
    end
    rows=ordered.map do |e,_|
      dates=e['dates']||e['dateOptions']||[e.fetch('start')]
      end_date=e['end']||(e['dates'] && dates.size>1 ? dates.last : nil)
      if !e['dateOptions'] && e['dates']
        raise 'Non-consecutive exam days' unless (Date.iso8601(dates.last)-Date.iso8601(dates.first)).to_i==dates.size-1
      end
      choice=e['dateOptions'] ? dates.map { |day| dmy(day) }.join(' vai ') : datelabel(dates.first,end_date)
      info=[e['part'],e['level'] && e['level']+' līmenis', e['grade'] && "#{e['grade']}. klase"].compact
      subject=h(e['subject'])+"<small>#{h(info.join(' · '))}</small>"
      variant=e['dateOptions'] ? ' · vienu datumu apstiprina skola' : end_date ? ' · norises periods' : ''
      session=h(e['session'])+h(variant)
      attrs=%(data-grade="#{e['grade']}" data-level="#{h(e['level'])}" data-session="#{h(e['session'])}" data-subject="#{h(e['subject'])}" data-exam-row)
      if e['dateOptions']
        session+="<small>Datumu kalendārā pievieno pēc saskaņošanas.</small>"
      else
        title=([e['subject']]+info+[e['session']]).join(' · ')+(end_date ? ' · periods' : '')
        attrs+=%( data-lv-event="#{meta_json({day:dates.first,end:end_date,title:title})}")
      end
      cells([choice,subject,session],attrs)
    end.join
    %(<section class="lv-workbench"><h2>#{id=='monitor' ? 'Monitoringa darbu grafiks' : 'Centralizēto eksāmenu grafiks'}</h2>
    <div class="lv-fields" data-lv-filters hidden>#{extra}</div><p data-lv-count role="status"></p>
    #{table('2027. gada pārbaudījumi',['Datums','Pārbaudījums','Norise'],rows)}
    #{calendar_action('Saglabāt atlasītos datumus')}
    <p class="lv-sub">Ja norādīts periods, failā tas saglabāts pilnā garumā. Ja iespējams viens no diviem datumiem, ierakstu failā neiekļauj. Precīzu norises laiku uzzini skolā.</p></section>)
  end

  def quarters
    months=WORK_CALENDAR_SNAPSHOTS.fetch('2027').fetch('months')
    rows=months.each_slice(3).map.with_index do |slice,n|
      cells(["#{n+1}. ceturksnis",dmy(slice.first['from'])+'–'+dmy(slice.last['to']),slice.sum{|m|m['work']},slice.sum{|m|m['hours']}])
    end.join
    dataset=months.map.with_index { |m,i| {month:MONTH_NAMES[i],hours:m['hours'],days:m['work'],shorter:m['rows'].select{ |r| r['shortened'] }.map { |r| dmy(r['date']) }} }
    %(<section class="lv-workbench"><h2>Darba laiks ceturkšņos</h2>
    #{table('2027. gada pārskats',['Ceturksnis','Periods','Darba dienas','Stundas'],rows)}
    <div class="lv-top" data-lv-quarters="#{meta_json(dataset)}">#{input('quarter','Izvēlies datumu','2027-01-01','date','min="2027-01-01" max="2027-12-31"')}</div>
    #{output('Pirmais ceturksnis sākas 1. janvārī un beidzas 31. martā.')}</section>)
  end
  def accounting
    work=WORK_CALENDAR_SNAPSHOTS.fetch('2027')
    days=work.fetch('rows').to_h { |r| [r['date'],r['work']] }
    rows=(1..12).map do |month|
      [[17,'Darba devēja ziņojums','job'],[20,'PVN deklarācija','vat'],[23,'Darba devēja VSAOI','job'],[23,'PVN maksājums','vat']].map do |day,title,type|
        nominal=Date.new(2027,month,day)
        actual=nominal
        actual+=1 until days.fetch(actual.iso8601)
        diff=actual==nominal ? 'Darbdiena' : "Pamatdatums #{dmy(nominal.iso8601)}"
        event={day:actual.iso8601,title:title+' · par iepriekšējo periodu'}
        scope=type=='job' ? 'job' : (month-1)%3==0 ? 'vat vatq' : 'vat'
        cells([datelabel(actual.iso8601),title,diff],%(data-account="#{scope}" data-month="#{month}" data-lv-event="#{meta_json(event)}"))
      end.join
    end.join
    filter=select_input('type','Grafiks',[['job','Darba devējs'],['vat','PVN par mēnesi'],['vatq','PVN par ceturksni']])
    filter+=select_input('month','Termiņa mēnesis',[['','Viss gads']]+MONTH_NAMES.map.with_index{|m,n|[(n+1).to_s,m]})
    %(<section class="lv-workbench"><h2>Pārskatu un maksājumu termiņi</h2>
      <div class="lv-fields" data-lv-filters hidden>#{filter}</div><p data-lv-count role="status"></p>
      #{table('Vispārīgie termiņi par iepriekšējo periodu 2027. gadā',['Datums','Pienākums','Piezīme'],rows)}
      #{calendar_action('Saglabāt atlasītos termiņus')}
      <p class="lv-sub">Izmanto šo sarakstu plānošanai. Konkrētos pienākumus un izņēmumus pārbaudi <a href="https://eds.vid.gov.lv/">VID EDS</a>.</p></section>)
  end

  def graves
    rows=[['Ludzas novads','ludza','Draudzes sarakstā meklē kapsētas nosaukumu un izvēlētā gada ierakstu.'],
      ['Balvu novads','vilaka','Viļakas un apkārtnes draudžu paziņojumā pārbaudi, kurai vietai dots laiks.'],
      ['Ķekavas novads','kekava','Novada paziņojuma arhīvs. Jaunās vasaras datumi jāprecizē pašvaldībā.'],
      ['Ropažu novads','ropazi','Iepriekšējā grafika piemērs. Pārbaudi aktuālo pagastu un draudzi.']]
    %(<section class="lv-workbench"><h2>Kur atrast paziņojumu?</h2>
    #{table('Paziņojumi un arhīvi. 2027. gada datumi vēl jāapstiprina',['Novads','Avots','Pārbaude'],rows.map{|name,ref,desc|cells([name,source(ref),desc])}.join)}</section>)
  end
  def names(id)
    detail = DETAILS.fetch(id)
    search = if id=='unlisted'
      %(<form class="lv-fields" action="/varda-dienas/" method="get"><label>Vārds<input type="search" name="q" required maxlength="60" placeholder="Piemēram, Aleksa"></label><button type="submit" class="primary">Meklēt vārdu</button></form>)
    else
      ''
    end
    %(<section class="lv-lookup"><h2>#{h(detail.fetch('title'))}</h2><p>#{linked_copy(detail.fetch('tip'))}</p>#{search}
      <div class="lv-week-preview" data-lv-week hidden>
        <time aria-live="polite"></time><div aria-hidden="true"></div>
      </div></section>)
  end
  def reminder(id)
    title,day_value={'surname'=>['Ģimenes uzvārda diena','2027-08-03'],'unlisted'=>['Neierakstīto vārdu diena','2027-05-22'],'graves'=>['Kapusvētki','']}.fetch(id)
    place=id=='graves' ? input('place','Kapsēta un pagasts','','text','maxlength="90"') : ''
    hour=id=='graves' ? input('time','Sākuma laiks','','time') : ''
    %(<section class="lv-workbench" data-reminder hidden><h2>#{id=='graves' ? 'Atgādinājums par kapusvētkiem' : 'Personīgs atgādinājums'}</h2><div class="lv-fields">#{input('title','Ieraksta nosaukums',title,'text','maxlength="90"')}#{place}#{day('day','Datums',day_value)}#{hour}</div>#{calendar_action('Saglabāt kalendārā')}<p class="lv-sub">Ievadīto informāciju izmanto tikai faila sagatavošanai tavā ierīcē.</p></section>)
  end
  def greeting(id)
    texts=ACTIVITIES['greetings'].fetch(id)
    title=id=='nameday' ? 'Priecīgu vārda dienu!' : 'Daudz laimes dzimšanas dienā!'
    options=texts.map.with_index { |v,n| %(<li><p>#{h(v)}</p><button type="button" data-pick="#{n}" hidden>Lietot kartītē</button></li>) }.join
    %(<section class="lv-workbench"><h2>Izveido savu kartīti</h2><div class="lv-greeting" hidden><div class="lv-fields">
    <label>Uzruna<input name="person" maxlength="28" placeholder="Piemēram, Līga!"></label>
    <label>Teksts<textarea name="message" rows="4" maxlength="230">#{h(texts.first)}</textarea></label>
    <label>Paraksts<input name="sender" maxlength="38" placeholder="Tavs vārds"></label>
    #{select_input('style','Noformējums',[['wine','Bordo un zelts'],['mint','Zaļš un krēmkrāsa'],['navy','Zils un sudrabs']])}
    <div class="lv-buttons"><button class="primary" type="button" data-card-save>Saglabāt PNG</button><button type="button" data-card-copy>Kopēt tekstu</button></div>
    <span data-lv-status role="status"></span></div>
    <canvas width="1200" height="1200" data-title="#{title}" role="img" aria-label="Apsveikuma priekšskatījums"></canvas></div></section>
    <section class="lv-workbench" id="velejumi"><h2>Seši īsi vēlējumi</h2><ol class="lv-wishes">#{options}</ol></section>)
  end
end
