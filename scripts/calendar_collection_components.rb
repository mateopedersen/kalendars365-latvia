# frozen_string_literal: true
# Every year, month and lunar collection starts with visible downloads.
CALENDAR_COLLECTION_FAMILIES = %w[year calendar_month print_index print_month lunar_year lunar_month].freeze

def collection_prefix(family)
 return 'meness-kalendars' if family.start_with?('lunar')
 family.start_with?('print') ? 'pdf-kalendari' : 'kalendars'
end

def collection_period_path(prefix, year, month=nil)
 "/#{prefix}/#{year}/#{month ? SLUGS[month-1]+'/' : ''}"
end

def collection_explorer(year, month, family)
 prefix=collection_prefix(family)
 years=(2027..2030).map{|candidate|%(<a href="#{collection_period_path(prefix,candidate,month)}"#{candidate==year ? ' aria-current="date"' : ''}>#{candidate}</a>)}.join
 template_id=prefix=='meness-kalendars' ? 'meness-drukai' : month ? 'menesa-a3-kalendari' : 'gada-a3-kalendari'
 summary=month ? "#{MONTHS[month-1].capitalize} #{year}" : "#{year}. gada kalendāri"
 annual=collection_period_path(prefix,year)
 %(<aside class="calendar-collection-sidebar" aria-label="Citi gadi un mēneši"><details class="collection-explorer" data-calendar-explorer><summary>#{ui_icon('calendar')}<span><small>GADI UN MĒNEŠI</small><strong>#{h(summary)}</strong></span><span aria-hidden="true">⌄</span></summary><div class="collection-explorer-panel"><header class="collection-explorer-header"><span class="eyebrow">IZVĒLIES GADU</span><nav class="collection-year-links" aria-label="Kalendāra gads">#{years}</nav><a class="collection-year-overview#{month ? '' : ' is-current'}" href="#{annual}"#{month ? '' : ' aria-current="page"'}>#{ui_icon('year')}<span>Viss #{year}. gads</span><span aria-hidden="true">↗</span></a></header><nav class="collection-month-list" aria-label="Visi #{year}. gada mēneši">#{(1..12).map{|number|%(<a class="collection-month-link#{number==month ? ' is-current' : ''}" data-month="#{number}" href="#{collection_period_path(prefix,year,number)}"#{number==month ? ' aria-current="page"' : ''}><span class="collection-month-art" aria-hidden="true">#{ui_icon("month-#{year}-#{number}")}</span><span>#{MONTHS[number-1].capitalize}</span></a>)}.join}</nav><a class="collection-gallery-jump" href="##{template_id}">#{ui_icon('print')}<span>Drukas veidnes</span><span aria-hidden="true">↓</span></a></div></details></aside>)
end

def sheet_tools(items, year, month)
 raise 'Mixed print periods' unless items.all? { |art| art['month']==month && art['year']==year }
 pick=LatviaFieldnotes.period(year,month)
 chosen=items.find { |art| art['design']==pick.fetch(:design).to_i } || raise('Missing print recommendation')
 format_keyword=chosen['orientation']=='landscape' ? 'Horizontāli' : 'Vertikāli'
 marked_label=chosen['holidays'] ? 'ar svētku dienām' : 'bez svētku atzīmēm'
 %(<div class="sheet-tools" id="visas-veidnes">
   <div class="sheet-filters" data-sheet-controls hidden>
     <label>Lapas novietojums<select data-sheet-orientation><option value="">Visi</option><option value="landscape">Horizontāli</option><option value="portrait">Vertikāli</option></select></label>
     <label>Svētku atzīmes<select data-sheet-marks><option value="">Visas veidnes</option><option value="yes">Ar svētkiem</option><option value="no">Bez svētkiem</option></select></label>
     <button type="button" data-sheet-reset>Atiestatīt</button>
     <output data-sheet-count aria-live="polite">Atrastas veidnes: #{items.size}</output>
   </div>
   <div class="sheet-advice">
     <a data-sheet-suggestion href="#veidne-#{chosen['design']}">Skatīt «#{h(chosen['title'])}»</a>
     <span>#{format_keyword}, #{marked_label}</span>
   </div>
 </div>)
end

# Render the first download and the full grid as ordinary links. The picker
# enhances the grid in place, so every design also works without JavaScript.
def sheet_showcase(items, year, month, lunar: false)
  first = items.fetch(0)
  image = PreviewComponents::PREVIEWS.fetch(first.fetch('preview'))
  label = lunar ? 'name' : 'title'
  period = month ? "#{year}. gada #{GEN.fetch(month - 1)}" : "#{year}. gada"
  alt = "#{period} #{lunar ? 'Mēness ' : ''}kalendārs · #{first.fetch(label)}"
  jump = if lunar
           'Skatīt Mēness fāzes'
         elsif month
           'Skatīt mēneša kalendāru'
         else
           'Skatīt gada kalendāru'
         end
  options = items.map do |item|
    %(<option value="#{item.fetch('design')}" data-sheet-specs="#{h(sheet_specs(item, lunar))}">#{format('%02d', item.fetch('design'))}. #{h(item.fetch(label))}</option>)
  end.join
  <<~HTML
    <div class="sheet-showcase" id="veidnes-prieksskatijums" data-sheet-showcase>
      <div class="sheet-cover">
        <a class="sheet-cover-link" data-sheet-original href="#{h(first.fetch('image'))}" target="_blank" rel="noopener">
          <img data-sheet-image src="#{h(image.fetch('src'))}" srcset="#{h(image.fetch('srcset'))}" sizes="(max-width: 680px) 86vw, (max-width: 1100px) 48vw, 540px" width="#{image.fetch('width')}" height="#{image.fetch('height')}" alt="#{h(alt)}" decoding="async" loading="eager" fetchpriority="high">
        </a>
        <div class="sheet-stepper" data-sheet-stepper hidden>
          <button type="button" data-sheet-move="-1" aria-label="Iepriekšējais dizains">#{sheet_chevron(-1)}</button>
          <span data-sheet-index>1 / #{items.size}</span>
          <button type="button" data-sheet-move="1" aria-label="Nākamais dizains">#{sheet_chevron(1)}</button>
        </div>
      </div>
      <div class="sheet-download">
        <div class="sheet-download-title">Lejupielādēt kalendāru</div>
        <label class="sheet-choice" hidden>Dizains<select data-sheet-select autocomplete="off">#{options}</select></label>
        <div class="sheet-selection" aria-live="polite" aria-atomic="true">
          <strong data-sheet-name>#{h(first.fetch(label))}</strong>
          <span data-sheet-meta>#{h(sheet_specs(first, lunar))}</span>
        </div>
        <div class="sheet-links">
          <a class="sheet-pdf" data-sheet-pdf download href="#{h(first.fetch('pdf'))}"><img src="/assets/file-pdf.svg" alt="" width="28" height="28">Lejupielādēt PDF</a>
          <a class="sheet-image" data-sheet-file download href="#{h(first.fetch('image'))}"><img src="/assets/file-image.svg" alt="" width="28" height="28">Lejupielādēt attēlu</a>
        </div>
        <a class="sheet-print" data-sheet-print href="#{h(first.fetch('pdf'))}" target="_blank" rel="noopener">#{ui_icon('print')}Atvērt PDF drukāšanai</a>
        <div class="sheet-jumps"><a href="#visas-veidnes">Visas veidnes (#{items.size})</a><a href="#calendar-period-content">#{jump}</a></div>
      </div>
    </div>
  HTML
end

def sheet_specs(item, lunar)
  orientation = item.fetch('orientation') == 'landscape' ? 'Horizontāli' : 'Vertikāli'
  parts = [item.fetch('paper', 'A3'), orientation, "#{item.fetch('dpi')} dpi"]
  parts << (item['holidays'] ? 'Ar svētku dienām' : 'Bez svētku atzīmēm') unless lunar
  parts.join(' · ')
end

def sheet_chevron(direction)
  line = direction < 0 ? 'm15 6-6 6 6 6' : 'm9 6 6 6-6 6'
  %(<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="#{line}"/></svg>)
end


def calendar_collection(year, month, family, gallery, content)
 prefix=collection_prefix(family)
 previous_date=month ? Date.new(year,month,1)<<1 : Date.new(year-1,1,1)
 next_date=month ? Date.new(year,month,1)>>1 : Date.new(year+1,1,1)
 previous_label=month ? 'Iepriekšējais mēnesis' : 'Iepriekšējais gads'
 next_label=month ? 'Nākamais mēnesis' : 'Nākamais gads'
 previous=previous_date.year>=2027 ? a(collection_period_path(prefix,previous_date.year,month ? previous_date.month : nil),'← '+previous_label) : %(<span aria-disabled="true">← #{previous_label}</span>)
 following=next_date.year<=2030 ? a(collection_period_path(prefix,next_date.year,month ? next_date.month : nil),next_label+' →') : %(<span aria-disabled="true">#{next_label} →</span>)
 center_label=if family.start_with?('lunar')
                'Mēness fāzes'
              elsif family.start_with?('print')
                'Pārbaudīt datumus'
              elsif month
                'Uz mēneša sākumu'
              else
                'Gada kalendārs'
              end
 toolbar=%(<nav class="collection-period-nav" aria-label="Drukas kolekcijas perioda izvēle">#{previous}<a href="#calendar-period-content">#{ui_icon('calendar')}<span>#{center_label}</span><span aria-hidden="true">↓</span></a>#{following}</nav>)
 %(<div class="calendar-collection-layout" data-calendar-collection data-collection-year="#{year}" data-collection-month="#{month}" data-collection-prefix="#{prefix}">#{collection_explorer(year,month,family)}<div class="calendar-collection-main">#{gallery}#{toolbar if family.start_with?('print')}<section class="calendar-period-content" id="calendar-period-content" tabindex="-1">#{content}</section>#{toolbar unless family.start_with?('print')}</div></div>)
end
