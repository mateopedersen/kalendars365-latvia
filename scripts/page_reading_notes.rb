# frozen_string_literal: true
require 'json'
require 'date'
require_relative 'fieldnotes'
require_relative 'reading_cases'
require 'set'
require 'uri'
require_relative 'event_guides'
require_relative 'benefit_guides'
require_relative 'pension_guide'
require_relative 'tax_guide'

# Two or three useful paragraphs per route. Repeated calendar families use their
# actual dates and source records; there is deliberately no generic fallback.
class PageReadingNotes
  MONTHS = %w[janvāris februāris marts aprīlis maijs jūnijs jūlijs augusts septembris oktobris novembris decembris].freeze
  GEN = %w[janvāra februāra marta aprīļa maija jūnija jūlija augusta septembra oktobra novembra decembra].freeze
  DAT = %w[janvārim februārim martam aprīlim maijam jūnijam jūlijam augustam septembrim oktobrim novembrim decembrim].freeze
  LOC = %w[janvārī februārī martā aprīlī maijā jūnijā jūlijā augustā septembrī oktobrī novembrī decembrī].freeze
  SLUGS = %w[janvaris februaris marts aprilis maijs junijs julijs augusts septembris oktobris novembris decembris].freeze
  DAYS = %w[pirmdiena otrdiena trešdiena ceturtdiena piektdiena sestdiena svētdiena].freeze

  def initialize(data:, cities:, sky:, cultural_dates:, garden_actions:, work_calendar:)
    @data, @cities, @sky, @cultural_dates, @garden_actions = data, cities, sky, cultural_dates, garden_actions
    @work_calendar = work_calendar
    @authored = read('_data/reading-notes.json')
    @garden = read('_data/garden-crops.json')
    @garden_notes = read('_data/garden-reading-notes.json')
    @occasions = read('_data/occasions.json').to_h { |item| [item.fetch('slug'), item] }
    @extra = read('_data/latvia-extra-pages.json')
    @cultural = @extra.fetch('culturalPages').to_h { |item| [item.fetch('url'), item] }
    @verified = read('_data/latvia-verified-data.json')
    @sources = (@data.fetch('sources') + @verified.fetch('sources') + @garden.fetch('sources')).select { |s| s['url'] }.to_h { |s| [s.fetch('id'), s] }
    @profiles = read('_data/horoscope/profiles.json').fetch('profiles').to_h { |item| [item.fetch('slug'), item] }
    @year_art = read('downloads/gada-a3/manifest.json').fetch('items')
    @month_art = read('downloads/menesa-a3/manifest.json').fetch('items')
    @pages = {}
  end
  attr_reader :pages

  def read(path); JSON.parse(File.read(path)); end
  def date_label(value, form=:nominative)
    d = value.is_a?(Date) ? value : Date.parse(value)
    months = {locative: LOC, genitive: GEN, dative: DAT}.fetch(form, MONTHS)
    "#{d.year}. gada #{d.day}. #{months[d.month - 1]}"
  end
  def weekday(value); DAYS[(value.is_a?(Date) ? value : Date.parse(value)).cwday - 1]; end
  def link(url, title); {'url'=>url, 'title'=>title}; end
  def source(ids)
    Array(ids).map { |id| @sources[id] }.compact.uniq { |s| s['url'] }.map { |s| link(s['url'], s['title'] || s['id']) }
  end
  def rows(first, last)
    @data.fetch('holidays').select { |row| row.fetch('date') >= first.iso8601 && row.fetch('date') <= last.iso8601 }
  end
  def stats(first, last)
    list = rows(first,last)
    off = list.select { |r| r['dayOff'] }.map { |r| r['date'] }.uniq
    days = (first..last).to_a
    {'days'=>days.length,'weekends'=>days.count { |d| d.cwday >= 6 },'workdays'=>days.count { |d| d.cwday < 6 && !off.include?(d.iso8601) },'offDates'=>off,'rows'=>list}
  end
  def period(year, month)
    month ? [Date.new(year,month,1),Date.new(year,month,-1)] : [Date.new(year,1,1),Date.new(year,12,31)]
  end
  def period_name(year, month); month ? "#{year}. gada #{MONTHS[month-1]}" : "#{year}. gads"; end
  def holiday_names(records)
    records.map { |record| record.fetch('title') }.uniq.join(', ')
  end

  def short_date(date)
    value = date.is_a?(Date) ? date : Date.iso8601(date)
    "#{value.day}. #{MONTHS[value.month - 1]}"
  end

  def rest_blocks(first, last)
    off = rows(first, last).select { |record| record['dayOff'] }.map { |record| record['date'] }.to_set
    (first..last).to_a.slice_when { |a, b| rest_day?(a, off) != rest_day?(b, off) }
      .select { |block| block.size >= 3 && rest_day?(block.first, off) }
  end

  def rest_day?(date, off)
    date.saturday? || date.sunday? || off.include?(date.iso8601)
  end

  def calendar_note(year, month, family)
    first, last = period(year, month)
    counts = stats(first, last)
    blocks = rest_blocks(first, last)
    longest = blocks.max_by(&:size)
    if month
      heading = "Ko ieplānot #{year}. gada #{LOC[month - 1]}"
      span = LatviaFieldnotes.period(year, month).fetch(:calendar)
      work = @work_calendar.fetch(year.to_s).fetch('months').fetch(month-1).fetch('rows').select { |r| r['work'] }
      monday = Date.commercial(first.cwyear,first.cweek)
      last_sunday = Date.commercial(last.cwyear,last.cweek,7)
      lines = (last_sunday-monday+1).to_i / 7
      practical = "Drukājot no pirmdienas līdz svētdienai, mēnesim vajag #{lines} nedēļu rindas. Piecu dienu darba nedēļā pirmā darbdiena ir #{short_date(work.first.fetch('date'))}, pēdējā ir #{short_date(work.last.fetch('date'))}. "
      # Look past a month boundary only where the national calendar is covered.
      around = rest_blocks([Date.new(2027,1,1), first-6].max, [Date.new(2030,12,31), last+6].min)
      crossing = around.find do |block|
        block.first <= last && block.last >= first && (block.first < first || block.last > last)
      end
      practical += if crossing
        "Svētku kalendārā apskati arī blakus mēnesi. Brīvais posms no #{date_label(crossing.first, :genitive)} līdz #{date_label(crossing.last, :dative)} turpinās pāri mēneša robežai."
      elsif longest
        "Garākais brīvais posms šā mēneša svētku kalendārā ir no #{date_label(longest.first, :genitive)} līdz #{date_label(longest.last, :dative)}."
      else
        saturday = (first...last).find(&:saturday?)
        sunday = (first..last).to_a.reverse.find(&:sunday?)
        "Pirmā pilnā nedēļas nogale ir #{saturday.day}. un #{saturday.next_day.day}. #{LOC[month-1]}, pēdējā ir #{sunday.prev_day.day}. un #{sunday.day}. #{LOC[month-1]}. Citas atzīmes svētku kalendārā pašas par sevi nepagarina atpūtu."
      end
      related = [link("/svetku-dienas/#{year}/#{SLUGS[month-1]}/", 'Šā mēneša svētku datumi'), link("/pdf-kalendari/#{year}/#{SLUGS[month-1]}/", 'Šā mēneša izdrukas')]
    else
      heading = "#{year}. gada plāns no janvāra līdz decembrim"
      span = LatviaFieldnotes.period(year, nil).fetch(:calendar)
      practical = "Garākais brīvais posms standarta darba nedēļā šā gada robežās ir no #{date_label(longest.first, :genitive)} līdz #{date_label(longest.last, :dative)}. Tās ir #{longest.size} brīvas dienas pēc kārtas. Atver garo nedēļas nogaļu plānu, lai salīdzinātu citus variantus un redzētu, kur vajadzīgs atvaļinājums."
      related = [link("/garas-brivdienas/#{year}/", 'Garās nedēļas nogales'), link("/pdf-kalendari/#{year}/", 'Gada kalendārs drukai')]
    end
    {'heading'=>heading,'paragraphs'=>[span,practical],'icon'=>month ? "month-#{year}-#{month}" : 'calendar','sources'=>source(['holidays']),'related'=>related,'basis'=>{'first'=>first.iso8601,'last'=>last.iso8601,'workdays'=>counts['workdays'],'days'=>counts['days'],'family'=>family}}
  end

  def print_note(year, month)
    art = (month ? @month_art : @year_art).select { |row| row['year'] == year && (!month || row['month'] == month) }
    name = month ? "#{year}. gada #{GEN[month-1]}" : "#{year}. gada"
    landscape = art.count { |row| row.fetch('orientation') == 'landscape' }
    marked = art.count { |row| row.fetch('holidays') }
    calendar = month ? "/kalendars/#{year}/#{SLUGS[month-1]}/" : "/kalendars/#{year}/"
    choice = "#{name} kolekcijā ir #{art.size} veidnes A3 formātā, #{landscape} horizontālās un #{art.size-landscape} vertikālās. Svētku atzīmes ir #{marked} veidnēs. PDF der drukai. Lai kalendāru ievietotu prezentācijā, lejupielādē pilna izmēra WebP attēlu."
    note = LatviaFieldnotes.period(year,month)
    pick = art.find { |row| row['design'] == note[:design].to_i } || raise("No print design #{year}/#{month}")
    comparison = art.find { |other| other.fetch('holidays') != pick.fetch('holidays') && other.fetch('orientation') == pick.fetch('orientation') } || raise("No print comparison #{year}/#{month}")
    resources = [pick,comparison].map do |item|
      code = item.fetch('holidays') ? 'ar svētku atzīmēm' : 'bez svētku atzīmēm'
      link(item.fetch('pdf'),"#{item.fetch('title')} · PDF #{code}")
    end
    direction = pick.fetch('orientation') == 'portrait' ? 'vertikāli' : 'horizontāli'
    use = "Veidni «#{pick['title']}» drukā #{direction}. #{note.fetch(:printing)}"
    raster = "#{pick.fetch('width')} × #{pick.fetch('height')}"
    use += " Izvēlētās veidnes attēls pilnā izmērā ir #{raster} pikseļi. Saglabā failu no lejupielādes saites, jo priekšskatījums ir mazāks."
    {'heading'=>"Kuru #{name} izdruku izvēlēties?",'paragraphs'=>[choice,use],'icon'=>'print','sources'=>source(['holidays']),'related'=>[link(calendar,'Kalendārs un datumu pārskats'),link('/izveidot-kalendaru/','Pielāgot savu kalendāru')],'resources'=>resources,'basis'=>{'designs'=>art.size,'landscape'=>landscape,'markedHolidays'=>marked,'year'=>year,'month'=>month}}
  end

  def week_note(year, week)
    first = Date.commercial(year, week, 1)
    last = first + 6
    counts = stats(first, last)
    counts['workdays'] = nil if last.year > 2030
    milestones = LatviaFieldnotes.week(year, week)
    summary = "ISO nedēļas numuram #{week} #{year}. gadā atbilst laiks no pirmdienas, #{date_label(first, :genitive)}, līdz svētdienai, #{date_label(last, :dative)}."
    related = [first, last].uniq { |date| [date.year, date.month] }.filter_map do |date|
      next unless date.year.between?(2027, 2030)
      link("/kalendars/#{date.year}/#{SLUGS[date.month-1]}/","#{MONTHS[date.month-1].capitalize} #{date.year}")
    end
    related << link('/mainu-grafiks/','Maiņu grafiks')
    {'heading'=>"#{year}. gada #{week}. nedēļas plāns un datumi",'paragraphs'=>[milestones,summary],'icon'=>'week','sources'=>source(['holidays']) + [link('https://committee.iso.org/standard/70907.html','ISO 8601')],'related'=>related,'basis'=>{'first'=>first.iso8601,'last'=>last.iso8601,'isoYear'=>year,'week'=>week,'workdays'=>counts['workdays']}}
  end
  def lunar_note(year,month)
    first,last=period(year,month)
    phases=@data.fetch('moon').select { |r| r['date']>=first.iso8601 && r['date']<=last.iso8601 }
    full=phases.select { |r| r['phaseKey']=='Full Moon' }
    new_moon=phases.select { |r| r['phaseKey']=='New Moon' }
    phase_text = phases.first(month ? 5 : 2).map { |r| "#{r['phase'].downcase} #{date_label(r['date'],:locative)} plkst. #{r['time']}" }
    if month
      p1 = "Mēness fāzes pēc Latvijas laika. #{phase_text.map(&:capitalize).join('. ')}."
      pivot = phases.max_by { |r| (r['time'][0..1].to_i * 60 + r['time'][3..].to_i - 720).abs }
      point = Date.iso8601(pivot.fetch('date'))
      offset = pivot['time'][0..1].to_i * 60 + pivot['time'][3..].to_i - 720
      difference = format('%d h %02d min', offset.abs / 60, offset.abs % 60)
      p2 = "#{point.day}. #{GEN[month-1]} attēlā diska apgaismojums rādīts plkst. 12.00. #{date_label(point, :locative)} #{pivot['phase'].downcase} iestājas #{difference} #{offset.positive? ? 'pēc attēla laika' : 'pirms attēla laika'}. Izvēlies datumu, lai salīdzinātu fāzes brīdi ar vietējiem lēkta un rieta aprēķiniem."
    else
      p1 = "#{year}. gada kalendārā pēc Latvijas laika ir #{full.length} pilnmēneši un #{new_moon.length} jaunmēneši. Pirmās divas fāzes ir #{phase_text.join(' un ')}."
      ending = phases.last
      p2 = "Fāžu cikls turpinās pāri gadu mijai. Pēdējā galvenā fāze šajā gadā ir #{ending['phase'].downcase} #{date_label(ending['date'],:locative)} plkst. #{ending['time']}. Katra mēneša skatā redzēsi arī dienas starp fāzēm un Mēness diska izskatu plkst. 12.00."
    end
    p3 = LatviaFieldnotes.period(year, month).fetch(:moon)
    {'heading'=>"#{year}#{month ? '. gada '+GEN[month-1] : '. gada'} Mēness cikla skaidrojums",'paragraphs'=>[p1,p3,p2],'icon'=>'moon','sources'=>[link("https://aa.usno.navy.mil/api/moon/phases/year?year=#{year}",'USNO galveno Mēness fāžu dati'), link('https://aa.usno.navy.mil/faq/RST_defs','Kā nosaka lēktu, rietu un krēslu (USNO)')],'related'=>[link('/meness-lekts-un-riets/','Mēness laiki manā pilsētā'),link('/meness-fazes/','Fāžu brīžu pārskats')],'basis'=>{'phaseCount'=>phases.length,'fullMoonCount'=>full.length,'newMoonCount'=>new_moon.length,'year'=>year,'month'=>month}}
  end
  def city_note(city, family)
    lat = format('%.4f', city.fetch('lat')).tr('.', ',')
    lon = format('%.4f', city.fetch('lon')).tr('.', ',')
    id, name = city.values_at('id', 'name')
    where = city.fetch('locative')
    samples = @sky.fetch(id)
    # All catalog locations are in Latvia. Scale longitude by local latitude
    # before choosing the closest alternative coordinate.
    neighbor = @cities.reject { |candidate| candidate['id'] == id }.min_by do |candidate|
      dx = (candidate['lon'] - city['lon']) * Math.cos(city['lat'] * Math::PI / 180)
      dy = candidate['lat'] - city['lat']
      dx * dx + dy * dy
    end
    nearby = @sky.fetch(neighbor.fetch('id'))
    there = neighbor.fetch('locative')
    if family == 'sun_city'
      heading = "Cik ilga ir gaišā diennakts daļa #{where}?"
      prefix = 'saullekts-saulriets'
      dates = ['2027-06-21', '2027-12-21']
      summer, winter = samples.values_at(*dates)
      intro = "#{name} (#{lat}° Z, #{lon}° A). Salīdzinot 21. jūniju ar 21. decembri, vasarā pastaigai vai braucienam ar velosipēdu dienas gaismā ir par #{duration(summer['daylightMinutes']-winter['daylightMinutes'])} vairāk laika. Ja salīdzini ar saviem novērojumiem, izvēlies vietu ar atklātu horizontu."
      example = "2027. gada 21. jūnijā #{where} Saule lec plkst. #{summer['sunrise']} un riet plkst. #{summer['sunset']}. Dienas garums ir #{duration(summer['daylightMinutes'])}. 21. decembrī saullēkts ir plkst. #{winter['sunrise']}, riets plkst. #{winter['sunset']}, bet dienas garums #{duration(winter['daylightMinutes'])}."
      winter_end = nearby.fetch(dates.last).fetch('sunset')
      local_end = DateTime.iso8601("#{dates.last}T#{winter.fetch('sunset')}")
      leave_by = (local_end - Rational(90,1440)).strftime('%H:%M')
      delta = DateTime.iso8601("#{dates.last}T#{winter_end}") - local_end
      shift = delta.zero? ? 'vienā un tajā pašā minūtē' : "ar #{(delta.abs * 1440).to_i} min starpību"
      comparison = "21. decembrī #{there} Saule riet plkst. #{winter_end}. Abās pilsētās Saule riet #{shift}. Lai #{where} pagūtu atgriezties no pusotru stundu ilgas pastaigas līdz saulrietam, dodies ceļā ne vēlāk kā plkst. #{leave_by}."
      sibling = link("/meness-lekts-un-riets/#{id}/", "Mēness lēkts un riets #{where}")
    else
      heading = "Kad Mēness ir virs horizonta #{where}?"
      prefix = 'meness-lekts-un-riets'
      dates = ['2027-01-15']
      sample = samples.fetch(dates.first)
      other = nearby.fetch(dates.first)
      intro = "#{name} (#{lat}° Z, #{lon}° A). Kāpēc tabulā vispirms var būt riets? Datums mainās pusnaktī pēc Latvijas laika, kad iepriekšējā dienā uzlēkušais Mēness vēl var būt virs horizonta."
      example = "2027. gada 15. janvārī #{where} #{moon_events(sample)}. Pusdienlaikā apgaismoti aptuveni #{sample.fetch('illumination').to_s.tr('.', ',')} % Mēness diska."
      first_set = DateTime.iso8601("#{dates.first}T#{sample.fetch('moonset').first}")
      next_rise = DateTime.iso8601("#{dates.first}T#{sample.fetch('moonrise').first}")
      below = (next_rise - first_set) * 1440
      raise "Check January lunar event order for #{id}" unless below.positive?
      comparison = "Starp rietu un nākamo lēktu #{where} Mēness ir zem horizonta #{duration(below.to_i)}. Tajā pašā datumā #{there} #{moon_events(other)}. Abās vietās laiki aprēķināti atklātam horizontam."
      sibling = link("/saullekts-saulriets/#{id}/", "Saullēkts un saulriets #{where}")
    end
    related = [link("/#{prefix}/#{neighbor.fetch('id')}/","Salīdzināt laikus #{there}"), sibling]
    {'heading'=>heading,'paragraphs'=>[intro,example,comparison],'icon'=>family == 'sun_city' ? 'sunrise' : 'moon','sources'=>[link(city.fetch('coordinateSource'),'Pilsētas koordinātu avots'),link('https://aa.usno.navy.mil/faq/RST_defs','USNO par lēktu, rietu un krēslu')],'related'=>related,'basis'=>{'cityId'=>id,'comparisonCityId'=>neighbor.fetch('id'),'lat'=>city['lat'],'lon'=>city['lon'],'model'=>'same sky-core as interactive city tool','exampleDates'=>dates}}
  end

  def moon_events(sample)
    events = sample.fetch('moonrise').map { |time| [time,'lec'] } + sample.fetch('moonset').map { |time| [time,'riet'] }
    return 'Mēness nelec un neriet' if events.empty?
    'Mēness ' + events.sort.map { |time,verb| "#{verb} plkst. #{time}" }.join(', pēc tam ')
  end

  def duration(minutes); "#{minutes/60} h #{minutes%60} min"; end

  def names_note(name, month)
    all_names = @data.fetch('names')
    records = all_names.select { |record| name ? record['name'] == name : record['month'].to_i == month }
    traditional = records.select { |record| record['kind'] == 'traditional' }
    extended = records.reject { |record| record['kind'] == 'traditional' }
    if name
      row = traditional.fetch(0)
      copy = LatviaFieldnotes.personal_name(row)
      selected = Date.new(2027,row['month'],row['day'])
      heading = copy.fetch(:title)
      intro = copy.fetch(:note)
      address = copy.fetch(:greeting).split(',', 2).first
      practice = if address == name
        "VVC sarakstos meklē «#{name}» pie datuma «#{short_date(selected)}». Apsveikumā pēc uzrunas «#{address}» liec komatu. Ja dāvanas kalendārā atzīmē arī dzimšanas dienu, tai atvēli atsevišķu ierakstu."
      else
        "VVC sarakstos un kalendāra virsrakstā lieto «#{name}», bet kartītē uzrunā saņēmēju ar «#{address}». Vārda dienas datums ir #{short_date(selected)}. Ja vēlies atzīmēt arī dzimšanas dienu, pievieno to atsevišķi."
      end
      related = [link("/varda-dienas/#{SLUGS[selected.month-1]}/",'Citas šā mēneša vārda dienas'), link('/izveidot-kalendaru/','Izveidot savu kalendāru')]
      resources = [link("/?#{URI.encode_www_form(date: selected.iso8601, view: 'day')}", "Atvērt dienu kalendārā · #{date_label(selected)}")]
      resources << link('/darba-dienu-kalendars/2028/julijs/','2028. gada jūlija darba dienas') if name == 'Olivers'
    else
      copy = LatviaFieldnotes.month_names(month, records)
      heading = copy.fetch(:question)
      intro = copy.fetch(:answer)
      noun = records.size % 10 == 1 && records.size % 100 != 11 ? 'ieraksts' : 'ieraksti'
      practice = "#{LOC[month-1].capitalize} tradicionālajā kalendārā publicēto vārdu skaits ir #{traditional.size}. Kopā ar papildvārdiem šā mēneša sarakstā ir #{records.size} #{noun}. Atgādinājumā lieto saņēmēja izvēlēto vārda formu."
      related = [link('/varda-dienas/','Meklēt visā gadā'), link("/kalendars/2027/#{SLUGS[month-1]}/",'Mēneša kalendārs ar notikumiem')]
      resources = [link("/varda-dienas/#{SLUGS[month-1]}/?day=#{copy[:day]}#vardadienas","Skatīt vārdus #{copy[:day]}. #{LOC[month-1]}")]
    end
    {'heading'=>heading,'paragraphs'=>[intro,practice],'icon'=>'names','sources'=>source(['names-traditional','names-extended']),'related'=>related,'resources'=>resources,'basis'=>{'name'=>name,'month'=>month,'traditionalRecords'=>traditional.length,'extendedRecords'=>extended.length}}
  end

  def work_note(year, month)
    annual = @work_calendar.fetch(year.to_s)
    result = month ? annual.fetch('months').fetch(month - 1) : annual
    workdays = result.fetch('work')
    holidays = result.fetch('excludedHolidays')
    shortened = result.fetch('shortened')
    hours = result.fetch('hours')
    daily_hours = result.fetch('rows').select { |row| row['work'] }.map { |row| row.fetch('hours') }.max
    scheduled = workdays + holidays
    name = period_name(year, month)
    period = month ? "#{year}. gada #{LOC[month-1]}" : "#{year}. gadā"
    weekdays = "Dienu skaits no pirmdienas līdz piektdienai #{period}: #{scheduled}."
    shift_count = workdays % 10 == 1 && workdays % 100 != 11 ? 'darba diena' : 'darba dienas'
    adjust = case holidays
    when 0 then 'Neviena no tām nav svētku brīvdiena.'
    when 1 then 'Viena no tām ir svētku brīvdiena.'
    else "No tām #{holidays} ir svētku brīvdienas."
    end
    sum = "#{workdays} × #{daily_hours}" + (shortened.zero? ? '' : " − #{shortened}")
    explanation = "#{weekdays} #{adjust} Pamatgrafikā ir #{workdays} #{shift_count}. Kopā #{sum} = #{hours} stundas."
    dates = result.fetch('rows').select { |row| row['shortened'] }.map { |row| date_label(row.fetch('date')) }
    changes = if dates.empty?
      first_shift = result['rows'].find { |r| r['work'] }
      last_shift = result['rows'].reverse.find { |r| r['work'] }
      "Pamatgrafikā #{year}. gada #{LOC[month - 1]} nav nevienas saīsinātas darba dienas. Pirmā pilnā maiņa ir #{date_label(first_shift['date'], :locative)}, pēdējā ir #{date_label(last_shift['date'], :locative)}."
    else
      "Datumi, kuros rīka pamatgrafikā atņemta viena stunda: #{dates.join(', ')}. Darba likuma 135. pants paredz saīsinājumu pirms svētku dienas, ja darba līgumā, koplīgumā vai darba kārtības noteikumos jau nav noteikts īsāks darba laiks."
    end
    holiday_path = "/svetku-dienas/#{year}/#{month ? SLUGS[month-1]+'/' : ''}"
    {'heading'=>"#{name.capitalize}: kā saskaitītas darba stundas",'paragraphs'=>[explanation,LatviaFieldnotes.period(year,month).fetch(:work),changes],'icon'=>'work','sources'=>source(['holidays','labor']),'related'=>[link(holiday_path,'Svētku datumi aprēķina periodā'), link('/mainu-grafiks/','Sastādīt savu maiņu grafiku')],'basis'=>{'year'=>year,'month'=>month,'workdays'=>workdays,'hours'=>hours,'shortened'=>shortened,'first'=>result.fetch('from'),'last'=>result.fetch('to')}}
  end

  def holiday_note(year, month, memorial=false)
    first, last = period(year, month)
    counts = stats(first, last)
    name = period_name(year, month)
    relevant = counts.fetch('rows').select { |record| memorial ? !record['dayOff'] : record['dayOff'] }.uniq { |record| [record['date'], record['title']] }
    other = counts.fetch('rows').reject { |record| record['dayOff'] }
    prefix = month ? "#{year}. gada #{LOC[month-1]}" : "#{year}. gadā"
    if memorial
      first_item = relevant.first
      opening = "Atceres un atzīmējamo dienu skaits #{prefix} ir #{relevant.size}."
      opening += " Pirmais ieraksts ir #{short_date(first_item.fetch('date'))}: #{first_item.fetch('title')}." if first_item
      practice = "Ja meklē piemiņas pasākumu #{prefix}, pārbaudi tā laiku un norises vietu pie rīkotāja. Likumā atzīmējamais datums ir visai Latvijai, bet koncerts, piemiņas brīdis vai gājiens var notikt citā dienā."
    elsif relevant.empty?
      opening = "#{prefix.capitalize} Latvijā likumā noteiktu svētku brīvdienu nav."
      opening += " Kalendārā gan ir atzīmes, piemēram, «#{other.first.fetch('title')}» (#{short_date(other.first.fetch('date'))}). Šādi datumi darba dienu skaitu nemaina." if other.any?
    else
      weekday = relevant.select { |record| Date.iso8601(record.fetch('date')).cwday < 6 }
      dates = weekday.map { |record| record.fetch('date') }.uniq
      when_off = weekday.uniq { |r| r.fetch('date') }.map do |record|
        day = Date.iso8601(record.fetch('date'))
        "#{short_date(day)} (#{weekday(day)})"
      end
      opening = if dates.empty?
        "#{prefix.capitalize} visas svētku dienas iekrīt sestdienā vai svētdienā. Pamatgrafikā no pirmdienas līdz piektdienai darbdienu skaits tādēļ nemainās."
      elsif month
        day_list = when_off.one? ? when_off.first : "#{when_off[0...-1].join(', ')} un #{when_off.last}"
        days = counts.fetch('workdays')
        "#{prefix.capitalize} ir #{counts['weekends']} nedēļas nogales dienas. Ja strādā no pirmdienas līdz piektdienai, #{when_off.one? ? 'brīvs' : 'brīvi'} ir arī #{day_list}. Pamatgrafikā paliek #{days} #{days % 10 == 1 && days % 100 != 11 ? 'darbdiena' : 'darbdienas'}."
      else
        "Ja strādā no pirmdienas līdz piektdienai, #{year}. gadā papildus nedēļas nogalēm brīvo dienu skaits ir #{dates.size}. Gada pirmais šāds datums ir #{when_off.first}, pēdējais ir #{when_off.last}."
      end
    end
    scope = month ? "#{SLUGS[month-1]}/" : ''
    heading = memorial ? "#{name.capitalize}: atceres un atzīmējamās dienas" : "#{name.capitalize}: kuri datumi maina darba nedēļu?"
    practice = LatviaFieldnotes.period(year,month).fetch(:holiday) unless memorial
    {'heading'=>heading,'paragraphs'=>[opening,practice],'icon'=>memorial ? 'memorial' : 'holiday','sources'=>source(['holidays']),'related'=>[link('/svetki-un-tradicijas/','Svētku un piemiņas apraksti'), link("/darba-dienu-kalendars/#{year}/#{scope}",'Atbilstošais darba dienu kalendārs')],'basis'=>{'year'=>year,'month'=>month,'recordCount'=>relevant.length}}
  end

  # Reference a definition or procedure the reader can actually check on
  # this page. Interface notes are distinct from the data-source catalogue.
  def reference_for_task(url)
    case url
    when '/nedelas-kalendars/', '/nedelu-numuri/', '/datumu-kalkulators/'
      link('https://www.iso.org/iso-8601-date-and-time-format.html', 'ISO 8601 par datumu un nedēļu pierakstu')
    when '/dienu-skaititajs/', '/dzimsanas-dienu-kalendars/'
      link('https://aa.usno.navy.mil/faq/leap_years','ASV Jūras observatorija par garajiem gadiem')
    when '/gimenes-kalendars/'
      link('https://support.google.com/calendar/answer/37082?hl=lv','Kalendāra kopīgošana un piekļuves tiesības Google kalendārā')
    when '/dienas-planotajs/', '/privatuma-politika/'
      link('https://support.mozilla.org/en-US/kb/storage','Kā pārvaldīt pārlūkā saglabātos vietnes datus (Firefox)')
    when '/dienas-kalendars/', '/visi-riki/'
      link('https://support.google.com/calendar/answer/37118?co=GENIE.Platform%3DDesktop&hl=lv','Kā datorā importēt notikumus Google kalendārā')
    when '/izveidot-kalendaru/', '/menesa-kalendars/', '/tukss-kalendars/'
      link('https://helpx.adobe.com/acrobat/desktop/print-documents/set-up-and-print-pdfs/page-size.html','Adobe Acrobat norādes par PDF drukas mērogu')
    when '/zodiaka-zimes/', '/horoskops/', '/horoskopa-zimes-kalkulators/'
      link('https://spaceplace.nasa.gov/constellations/en/', 'NASA par zvaigznājiem un nakts debesu vērojumiem')
    when '/stundu-saraksts/'
      link('https://likumi.lv/ta/id/365210-noteikumi-par-20262027-macibu-gada-un-macibu-semestru-sakuma-un-beigu-laiku-un-brivdienu-laiku','Ministru kabineta noteikumi par 2027. gada pavasara semestri')
    when '/labojumi/', '/redakcijas-politika/', '/kalendars/', '/meklesana/', '/lietošanas-noteikumi/'
      source(['holidays']).first
    when '/mainu-grafiks/'
      link('https://likumi.lv/ta/id/220215','Noteikumi par pāreju uz vasaras laiku')
    end
  end

  def authored_sources(url)
    return source(['holidays','school']) if url=='/'
    reference = reference_for_task(url)
    return [reference] if reference
    extra=(@extra.fetch('directTargets')+[@extra.fetch('educationPage')]+@extra.fetch('culturalPages')).find { |row| row['url']==url }
    return source(extra['sourceIds']) if extra && Array(extra['sourceIds']).any?
    return source(['names-traditional','names-extended']) if url.include?('varda') || url.include?('vardu')
    return source(['holidays','labor']) if url.match?(/darba|atvalinajuma|brivdienas/)
    return source(['school']) if url.match?(/skolas|parbaudes/)
    return source(['holidays']) if url.match?(/svetk|atceres|nozimigas/)
    return [link('https://aa.usno.navy.mil/data/index','USNO astronomisko datu skaidrojumi')] if url.match?(/meness|pilnmeness|jaunmeness|saullekts|gadalaiki|astronom/)
    []
  end

  def for_route(route)
    url=route.fetch('URL path');family=route.fetch('Page family');slug=url.split('/').last;year=route['Year'].to_i;month=SLUGS.index(slug);month+=1 if month
    note=if family.start_with?('lv_')
      LatviaTopics.notes(url)
    elsif url.start_with?('/adventes-kalendars/')
      AdventCalendar.notes(url.split('/')[2]&.to_i)
    elsif url=='/copes-kalendars/'
      FishingGuide.notes
    elsif url=='/nodoklu-kalkulators/'
      TaxGuide.notes
    elsif url=='/pensiju-izmaksas/'
      PensionGuide.notes
    elsif family=='benefit_guide'
      BenefitGuides.notes(url)
    elsif %w[event_guide event_index].include?(family)
      EventGuides.notes(url)
    elsif @authored.key?(url)
      @authored.fetch(url).merge('icon'=>icon(url,family),'sources'=>authored_sources(url),'related'=>authored_related(url))
    elsif %w[year calendar_month].include?(family)
      calendar_note(year,month,family)
    elsif family=='month_index'
      month_index_note(year)
    elsif %w[print_index print_month].include?(family)
      print_note(year,month)
    elsif family=='iso_week'
      week_note(year,slug.to_i)
    elsif family=='week_index'
      count=Date.new(year,12,28).cweek
      record = LatviaFieldnotes.finder('weeks',year)
      day = record.fetch(:day)
      refs = [link('https://committee.iso.org/standard/70907.html','ISO 8601')]
      if year == 2028
        refs += source(['holidays'])
        refs << link('https://likumi.lv/ta/id/367734', 'Dziesmu un deju svētku norises laiks')
      end
      {'heading'=>record[:question],'paragraphs'=>record.values_at(:example,:tip),'icon'=>'week',
       'related'=>[link(format('/nedelas-kalendars/%d/%02d/',day.cwyear,day.cweek),record[:link]),link("/menesa-kalendars/#{year}/",'Salīdzināt mēnešus')],
       'sources'=>refs,'basis'=>{'year'=>year,'weekCount'=>count,'exampleDate'=>day.iso8601}}
    elsif %w[lunar_year lunar_month].include?(family)
      lunar_note(year,month)
    elsif %w[sun_city moon_city].include?(family)
      city_note(@cities.find { |c| c['id']==slug } || raise("Unknown city #{url}"),family)
    elsif %w[name_calendar name_day_month].include?(family)
      names_note(family=='name_calendar' ? route.fetch('Latvian title/topic') : nil,month)
    elsif %w[work_year work_month].include?(family)
      work_note(year,month)
    elsif %w[holiday_year holiday_month memorial_year].include?(family)
      holiday_note(year,month,family=='memorial_year')
    elsif family=='long_weekends'
      long_weekends_note(year)
    elsif %w[school_academic school_year_calendar].include?(family)
      school_note(year,family)
    elsif family=='occasion'
      occasion_note(@occasions.fetch(slug))
    elsif family=='latvia_cultural'
      cultural_note(@cultural.fetch(url))
    elsif family=='garden'
      crop=@garden.fetch('crops').find { |c| c['id']==slug } || raise("Unknown crop #{url}")
      actions = @garden_actions.call(crop)
      months = actions.filter_map { |action| action['months'].first if %w[sow plant].include?(action['task']) }.uniq
      resources = months.first(2).map { |m| link("/sejas-kalendars/menesis/#{SLUGS[m-1]}/","Dārza darbi #{LOC[m-1]}") }
      @garden_notes.fetch(slug).merge('icon'=>'garden','related'=>[link('/sejas-kalendars/','Sējas kalendārs')],'resources'=>resources,'sources'=>source(crop['sourceIds']))
    elsif family=='garden_month'
      garden_month_note(month)
    elsif family=='horoscope'
      horoscope_note(@profiles.fetch(slug))
    elsif family=='latvia_special' && url.start_with?('/atceres-dienas/')
      note=holiday_note(2027,month,true)
      note['heading']="#{MONTHS[month-1].capitalize}: piemiņas un atzīmējamo datumu salīdzinājums"
      note['paragraphs'][0]="2027. gads kā datumu lasīšanas piemērs: "+note['paragraphs'][0]
      note
    else
      raise "Reading notes missing for #{url} (#{family})"
    end
    raise "Wrong paragraph count #{url}" unless note.fetch('paragraphs').length.between?(2,3)
    raise "Empty reading note #{url}" if note.fetch('paragraphs').any? { |text| text.strip.empty? }
    reviewed = ReadingCases.attach(url, note)
    if reviewed['paragraphs'].join(' ').match?(/karog|sēru noformēj/i)
      reviewed['sources'] = (Array(reviewed['sources']) + [link('https://likumi.lv/ta/id/200642-latvijas-valsts-karoga-likums', 'Latvijas valsts karoga likums')]).uniq { |s| s.fetch('url') }
    end
    if reviewed['paragraphs'].join(' ').match?(/dziesmu un (?:XVIII )?deju svētk/i) && (url.include?('/2028/') || reviewed['paragraphs'].join(' ').include?('2028.'))
      event_source = @data.fetch('holidays').find { |item| item['date']=='2028-07-09' && item['dateSource'] }
      if event_source
        reviewed['sources'] = (Array(reviewed['sources']) + [link(event_source.fetch('dateSource'), 'Ministru kabineta rīkojums par Dziesmu un deju svētkiem 2028. gadā')]).uniq { |s| s.fetch('url') }
      end
    end
    @pages[url]=reviewed
  end

  def icon(url,family)
    return 'print' if url.include?('pdf')
    return 'planner' if url.match?(/izveidot|planotajs|tukss/)
    return 'names' if url.match?(/varda|vardu/)
    return 'astronomy' if url.match?(/aptums|astronom|perseidas/)
    return 'moon' if url.match?(/meness|pilnmeness|jaunmeness/)
    return 'sunrise' if url.match?(/saullekts|dienas-garums/)
    return 'seasons' if url.include?('gadalaiki')
    return 'school' if url.match?(/skolas|studiju|parbaudes|stundu/)
    return 'garden' if family=='garden'
    return 'family' if url.match?(/gimenes|dzimsanas/)
    return 'work' if url.match?(/darba|mainu|izmaksas/)
    return 'holiday' if url.match?(/svetk|atceres|nozimigas|brivdienas/)
    return 'zodiac' if url.match?(/horoskop|zodiak/)
    return 'privacy' if url.match?(/privatum|sikdatnu|noteikumi/)
    return 'about' if url.match?(/projek|avoti|kontakti|laboj|pieklust|redakc|fotograf/)
    'calendar'
  end
  def authored_related(url)
    if url.match?(/meness|pilnmeness|jaunmeness|saullekts|astronom|gadalaiki|perseidas|aptums|dienas-garums/)
      [link('/meness-kalendars/','Mēness kalendārs'),link('/saullekts-saulriets/','Saules laiki pilsētās')].reject { |x| x['url']==url }
    elsif url.match?(/privatum|sikdatnu|noteikumi|projek|avoti|kontakti|laboj|pieklust|redakc|fotograf/)
      [link('/avoti-un-metodika/','Avoti un metodika'),link('/kontakti/','Sazinies ar mums')].reject { |x| x['url']==url }
    elsif url.match?(/skolas|studiju|parbaudes|stundu/)
      [link('/skolas-brivlaiki/','Skolas brīvlaiki'),link('/studiju-kalendars/','Studiju kalendāri')].reject { |x| x['url']==url }
    else
      [link('/kalendars/','Gada kalendāri'),link('/visi-riki/','Visi plānošanas rīki')].reject { |x| x['url']==url }
    end
  end

  def long_weekends_note(year)
    first, last = period(year, nil)
    off = stats(first, last).fetch('offDates').map { |day| Date.iso8601(day) }.select { |day| day.cwday < 6 }
    edges = off.select { |day| [1,5].include?(day.cwday) }
    blocks = rest_blocks(first, last)
    start = blocks.first
    longest = blocks.max_by(&:size)
    extra = longest.last + 1
    example = "#{year}. gada pirmās vismaz trīs brīvās dienas pēc kārtas: no #{date_label(start.first, :genitive)} līdz #{date_label(start.last, :dative)}. Ja ikdienā strādā no pirmdienas līdz piektdienai, šim posmam atvaļinājuma dienas nav vajadzīgas."
    extension = if extra.year == year
      "Garākais posms sākas #{date_label(longest.first, :locative)} un ilgst #{longest.size} dienas. Ja rīkā pievieno vienu atvaļinājuma dienu #{date_label(extra, :locative)}, posms pagarinās vismaz par dienu. Jau ieplānoto maiņu pārbaudi pirms rezervācijas."
    else
      "Garākais posms sākas #{date_label(longest.first, :locative)} un ilgst #{longest.size} dienas šā gada robežās. Ja gribi palikt atvaļinājumā arī janvārī, izvēlies precīzu beigu datumu un pārbaudi nākamā gada kalendāru."
    end
    {'heading'=>"#{year}. gada atpūtas posmi bez atvaļinājuma",'paragraphs'=>[example,extension],'icon'=>'vacation','sources'=>source(['holidays','labor']),'related'=>[link('/atvalinajuma-planotajs/','Salīdzināt atvaļinājuma variantus'),link("/svetku-dienas/#{year}/",'Gada svētku dienas')],'basis'=>{'year'=>year,'weekdayOffDates'=>off.map(&:iso8601),'mondayFridayOffDates'=>edges.map(&:iso8601)}}
  end

  def month_index_note(year)
    weekend_starts = (1..12).select { |month| Date.new(year,month,1).cwday >= 6 }.map { |month| MONTHS[month-1] }
    record = LatviaFieldnotes.finder('months',year)
    day = record.fetch(:day)
    month = SLUGS[day.month-1]
    {'heading'=>record[:question],'paragraphs'=>record.values_at(:example,:tip),'icon'=>'calendar',
     'resources'=>[link("/kalendars/#{year}/#{month}/?date=#{day}#calendar-period-content",record[:link])],
     'related'=>[link("/nedelas-kalendars/#{year}/",'Skatīt nedēļas un datumus'), link("/pdf-kalendari/#{year}/",'Gada drukas veidnes')],
     'sources'=>source(['holidays']),'basis'=>{'year'=>year,'februaryDays'=>Date.new(year,2,-1).day,'weekendMonthStarts'=>weekend_starts,'exampleDate'=>day.iso8601}}
  end

  SCHOOL_YEARS = LatviaFieldnotes.rows('school-years',3).freeze
  def school_note(year, family)
    academic = family == 'school_academic'
    label = academic ? "#{year}./#{year + 1}. mācību gads" : "#{year}. kalendāra gads"
    partial = !academic && year == 2027
    if partial
      heading = 'Kā sasaistīt 2027. gada pavasara brīvlaiku ar vasaras plānu?'
      intro = "Lai ieplānotu kopīgu atpūtu 2027. gada 8.–12. martā, salīdzini skolas pavasara brīvlaiku ar savu darba grafiku. Brīvlaika piecas darba dienas kopā ar abām nedēļas nogalēm dod deviņas dienas bez ierastajām mācībām."
      check = "Šajā 2027. gada pārskatā vasaras brīvlaiks no 1. jūnija attiecas uz 1.–8. un 10.–11. klasi. Ja bērns beidz 9. vai 12. klasi, atsevišķi atzīmē eksāmenus, konsultācijas un skolas noteikto izlaiduma dienu."
    else
      key = academic ? "#{year}-#{(year+1)%100}" : year.to_s
      heading, intro, check = SCHOOL_YEARS.fetch(key)
    end
    sources = [link('https://likumi.lv/ta/id/50759-izglitibas-likums','Izglītības likums un pārejas noteikumi')]
    sources += source(['holidays'])
    sources += source(['school']) if partial
    sources << link(SchoolTerms::DECISION, 'IZM lēmums par 2027./2028. mācību gadu') if year==2027 || (year==2028 && !academic)
    related = [link("/svetku-dienas/#{year}/",'Svētku brīvdienas'), link('/valsts-parbaudes-darbi/','Valsts pārbaudes darbu pārskats')]
    {'heading'=>heading,'paragraphs'=>[intro,check],'icon'=>'school','sources'=>sources,'related'=>related,'basis'=>{'status'=>year==2027 ? 'published' : (!academic && year==2028 ? 'partially-published' : 'not-published'),'label'=>label}}
  end
  def occasion_note(article)
    if article['type']=='festival'
      dates=article.fetch('dates').map{|row|row.fetch('date')}.uniq.sort
      return {'heading'=>article['title']+': pārbaudīts pasākuma laiks','paragraphs'=>["#{article['title']} ir kultūras pasākums ar rīkotāja izziņotiem norises datumiem. Šajā ceļvedī apstiprinātais periods ir #{date_label(dates.first)}–#{date_label(dates.last)}; turpmāko gadu datumus no tā neizsecinām.",'Pastaigai izvēlies tuvumā esošus objektus un pārbaudi norises laiku oficiālajā programmā. Festivāla kalendāra kopija pati neatjaunojas; pirms došanās pārskati rīkotāja paziņojumus. Kalendāra faila vakari ir piesaistīti Latvijas laikam; ceļojot citā laika joslā, lietotne tos var parādīt atbilstoši tavas ierīces iestatījumiem.'],'icon'=>'culture','sources'=>article.fetch('sourceUrls').map{|url|link(url,'Festivāla informācijas avots')},'related'=>TRADITION_LINKING.tools(article['slug']).map{|tool|link(tool['url'],tool['label'])},'basis'=>{'slug'=>article['slug'],'dates'=>dates}}
    end
    dates=article.fetch('dates').select { |r| Date.parse(r['date']).year.between?(2027,2030) }.sort_by { |r| r['date'] }
    first=dates.first;last=dates.last
    examples=[first,last].compact.uniq { |r| r['date'] }.map { |r| "#{date_label(r['date'])} #{weekday(r['date'])}" }.join('; ')
    status=article['dayOff'] ? 'Svētku brīvdienas statusu pārbaudi attiecīgā datuma ierakstā un tiesību aktā.' : 'Šī tēma pati par sevi nenozīmē vispārēju Latvijas darba brīvdienu.'
    reminder=first ? "Personiska plāna piemērs tēmai «#{article['title']}»: atskaites datums ir #{date_label(first['date'])}, bet vienas nedēļas sagatavošanās atgādinājums #{date_label(Date.parse(first['date'])-7)}. Tas nav rīkotāja izziņots pasākuma grafiks." : 'Pasākuma sagatavošanās atgādinājumu piesaisti pārbaudītam rīkotāja datumam.'
    {'heading'=>article['title']+': kalendāra ieraksts savā plānā','paragraphs'=>["«#{article['title']}» pārskatā atrodamas šādas datumu robežas: #{examples}. Viena temata nedēļas diena gadu gaitā var mainīties, tāpēc ierakstu nesaglabā kā nemainīgu nedēļas dienu. #{status}",reminder+' Dalībai pievieno norises vietu, sākuma laiku un programmas saiti atsevišķi no kalendārā norādītā nosaukuma.'],'icon'=>article['type']=='commemoration' ? 'memorial' : 'culture','sources'=>[],'related'=>TRADITION_LINKING.tools(article['slug']).map { |tool| link(tool['url'],tool['label']) },'basis'=>{'slug'=>article['slug'],'dates'=>dates.map { |r| r['date'] }}}
  end
  def cultural_note(article)
    dates=(2027..2030).flat_map { |y| @cultural_dates.call(article,y) }.sort_by { |row| row['date'] }
    model=article.fetch('dateModel');first=dates.first;last=dates.last
    examples=[first,last].compact.uniq { |r| r['date'] }.map { |r| "#{date_label(r['date'])} (#{weekday(r['date'])}#{model['type']=='fixed' ? '' : '; '+[r['title'],r['scope']].compact.join(', ')})" }.join('; ')
    p1=if dates.empty?
      "«#{article['title']}» nav attēlots kā viens visiem Latvijas notikumiem obligāts datums. #{model['rule'] || model['eventDate'] || 'Dažādas tradīcijas un konkrētu pasākumu rīkotāji var lietot atšķirīgu laika izvēli.'} Pirms saglabā personīgu plānu, izvēlies, uz kuru tradīciju vai konkrēto pasākumu tas attiecas."
    else
      "Tēmas «#{article['title']}» aprēķināto vai fiksēto datumu piemēri 2027.–2030. gada tvērumā: #{examples}. Tie ir kalendāra atskaites datumi, nevis automātiski apstiprināta pasākumu programma. #{article['isStatutoryWorkFreeHoliday'] ? 'Darba brīvdienas statusam nolasāms arī konkrētais tiesiskais pamats.' : 'No šī temata nosaukuma nevar secināt vispārēju darba brīvdienu Latvijā.'}"
    end
    fact=article.fetch('factNotes').first
    p2="Plānojot «#{article['title']}», ievēro šo atšķirību: #{fact} Kalendāra piezīmē atsevišķi pieraksti izvēlēto norisi un tās avotu, lai gadskārtējais nosaukums netiktu sajaukts ar vienas vietas vai konfesijas programmu. Salīdzini arī šajā lapā norādītās saistītās tēmas un pirmavotus."
    slug=article.fetch('url').split('/').last
    {'heading'=>'Datuma pamats un personīgā plāna izvēle','paragraphs'=>[p1,p2],'icon'=>'culture','sources'=>[],'related'=>TRADITION_LINKING.tools(slug).map { |tool| link(tool['url'],tool['label']) },'basis'=>{'dateModel'=>model['type'],'dates'=>dates.map { |r| r['date'] }}}
  end
  GARDEN_CHAPTERS = LatviaFieldnotes.rows('garden-months',3).freeze
  SIGN_READINGS = LatviaFieldnotes.rows('sign-readings',3).freeze

  def garden_month_note(month)
    active=@garden.fetch('crops').select { |c| @garden_actions.call(c).any? { |a| %w[sow plant].include?(a['task']) && Array(a['months']).include?(month) } }
    harvest=@garden.fetch('crops').select { |c| @garden_actions.call(c).any? { |a| a['task']=='harvest' && Array(a['months']).include?(month) } }
    heading, a, b = GARDEN_CHAPTERS.fetch(month.to_s)
    source_ids=(active+harvest).uniq { |c| c['id'] }.flat_map { |c| @garden_actions.call(c).select { |r| Array(r['months']).include?(month) }.flat_map { |r| Array(r['sourceIds']) } }.uniq
    source_ids=['garden-di-guide','garden-di-april'] if source_ids.empty?
    {'heading'=>heading,'paragraphs'=>[a,b],'icon'=>"month-#{month}",'sources'=>source(source_ids),'related'=>[link('/sejas-kalendars/','Visi kultūraugi un to apraksti'),link('/saullekts-saulriets/','Saules laiki dārza darbu plānam')],'basis'=>{'month'=>month,'sowingCropIds'=>active.map { |c| c['id'] },'harvestCropIds'=>harvest.map { |c| c['id'] }}}
  end
  def horoscope_note(profile)
    slug = profile.fetch('slug')
    heading, opening, reflection = SIGN_READINGS.fetch(slug)
    {'heading'=>heading, 'paragraphs'=>[opening,reflection], 'icon'=>'zodiac',
     'sources'=>[link('https://spaceplace.nasa.gov/constellations/en/', 'Astronomija un zvaigznāji NASA skaidrojumā')],
     'related'=>[link('/zodiaka-zimes/','Zīmju simbolu pārskats'),link('/dienas-planotajs/','Mana dienas iecere')],
     'basis'=>{'sign'=>slug,'contentType'=>'symbolic_entertainment'}}
  end
end
