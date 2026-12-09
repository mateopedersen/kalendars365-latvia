# frozen_string_literal: true
require 'json'
require 'date'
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
      recurring = (first..last).select { |date| date.cwday == first.cwday }
      dates = recurring.map { |date| date.day }.join(', ')
      span = "Ja ieplāno iknedēļas tikšanos, #{year}. gada #{LOC[month-1]} nedēļas diena «#{weekday(first)}» atkārtojas šajos datumos: #{dates}. Atzīmējot tās kalendārā, pārbaudi, vai kāds datums iekrīt svētkos."
      span += " 2028. gada 29. februāris ir otrdiena. Pārceļot ikgadēju atgādinājumu uz parastu gadu, izvēlies atsevišķi 28. februāri vai 1. martu." if month == 2 && last.day == 29
      practical = if longest
        "Piecu dienu darba nedēļā no #{date_label(longest.first, :genitive)} līdz #{date_label(longest.last, :dative)} ir #{longest.size} brīvas dienas pēc kārtas. Salīdzini pārējos datumus svētku kalendārā, ja vēlies pašam pievienot atvaļinājuma dienas."
      else
        "#{year}. gada #{LOC[month-1]} svētki kopā ar nedēļas nogalēm neveido trīs vai vairāk secīgu brīvdienu vienā mēnesī. Plānam mēneša sākumā vai beigās atver arī kaimiņu mēnesi, jo viena nedēļas nogale var būt sadalīta divos skatos."
      end
      related = [link("/svetku-dienas/#{year}/#{SLUGS[month-1]}/", 'Šā mēneša svētku datumi'), link("/pdf-kalendari/#{year}/#{SLUGS[month-1]}/", 'Šā mēneša izdrukas')]
    else
      heading = "#{year}. gada plāns no janvāra līdz decembrim"
      february = Date.new(year, 2, -1)
      span = "Plānojot līgumu, abonementu vai regulārus atgādinājumus, pārbaudi gada sākuma un beigu nedēļu. #{year}. gada 1. janvāris ir #{weekday(first)} un pieder ISO #{first.cwyear}. gada #{first.cweek}. nedēļai. Februārim šajā gadā ir #{february.day} dienas."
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
    example = art.find { |row| row.fetch('holidays') }
    calendar = month ? "/kalendars/#{year}/#{SLUGS[month-1]}/" : "/kalendars/#{year}/"
    choice = "#{name} kolekcijā ir #{art.size} A3 veidnes. No tām #{landscape} ir ainavas formātā, #{art.size - landscape} portreta formātā. Svētku atzīmes ir #{marked} veidnēs. Izvēloties izdruku koplietošanai, vispirms izlem, vai saņēmējam šīs atzīmes ir vajadzīgas."
    use = if month
      "#{name} kalendāru izvēlies, ja pie galda vajag vietu viena mēneša pierakstiem. Drukā PDF failu A3 formātā faktiskajā izmērā. Ja pieejams tikai A4 printeris, ieslēdz pielāgošanu lapai un pārbaudi, vai datumi priekšskatījumā vēl ir salasāmi."
    else
      "#{name} sienas kalendārā uz vienas lapas redzami visi divpadsmit mēneši. Ja pie datumiem regulāri rakstīsi, izdrukā atsevišķas mēneša lapas. Drukai ieteicams PDF, savukārt pilna izmēra WebP attēlu vari ievietot savā dokumentā."
    end
    {'heading'=>"Kuru #{name} izdruku izvēlēties?",'paragraphs'=>[choice,use],'icon'=>'print','sources'=>source(['holidays']),'related'=>[link(calendar,'Kalendārs un datumu pārskats'),link('/izveidot-kalendaru/','Pielāgot savu kalendāru')],'resources'=>example ? [link(example.fetch('pdf'),"PDF paraugs ar svētkiem · #{example.fetch('title')}")] : [],'basis'=>{'designs'=>art.size,'landscape'=>landscape,'markedHolidays'=>marked,'year'=>year,'month'=>month}}
  end

  def week_note(year, week)
    first = Date.commercial(year, week, 1)
    last = first + 6
    counts = stats(first, last)
    holidays = counts.fetch('rows').select { |record| record['dayOff'] }
    milestones = if holidays.any?
      names = holidays.group_by { |record| record['date'] }.map { |date, entries| "#{short_date(date)} (#{holiday_names(entries)})" }
      "#{year}. gada #{week}. nedēļas svētku brīvdienas: #{names.join(', ')}. Pirmdienas līdz piektdienas grafikā atliek #{counts['workdays']} darba dienas."
    elsif first.month != last.month
      "#{year}. gada #{week}. nedēļa sākas #{LOC[first.month - 1]} un beidzas #{LOC[last.month - 1]}. Ja plāno mēneša noslēgumu, atver nedēļas skatu un ieraksti arī darbus jaunā mēneša pirmajās dienās."
    else
      "Šīs nedēļas piektdiena ir #{date_label(first + 4)}. Pirmdienas līdz piektdienas grafikā visas piecas dienas ir darba dienas. Kopīgojot darbu grafiku, blakus nedēļas numuram ieraksti arī datumu intervālu."
    end
    if last.year > 2030
      milestones = "No šīs nedēļas pilnajā svētku datu kopā ietilpst tikai #{first.day}., #{first.day + 1}. un 31. decembris. Par 2031. gada janvāra dienām skaties attiecīgā gada oficiālo grafiku."
      counts['workdays'] = nil
    end
    summary = "ISO #{year}. gada #{week}. nedēļa ilgst no pirmdienas, #{date_label(first, :genitive)}, līdz svētdienai, #{date_label(last, :dative)}. Eksportā vari iekļaut šīs nedēļas notikumus un savas piezīmes."
    related = [first, last].uniq { |date| [date.year, date.month] }.filter_map do |date|
      next unless date.year.between?(2027, 2030)
      link("/kalendars/#{date.year}/#{SLUGS[date.month-1]}/","#{MONTHS[date.month-1].capitalize} #{date.year}")
    end
    related << link('/mainu-grafiks/','Maiņu grafiks')
    {'heading'=>"#{year}. gada #{week}. nedēļas plāns un datumi",'paragraphs'=>[summary,milestones],'icon'=>'week','sources'=>source(['holidays']) + [link('https://committee.iso.org/standard/70907.html','ISO 8601')],'related'=>related,'basis'=>{'first'=>first.iso8601,'last'=>last.iso8601,'isoYear'=>year,'week'=>week,'workdays'=>counts['workdays']}}
  end
  def lunar_note(year,month)
    first,last=period(year,month)
    phases=@data.fetch('moon').select { |r| r['date']>=first.iso8601 && r['date']<=last.iso8601 }
    full=phases.select { |r| r['phaseKey']=='Full Moon' }
    new_moon=phases.select { |r| r['phaseKey']=='New Moon' }
    scope=month ? "#{year}. gada #{LOC[month-1]}" : "#{year}. gadā"
    phase_text=phases.first(month ? 5 : 2).map { |r| "#{r['phase']} #{date_label(r['date'],:locative)} plkst. #{r['time']}" }.join('; ')
    p1="USNO datu kopā #{scope} galveno Mēness fāžu brīžu skaits ir #{phases.length}; pilnmēness ierakstu skaits #{full.length}, jaunmēness ierakstu skaits #{new_moon.length}. #{month ? 'Šā mēneša notikumi' : 'Gada pirmie notikumi'}: #{phase_text}. Norādīts Latvijas vietējais laiks, nevis UTC."
    p2=if month
      "Mēness attēlu skaits #{year}. gada #{GEN[month-1]} kalendārā ir #{last.day}. Katrs raksturo attiecīgās dienas plkst. 12.00 pēc Latvijas laika, tāpēc diska apgaismojums nav obligāti maksimāls tieši pilnmēness datuma attēlā. Nospied dienu, lai nolasītu tās apgaismojumu un vietējos lēkta un rieta aprēķinus; pilsētas maiņa nemaina pašu globālo galvenās fāzes brīdi."
    else
      "#{year}. gada pārskats aptver #{(last-first).to_i+1} dienas. Fāžu cikls nav vienāda garuma ar kalendāra mēnesi, tāpēc galveno brīžu skaits mēnešos nav vienmēr četri. Atver atsevišķo mēnesi, lai fāzes salīdzinātu ar ikdienas attēliem, nevis pieņemtu, ka viena gada shēma atkārtojas nākamajā gadā."
    end
    observation = if month && full.any?
      full_date = Date.iso8601(full.first.fetch('date'))
      "#{year}. gada #{LOC[month - 1]} salīdzini #{short_date(full_date - 1)} un #{short_date(full_date + 1)} attēlu ar pilnmēnesi #{date_label(full_date, :locative)}. Ja gribi skatīties vakarā, tajā pašā datumā pārbaudi Mēness lēktu un rietu savā pilsētā."
    elsif month
      "#{year}. gada #{LOC[month - 1]} kalendārā pārbaudi pāreju uz blakus mēnesi, lai atrastu tuvāko pilnmēnesi. Ar vienu mēneša lapu dažreiz nepietiek visam Mēness ciklam."
    else
      first_full = Date.iso8601(full.first.fetch('date'))
      last_full = Date.iso8601(full.last.fetch('date'))
      "#{year}. gadā pilnmēness datumi sniedzas no #{short_date(first_full)} līdz #{date_label(last_full, :locative)}. Atzīmē izvēlēto vakaru atsevišķi no precīzā fāzes brīža un pārbaudi lēktu savā pilsētā."
    end
    p3="#{observation} Četri drukas izkārtojumi ļauj salīdzināt fāzes arī uz papīra. PDF saglabā lapas noformējumu, bet Attēls ir pilnas izšķirtspējas attēla fails. Šie materiāli palīdz salīdzināt fāzes; mākoņi, vietējā apbūve un konkrētās nakts redzamība tajos nav attēlota kā novērojums vai prognoze."
    {'heading'=>"#{year}#{month ? '. gada '+GEN[month-1] : '. gada'} Mēness cikla skaidrojums",'paragraphs'=>[p1,p2,p3],'icon'=>'moon','sources'=>[link("https://aa.usno.navy.mil/api/moon/phases/year?year=#{year}",'USNO galveno Mēness fāžu dati')],'related'=>[link('/meness-lekts-un-riets/','Mēness laiki manā pilsētā'),link('/meness-fazes/','Fāžu brīžu pārskats')],'basis'=>{'phaseCount'=>phases.length,'fullMoonCount'=>full.length,'newMoonCount'=>new_moon.length,'year'=>year,'month'=>month}}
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
      intro = "#{name}: Saules laiki aprēķināti pilsētas centram (#{lat}° Z, #{lon}° A). Pirms dodies vērot saullēktu, izvēlies vietu ar atklātu horizontu. Aiz ēkām vai meža Sauli var ieraudzīt vēlāk par tabulā norādīto brīdi."
      example = "2027. gada 21. jūnijā #{where} Saule lec plkst. #{summer['sunrise']} un riet plkst. #{summer['sunset']}. Dienas garums ir #{duration(summer['daylightMinutes'])}. 21. decembrī lēkts ir plkst. #{winter['sunrise']}, riets plkst. #{winter['sunset']}, bet dienas garums #{duration(winter['daylightMinutes'])}."
      comparison = "Salīdzinot ar saulrietu #{where}, 21. decembrī #{there} aprēķinātais saulriets ir plkst. #{nearby.fetch(dates.last).fetch('sunset')}. Izvēlies datumu un galamērķi savam maršrutam. Pastaigai pēc saulrieta apskati arī civilās krēslas beigas."
      sibling = link("/meness-lekts-un-riets/#{id}/", "Mēness lēkts un riets #{where}")
    else
      heading = "Kad Mēness ir virs horizonta #{where}?"
      prefix = 'meness-lekts-un-riets'
      dates = ['2027-01-15']
      sample = samples.fetch(dates.first)
      other = nearby.fetch(dates.first)
      intro = "#{name}: Mēness laiki tabulā rēķināti pilsētas centram (#{lat}° Z, #{lon}° A) pēc Latvijas laika. Vērošanai vajadzīgs gan skaidrs skats uz horizontu, gan laiks, kad Mēness ir virs tā."
      example = "2027. gada 15. janvārī #{where} #{moon_events(sample)}. Pusdienlaikā apgaismoti aptuveni #{sample.fetch('illumination').to_s.tr('.', ',')} % Mēness diska."
      comparison = "Salīdzinājumam ar laikiem #{where}: 2027. gada 15. janvārī #{there} #{moon_events(other)}. Ja kādā diennaktī lēkta vai rieta kolonna ir tukša, skaties arī blakus datumu. Mēness var būt virs horizonta jau diennakts sākumā."
      sibling = link("/saullekts-saulriets/#{id}/", "Saullēkts un saulriets #{where}")
    end
    related = [link("/#{prefix}/#{neighbor.fetch('id')}/","Salīdzināt laikus #{there}"), sibling]
    {'heading'=>heading,'paragraphs'=>[intro,example,comparison],'icon'=>family == 'sun_city' ? 'sunrise' : 'moon','sources'=>[link(city.fetch('coordinateSource'),'Pilsētas koordinātu avots'),link('https://aa.usno.navy.mil/faq/RST_defs','USNO par lēktu, rietu un krēslu')],'related'=>related,'basis'=>{'cityId'=>id,'comparisonCityId'=>neighbor.fetch('id'),'lat'=>city['lat'],'lon'=>city['lon'],'model'=>'same sky-core as interactive city tool','exampleDates'=>dates}}
  end

  def moon_events(sample)
    rise = sample.fetch('moonrise')
    set = sample.fetch('moonset')
    rise_text = rise.empty? ? 'Mēness lēkta nav' : "Mēness lec plkst. #{rise.join(' un ')}"
    set_text = set.empty? ? 'rieta nav' : "riet plkst. #{set.join(' un ')}"
    "#{rise_text}, bet #{set_text}"
  end

  def duration(minutes); "#{minutes/60} h #{minutes%60} min"; end

  def names_note(name, month)
    all_names = @data.fetch('names')
    records = all_names.select { |record| name ? record['name'] == name : record['month'].to_i == month }
    traditional = records.select { |record| record['kind'] == 'traditional' }
    extended = records.reject { |record| record['kind'] == 'traditional' }
    if name
      entries = records.map { |record| "#{record['day']}. #{MONTHS[record['month'].to_i-1]} (#{record['kind'] == 'traditional' ? 'tradicionālais' : 'paplašinātais saraksts'})" }.uniq
      intro = "Vārdam «#{name}» VVC sarakstos norādīti šādi ieraksti: #{entries.join(', ')}. Atzīmē sev atbilstošo datumu, ja atrasti vairāki. Līdzīgi rakstītus vārdus meklē atsevišķi, jo tiem var būt cits datums."
      example = records.first
      selected = Date.new(2027, example.fetch('month').to_i, example.fetch('day').to_i)
      names = all_names.select { |record| record.values_at('month', 'day', 'kind') == [example['month'], example['day'], 'traditional'] }.map { |record| record['name'] }.uniq - [name]
      practice = "Izmēģini 2027. gada kalendārā: #{short_date(selected)} ir #{weekday(selected)}."
      practice += " Šajā datumā tradicionālajā sarakstā ir arī #{names.first(4).join(', ')}." if names.any?
      practice += " Ja veido kalendāru kā dāvanu, pie «#{name}» ieraksti arī saņēmēja dzimšanas dienu kā atsevišķu notikumu."
      heading = "Kad ir vārda diena vārdam «#{name}»?"
      related = [link("/varda-dienas/#{SLUGS[selected.month-1]}/",'Citas šā mēneša vārda dienas'), link('/izveidot-kalendaru/','Izveidot kalendāru ar atgādinājumu')]
      resources = [link("/?#{URI.encode_www_form(date: selected.iso8601, view: 'day')}", "Atvērt dienu kalendārā · #{date_label(selected)}")]
    else
      week_endings = (Date.new(2027,month,1)..Date.new(2027,month,-1)).select { |date| date.saturday? || date.sunday? }
      examples = week_endings.first(2).filter_map do |date|
        names = traditional.select { |record| record['day'].to_i == date.day }.map { |record| record['name'] }
        "#{date.day}. #{LOC[date.month-1]}: #{names.join(', ')}" if names.any?
      end
      intro = "#{LOC[month-1].capitalize} tradicionālajā kalendārā ir #{traditional.size} vārdu ieraksti. Paplašinātajā sarakstā ir vēl #{extended.size}. Izvēlies sarakstu pēc tā, kuru datumu iecerējis atzīmēt vārda īpašnieks."
      practice = "Plānojot apsveikumus 2027. gada #{LOC[month-1]}, apskati pirmo nedēļas nogali. #{examples.join('. ')}. Atgādinājumā saglabā konkrēto vārdu un datumu."
      practice += " Ja ievadi 29. februāra datumu, izvēlies garo gadu, piemēram, 2028." if month == 2
      heading = "Vārda dienas #{LOC[month-1]}"
      related = [link('/varda-dienas/','Meklēt pēc vārda'), link("/kalendars/2027/#{SLUGS[month-1]}/",'Mēneša kalendārs ar notikumiem')]
      resources = []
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
    explanation = "Kā iegūst #{hours} darba stundas #{month ? "#{year}. gada #{LOC[month - 1]}" : "#{year}. gadā"}? Piecu dienu grafikā vispirms saskaita #{scheduled} datumus no pirmdienas līdz piektdienai un no tiem atņem #{holidays} svētku brīvdienas. Paliek #{workdays} darba diena#{workdays % 10 == 1 && workdays % 100 != 11 ? "" : "s"}. Aprēķins ir #{workdays} × #{daily_hours} − #{shortened} = #{hours} stundas."
    dates = result.fetch('rows').select { |row| row['shortened'] }.map { |row| date_label(row.fetch('date')) }
    changes = if dates.empty?
      "#{name.capitalize} aprēķinā pirms svētku dienas nav nevienas saīsinātas maiņas. Ja rīkā maini darba dienas vai darba ilgumu, pārbaudi arī šo iestatījumu, jo saīsinājums skar konkrēto darba dienu."
    else
      "Datumi, kuros rīka pamatgrafikā atņemta viena stunda: #{dates.join(', ')}. Darba likuma 135. pants paredz saīsinājumu pirms svētku dienas, ja darba līgumā, koplīgumā vai darba kārtības noteikumos jau nav noteikts īsāks darba laiks."
    end
    holiday_path = "/svetku-dienas/#{year}/#{month ? SLUGS[month-1]+'/' : ''}"
    {'heading'=>"#{name.capitalize}: kā saskaitītas darba stundas",'paragraphs'=>[explanation,changes],'icon'=>'work','sources'=>source(['holidays','labor']),'related'=>[link(holiday_path,'Svētku datumi aprēķina periodā'), link('/mainu-grafiks/','Sastādīt savu maiņu grafiku')],'basis'=>{'year'=>year,'month'=>month,'workdays'=>workdays,'hours'=>hours,'shortened'=>shortened,'first'=>result.fetch('from'),'last'=>result.fetch('to')}}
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
      opening = "#{name.capitalize} pārskatā iekļautas #{relevant.size} atceres un atzīmējamās dienas."
      opening += " Pirmais ieraksts ir #{short_date(first_item.fetch('date'))}: #{first_item.fetch('title')}." if first_item
      practice = "Ja meklē piemiņas pasākumu #{prefix}, pārbaudi tā laiku un norises vietu pie rīkotāja. Likumā atzīmējamais datums ir visai Latvijai, bet koncerts, piemiņas brīdis vai gājiens var notikt citā dienā."
    elsif relevant.empty?
      opening = "#{prefix.capitalize} Latvijā likumā noteiktu svētku brīvdienu nav."
      opening += " Kalendārā gan ir atzīmes, piemēram, «#{other.first.fetch('title')}» (#{short_date(other.first.fetch('date'))}). Šādi datumi darba dienu skaitu nemaina." if other.any?
      practice = "Ja #{prefix} plāno garāku nedēļas nogali, šo mēnesi salīdzini ar gada garo nedēļas nogaļu pārskatu. Pārbaudot iestādes darba laiku, skaties tās paziņojumu par konkrēto datumu."
    else
      weekday = relevant.select { |record| Date.iso8601(record.fetch('date')).cwday < 6 }
      dates = weekday.map { |record| record.fetch('date') }.uniq
      labels = weekday.first(3).map { |record| "#{short_date(record.fetch('date'))} (#{record.fetch('title')})" }
      opening = "#{prefix.capitalize} standarta piecu dienu grafikā darba laiku samazina #{dates.size} svētku brīvdienu datumi."
      opening += " #{labels.join(', ').sub(/\A./, &:upcase)}#{dates.size > labels.size ? ' ir piemēri no gada saraksta' : ''}." if labels.any?
      practice = if relevant.any? { |record| record.fetch('type') == 'substitute' }
        "#{month ? "Mēneša" : "Gada"} sarakstā papildu brīvdiena iekrīt #{relevant.select { |r| r['type'] == 'substitute' }.map { |r| date_label(r.fetch('date'), :locative) }.join(', ')}. Likums to paredz nākamajā darba dienā, ja 4. maijs, 18. novembris vai Vispārējo latviešu Dziesmu un deju svētku noslēguma diena iekrīt sestdienā vai svētdienā."
      else
        "Salīdzinot #{prefix} svētku un darba dienas, sestdienu un svētdienu vari atstāt pie nedēļas nogales. Pārcelta brīvdiena tabulā būtu norādīta atsevišķi. Ja strādā maiņās, svētku dienas atalgojumu pārbaudi pēc sava darba grafika."
      end
    end
    scope = month ? "#{SLUGS[month-1]}/" : ''
    heading = memorial ? "#{name.capitalize}: atceres un atzīmējamās dienas" : "#{name.capitalize}: kuri datumi maina darba nedēļu?"
    {'heading'=>heading,'paragraphs'=>[opening,practice],'icon'=>memorial ? 'memorial' : 'holiday','sources'=>source(['holidays']),'related'=>[link('/svetki-un-tradicijas/','Svētku un piemiņas apraksti'), link("/darba-dienu-kalendars/#{year}/#{scope}",'Atbilstošais darba dienu kalendārs')],'basis'=>{'year'=>year,'month'=>month,'recordCount'=>relevant.length}}
  end

  def authored_sources(url)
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
    note=if url.start_with?('/adventes-kalendars/')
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
      first_week = Date.commercial(year, 1, 1)
      last_week = Date.commercial(year, count, 7)
      date = Date.new(year, 1, 1)
      text = "Meklējot janvāra pirmo nedēļu: #{year}. gada 1. janvāris ir #{weekday(date)} un pieder #{date.cwyear}. gada #{date.cweek}. ISO nedēļai. #{year}. gada 1. ISO nedēļa sākas #{date_label(first_week, :locative)}."
      cutoff = "Gada #{count}. nedēļas svētdiena ir #{date_label(last_week)}. Projektam, kas turpinās janvārī, pieraksti datumu kopā ar nedēļas numuru un ISO gadu, lai darba uzdevums netiktu ielikts citā nedēļā."
      {'heading'=>"#{year}. gada ISO nedēļas gada mijā",'paragraphs'=>[text,cutoff],'icon'=>'week','related'=>[link("/nedelas-kalendars/#{year}/01/",'Atvērt pirmo nedēļu'),link(format('/nedelas-kalendars/%d/%02d/',year,count),'Atvērt pēdējo nedēļu')],'sources'=>[link('https://committee.iso.org/standard/70907.html','ISO 8601')],'basis'=>{'year'=>year,'weekCount'=>count}}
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
    @pages[url]=note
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
    first, last = period(year, nil)
    span = rest_blocks(first, last).max_by(&:size)
    february = Date.new(year, 2, -1)
    leap_tip = february.day == 29 ? '29. februāri iekļauj arī intervālos un mēneša izdrukā.' : 'Februāra rēķinam vai termiņam bez īpašas vienošanās 29. datuma nav.'
    paragraphs = [
      "#{year}. gada mēneša pārskatā sāc ar periodu, kurā tev ir visvairāk termiņu. Ja plāno brīvdienas bez atvaļinājuma, atver kalendāru no #{date_label(span.first, :genitive)} līdz #{date_label(span.last, :dative)}. Piecu dienu darba nedēļā tās ir #{span.size} brīvas dienas pēc kārtas.",
      "Ja kopē iepriekšējā gada plānu, pārbaudi februāra beigas. #{year}. gada februāris beidzas #{date_label(february, :locative)}, #{weekday(february)}. #{leap_tip} PDF kalendāram izvēlies to pašu gadu un mēnesi, ko atvēri rīkā."
    ]
    {'heading'=>"Kurā #{year}. gada mēnesī plānot atpūtu?",'paragraphs'=>paragraphs,'icon'=>'calendar','related'=>[link("/kalendars/#{year}/",'Gada pārskats'),link("/pdf-kalendari/#{year}/",'Gada drukas veidnes')],'sources'=>source(['holidays']),'basis'=>{'year'=>year,'februaryDays'=>february.day,'weekendMonthStarts'=>weekend_starts}}
  end

  def school_note(year, family)
    academic = family == 'school_academic'
    label = academic ? "#{year}./#{year + 1}. mācību gads" : "#{year}. kalendāra gads"
    partial = !academic && year == 2027
    intro = if partial
      "Lai ieplānotu kopīgu atpūtu 2027. gada 8.–12. martā, salīdzini skolas pavasara brīvlaiku ar savu darba grafiku. Brīvlaika piecas darba dienas kopā ar abām nedēļas nogalēm dod deviņas dienas bez ierastajām mācībām."
    elsif academic
      "#{label}: pilnais brīvlaiku grafiks vēl nav publicēts. Pirms plāno rudens nometni vai ziemas braucienu, pārbaudi, kad sākas un beidzas skolēnu pārtraukums tieši šajā mācību gadā."
    else
      "#{label}: oficiālais grafiks vēl nav publicēts. Gada pirmajos mēnešos pārbaudi #{year - 1}./#{year}. mācību gada plānu, bet pēc vasaras atver #{year}./#{year + 1}. mācību gadu."
    end
    check = if partial
      "Šajā 2027. gada pārskatā vasaras brīvlaiks no 1. jūnija attiecas uz 1.–8. un 10.–11. klasi. Ja bērns beidz 9. vai 12. klasi, atsevišķi atzīmē eksāmenus, konsultācijas un skolas noteikto izlaiduma dienu."
    else
      "Veidojot ģimenes kalendāru periodam «#{label}», atzīmē publiskās svētku dienas jau tagad. Kad skola paziņo pārbaudījumu, konsultāciju un brīvlaiku grafiku, papildini to saviem bērniem katram atsevišķi."
    end
    sources = [link('https://likumi.lv/ta/id/50759-izglitibas-likums','Izglītības likums un pārejas noteikumi')]
    sources += source(['school']) if partial
    related = [link("/svetku-dienas/#{year}/",'Svētku brīvdienas'), link('/valsts-parbaudes-darbi/','Valsts pārbaudes darbu pārskats')]
    {'heading'=>"#{label}: ko var ieplānot jau tagad?",'paragraphs'=>[intro,check],'icon'=>'school','sources'=>sources,'related'=>related,'basis'=>{'status'=>partial ? 'partially-published' : 'not-published','label'=>label}}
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
  def garden_month_note(month)
    active=@garden.fetch('crops').select { |c| @garden_actions.call(c).any? { |a| %w[sow plant].include?(a['task']) && Array(a['months']).include?(month) } }
    harvest=@garden.fetch('crops').select { |c| @garden_actions.call(c).any? { |a| a['task']=='harvest' && Array(a['months']).include?(month) } }
    active_names=active.first(6).map { |c| c['name'] }.join(', ')
    harvest_names=harvest.first(5).map { |c| c['name'] }.join(', ')
    a=active.empty? ? "#{LOC[month-1].capitalize} šajā datu kopā nav kultūraugu sējas vai stādīšanas pamatloga. Tas nav apgalvojums, ka dārzā nav nekā darāma: šķirņu izvēli, pierakstus un audzēšanas vietas sagatavošanu vari plānot atsevišķi." : "#{LOC[month-1].capitalize} kultūraugu skaits ar sējas vai stādīšanas orientieri ir #{active.length}; piemēri #{active_names}. Šie logi nav viens kopīgs izstādīšanas datums: pie katra auga jālasa audzēšanas vieta, šķirne un augsnes vai salnu nosacījumi."
    b=harvest.empty? ? "#{MONTHS[month-1].capitalize} pārskatā nav atsevišķi norādītu ražas periodu. Šī atzīme attiecas tikai uz šeit iekļautajiem kultūraugiem un avotu orientieriem; tā neapraksta katru Latvijas saimniecību, siltumnīcu vai glabāto ražu." : "#{MONTHS[month-1].capitalize}: kultūraugu skaits ar ražas orientieri ir #{harvest.length}; piemēri #{harvest_names}. Gatavību pārbaudi pēc augam un šķirnei atbilstošām pazīmēm, nevis novāc visu tikai mēneša maiņas dēļ."
    month_tips = [
      'Ja palikušas vecas sēklas, pirms jauna pasūtījuma izdiedzē nelielu paraugu un pieraksti, cik sēklu sadīga.',
      'Pirms aizņem palodzi ar kastēm, šķirnes aprakstā noskaidro, cik ilgi dēsti vēl augs telpās.',
      'Sadalot sēju partijās, pieraksti katras kastes datumu. Tad varēsi salīdzināt sadīgšanu savā telpā.',
      'Dobes sagatavošanu un sēšanu kalendārā liec atsevišķi. Ja augsne vēl slapja, sēšanas datumu vari pārcelt.',
      'Pirms izstādīšanas atstāj vairākas dienas dēstu pieradināšanai āra apstākļiem. Atsevišķi atzīmē šķirni un dobes vietu.',
      'Ja pēc pirmās ražas plāno otru sēju, izrēķini, vai šķirnei līdz rudens salnām vēl pietiks laika.',
      'Pieraksti ražas sākumu katrai šķirnei atsevišķi. Pēc tā varēsi izvēlēties, ko nākamgad sēt agrāk vai vēlāk.',
      'Ja plāno brīvu dobi nākamajai kultūrai, vispirms iezīmē, kad vari pabeigt ražas novākšanu.',
      'Pirms ražas novākšanas salīdzini katras dobes briedumu. Neatstāj bojātus augļus kopā ar glabāšanai paredzētajiem.',
      'Kad dobe tukša, pieraksti, kas tajā audzis, lai nākamā gada augu maiņu varētu saplānot pēc saglabātā ieraksta.',
      'Pārskati ražas pierakstus un atzīmē, kurām šķirnēm vajag ieplānot vairāk vietas vai citu dobi.',
      'Pirms pasūti sēklas, izlem, kur būs vieta dēstiem un cik dobes vari sagatavot pavasarī.'
    ]
    protected_examples=harvest.flat_map { |c| @garden_actions.call(c).select { |r| r['task']=='harvest' && Array(r['months']).include?(month) && r['places']==['greenhouse'] }.map { |r| "#{c['name']}: #{r['window']}. #{r['condition']}" } }.first(2)
    b+=' Segtās platības piemērs: '+protected_examples.join(' ') unless protected_examples.empty?
    b+=' '+month_tips.fetch(month-1)
    source_ids=(active+harvest).uniq { |c| c['id'] }.flat_map { |c| @garden_actions.call(c).select { |r| Array(r['months']).include?(month) }.flat_map { |r| Array(r['sourceIds']) } }.uniq
    source_ids=['garden-di-guide','garden-di-april'] if source_ids.empty?
    {'heading'=>"#{MONTHS[month-1].capitalize}: kā pārvērst orientieri dārza darbā",'paragraphs'=>[a,b],'icon'=>"month-#{month}",'sources'=>source(source_ids),'related'=>[link('/sejas-kalendars/','Visi kultūraugi un to apraksti'),link('/saullekts-saulriets/','Saules laiki dārza darbu plānam')],'basis'=>{'month'=>month,'sowingCropIds'=>active.map { |c| c['id'] },'harvestCropIds'=>harvest.map { |c| c['id'] }}}
  end
  def horoscope_note(profile)
    prompts={'auns'=>'Kuru pirmo soli vari pabeigt, pirms uzņemies nākamo?','versis'=>'Kas šodien jānostiprina, lai ieradums būtu vienkāršāk uzturams?','dvini'=>'Kuru jautājumu vajadzētu precizēt pirms tālākas sarunas?','vezis'=>'Kādu mazu, konkrētu rūpi vari parādīt sev vai tuvam cilvēkam?','lauva'=>'Kuram darbam tu vēlies piešķirt personīgu un pamanāmu kvalitāti?','jaunava'=>'Kura viena detaļa patiešām palīdzēs uzdevumu pabeigt?','svari'=>'Kuras izvēles priekšrocības un trūkumi tev jānosauc skaidri?','skorpions'=>'Kuru pieņēmumu vari pārbaudīt, pirms uz to paļaujies?','strelnieks'=>'Kā plašu ieceri pārvērst vienā šodien izmēģināmā darbībā?','mezazis'=>'Kurš mazais posms palīdzēs turpināt ilgāku plānu?','udensvirs'=>'Kuru jaunu pieeju vari izmēģināt nelielā un pārskatāmā apjomā?','zivis'=>'Kā domu vai izjūtu izteikt vienā saprotamā iecerē?'}
    examples = {
      'auns'=>'Pirms sāc nākamo darbu, izvēlies vienu iesāktu uzdevumu un uzraksti, kā izskatīsies tā pabeigtā versija.',
      'versis'=>'Ja vēlies uzturēt ieradumu, pieraksti mazāko atkārtojamo soli un izvēlies tam vietu esošajā dienas ritmā.',
      'dvini'=>'Ja sarunā radušies divi skaidrojumi, uzraksti tos un uzdod jautājumu, uz kuru iespējams atbildēt vienā teikumā.',
      'vezis'=>'Ja sarunā kādam apsoli palīdzēt, vienojieties par vienu konkrētu lietu un laiku, kurā to vari izdarīt.',
      'lauva'=>'Vienai prezentācijai izvēlies galveno domu, kuru klausītājam vajadzētu atcerēties. Pārbaudi, vai tā dzirdama jau sākumā.',
      'jaunava'=>'Izvēlies vienu pārbaudāmu kvalitātes kritēriju iesāktam darbam. Ja tas izpildīts, nodod darbu atgriezeniskajai saitei.',
      'svari'=>'Salīdzini divas reālas izvēles. Pie katras pieraksti vienu ieguvumu un vienu izmaksu, kas ir svarīga tieši tev.',
      'skorpions'=>'Aizdomai par plāna risku blakus pieraksti vienu faktu, ko vari pārbaudīt, un avotu, kur to meklēt.',
      'strelnieks'=>'Ja iecere ir apgūt ko jaunu, nosauc vienu vingrinājumu, ko vari izmēģināt 15 minūtēs, un atzīmē, ko no tā uzzināji.',
      'mezazis'=>'Projektam ar attālu termiņu izvēlies vienu starprezultātu šai nedēļai. Nosauc, ko vari parādīt, līdz tas ir gatavs.',
      'udensvirs'=>'Pirms pārkārto visas komandas darba kārtību, izmēģini vienu jauno soli ar vienu uzdevumu un salīdzini rezultātu.',
      'zivis'=>'Pirms raksti garu ziņu, formulē vienā teikumā, ko gribi pateikt. Pēc tam pievieno tikai to, kas palīdz otru cilvēku saprast.'
    }
    slug = profile.fetch('slug')
    name = profile.fetch('name')
    prompt = prompts.fetch(slug)
    example = examples.fetch(slug)
    {'heading'=>"#{name}: no simboliskas tēmas līdz savai iecerei",'paragraphs'=>["«#{name}» apraksts pieder populārās Rietumu astroloģijas simbolikai; zīmei šajā tradīcijā norādīts elements «#{profile.dig('element','label')}». Tas nav mērījums par konkrētu cilvēku. Lasījumu vari pārvērst savā pārdomu jautājumā: #{prompt} Atbildē izmanto savu situāciju, nevis pieņem tekstu par nenovēršamu nākotnes notikumu.","Saglabājot piezīmi pie #{profile['genitive']} lasījuma, ieraksti vienu darbību un datumu, kad vēlies to pārskatīt. Dienas tēma un pastāvīgais zīmes apraksts ir atšķirīgs saturs; vispirms nolasi rādīto izdevuma datumu. #{example}"],'icon'=>'zodiac','sources'=>[],'related'=>[link('/zodiaka-zimes/','Zīmju simbolu pārskats'),link('/dienas-planotajs/','Mana dienas iecere')],'basis'=>{'sign'=>profile['slug'],'contentType'=>'symbolic_entertainment'}}
  end
end
