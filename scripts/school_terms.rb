# frozen_string_literal: true
require 'date'
require 'json'

# Keep one verified source for the year picker, grade restrictions, articles and exports.
module SchoolTerms
  module_function

  DECISION = 'https://likumi.lv/ta/id/372979-par-2027-2028-macibu-gada-un-macibu-semestru-sakuma-un-beigu-laiku-ka-ari-brivdienu-laiku'
  SPRING = 'https://www.izm.gov.lv/lv/jaunums/apstiprinati-20262027-macibu-gada-sakuma-beigu-un-brivdienu-laiki'
  AUTUMN = 'https://www.izm.gov.lv/lv/jaunums/apstiprinati-20272028-macibu-gada-sakuma-beigu-un-brivdienu-laiki'
  SEASONS = %w[autumn winter spring summer].freeze
  LABELS = %w[Rudens Ziemas Pavasara Vasaras].freeze
  MONTHS = %w[janvārī februārī martā aprīlī maijā jūnijā jūlijā augustā septembrī oktobrī novembrī decembrī].freeze
  DATES = [
    %w[2027-10-18 2027-10-22 2027-10-25],
    %w[2027-12-20 2027-12-31 2028-01-03],
    %w[2028-03-13 2028-03-17 2028-03-20],
    %w[2028-06-01 2028-08-31]
  ].freeze
  ENDS = {'1-8,10-11'=>'2028-05-31', '9'=>'2028-06-09', '12'=>'2028-06-16'}.freeze
  RETURNS = {'2027-01-01'=>'2027-01-04','2027-03-12'=>'2027-03-15','2027-08-31'=>'2027-09-01'}.merge(
    DATES.filter_map { |_,last,back| [last,back] if back }.to_h).freeze

  def load!(data)
    year = data.fetch('schoolYears').find { |s| s['academicYear']=='2027-2028' }
    year.merge!('status'=>'verified', 'start'=>'2027-09-01', 'endByGrade'=>ENDS, 'source'=>DECISION,
                'note'=>'Otrajā semestrī skola var noteikt vēl vienu brīvdienu nedēļu 1. klasei.')
    breaks = data.fetch('school')
    breaks.reject! { |r| r['academicYear']=='2027-2028' }
    DATES.each_with_index do |(first,last,_),i|
      breaks << {'academicYear'=>'2027-2028','start'=>first,'end'=>last,
                 'title'=>LABELS[i]+' brīvdienas','grades'=>(i==3 ? '1.–8. un 10.–11. klase' : '1.–12. klase'),
                 'status'=>'verified','source'=>DECISION}
    end
    breaks.sort_by! { |r| r.fetch('start') }
    data.fetch('sources').find { |r| r['id']=='school' }['title']='Skolas brīvlaiki un semestri līdz 2027. gada augustam'
    data.fetch('sources').reject! { |r| r['id']=='school-2028' }
    data['sources'] << {'id'=>'school-2028','title'=>'IZM lēmums par 2027./2028. mācību gadu','url'=>DECISION,
                        'status'=>'verified','checked'=>'2026-12-20'}
  end

  def view(data, key)
    academic = key=='2027-28'
    first, last = academic ? %w[2027-09-01 2028-08-31] : %w[2027-01-01 2027-12-31]
    term = data.fetch('schoolYears').find { |s| s['academicYear']==(academic ? '2027-2028' : '2026-2027') }
    grade = term.fetch('endByGrade')
    breaks = data.fetch('school').select { |s| s['status']=='verified' && (first..last).cover?(s['start']) }.map do |item|
      pos = LABELS.index(item['title'].split.first)
      {'id'=>SEASONS.fetch(pos),'start'=>item['start'],'end'=>item['end'],'source'=>item['source'],
       'label'=>"#{LABELS[pos]} brīvlaiks #{item['start'][0,4]}",'returnDate'=>RETURNS[item['end']],
       'scope'=>pos==3 ? '1.–8. un 10.–11. klasei' : '1.–12. klasei'}
    end
    raise "Incomplete school period #{key}" unless breaks.map { |s| s['id'] }.sort==SEASONS.sort
    {'start'=>first,'end'=>last,'breaks'=>breaks,'label'=>academic ? '2027./2028. mācību gads' : '2027. kalendāra gads',
     'endByGrade'=>{'1–8, 10–11'=>grade.fetch('1-8,10-11'),'9'=>grade.fetch('9'),'12'=>grade.fetch('12')},
     'restart'=>(academic ? nil : '2027-09-01'),'carryEnd'=>(academic ? nil : '2027-01-01')}
  end

  def date(iso, with_year: true)
    d=Date.iso8601(iso)
    year = with_year ? "#{d.year}. gada " : ''
    %(<time datetime="#{iso}">#{year}#{d.day}. #{MONTHS[d.month-1]}</time>)
  end

  ANCHORS = {'autumn'=>'rudens','winter'=>'ziemas','spring'=>'pavasara','summer'=>'vasaras'}.freeze
  MONTH_SLUGS = %w[janvaris februaris marts aprilis maijs junijs julijs augusts septembris oktobris novembris decembris].freeze
  GENITIVE = %w[janvāra februāra marta aprīļa maija jūnija jūlija augusta septembra oktobra novembra decembra].freeze
  DATIVE = %w[janvārim februārim martam aprīlim maijam jūnijam jūlijam augustam septembrim oktobrim novembrim decembrim].freeze

  def anchor(item)
    season=SEASONS.fetch(LABELS.index(item.fetch('title').split.first))
    "#{ANCHORS.fetch(season)}-brivlaiks-#{item.fetch('start')[0,4]}"
  end

  def range_label(item)
    a,b=%w[start end].map { |key| Date.iso8601(item.fetch(key)) }
    month=a.month==b.month ? '' : ' '+GENITIVE[a.month-1]
    %(No <time datetime="#{a}">#{a.day}.#{month}</time> līdz <time datetime="#{b}">#{b.day}. #{DATIVE[b.month-1]}</time>)
  end

  def month_reference(data,path)
    match=path.match(%r{\A/kalendars/(2027|2028)/([a-z]+)/\z})
    return '' unless match
    year,month=match.captures
    start=Date.new(year.to_i, MONTH_SLUGS.index(month)+1, 1)
    last=(start>>1)-1
    item=data['school'].find { |s| s['status']=='verified' && s['start']<='2028-08-31' && s['start']>='2027-01-01' && s['start']<=last.iso8601 && s['end']>=start.iso8601 }
    return '' unless item
    title=item.fetch('title').split.first+' brīvlaiks '+year
    extra=if item['start'].end_with?('-06-01')
            ' 1.–8. un 10.–11. klasei. Pārbaudi arī 9. un 12. klases beigu datumus.'
          else
            ". Skolā jāatgriežas #{date(RETURNS.fetch(item['end']))}."
          end
    %(<section class="lv-connections lv-school-month"><h2><a href="/skolas-brivlaiki/#{year}/##{anchor(item)}">#{title}</a></h2><p>#{range_label(item)}#{extra}</p></section>)
  end

  def seasonal_cards(rows, school_years:)
    rows.map do |item|
      year=item['start'][0,4]
      season=SEASONS.fetch(LABELS.index(item['title'].split.first))
      back=RETURNS[item['end']]
      note=back ? "Skolā jāatgriežas #{date(back)}." : 'Nākamā mācību gada sākumu pārbaudi skolas paziņojumā.'
      if season=='summer'
        ends=school_years.find { |term| term['academicYear']==item.fetch('academicYear') }.fetch('endByGrade')
        ninth=date(ends.fetch('9'), with_year: false)
        twelfth=date(ends.fetch('12'), with_year: false)
        note = "9. klasei mācību gads beidzas #{ninth}, bet 12. klasei #{twelfth}. #{note}"
      elsif season=='spring'
        note += ' Par papildu brīvdienu nedēļu 1. klasei otrajā semestrī lemj skola.'
      end
      start=Date.iso8601(item['start'])
      study_year=year=='2027' ? '2027' : '2027-28'
      %(<section class="content-card school-period" id="#{anchor(item)}"><h2>#{item['title'].split.first} brīvlaiks #{year}</h2>
        <p><strong>#{range_label(item)}</strong>#{season=='summer' ? ' (1.–8. un 10.–11. klasei)' : ' (1.–12. klasei)'}. #{note}</p>
        <p><a href="/kalendars/#{year}/#{MONTH_SLUGS[start.month-1]}/">Skatīt #{GENITIVE[start.month-1]} kalendāru</a> ·
        <a href="/skolas-brivlaiki/?macibu-gads=#{study_year}#brivlaiks-#{season}">Izvēlēties klasi un saglabāt datumus</a></p>
      </section>)
    end.join
  end
end
