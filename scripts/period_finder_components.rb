# frozen_string_literal: true
require 'date'
require_relative 'fieldnotes'

# Every period has a server-rendered destination, including the calendar days
# in January/December which belong to another ISO week-year.
def period_week_path(date)
  return "/kalendars/2027/janvaris/?date=#{date}#calendar-period-content" if date.cwyear < 2027
  format('/nedelas-kalendars/%d/%02d/',date.cwyear,date.cweek)
end

def month_finder(year)
  schedule = WORK_CALENDAR_SNAPSHOTS.fetch(year.to_s)
  months = schedule.fetch('months').map do |record|
    month=record.fetch('month')
    rows=record.fetch('rows')
    last=rows.reverse.find { |r| r.fetch('work') }.fetch('date')
    first=Date.iso8601(rows.first.fetch('date'))
    day=Date.iso8601(last)
    holidays=rows.filter_map { |r| Date.iso8601(r.fetch('date')).day if r.fetch('holiday').any? }
    short=rows.filter_map { |r| Date.iso8601(r.fetch('date')).day if r.fetch('shortened') }
    path="/kalendars/#{year}/#{SLUGS.fetch(month-1)}/"
    %(<a class="month-result" href="#{path}?date=#{last}#calendar-period-content" data-month-result="#{month}" data-month-first="#{first.cwday}" data-month-last-work="#{day.day}" data-month-length="#{rows.length}" data-month-short="#{short.join(',')}" data-month-off="#{holidays.join(',')}">
      <span class="month-result-name">#{ui_icon("month-#{year}-#{month}")}#{MONTHS[month-1].capitalize}</span>
      <strong data-month-when>#{day.day}. #{PageReadingNotes::MONTHS[month-1]}</strong>
      <span data-month-kind>#{PageReadingNotes::DAYS[day.cwday-1].capitalize} · #{rows[day.day-1].fetch('hours')} h</span>
      <small>#{rows.length} #{rows.length==31 ? 'diena' : 'dienas'} · #{record.fetch('work')} #{record.fetch('work')%10==1 ? 'darba diena' : 'darba dienas'}</small>
    </a>)
  end.join
  options=(1..31).map { |n| %(<option value="#{n}">#{n}. datums</option>) }.join
  use=LatviaFieldnotes.finder('months',year)
  %(<section class="period-finder" data-year-finder="#{year}" aria-labelledby="month-find-title">
    <h2 id="month-find-title">Salīdzini datumu visos 12 mēnešos</h2>
    <div class="period-query" data-finder-form hidden>
      <label>Ko salīdzināt?<select data-month-target>
        <option value="work">Pēdējā darba diena</option><option value="last">Mēneša pēdējā diena</option>#{options}
      </select></label>
      <p data-month-answer role="status"></p>
    </div>
    <div class="month-results">#{months}</div>
    <p>Pamatgrafikā skaitām darba dienas no pirmdienas līdz piektdienai, atskaitot svētku un papildu brīvdienas. Izvēlies mēnesi, lai atvērtu kalendāru. Ja meklētā datuma nav, kalendārs atveras ar mēneša pirmo dienu.</p>
    <a class="period-example" href="#page-reading-title">#{h(use[:question])}</a>
  </section>)
end

def week_finder(year)
  jan=Date.new(year,1,1)
  dec=Date.new(year,12,31)
  first=jan-(jan.cwday-1)
  limit=Date.new(year,12,28).cweek
  weeks=first.step(dec,7).map do |mon|
    sun=mon+6
    foreign=mon.cwyear!=year
    label="#{mon.cweek}. nedēļa"
    label=mon.cwyear<2027 ? "Iepriekšējā gada #{label}" : "#{mon.cwyear}. gada #{label}" if foreign
    where=period_week_path([mon,jan].max)
    interval="#{mon.strftime('%d.%m.')}–#{sun.strftime('%d.%m.')}"
    month_ids=[mon,sun].select { |d| d.year==year }.map(&:month).uniq
    tag=if mon.cwyear<2027
          'Atvērt janvāra kalendāru'
        elsif mon.year!=sun.year
          "#{mon.year}. un #{sun.year}. gads"
        elsif mon.month!=sun.month
          "#{MONTHS[mon.month-1].capitalize} un #{MONTHS[sun.month-1]}"
        else
          MONTHS[mon.month-1].capitalize
        end
    %(<a class="week-result" href="#{where}" data-week-from="#{mon}" data-week-to="#{sun}" data-week-months="#{month_ids.join(',')}">
       <strong>#{h(label)}</strong><span>#{interval}</span><small>#{h(tag)}</small>
    </a>)
  end.join
  use=LatviaFieldnotes.finder('weeks',year)
  date=use[:day]
  options=MONTHS.each_with_index.map { |name,i| %(<option value="#{i+1}">#{h(name.capitalize)}</option>) }.join
  %(<section class="period-finder" data-year-finder="#{year}" aria-labelledby="week-find-title">
    <h2 id="week-find-title">Atrodi nedēļu pēc datuma</h2>
    <div class="period-query" data-finder-form hidden>
      <label>Datums<input data-week-target type="date" min="#{jan}" max="#{dec}" value="#{date}"></label>
      <div class="period-choice" aria-live="polite"><p data-week-answer></p><a data-week-open href="#{period_week_path(date)}">Atvērt nedēļu</a></div>
    </div>
    <p>#{year}. gadam pēc ISO numerācijas ir #{limit} nedēļas. No pirmdienas līdz svētdienai skaitām vienu nedēļu. Tās gadu nosaka ceturtdiena.</p>
    <a class="period-example" href="#page-reading-title">#{h(use[:question])}</a>
    <div class="period-month-picker" data-week-filters hidden><label>Rādīt nedēļas<select data-week-filter><option value="">Viss gads</option>#{options}</select></label>
    <output data-week-count></output></div>
    <div class="week-results">#{weeks}</div>
  </section>)
end
