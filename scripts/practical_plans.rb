# frozen_string_literal: true
require 'date'
require 'json'
require 'open3'
require 'set'
require_relative 'fieldnotes'
require_relative 'page_reading_notes'

# These are useful without JS. Controls adjust the published examples locally.
# No personal events, location lookups or external requests are used at build time.
class PracticalPlans
  MONTHS = PageReadingNotes::MONTHS
  GEN = PageReadingNotes::GEN
  LOC = PageReadingNotes::LOC
  SLUGS = PageReadingNotes::SLUGS
  DAYS = PageReadingNotes::DAYS
  LABOUR = 'https://likumi.lv/ta/id/26019-darba-likums'
  OFFICIAL = 'https://likumi.lv/ta/id/72608-par-svetku-atceres-un-atzimejamam-dienam'
  SCHOOL = 'https://www.izm.gov.lv/lv/media/35288/download?attachment=#page=14'
  ASTRONOMY = 'https://aa.usno.navy.mil/faq/RST_defs'
  SONG = 'https://likumi.lv/ta/id/367734-par-xxviii-visparejo-latviesu-dziesmu-un-xviiideju-svetku-norises-laiku'
  SUMMER_TIME = 'https://eur-lex.europa.eu/legal-content/LV/TXT/?uri=CELEX:52026XC01660'
  def self.sky_data
    result, error, status = Open3.capture3(ENV.fetch('NODE', 'node'), 'scripts/practical_sky.mjs')
    raise "Cannot render sky examples: #{error}" unless status.success?
    JSON.parse(result)
  end

  def initialize(data:, work:, cities:, notes:, sky: self.class.sky_data)
    @calendar = data
    @work = work
    @by_date = work.values.flat_map { |v| v.fetch('rows') }.to_h { |r| [r['date'],r] }
    @holidays = data.fetch('holidays').group_by { |r| r['date'] }
    @phases = data.fetch('moon').to_h { |r| [r['date'], r] }
    @names = data.fetch('names').group_by { |r| [r['month'],r['day']] }
    @names_by_person = data.fetch('names').group_by { |r| r['name'] }
    @cities = cities.to_h { |c| [c['id'],c] }
    @notes = notes
    raise 'Incomplete coverage of city field notes' unless @cities.keys.sort == LatviaFieldnotes::SIGHTS.keys.sort
    @sky = sky.fetch('registry')
    @riga = sky.fetch('riga')
    @templates = %w[gada-a3 menesa-a3].flat_map { |dir| JSON.parse(File.read("downloads/#{dir}/manifest.json")).fetch('items') }
    @details = LatviaFieldnotes.rows('subjects',4)
  end

  def build(records)
    @urls = records.to_h { |r| [r[:url], r[:title]] }
    @drafts = @details.keys.to_set
    plans = records.to_h do |row|
      path, family = row.values_at(:url, :family)
      plan = for_route(path, family)
      raise "No useful content for #{path}" if !plan || plan[:title].to_s.empty? || plan[:lead].to_s.empty?
      plan[:links].to_a.each do |link|
        target = link[:url]
        raise "Check #{path} -> #{target}" unless target.start_with?('https://') || (@urls.key?(target.split('?').first) && target != path)
      end
      [path, plan]
    end
    raise "Unused planning notes: #{@drafts.to_a}" unless @drafts.empty?
    repeated = plans.group_by { |_,plan| JSON.generate(plan) }.values.select { |v| v.size > 1 }
    raise "Duplicate plan: #{repeated.map { |v| v.map(&:first) }}" unless repeated.empty?
    plans
  end

  def for_route(url, family)
    parts = url.split('/').drop(1)
    year = parts[1].to_i
    month_index = SLUGS.index(parts.last)
    m = month_index && month_index+1
    case family
    when 'iso_week' then week(year,parts.last.to_i)
    when 'sun_city','moon_city' then city(parts.last,family=='sun_city')
    when 'print_index','print_month' then print_plan(year,m)
    when 'calendar_month','work_month','work_year' then frequency(year,m,family!='calendar_month')
    when 'holiday_month','holiday_year','long_weekends' then holidays(year,m,family=='long_weekends')
    when 'lunar_month','lunar_year' then moon(year,m)
    when 'name_calendar','name_day_month' then names(@notes.fetch(url).fetch('basis'))
    when 'year','month_index','week_index','memorial_year' then compare(year,family)
    when 'school_academic','school_year_calendar' then school(year,family)
    else
      return homepage if url == '/'
      return memorial(m) if parts.first == 'atceres-dienas' && m
      note_for(url, family)
    end
  end

  def link(url, label)
    {url: url, label: label}
  end
  def table(label, main, detail, **values)
    {label: label, main: main, detail: detail}.merge(values)
  end
  def month_name(y,m)
    m ? "#{y}. gada #{GEN[m-1]}" : "#{y}. gada"
  end
  def date_text(value)
    d = value.is_a?(Date) ? value : Date.iso8601(value)
    "#{d.day}. #{MONTHS[d.month-1]}"
  end
  def on_date(iso)
    d = Date.iso8601(iso)
    "#{d.day}. #{LOC[d.month-1]}"
  end
  def short(d)
    d = Date.iso8601(d) unless d.is_a?(Date)
    d.strftime('%d.%m.')
  end
  def month_path(area,y,m=nil)
    "/#{area}/#{y}/#{m ? SLUGS[m-1]+'/' : ''}"
  end
  def hours(minutes)
    h, min = minutes.divmod(60)
    min.zero? ? "#{h} h" : "#{h} h #{min} min"
  end

  def week(y,w)
    first = Date.commercial(y,w)
    days = (first..first+6).to_a
    notes = days.map do |day|
      key = day.iso8601
      work = @by_date[key]
      phase = @phases[key]
      events = Array(@holidays[key]).map { |x| x['title'] }
      events << "#{phase['phase']} plkst. #{phase['time']}" if phase
      events << "Rīgā Saule riet plkst. #{@riga[key]['set']}" if @riga[key]
      people = Array(@names[[day.month,day.day]]).select { |n| n['kind']=='traditional' }
      events << "Vārda dienu svin: #{people.map { |n| n['name'] }.join(', ')}" if people.any?
      label = if !work then 'Ārpus stundu aprēķina'
              elsif work['work'] then work['shortened'] ? '7 h pirms svētkiem' : "#{work['hours']} h"
              else 'Brīvdiena'
              end
      table("#{DAYS[day.cwday-1].capitalize}, #{short(day)}",label,events.join(' · '),amount: work&.fetch('hours'))
    end
    total = notes.sum { |r| r[:amount].to_i }
    sources = [link('/varda-dienas/', 'Vārdu saraksti un to avots'),link('/saullekts-saulriets/riga/','Rīgas saulrieta aprēķins')]
    sources << link(SONG,'Ministru kabineta rīkojums par Dziesmu un deju svētkiem') if y == 2028 && (26..28).cover?(w)
    sources << link(SUMMER_TIME,'Eiropas Komisijas vasaras laika grafiks') if [3,10].include?(days.last.month) && (days.last+7).month != days.last.month
    sources << link(@calendar.fetch('school').first.fetch('source'),'2026./2027. mācību gada noteikumi') if y==2027 && [9,10,22,23,24].include?(w)
    if y<=2030 && days.any? { |d| @phases.key?(d.iso8601) }
      sources << link(month_path('meness-kalendars',y),'Mēness fāzes pēc Latvijas laika')
    end
    covered = y == 2031 ? '30. un 31. decembris 2030. gadā' : "#{short(first)} līdz #{short(days.last)}"
    {kind:'week', title:"Cik laika paliek #{w}. nedēļas darbiem?", kicker:"#{y} · #{covered}",
     lead:"#{total} h piecu darba dienu pamatgrafikā#{y==2031 ? ' tikai par abām 2030. gada dienām' : ''}. Izvēlies dienas, kurās vari strādāt pie sava projekta, un atskaiti sapulču laiku.",
     help:'Piemērs balstīts uz astoņu stundu darba dienu. Darba devēja individuālās maiņas un pārcelšanas nav iekļautas. Vārdi ņemti no Valsts valodas centra tradicionālā saraksta.',
     rows:notes, links:sources}
  end

  def frequency(y,m,working)
    items = @work.fetch(y.to_s)
    schedule = m ? items.fetch('months')[m-1] : items
    weekdays = schedule.fetch('rows').group_by { |r| Date.iso8601(r['date']).cwday }.sort
    weekdays = weekdays.first(5) if working
    details = weekdays.map do |day,list|
      standard = list.select { |d| d['work'] }
      open = working ? standard : list.reject { |r| r['holiday'].any? }
      off = list.select { |r| r['holiday'].any? }
      dates = open.map { |r| short(r['date']) }
      text = if m
        dates.join(' ')
      else
        "Pirmā: #{short(standard.first['date'])} · pēdējā: #{short(standard.last['date'])}"
      end
      text += " · Svētki vai papildu brīvdienas: #{off.map { |r| short(r['date']) }.join(' ')}" unless off.empty?
      table(DAYS[day-1].capitalize,working ? "#{standard.sum { |r| r['hours'] }} h" : "#{open.size} no #{list.size}",text,amount:open.size)
    end
    lead = if working
      "Katrā rindā redzams stundu kopskaits attiecīgajā nedēļas dienā. #{month_name(y,m).capitalize} pamatgrafikā ir #{schedule['hours']} h. Izvēlies, kurā dienā parasti rīko sanāksmi un cik ilgi tā notiek."
    else
      "Ja grupas nodarbība notiek reizi nedēļā, #{month_name(y,m)} plānam salīdzini visas septiņas iespējas. Pirmais skaitlis rāda reizes bez svētkiem, otrais norāda visas reizes. Nedēļas nogales ir pieejamas arī tad, ja pats strādā no pirmdienas līdz piektdienai."
    end
    {kind:working ? 'work' : 'course',title:working ? 'Cik stundu pēc sapulcēm paliek darbam?' : 'Kuru dienu izvēlēties nodarbībām?',
     kicker: m ? "#{MONTHS[m-1].capitalize} #{y}" : "#{y}. gads",lead:lead,rows:details,total:schedule['hours'],
     help:working ? 'Aprēķins paredz vienu tikšanos katrā izvēlētajā darba dienā. Kopējās stundās jau ņemtas vērā saīsinātās dienas. Tas ir darba plānošanas piemērs, nevis algas aprēķins.' : 'Kalendārā svētku un papildu brīvdienās nodarbības šajā piemērā izlaiž. Skolu brīvlaikus un telpu pieejamību noskaidro pie organizētāja.',
     links: [link(month_path('svetku-dienas',y,m),'Pārbaudīt izlaistos datumus'),link(working ? '/mainu-grafiks/' : '/stundu-saraksts/', working ? 'Plānot savas maiņas' : 'Izveidot nodarbību sarakstu')]}
  end

  def print_plan(y,m)
    selection = LatviaFieldnotes.period(y,m).fetch(:design).to_i
    group = @templates.select { |p| p['year']==y && p['month']==m }
    preferred = group.find { |p| p['design']==selection } || raise("Missing template #{y}/#{m}")
    alternative = group.find { |p| p['holidays']!=preferred['holidays'] && p['orientation']!=preferred['orientation'] } || raise("Missing alternative #{y}/#{m}")
    cards = [preferred,alternative].map do |p|
      %w[pdf image preview].each { |key| raise "Missing #{p[key]}" unless File.file?('.'+p.fetch(key)) }
      p.slice('title','preview','pdf','image','width','height').merge('label'=>p['orientation']=='portrait' ? 'Vertikāli' : 'Horizontāli',
        'marks'=>p['holidays'] ? 'Ar svētku atzīmēm' : 'Bez svētku atzīmēm')
    end
    marked,blank = [preferred,alternative].sort_by { |card| card['holidays'] ? 0 : 1 }
    dates = (m ? @work.fetch(y.to_s)['months'][m-1] : @work.fetch(y.to_s))['rows']
    red_days = dates.select { |d| !d['holiday'].empty? }
    guide = if red_days.any?
      "Ja vēlies pats atzīmēt brīvdienas uz veidnes «#{blank['title']}», sāc ar #{short(red_days.first['date'])} un salīdzini to ar veidni «#{marked['title']}». Svētku un papildu brīvdienu datumu skaits šajā periodā ir #{red_days.size}."
    else
      "Visas šā mēneša darba dienas iekrīt ārpus svētkiem. Salīdzini veidņu «#{preferred['title']}» un «#{alternative['title']}» lapas virzienu un nedēļas nogaļu atzīmes. Pirmā sestdiena ir #{short(dates.find { |r| r['weekday']==6 }.fetch('date'))}"
    end
    {kind:'templates',title:"Divas #{month_name(y,m)} izdrukas blakus",kicker:'A3 un A4',
     lead:guide,
     help:'A3 izdrukai izvēlies faktisko izmēru. Uz A4 lapas izvēlies pielāgošanu drukājamajam laukumam. Samazinot A3 līdz A4, katra mala būs aptuveni 71 % no sākotnējā garuma pirms printera apmalēm.',
     cards:cards,links:[link(month_path('kalendars',y,m),'Pārbaudīt dienas interaktīvajā kalendārā')]}
  end

  # Only complete intervals inside the requested month/year. For equal spans
  # propose the earliest one that needs the fewest hours away from work.
  def best_break(rows,budget)
    left = 0
    used = 0
    mins = 0
    chosen = []
    cost = 0
    rows.each_with_index do |r,i|
      used+=1 if r['work']
      mins+=r['hours']
      while used>budget
        used-=1 if rows[left]['work']
        mins-=rows[left]['hours']
        left+=1
      end
      n = i-left+1
      if n > chosen.size || (n==chosen.size && mins < cost)
        chosen = rows[left..i]
        cost = mins
      end
    end
    chosen
  end
  def break_row(items,budget)
    block = best_break(items,budget)
    ask = block.select { |r| r['work'] }.map { |r| short(r['date']) }
    text = ask.empty? ? 'Bez papildu brīvdienām' : "Jāvienojas: #{ask.join(' ')}"
    table("#{block.size} dienas","#{short(block.first['date'])} līdz #{short(block.last['date'])}",text,amount:ask.size)
  end
  def holidays(y,m,long)
    annual = @work.fetch(y.to_s)
    all = annual['months']
    if long
      rows = all.map.with_index do |item,i|
        r=break_row(item['rows'],1)
        r.merge(label:MONTHS[i].capitalize, main:"#{r[:main]} · #{r[:label]}")
      end
      highlight={
        2027=>'Pavasarī un vasarā var iegūt vienāda garuma atpūtu. Pirms Lieldienām saskaņo 25. martu, bet pēc Jāņiem izvēlies 25. jūniju. Abas reizes sanāk piecas dienas pēc kārtas. Martā šim nolūkam pietiek atbrīvot saīsināto ceturtdienu.',
        2028=>'Šoreiz vērts paskatīties arī uz jūliju. Pēc Dziesmu un deju svētku noslēguma 9. jūlijā brīva ir arī pirmdiena. Ja vienojies par brīvu piektdienu, 7. jūliju, iznāk četru dienu brauciens ar iespēju atgriezties dienu pēc noslēguma.',
        2029=>'Lieldienu atpūtu tabula sadala, jo Lielā piektdiena ir 30. martā, bet Otrās Lieldienas jau 2. aprīlī. Savukārt decembrī var palikt viena mēneša robežās. Ar brīvu 21. decembri līdz Otrajiem Ziemassvētkiem iegūsti sešas dienas.',
        2030=>'Decembrī izšķiroša ir pirmdiena, 23. decembris. Tā atdala nedēļas nogali no trim Ziemassvētku dienām. Saskaņojot vienu brīvu darba dienu, no 21. līdz 26. decembrim iznāk sešas brīvas dienas pēc kārtas.'
      }.fetch(y)
      return {kind:'breaks',title:"Kur #{y}. gadā iegūsi visvairāk brīva laika?",kicker:'Viena papildu brīva diena',
       lead:highlight,
       rows:rows,help:'Katrā mēnesī var saskaņot ne vairāk par vienu brīvu darba dienu. Posms nešķērso mēneša robežu. Iekļautas sestdienas, svētdienas un svētku brīvdienas. Individuālais darba grafiks var atšķirties.',links:[link('/atvalinajuma-planotajs/','Salīdzināt brīvi izvēlētus datumus')]}
    end
    items = (m ? all[m-1] : annual).fetch('rows')
    choices=(0..3).map { |limit| break_row(items,limit) }.uniq
    {kind:'breaks',title:"Kad #{m ? "#{y}. gada #{LOC[m-1]}" : "#{y}. gadā"} var atpūsties ilgāk?",kicker:'Četri atpūtas varianti',
     lead:"Pirmajam variantam pietiek ar kalendāra brīvdienām. Pārējos variantos vari saskaņot līdz trim papildu brīvām darba dienām. Salīdzinājums aptver laiku no #{short(items.first['date'])} līdz #{short(items.last['date'])}",
     rows:choices,help:'Pieņemta piecu dienu darba nedēļa. Vienāda ilguma posmiem priekšroka ir mazākam darba stundu skaitam, pēc tam agrākajam datumam. Norādītās dienas nav automātiski piešķirts atvaļinājums.',
     links:[link(month_path('darba-dienu-kalendars',y,m),'Skatīt darba dienu ilgumu'),link('/atvalinajuma-planotajs/','Pārbaudīt posmu pāri mēneša robežai')]}
  end
  def best_view(month)
    month.filter_map { |d| d['view'] }.max_by { |v| [v['minutes'],v['peak']] }
  end
  def viewing_row(v,m)
    return table(MONTHS[m-1].capitalize, 'Nav atbilstoša posma', 'Izmēģini agrāku vakaru vai laiku pēc pusnakts.',amount:0) unless v
    table(date_text(v['date']),"#{v['from']} līdz #{v['until']}", "#{hours(v['minutes'])} · gaišā daļa ap #{v['lit']} % · augstums līdz #{v['peak']}°", amount:v['minutes'])
  end
  def viewing_help
    'SunCalc aprēķins ik pēc 5 minūtēm no civilās krēslas beigām līdz pusnaktij pēc Latvijas laika. Izvēlēti posmi, kuros Mēness centrs ir vismaz 10° virs matemātiskā horizonta. Gaišā daļa aprēķināta posma vidū. Mākoņi, ēkas un reljefs var aizsegt skatu.'
  end
  # The table and the linked plot use the same Riga civil day and UTC instant.
  def compass(id, guide, row, sun)
    reading = row.fetch(sun ? guide[:light] : 'preview')
    route = sun ? 'saullekts-saulriets' : 'meness-lekts-un-riets'
    compass_points = %w[ziemeļi ziemeļaustrumi austrumi dienvidaustrumi dienvidi dienvidrietumi rietumi ziemeļrietumi]
    sector = (reading.fetch('az') / 22.5).round % 16
    direction = sector.even? ? compass_points[sector/2] : [compass_points[sector/2], compass_points[(sector/2+1)%8]].join(' / ')
    moment = if sun
      guide[:light] == 'early' ? "25 min pēc saullēkta (#{row.fetch('rise')})" : "25 min pirms saulrieta (#{row.fetch('set')})"
    else
      "No #{row.fetch('from')} līdz #{row.fetch('until')} · apgaismoti ap #{row.fetch('lit')} % diska"
    end
    {place:guide[:place], source:guide[:url], text:guide[sun ? :sun : :moon], direction:direction, moment:moment,
      az:reading.fetch('az'), alt:reading.fetch('alt'), date:row.fetch('date'),
      body:sun ? 'Saule' : 'Mēness', clock:"#{on_date(row.fetch('date'))} plkst. #{reading.fetch('time')}",
      jump:"/#{route}/#{id}/?date=#{row.fetch('date')}&time=#{reading.fetch('utc')}#sky-plot"}
  end

  def city(id,sun)
    city = @cities.fetch(id)
    place = city.fetch('locative')
    values = @sky.fetch(id)
    guide = LatviaFieldnotes::SIGHTS.fetch(id)
    if sun
      days=values.fetch('days')
      rows=days.map do |r|
        start_min = r['rise'].split(':').map(&:to_i)
        end_min = r['set'].split(':').map(&:to_i)
        table(date_text(r['date']),"#{r['rise']} līdz #{r['set']}", "Dienas garums #{hours(r['duration'])} · krēslas beigas #{r['dusk']}",
          start:start_min[0]*60+start_min[1], amount:end_min[0]*60+end_min[1])
      end
      earliest,latest=days.minmax_by { |d| d['set'] }
      selected = days.fetch(guide.fetch(:month)-1)
      return {kind:'light',sight:compass(id,guide,selected,true),kicker:"#{city['name']} · 2027",title:"Kad #{place} doties pastaigā pa gaismu?",
        lead:"#{place} #{on_date(earliest['date'])} Saule riet plkst. #{earliest['set']}, bet #{on_date(latest['date'])} tikai plkst. #{latest['set']}. Ievadi pastaigas sākumu un ilgumu, lai pārbaudītu katra mēneša 15. datumu.",
        rows:rows,help:"Pastaigai jābeidzas līdz saulrietam. Aprēķins pilsētas centram ar brīvu horizontu, laiki noapaļoti līdz minūtei.",
        links:[link("/meness-lekts-un-riets/#{id}/","Mēness vērošana #{place}"),link(ASTRONOMY,'Kā nosaka saulrietu un krēslu (USNO)')]}
    end
    nights=values.fetch('nights')
    best=nights.compact.max_by { |v| [v['minutes'],v['peak']] }
    selected = nights.fetch(guide.fetch(:night)-1) || raise("No evening for #{id}, month #{guide[:night]}")
    {kind:'view',sight:compass(id,guide,selected,false),kicker:"#{city['name']} · 2027",title:"Kuros vakaros #{place} Mēness sasniedz vismaz 10° augstumu?",
     lead:"#{place} visilgākais piemērotais vakara posms ir #{on_date(best['date'])} no plkst. #{best['from']} līdz #{best['until']} (#{hours(best['minutes'])}). Tabulā var salīdzināt labāko vakaru katrā mēnesī pēc šā paša kritērija.",
     rows:nights.each_with_index.map { |v,i| viewing_row(v,i+1) },help:viewing_help,
     links:[link("/saullekts-saulriets/#{id}/","Dienasgaisma #{place}"),link('/meness-kalendars/2027/','Pārbaudīt fāzes 2027. gadā'),link(ASTRONOMY,'Civilās krēslas skaidrojums (USNO)')]}
  end
  def moon(y,m)
    days=@riga.values.select { |d| d['date'].start_with?(m ? format('%04d-%02d-',y,m) : "#{y}-") }
    best = best_view(days)
    if !best
      # Midsummer can have no five-minute interval above 10 degrees after dusk.
      samples=days.select { |r| [1,8,15,22,29].include?(Date.iso8601(r['date']).day) }
      return {kind:'twilight',kicker:"#{MONTHS[m-1].capitalize} #{y}",title:'Kāpēc līdz pusnaktij pietrūkst laika Mēness vērošanai?',
        lead:"#{y}. gada #{LOC[m-1]} Rīgā nevienā vakarā šis aprēķins neatrod piecu minūšu posmu, kurā pēc civilās krēslas Mēness centrs būtu vismaz 10° virs horizonta. Tas nenozīmē, ka Mēness nav redzams. Pārbaudi agrāku vakaru vai laiku pēc pusnakts.",
        rows:samples.map { |r| table(date_text(r['date']),"Krēsla beidzas #{r['dusk']}","Saulriets #{r['set']} · dienas garums #{hours(r['duration'])}") },
        help:viewing_help,links:[link('/meness-lekts-un-riets/riga/','Mēness laiki Rīgā'),link('/saullekts-saulriets/riga/','Pārbaudīt krēslu Rīgā')]}
    end
    if m
      candidates=days.filter_map { |d| d['view'] }.sort_by { |v| [-v['minutes'],-v['peak'],v['date']] }
      rows=candidates.take(5).sort_by { |v| v['date'] }.map { |v| viewing_row(v,m) }
      lead="Rīga, #{y}. gada #{LOC[m-1]}. Vakaru skaits ar vismaz piecām piemērotām minūtēm: #{candidates.size}. Garākais posms ir #{on_date(best['date'])} (#{hours(best['minutes'])}). Tabulā pēc datuma sakārtoti līdz pieciem garākajiem posmiem."
    else
      months=days.group_by { |d| Date.iso8601(d['date']).month }
      rows=(1..12).map { |i| viewing_row(best_view(months[i]),i) }
      lead="#{y}. gada Rīgas aprēķinā visilgākais vakara posms ir #{on_date(best['date'])}. Salīdzini katra mēneša garāko iespēju ar Mēness apgaismojumu. Ilgākais laiks un spožākais disks ne vienmēr sakrīt."
    end
    {kind:'view',kicker:month_name(y,m)+' vakari',title:'Mēness virs apvāršņa pēc vakara krēslas Rīgā',lead:lead,rows:rows,help:viewing_help,
      links:[link('/meness-lekts-un-riets/','Izvēlēties citu pilsētu'),link(ASTRONOMY,'Apvāršņa un krēslas skaidrojums (USNO)')]}
  end
  def names(basis)
    name=basis['name']
    if name
      r=@names_by_person.fetch(name).find { |n| n['kind']=='traditional' }
      rows=(2027..2030).map do |y|
        d=Date.new(y,r['month'],r['day'])
        near = (-3..3).map { |n| d+n }.select { |s| s.cwday==6 }.first
        remark = (near==d) ? 'Vārda diena jau ir sestdienā' : "Tuvākā sestdiena: #{date_text(near)}"
        special = Array(@holidays[d.iso8601]).map { |x| x['title'] }.join(', ')
        table("#{y}. gads",DAYS[d.cwday-1].capitalize,[remark,special].reject(&:empty?).join(' · '))
      end
      d=Date.new(2027,r['month'],r['day'])
      others=@names[[d.month,d.day]].select { |x| x['kind']=='traditional' && x['name']!=name }
      lead="«#{name}» vārda diena ir #{on_date(d.iso8601)}. "
      lead+=others.any? ? "Tajā pašā datumā tradicionālajā sarakstā atrodami arī šie vārdi: #{others.map { |a| a['name'] }.join(', ')}." : 'Šajā datumā tradicionālajā sarakstā nav cita vārda.'
      if others.length == 1
        lead="«#{name}» vārda diena ir #{on_date(d.iso8601)}. Otrs tradicionālā saraksta vārds šajā datumā ir #{others.first['name']}."
      end
      return {kind:'name',kicker:"#{name} · #{short(d)}",title:'Kad sarīkot vārda dienas svinības?',lead:lead,
        rows:rows,help:'Vārda dienu kalendārā datums nemainās. Tuvākā sestdiena ir ieteikums viesību plānam. Tā var būt pirms vai pēc apsveikuma datuma.',
        links:[link("/varda-dienas/#{SLUGS[d.month-1]}/","Visas #{GEN[d.month-1]} vārda dienas"),link('/gimenes-kalendars/','Saskaņot ģimenes plānu')]}
    end
    m=basis['month']
    first=Date.new(2027,m,1)
    dates=(first..Date.new(2027,m,-1)).select { |d| d.cwday>=6 }
    rows=dates.map do |d|
      people=Array(@names[[m,d.day]]).select { |n| n['kind']=='traditional' }.map { |r| r['name'] }
      table(date_text(d),people.any? ? people.join(', ') : 'Nav ieraksta',DAYS[d.cwday-1].capitalize)
    end
    {kind:'names',kicker:"#{MONTHS[m-1].capitalize} · 2027",title:'Kam rakstīt nedēļas nogalēs?',rows:rows,
      lead:"2027. gada #{LOC[m-1]} ir #{dates.count(&:saturday?)} sestdienas un #{dates.count(&:sunday?)} svētdienas. Pirmā no tām ir #{dates.first.day}. #{MONTHS[m-1]}.",
      help:'Šis ir tradicionālo vārdu saraksta piemērs pēc 2026. gada izdevuma. Paplašinātā saraksta vārdus pārbaudi pilnajā meklētājā.',
      links:[link('/varda-dienas/','Meklēt arī paplašinātajā sarakstā'),link(month_path('kalendars',2027,m),'Atvērt atbilstošo mēnesi')]}
  end


  def observations(year, month=nil)
    prefix = month ? format('%04d-%02d-',year,month) : "#{year}-"
    @calendar['holidays'].select { |h| h['date'].start_with?(prefix) && !h['dayOff'] }.group_by { |h| h['date'] }
  end

  def overlaps(days)
    days.filter_map do |key,events|
      other = @holidays[key].select { |h| h['dayOff'] }
      next if other.empty? && events.size < 2
      "#{short(key)} #{(events+other).map { |h| h['title'] }.join(' / ')}"
    end
  end

  def memorial(m)
    examples = [
      '20. janvāris veltīts barikāžu aizstāvjiem, bet 26. janvāris valsts starptautiskajai atzīšanai. Sarunai par ģimenes pieredzi 1991. gadā izvēlies pirmo no šiem datumiem.',
      'Ja biedrība vēlas rīkot atvērto durvju dienu, vispirms apskati, kurā nedēļas dienā ir 27. februāris. Dalībniekiem ielūgumā norādi tikšanās laiku arī tad, ja izvēlēts pats atzīmējamais datums.',
      'Gan 2. martā, gan 17. martā piemin pretošanos. Pirmajā datumā uzmanība pievērsta tieši nacionālo partizānu bruņotajai cīņai. Pie marta vizītes muzejā pieraksti, par kuru kustību ir izstāde.',
      '27. aprīļa ierakstā meklē Latgales kongresa dienu. Ja aprīlī iekrīt arī Lieldienas, tās meklē svētku sarakstā. Atceres un atzīmējamo dienu pārskatā Lieldienas nav pieskaitītas.',
      'Eiropas diena ir 9. maijā, bet Mātes diena ir maija otrajā svētdienā. 2027. gadā abi ieraksti nonāk vienā kalendāra rūtiņā. Ja svētdien paredzēti divi pasākumi, katram atvēli savu laiku.',
      '14. jūnijā piemin deportāciju upurus, 17. jūnijā Latvijas okupāciju, bet 22. jūnijā Cēsu kauju varoņus. Pēdējais datums ir tieši pirms Līgo dienas, tāpēc pārbaudi arī pirmssvētku darba laiku.',
      'Piemiņas dienai 4. jūlijā ir nemainīgs datums. Jūras svētku diena seko jūlija otrajai sestdienai. Viesojoties piekrastē, salīdzini to ar tās ostas vai pilsētas programmu, kurp brauksi.',
      'Plānojot vēstures stundu par 1991. gadu, meklē 21. augustu. Divas dienas vēlāk, 23. augustā, ir Staļinisma un nacisma upuru atceres diena. Vienas nedēļas plānā abas tēmas pelna atsevišķu ierakstu.',
      'Pirmā mēneša diena un 22. septembris katru gadu saglabā datumu. Tēva dienai jāatrod otrā svētdiena. Ģimenes plānu pie šīs dienas kalendārā piesaisti svētdienai, lai tas nepaliktu pagājušā gada datumā.',
      'Senioru diena, Skolotāju diena un Valsts valodas diena šajā sarakstā atšķiras par dažām dienām. Skolas apsveikuma laikam pārbaudi, vai 5. oktobrī notiek stundas.',
      '11. novembris ir Lāčplēša diena. Tieši nedēļu vēlāk ir valsts svētki. Abi datumi ir vienā nedēļas dienā, bet tieši 18. novembris ir likumā noteikta svētku diena.',
      'Policijas darbinieku diena ir 5. decembrī, bet genocīda upuru piemiņas diena ir pirmajā svētdienā. Pārbaudi, kuros gados nosaukumi jāizvieto blakus un kuros katram ir atsevišķa diena.'
    ]
    rows=(2027..2030).flat_map do |y|
      observations(y,m).map do |day,events|
        d=Date.iso8601(day)
        all=@holidays[day].select { |h| h['dayOff'] }.map { |h| h['title'] }
        table("#{short(d)}#{y}.",events.map { |h| h['title'] }.join(' · '),
          ([DAYS[d.cwday-1].capitalize]+all).join(' · '))
      end
    end
    {kind:'observations',kicker:"#{MONTHS[m-1].capitalize} · 2027 līdz 2030",title:'Kurā nedēļas dienā atzīmē šo datumu?',
     lead:examples.fetch(m-1),rows:rows,
     help:'Vienā rindā apvienoti viena datuma ieraksti. Ja šajā datumā ir arī svētku brīvdiena, tās nosaukums pievienots nedēļas dienai.',
     links:[link(OFFICIAL,'Latvijas atceres un atzīmējamās dienas likumā'),link(month_path('svetku-dienas',2027,m),"Svētku dienas 2027. gada #{LOC[m-1]}")]}
  end

  def compare(y,family)
    months=@work.fetch(y.to_s).fetch('months')
    kicker="#{y}. gads"
    case family
    when 'memorial_year'
      commemorations=observations(y)
      matches=overlaps(commemorations)
      rows=commemorations.group_by { |day,_| Date.iso8601(day).month }.map do |n,records|
        table(MONTHS[n-1].capitalize,records.map { |d,_| short(d) }.join(' '),
          records.map { |date,items| "#{Date.iso8601(date).day}. #{items.map { |item| item['title'] }.join(' / ')}" }.join(' · '))
      end
      lead=if matches.empty?
        "Katram no #{commemorations.size} šā gada datumiem ir sava atzīme. Neviens no tiem nesakrīt ar svētku brīvdienu. Piemiņas norises laiku un vietu vēl pārbaudi pie rīkotāja."
      else
        "#{y}. gadā ir #{commemorations.values.sum(&:size)} atceres un atzīmējamās dienas #{commemorations.size} dažādos datumos. Sakritības: #{matches.join('. ')}."
      end
      lead += ' ' + {
        2027=>'Decembra pirmajā svētdienā ģimenes piemiņas ierakstu var nejauši pārrakstīt ar Policijas darbinieku dienu. Abām atzīmēm paredzi savu rindu.',
        2028=>'Pēc 11. novembra sestdienas seko parasta darba pirmdiena. Pēc nākamās sestdienas, kad atzīmē valsts proklamēšanu, pirmdiena ir brīva. Lāčplēša dienas ierakstam šādas papildu dienas nav.',
        2029=>'Jūnija trešā svētdiena sakrīt ar 17. jūniju. Nošķir apsveikumu medicīnas darbiniekam no Latvijas okupācijas piemiņas pasākuma ieraksta.',
        2030=>'Decembrī pirmā svētdiena ir jau 1. datumā. Piemiņas pasākumam vajadzīgo vietu un laiku noskaidro novembrī, jo šoreiz nav nevienas decembra darba dienas pirms tā.'
      }.fetch(y)
      {kind:'observations',kicker:kicker,title:'Cik datumu rezervēt piemiņas un atzīmējamām dienām?',lead:lead,
       help:'Skaitītas tikai likumā minētās atceres un atzīmējamās dienas. Ja divas ir vienā datumā, izdrukā vajag vienu rūtiņu ar diviem ierakstiem.',rows:rows,
       links:[link(OFFICIAL,'Datumu tiesiskais pamats'),link(month_path('svetku-dienas',y),'Salīdzināt ar svētku brīvdienām')]}
    when 'month_index'
      rows=months.map.with_index do |m,i|
        first, last=m['rows'].values_at(0,-1).map { |r| Date.iso8601(r['date']) }
        cells=first.cwday-1+m['rows'].size
        lines=(cells/7.0).ceil
        table(MONTHS[i].capitalize,"#{lines} rindas","Sākums: #{DAYS[first.cwday-1]} · beigas: #{DAYS[last.cwday-1]} · vietas aiz pēdējā datuma: #{lines*7-cells}",
          amount:lines,url:month_path('kalendars',y,i+1))
      end
      full=rows.select { |r| r[:amount]==6 }.map { |r| r[:label] }
      {kind:'months',kicker:kicker,title:'Vai kalendāram pietiks ar piecām nedēļu rindām?',
       lead:"#{y}. gadā sešas rindas vajadzīgas šādiem mēnešiem: #{full.join(', ')}. Rindā ir septiņas vietas, sākot ar pirmdienu. Izvēloties mazāku veidni, pārliecinies, ka pietiek vietas arī pēdējām mēneša dienām.",
       rows:rows,help:'Skaitām mazāko vajadzīgo rindu skaitu mēneša režģim. Dizainā visas sešas rindas var būt redzamas arī īsākā mēnesī.',
       links:[link(month_path('pdf-kalendari',y),'Salīdzināt gada izdrukas')]}
    when 'week_index'
      pairs=(1..Date.new(y,12,28).cweek).filter_map do |w|
        start=Date.commercial(y,w)
        finish=start+6
        next if start.month==finish.month
        count=(Date.new(start.year,start.month,-1)-start+1).to_i
        table("#{w}. nedēļa","#{short(start)} līdz #{short(finish)}","#{GEN[start.month-1].capitalize} pusē #{count} d. · #{GEN[finish.month-1]} pusē #{7-count} d.",
          url:format('/nedelas-kalendars/%d/%02d/',y,w))
      end
      first=Date.commercial(y,1)
      before=Date.new(y,1,1)
      prior=first>before ? "#{short(before)} līdz #{short(first-1)} vēl ir #{y-1}. gada #{before.cweek}. nedēļā." : "Pirmā ISO nedēļa sākas #{short(first)}#{first.year}."
      {kind:'months',kicker:kicker,title:'Kuras nedēļas jāieraksta divos mēnešos?',
       lead:"#{prior} Ja apkopo izdevumus pa mēnešiem, šajās nedēļās neiekļauj visus septiņus datumus vienā kopsummā.",rows:pairs,
       help:'Atlasītas nedēļas ar šā ISO gada numuru, kuru pirmdiena un svētdiena ir dažādos mēnešos. Izvēlies rindu, lai skatītu atsevišķas dienas.',
       links:[link('/nedelu-numuri/','Pārbaudīt ISO gadu konkrētam datumam')]}
    else
      rows=months.each_slice(3).map.with_index do |slice,i|
        days=slice.flat_map { |m| m['rows'] }
        active=days.select { |d| d['work'] }
        table("#{i+1}. ceturksnis","#{active.size} d. · #{active.sum { |d| d['hours'] }} h",
          "Pirmā darba diena #{short(active.first['date'])} · pēdējā #{short(active.last['date'])} · brīvdienas #{days.size-active.size}")
      end
      peak=rows.max_by { |r| r[:main].split('·').last.to_i }
      {kind:'quarters',kicker:kicker,title:'Kurā ceturksnī ieplānot garāko projektu?',
       lead:"Salīdzinājumā pēc darba stundu skaita izceļas #{peak[:label].downcase} (#{peak[:main]}). Ja jānodod ceturkšņa pārskats, atskaites punktam izmanto pēdējo darba dienu, kas var būt vairākas dienas pirms mēneša beigām.",
       rows:rows,help:'No pirmdienas līdz piektdienai rēķinām astoņas stundas dienā, bet pirms svētkiem darba laiku saīsinām. Brīvdienās ieskaitītas arī sestdienas un svētdienas.',
       links:[link(month_path('darba-dienu-kalendars',y),'Pārbaudīt stundu aprēķinu pa mēnešiem'),link(month_path('garas-brivdienas',y),'Salīdzināt brīvo dienu virknes')]}
    end
  end

  def school(y, family)
    academic=family=='school_academic'
    draft=y==2027 || (!academic && y==2028)
    lead={
      [2027,false]=>'8. līdz 12. martā skolēniem ir pavasara brīvlaiks. 26. līdz 29. martā ir atsevišķs Lieldienu atpūtas posms. Ja pieaugušais grib būt mājās abos posmos, pirmajam pamatgrafikā jāsaskaņo piecas darba dienas. Rudenim pagaidām pieejams ministrijas priekšlikums.',
      [2027,true]=>'Izglītības un zinātnes ministrijas prezentācijā 2027. gada rudenim un 2028. gada pavasarim piedāvātas divas pilnas nedēļas. Ziemas pārtraukuma iecere aptver divas darba nedēļas. Šie datumi ir apspriešanas materiālā. Apstiprinājumu gaidi no skolas vai ministrijas.',
      [2028,false]=>'Ja ģimenē ir gan devītklasnieks, gan jaunāks skolēns, vasara viņiem var sākties atšķirīgā laikā. IZM projektā 9. klasei mācību gada beigas paredzētas 9. jūnijā, 12. klasei 16. jūnijā. Tās nav izlaidumu dienas. Rudenim vajadzēs jau nākamā mācību gada grafiku.',
      [2028,true]=>'1. septembris ir piektdienā. Ja bērns sāk mācības citā skolā, jau augustā atsevišķi noskaidro svinīgās dienas sākumu, autobusa laikus un pirmās pilnās nedēļas stundu sarakstu. 18. novembris ir sestdienā, tāpēc pirmdiena, 20. novembris, ir papildu brīvdiena.',
      [2029,false]=>'Lieldienu brīvdienas sākas piektdien, 30. martā, un beidzas pirmdien, 2. aprīlī. Rēķinot ģimenes laiku pa mēnešiem, katrā ieraksti divas dienas. Pavasara brīvlaiku pie šī posma pieskaiti tikai tad, kad būs pieejams pārbaudīts grafiks.',
      [2029,true]=>'1. septembris ir sestdiena. Svinīgās tikšanās un pirmo stundu datumu noskaidro tieši skolā. Savukārt pirmdiena, 19. novembris, ir brīvdiena pēc valsts svētkiem. Pārbaudi, vai tajā dienā paredzēts bērna treniņš.',
      [2030,false]=>'4. maijs iekrīt sestdienā, tāpēc 6. maijs ir papildu brīvdiena. Ja bērnam pavasarī paredzētas konsultācijas, atzīmē šīs trīs brīvās dienas kopā. Eksāmena laiku no valsts svētku izvietojuma izsecināt nevar.',
      [2030,true]=>'1. septembris ir svētdienā, un vecākiem jānoskaidro pirmais ierašanās laiks skolā. Novembrī 18. datums jau ir pirmdiena, tāpēc nākamā diena automātiski nekļūst brīva. Pavasarī 2031. gada maija sākumā situācija būs citāda.'
    }.fetch([y,academic])
    periods=[]
    if y==2027 && !academic
      periods<<table('Apstiprināts','08.03. līdz 12.03.2027.','Pavasara brīvdienas visām klasēm')
      periods<<table('Apstiprināts','01.06. līdz 31.08.2027.','Vasara 1.–8. un 10.–11. klasei')
    end
    if y==2027
      periods<<table('IZM projekts','18.10. līdz 22.10.2027.','Ierosinātais rudens pārtraukums')
      periods<<table('IZM projekts','20.12. līdz 31.12.2027.','Ierosinātais ziemas pārtraukums')
    end
    if draft && (academic || y==2028)
      periods<<table('IZM projekts','13.03. līdz 17.03.2028.','Ierosinātais pavasara pārtraukums')
      periods<<table('IZM projekts','01.06. līdz 31.08.2028.','Vasaras iecere 1.–8. un 10.–11. klasei')
    end
    unless draft
      first=Date.new(y,academic ? 9 : 1,1)
      last=Date.new(academic ? y+1 : y,academic ? 8 : 12,-1)
      periods=@calendar.fetch('holidays').filter_map do |h|
        d=Date.iso8601(h['date'])
        next unless h['dayOff'] && (first..last).cover?(d) && d.cwday<6
        table(d.strftime('%d.%m.%Y.'),DAYS[d.cwday-1].capitalize,h['title'])
      end
    end
    links=[link('/stundu-saraksts/','Sagatavot nedēļas stundu sarakstu'),link(OFFICIAL,'Valsts svētki un papildu brīvdienas')]
    links<<link(SCHOOL,'IZM prezentācija, 14. lpp. · lēmuma projekts') if draft
    links<<link(@calendar['school'].first['source'],'Apstiprinātais 2026./2027. mācību gads') if y==2027 && !academic
    {kind:'school',kicker:academic ? "#{y}./#{y+1}. mācību gads" : "#{y}. gads",
     title:draft ? 'Kurus brīvlaikus vēl var mainīt?' : 'Kuras darba dienas ģimenes plānā jau ir brīvas?',
     lead:lead,rows:periods,links:links,
     help:draft ? 'Atzīme «IZM projekts» nozīmē, ka datums vēl var mainīties. Pirms maksā par ceļojumu, pārbaudi galīgo lēmumu. Izlaidumus un papildu pasākumus saskaņo ar skolu.' : 'Te atlasītas tikai likumā paredzētās brīvdienas no pirmdienas līdz piektdienai. Daļa būs skolas brīvlaikā. Šo sarakstu nedrīkst izmantot, lai saskaitītu nenotikušās mācību stundas.'}
  end

  def homepage
    rows=@work.fetch('2027').fetch('months').each_slice(3).map.with_index do |slice,i|
      items=slice.flat_map { |m| m['rows'] }
      r=break_row(items,1)
      r.merge(label:"#{i+1}. ceturksnis",main:"#{r[:main]} · #{r[:label]}",url:month_path('kalendars',2027,Date.iso8601(best_break(items,1).first['date']).month))
    end
    {kind:'months',kicker:'Atpūtas plāns · 2027',title:'Kur vienu brīvu dienu izmantot vislabāk?',
     lead:'Pēc Jāņiem saskaņo brīvu piektdienu, 25. jūniju. Tad no trešdienas līdz svētdienai sanāks piecas dienas pēc kārtas. Zemāk redzams garākais variants katrā ceturksnī. Atver mēnesi, lai salīdzinātu ar saviem plāniem.',
     help:'Paredzēta piecu dienu darba nedēļa bez individuāli pārceltām darba dienām. Vienāda ilguma posmiem izvēlēts tas, kurā jāatbrīvo mazāk darba stundu, tad agrākais datums.',
     rows:rows}
  end

  def note_for(path, family)
    title,example,task,check=@details.fetch(path)
    @drafts.delete(path)
    topic=case family
      when 'blog_article' then 'Izmēģini pats'
      when 'event_guide' then 'Apmeklētāja piezīmes'
      when 'occasion','latvia_cultural' then 'Ierosme šai dienai'
      when 'garden_month','garden' then 'Dārza piezīmes'
      when 'horoscope' then 'Jautājums pārdomām'
      when 'benefit_guide' then 'Pirms sazinies ar iestādi'
      else 'Praktisks piemērs'
    end
    plan={kind:'check',kicker:topic,title:title,lead:example,items:[task,check]}
    plan[:links]=[link('https://science.nasa.gov/eclipses/safety/','NASA ieteikumi drošai aptumsuma vērošanai')] if path=='/saules-aptumsums/'
    plan
  end
end
