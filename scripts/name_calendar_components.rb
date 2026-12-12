# frozen_string_literal: true
require_relative 'fieldnotes'

# Keep the name list in the document. The filters read these entries and the
# same selected spelling is used by both the print dialog and the ICS export.
def name_book_actions
  %(<div class="name-book-actions" data-book-actions hidden>
    <label data-book-picker>Vārds<select data-book-choice></select></label>
    <label>Gads<select data-book-year>#{(2026..2030).map { |y| %(<option#{y==2027 ? ' selected' : ''}>#{y}</option>) }.join}</select></label>
    <div class="name-book-event"><output data-book-date></output><div>
      <button type="button" data-name-print="">Izveidot kalendāru</button>
      <button type="button" data-book-ics>Saglabāt ICS</button>
    </div></div>
    <small>ICS failā ir viena vārda diena. Paziņojumu var iestatīt savā kalendāra lietotnē.</small>
  </div>)
end

def name_book_list(rows)
  rows.map do |record|
    spelling = record.fetch('name')
    marker = record.fetch('language') == 'ltg' ? '<small> (latgaliski)</small>' : ''
    %(<li><span data-book-name>#{h(spelling)}</span>#{marker}</li>)
  end.join
end

def name_book_month(month, records)
  label = MONTHS.fetch(month-1)
  example = LatviaFieldnotes.month_names(month, records)
  groups = records.group_by { |r| r.fetch('day') }.sort
  days = groups.map do |day, rows|
    regular, extra = rows.partition { |r| r.fetch('kind')=='traditional' }
    details = extra.empty? ? '' : %(<details data-book-extra><summary>Papildu vārdi (<span>#{extra.size}</span>)</summary><ul>#{name_book_list(extra)}</ul></details>)
    %(<article class="name-book-day" data-book-day="#{day}">
      <h3>#{day}. #{label}</h3>
      <div><ul data-book-regular>#{name_book_list(regular)}</ul>#{details}</div>
      <button type="button" data-book-pick hidden aria-label="Izvēlēties vārdu, #{day}. #{label}">Izvēlēties</button>
    </article>)
  end.join
  full = %(<a href="/varda-dienas/?kind=all" data-book-full>Meklēt visā gadā</a>)
  february = month == 2 ? '<p class="name-book-leap">29. februārim šajos VVC sarakstos nav atsevišķa ieraksta.</p>' : ''
  %(<section id="vardadienas" class="name-book" data-name-book="#{month}" aria-labelledby="vardi-title">
    <div class="name-book-head"><h2 id="vardi-title">Vārdi pa datumiem</h2>#{full}</div>
    <div class="name-book-controls" data-book-filters hidden>
      <label>Vārds<input type="search" autocomplete="off" maxlength="60" class="name-query" placeholder="Piemēram, #{h(records.find { |n| n['day']==example[:day] }['name'])}"></label>
      <label>Datums<select class="name-day-choice"><option value="">Visas dienas</option>#{groups.map { |d, _| %(<option value="#{d}">#{d}. #{label}</option>) }.join}</select></label>
      <label>Saraksts<select class="name-kind"><option value="all">Visi vārdi</option><option value="traditional">Tradicionālie</option><option value="extra">Tikai papildu</option></select></label>
      <button type="button" data-book-reset>Atiestatīt</button>
    </div>
    <p class="name-book-count" data-book-count role="status">Valsts valodas centra (VVC) tradicionālais saraksts un papildu vārdi.</p>
    #{name_book_actions}
    <div class="name-book-days">#{days}</div>
    #{february}
    <div class="name-book-credit"><a href="#page-reading-title">#{h(example.fetch(:question))}</a><a href="https://www.vvc.gov.lv/lv/kalendarvardu-ekspertu-komisija">VVC publicētie saraksti</a></div>
  </section>)
end

def personal_name_book(row)
  month,day,person = row.values_at('month','day','name')
  greeting = LatviaFieldnotes.personal_name(row).fetch(:greeting)
  title = "#{day}. #{MONTHS.fetch(month-1)}"
  %(<section class="name-book name-book-person" data-name-book="#{month}" data-book-person="#{h(person)}" data-book-person-day="#{day}" aria-labelledby="name-date-title">
    <div class="name-book-head"><h2 id="name-date-title">#{title}</h2>
      <a href="/varda-dienas/#{SLUGS.fetch(month-1)}/?day=#{day}#vardadienas">Kas vēl svin šajā dienā?</a></div>
    #{name_book_actions}
    <div class="name-wish"><div><h3>Apsveikums vārda dienā</h3><p data-book-message>#{h(greeting)}</p></div>
      <button type="button" data-book-copy hidden>Kopēt tekstu</button></div>
    <div class="name-book-credit"><a href="#varda-kalendari">15 dizaini drukai</a><a href="#fieldbook-title">Vārda dienas no 2027. līdz 2030. gadam</a><a href="#page-reading-title">Par vārdu un datumu</a></div>
  </section>)
end
