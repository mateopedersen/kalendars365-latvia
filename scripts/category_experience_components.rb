# Fifteen distinct Latvia category entry points; source data and personal stores stay shared.
CATEGORY_EXPERIENCES = {
 'menesa-kalendars'=>['calendar','MĒNESIS, KURĀ VISS ATROD VIETU','Izvēlies mēnesi. Ieraugi kopainu.','Datumi, Latvijas svētki un tavi pieraksti vienā darba lapā.','Kalendārs|#category-workspace','Mēnešu izvēle|#month-library','Drukas dizaini|/pdf-kalendari/'],
 'nedelas-kalendars'=>['week','SEPTIŅAS DIENAS. SKAIDRS PLĀNS.','Savai nedēļai savu ritmu.','Izvēlies nedēļu, pievieno savus plānus un atrodi sev piemērotāko no 15 oriģināliem drukas dizainiem.','Nedēļas plāns|#category-workspace','ISO nedēļas|#week-library','Savs dizains|/izveidot-kalendaru/'],
 'gimenes-kalendars'=>['family','LAIKS KOPĀ','Katram savs plāns. Visiem viena nedēļa.','Cilvēki, notikumi, ēdienkarte un pirkumi vienuviet. Izvēlies arī kādu no 15 oriģināliem ģimenes plānotājiem drukai.','Nedēļas skats|#family-overview','Notikumi|#family-events','Ēdienreizes|#family-meals'],
 'atvalinajuma-planotajs'=>['vacation','VAIRĀK TELPAS ATPŪTAI','Atrodi savas garākās brīvdienas.','Salīdzini Latvijas svētkus ar savu darba grafiku un atvaļinājuma budžetu.','Atrast periodu|#category-workspace','Mans plāns|#leave-selection','Kā rēķinām|#category-guide'],
 'mainu-grafiks'=>['shift','TAVS DARBS. TAVS CIKLS.','Skaidrs grafiks arī mainīgā ritmā.','Dienas un nakts maiņas, brīvās dienas un individuāli labojumi.','Veidot grafiku|#category-workspace','Mēneša skats|#shift-calendar','Kā saglabāt|#category-guide'],
 'varda-dienas'=>['names','LATVIJAS KALENDĀRVĀRDI','Atrodi vārdu. Atceries cilvēku.','Meklē tradicionālajā un paplašinātajā Valsts valodas centra sarakstā.','Meklēt vārdu|#category-workspace','Mēneša kalendārs|#names-month','Avots un versija|#names-source'],
 'svetki-un-tradicijas'=>['holiday','LATVIJAS GADSKĀRTU STĀSTI','Svētki, kas veido mūsu gadu.','Atklāj datumus, nozīmi un tradīcijas. Brīvdienu statuss vienmēr norādīts atsevišķi.','Atklāt svētkus|#category-workspace','Brīvdienu datumi|/svetku-dienas/','Gadalaiki|/gadalaiki/'],
 'skolas-brivlaiki'=>['school','MĀCĪBAS UN ATPŪTA','Skolas gads bez minējumiem.','Pārbaudīti Latvijas skolu datumi un katras augstskolas publicētais grafiks.','Skolu datumi|#school-breaks-title','Augstskolas|#augstskolas','Dienu aprēķins|#brivo-dienu-plans'],
 'stundu-saraksts'=>['timetable','VIETA MĀCĪBĀM','Nedēļa, kurā vieglāk orientēties.','Stundas, telpas, pasniedzēji un termiņi tavā personīgajā sarakstā.','Stundu plāns|#timetable-overview','Pievienot stundu|#timetable-editor','Mācību termiņi|#timetable-tasks'],
 'visi-riki'=>['alltools','KALENDĀRS365 RĪKU CEĻVEDIS','Aprēķini dienas un izveido savu kalendāru.','Salīdzini Latvijas svētku un skolu brīvlaiku datumus, saplāno darbu un atpūtu vai apskati Saules un Mēness laikus.','Atrast piemērotu rīku|#category-workspace','Izveidot kalendāru|/izveidot-kalendaru/','Avoti|/avoti-un-metodika/'],
 'saullekts-saulriets'=>['sunrise','GAISMA LATVIJĀ','Dienas gaisma tavā pilsētā.','Saules ceļš, rītausma un vakara stundas ar vietējo Europe/Riga laiku.','Dienas skats|#category-workspace','Gada gaisma|#sun-year','Pilsētu izvēle|#sun-cities'],
 'meness-kalendars'=>['moon','MĒNESS GADS','No vienas fāzes līdz nākamajai.','Četri gadi, 48 mēneši un katras dienas Mēness apgaismojums.','Izvēlēties mēnesi|#category-workspace','Precīzie fāžu brīži|/meness-fazes/','Mēness lēkts|/meness-lekts-un-riets/'],
 'meness-fazes'=>['phases','PRECĪZIE MĒNESS BRĪŽI','Četras fāzes. Nepārtraukts ritms.','USNO fāžu laiki, Latvijas datums un saglabājams notikumu kalendārs.','Fāžu kalendārs|#category-workspace','Dienas apgaismojums|/meness-kalendars/','Avots|#phase-source'],
 'gadalaiki'=>['seasons','ČETRAS NOSKAŅAS LATVIJĀ','Kā mainās mūsu gads.','Astronomiskās robežas, kalendārie mēneši un Latvijas temperatūras gadalaiki.','Gadalaiku sākums|#category-workspace','Trīs dažādi iedalījumi|#season-method','Saules laiki|/saullekts-saulriets/'],
 'astronomiskais-kalendars'=>['astronomy','LATVIJAS DEBESS NOTIKUMI','Paskaties, kas gaidāms debesīs.','Mēness fāzes, aptumsumi un gadalaiku robežas ar atsevišķu vietējās redzamības novērtējumu.','Notikumu kalendārs|#category-workspace','Novērošanas rīki|#astronomy-tools','Aprēķinu robežas|#astronomy-method']
}.freeze

def category_hero_markup(slug,heading)
 info=CATEGORY_EXPERIENCES.fetch(slug);image,eyebrow,tagline,desc,*links=info
 nav=links.map{|l|text,url=l.split('|',2);a(url,text)}.join
 %(<header class="category-hero category-hero--#{h(image)}"><div class="category-hero-copy"><span class="eyebrow">#{h(eyebrow)}</span><h1>#{h(heading)}</h1><p class="category-tagline">#{h(tagline)}</p><p>#{h(desc)}</p><nav aria-label="Šīs lapas sadaļas">#{nav}</nav></div><div class="category-hero-art" aria-hidden="true"><span class="category-orbit"></span><img src="/assets/category-vector/#{h(image)}.svg?v={{ site.data.build.asset_version }}" width="320" height="260" alt=""><span class="category-art-caption">LATVIJA · KALENDĀRS365</span></div></header>)
end

def category_guide(title,items,source=nil,id='category-guide')
 %(<section class="category-guide" id="#{id}"><div><span class="eyebrow">ĪSS CEĻVEDIS</span><h2>#{h(title)}</h2>#{source ? '<p>'+source+'</p>' : ''}</div><div class="category-guide-steps">#{items.each_with_index.map{|(t,p),i|%(<article><b>#{format('%02d',i+1)}</b><div><h3>#{h(t)}</h3><p>#{h(p)}</p></div></article>)}.join}</div></section>)
end

def category_export_controls(kind,print=true)
 html=%(<div class="category-export"><label>Drukas dizains<select data-export-design><option value="1">Karmīna klasika</option><option value="6">Minimāls balts</option><option value="8">Darba ritms</option><option value="11">Skaidra nedēļa</option><option value="14">Redaktora stils</option></select></label><div class="category-export-buttons"><button type="button" data-category-export="#{kind}" data-format="pdf"><img src="/assets/file-pdf.svg" width="23" height="23" alt="">PDF <span aria-hidden="true">↓</span></button><button type="button" data-category-export="#{kind}" data-format="webp"><img src="/assets/file-image.svg" width="23" height="23" alt="">Attēls <span aria-hidden="true">↓</span></button>#{print ? '<button type="button" data-category-print>Drukāt</button>' : ''}</div><p class="category-export-status" role="status"></p></div>)
 if kind=='shift' && File.file?('downloads/mainas/manifest.json')
  options=JSON.parse(File.read('downloads/mainas/manifest.json')).fetch('items').map{|item|%(<option value="#{item['design']}">#{format('%02d',item['design'])} · #{h(item['title'])}</option>)}.join
  html.sub(/<select data-export-design>.*?<\/select>/m,%(<select data-export-design>#{options}</select>))
 else
  html
 end
end

def category_month_library
  manifest=JSON.parse(File.read('downloads/menesa-a3/manifest.json')).fetch('items')
  %(<section class="category-library" id="month-library"><div class="category-section-title"><div><span class="eyebrow">48 MĒNEŠI · 2027–2030</span><h2>Atver savu mēnesi</h2></div><label>Gads<select data-month-library-year>#{(2027..2030).map{|y|"<option>#{y}</option>"}.join}</select></label></div>#{(2027..2030).map{|y|%(<div class="category-month-grid" data-library-year="#{y}" #{y==2027 ? '' : 'hidden'}>#{(1..12).map{|m|item=manifest.find{|v|v['year']==y&&v['month']==m&&v['design']==1};%(<a href="/kalendars/#{y}/#{SLUGS[m-1]}/" class="category-month-card"><img src="#{h(item['preview'])}" width="240" height="170" loading="lazy" alt="#{y}. gada #{GEN[m-1]} kalendārs"><span><small>#{format('%02d',m)} · #{y}</small><strong>#{h(MONTHS[m-1].capitalize)}</strong><b aria-hidden="true">↗</b></span></a>)}.join}</div>)}.join}</section>)
end

def category_week_library
 %(<section class="category-library" id="week-library"><div class="category-section-title"><div><span class="eyebrow">ISO 8601 · PIRMDIENA–SVĒTDIENA</span><h2>Atver konkrētu nedēļu</h2></div></div><form class="category-inline-form" data-week-jump><label>Gads<select name="year">#{(2027..2030).map{|y|"<option>#{y}</option>"}.join}</select></label><label>Nedēļa<select name="week">#{(1..52).map{|w|"<option value=\"#{w}\">#{w}. nedēļa</option>"}.join}</select></label><button type="submit">Atvērt nedēļas lapu ↗</button><p data-week-range></p></form></section>)
end

def category_shift_markup
 %(<section id="category-workspace" class="shift-studio" data-shift-studio><div class="category-section-title"><div><span class="eyebrow">CIKLS UN IZŅĒMUMI</span><h2>Izveido savu maiņu plānu</h2></div><span class="category-local-badge">Saglabājas tavā ierīcē</span></div><div class="category-workspace-split"><aside class="category-control-panel"><label>Gatavā secība<select data-shift-preset><option value="two">2 dienas darbā / 2 brīvas</option><option value="rotating">Diena / nakts / 2 brīvas</option><option value="daily">Darbdienas 5 / brīvas 2</option><option value="custom">Mans cikls</option></select></label><label>Cikla pirmā diena<input type="date" data-shift-anchor value="2027-01-01"></label><label>Grafika nosaukums<input type="text" data-shift-name maxlength="70" value="Mans maiņu grafiks"></label><h3>Secības dienas</h3><div data-shift-cycle></div><button type="button" data-shift-add>+ Cikla diena</button><p class="category-hint">Cikls atkārtojas no sākuma datuma. Konkrētu dienu vari labot, atlasot to kalendārā.</p></aside><div class="category-calendar-panel" id="shift-calendar"><div class="category-month-toolbar"><button type="button" data-shift-step="-1" aria-label="Iepriekšējais mēnesis">‹</button><label>Gads<select data-shift-year>#{(2027..2030).map{|y|"<option>#{y}</option>"}.join}</select></label><label>Mēnesis<select data-shift-month>#{MONTHS.each_with_index.map{|m,i|"<option value=\"#{i+1}\">#{h(m.capitalize)}</option>"}.join}</select></label><button type="button" data-shift-step="1" aria-label="Nākamais mēnesis">›</button></div><div class="category-metrics" data-shift-metrics></div><div data-shift-calendar></div><form class="category-day-editor" data-shift-override><h3 data-shift-selected>Izvēlies kalendāra dienu</h3><input type="hidden" name="date"><label>Maiņa<select name="kind"><option value="day">Dienas maiņa</option><option value="night">Nakts maiņa</option><option value="off">Brīvdiena</option></select></label><label>Piezīme<input name="note" maxlength="100"></label><div><button type="submit">Saglabāt izņēmumu</button><button type="button" data-shift-clear>Atjaunot ciklu</button></div></form></div></div><div class="category-data-actions"><button type="button" data-shift-download="ics">Saglabāt maiņas (ICS)</button><button type="button" data-shift-download="csv">Lejupielādēt tabulu (CSV)</button><button type="button" data-shift-download="json">Dublējums (JSON)</button><label class="category-file-button">Atvērt dublējumu<input type="file" accept="application/json,.json" data-shift-import></label></div>#{category_export_controls('shift')}<p role="status" data-shift-status></p></section>)+category_guide('Skaidrs plāns no pirmās dienas.',[['Nosaki ritmu','Katras cikla dienas veids un sākuma datums nosaka atkārtojumu.'],['Pielāgo izņēmumus','Atsevišķs labojums saglabājas arī pēc mēneša pārslēgšanas.'],['Pārbaudi grafiku','Stundas rādām pēc norādītā maiņas ilguma. Darba devēja grafiks un atpūtas prasības jāpārbauda atsevišķi.']],a('https://likumi.lv/ta/id/26019-darba-likums','Darba likums: darba un atpūtas laiks'))
end

def category_names_markup
 %(<section id="category-workspace" class="names-explorer" data-names-explorer><div class="category-section-title"><div><span class="eyebrow">VALSTS VALODAS CENTRS</span><h2>Kam svētki kalendārā?</h2></div><span class="category-source-badge">Pārbaudīts VVC avotos</span></div><p class="names-list-intro">Sākumā redzami tradicionālie kalendārvārdi. Paplašinātajā VVC sarakstā atradīsi gan tos, gan papildu vārdus. Vari atlasīt arī tikai tos vārdus, kuru nav īsajā sarakstā.</p><div class="names-today" data-names-today></div><form class="category-filter-bar" data-names-form><label class="wide-label">Vārds<input type="search" name="q" autocomplete="off" placeholder="Jānis, Emīlija, Olivers…"></label><label>Saraksts<select name="kind"><option value="traditional">Tradicionālais VVC saraksts</option><option value="all">Paplašinātais VVC saraksts (visi)</option><option value="extended">Tikai papildu vārdi</option></select></label><label>Mēnesis<select name="month"><option value="0">Visi mēneši</option>#{MONTHS.each_with_index.map{|m,i|"<option value=\"#{i+1}\">#{h(m.capitalize)}</option>"}.join}</select></label><label>Plāna gads<select name="year">#{(2027..2030).map{|y|"<option>#{y}</option>"}.join}</select></label></form><div class="category-result-bar"><p data-names-count role="status">{{ site.data['calendar-ssr'].names.count }}</p><button type="button" data-names-ics>Atlasītie datumi (ICS) ↓</button></div><div class="names-result-grid" data-names-results>{{ site.data['calendar-ssr'].names.cards }}</div><button class="category-more-button" type="button" data-names-more>Rādīt vairāk</button><div id="names-month" class="names-month-browser"><h2>Vārda dienas mēneša griezumā</h2><div data-names-month>{{ site.data['calendar-ssr'].names.month }}</div></div></section><section class="category-source-panel" id="names-source"><h2>Saraksts, kuram vari izsekot</h2><p>Tradicionālā un paplašinātā saraksta dati ņemti no Valsts valodas centra publicētajiem datiem. Vārdu rakstību saglabājam tieši tādu, kāda tā ir avotā; meklēšana darbojas arī bez diakritiskajām zīmēm.</p><p><a href="https://www.vvc.gov.lv/lv/kalendarvardu-ekspertu-komisija">VVC kalendārvārdu saraksti</a> · <a href="https://www.vestnesis.lv/op/2025/95.1">2025. gada lēmums: tradicionālais saraksts</a> · <a href="https://www.vestnesis.lv/op/2025/95.2">Paplašinātā saraksta izmaiņas</a></p><p data-names-source-note></p></section>)
end

def category_discovery_markup(kind)
 if kind=='traditions'
  %(<section id="category-workspace" data-traditions-explorer><div class="category-section-title"><div><span class="eyebrow">ATRODI NOZĪMĪGO</span><h2>Latvijas svētku un tradīciju ceļvedis</h2></div><a href="/svetku-dienas/">Tikai oficiālās brīvdienas ↗</a></div><form class="category-filter-bar"><label class="wide-label">Nosaukums<input type="search" name="q" placeholder="Jāņi, Meteņi, 18. novembris…"></label><label>Gads<select name="year">#{(2027..2030).map{|y|"<option>#{y}</option>"}.join}</select></label><label>Mēnesis<select name="month"><option value="0">Viss gads</option>#{MONTHS.each_with_index.map{|m,i|"<option value=\"#{i+1}\">#{h(m.capitalize)}</option>"}.join}</select></label><label>Veids<select name="kind"><option value="all">Visi notikumi</option><option value="holiday">Svētku brīvdienas</option><option value="commemoration">Atceres dienas</option><option value="observance">Atzīmējamās dienas</option><option value="culture">Tradīcijas un kultūra</option><option value="festival">Festivāli</option><option value="astronomy">Astronomiskie notikumi</option></select></label></form><div class="category-result-bar"><p role="status" data-discovery-count></p><button data-traditions-ics type="button">Datumi (ICS) ↓</button></div><div class="tradition-story-grid" data-traditions-results></div></section>)
 else
  tools_directory_markup
 end
end

def category_phase_markup
 %(<section id="category-workspace" class="phase-observatory" data-phase-explorer><div class="phase-next" data-phase-next></div><form class="category-filter-bar"><label>Gads<select name="year">#{(2027..2030).map{|y|"<option>#{y}</option>"}.join}</select></label><label>Mēnesis<select name="month"><option value="0">Viss gads</option>#{MONTHS.each_with_index.map{|m,i|"<option value=\"#{i+1}\">#{h(m.capitalize)}</option>"}.join}</select></label><label>Fāze<select name="phase"><option value="all">Visas četras fāzes</option><option value="New Moon">Jaunmēness</option><option value="First Quarter">Pirmais ceturksnis</option><option value="Full Moon">Pilnmēness</option><option value="Last Quarter">Pēdējais ceturksnis</option></select></label><button type="button" data-phase-ics>Saglabāt ICS ↓</button><button type="button" data-category-print>Drukāt</button></form><p class="category-result-count" role="status" data-phase-count></p><div class="phase-event-grid" data-phase-results></div></section><section class="category-source-panel" id="phase-source"><h2>Fāzes brīdis nav tas pats, kas Mēness lēkts.</h2><p>Galvenās fāzes iestājas vienā un tajā pašā brīdī visā pasaulē. Latvijas datumu un pulksteņa laiku rāda Europe/Riga josla. Mēness lēkta un rieta laiks savukārt ir atkarīgs no novērotāja koordinātām.</p><p><a href="https://aa.usno.navy.mil/data/MoonPhases">USNO Mēness fāžu dati</a> · <a href="/meness-lekts-un-riets/">Mēness lēkts un riets tavā pilsētā</a></p></section>)
end

def initial_season_markup
 @initial_season_markup ||= begin
  scenes=JSON.parse(File.read('_data/season-scenes.json')).fetch('scenes')
  output,error,status=Open3.capture3(ENV.fetch('NODE','node'),'scripts/render_initial_seasons.mjs',stdin_data:JSON.generate({seasons:DATA.fetch('seasons'),scenes:scenes}))
  raise "Initial season rendering failed: #{error}" unless status.success?
  output
 end
end

def season_method_markup
 <<~HTML
 <section class="category-guide season-method-guide" id="season-method" aria-labelledby="season-method-title">
   <header class="season-method-heading">
     <span class="eyebrow">TRĪS SKATĪJUMI UZ GADU</span>
     <h2 id="season-method-title">Kalendārs, astronomija un laikapstākļi.</h2>
   </header>
   <ol class="season-method-cards" role="list">
     <li class="season-method-card">
       <div class="season-method-card-heading"><span class="season-method-number" aria-hidden="true">01</span><h3>Astronomiskais gadalaiks</h3></div>
       <p>Ekvinokcijas un saulgrieži nosaka precīzu sākuma brīdi. To var aprēķināt nākotnei; laiki norādīti Latvijas laika joslā un UTC.</p>
     </li>
     <li class="season-method-card">
       <div class="season-method-card-heading"><span class="season-method-number" aria-hidden="true">02</span><h3>Kalendārais gadalaiks</h3></div>
       <p>Pavasaris: marts–maijs. Vasara: jūnijs–augusts. Rudens: septembris–novembris. Ziema: decembris–februāris. Fiksēti mēneši ļauj salīdzināt klimata statistiku.</p>
     </li>
     <li class="season-method-card">
       <div class="season-method-card-heading"><span class="season-method-number" aria-hidden="true">03</span><h3>Meteoroloģiskais gadalaiks Latvijā</h3></div>
       <p>To nosaka noturīgas vidējās gaisa temperatūras pārejas pāri 0 °C vai 15 °C, nevis viens nemainīgs datums. Sākumu nosaka pēc novērojumiem, tāpēc nākamo gadu datumus iepriekš nenorādām.</p>
     </li>
   </ol>
   <footer class="season-method-footer">
     <p class="season-method-sources-label">Iepazīsti avotus</p>
     <nav class="season-method-sources" aria-label="Gadalaiku iedalījuma avoti">
       <a href="https://www.meteo.lv/fs/CKFinderJava/userfiles/files/Meteorolo%C4%A3isko%20sezonu%20zi%C5%86ojums.pdf">
         <svg class="icon season-method-source-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 16a4 4 0 1 1 .9-7.9A5 5 0 0 1 17.7 9a3.5 3.5 0 0 1-.2 7H7Z"/><path d="m8 19-1 2m6-2-1 2m6-2-1 2"/></svg>
         <span><strong>LVĢMC</strong><small>Meteoroloģiskās sezonas</small></span>
         <svg class="icon season-method-link-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>
       </a>
       <a href="https://aa.usno.navy.mil/data/Earth_Seasons">
         <svg class="icon season-method-source-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><ellipse cx="12" cy="12" rx="10" ry="6" transform="rotate(-30 12 12)"/><circle cx="20" cy="7" r="1.5"/></svg>
         <span><strong>USNO</strong><small>Ekvinokcijas un saulgrieži</small></span>
         <svg class="icon season-method-link-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>
       </a>
     </nav>
   </footer>
 </section>
 HTML
end

def category_seasons_markup
 %(<section id="category-workspace" data-seasons-explorer><div class="category-section-title"><div><span class="eyebrow">ZIEMEĻU PUSLODE · LATVIJA</span><h2>Katram gadalaikam savs raksturs.</h2><p class="season-intro">Izvēlies gadu un salīdzini astronomiskos sākuma brīžus vai kalendāros mēnešus.</p></div><label>Gads<select name="year">#{(2027..2030).map{|y|"<option>#{y}</option>"}.join}</select></label></div><div class="category-segmented" role="group" aria-label="Gadalaiku iedalījums"><button type="button" data-season-mode="astro" aria-pressed="true">Astronomiskie</button><button type="button" data-season-mode="calendar" aria-pressed="false">Kalendārie</button></div><div class="season-photographic-grid" data-season-results>#{initial_season_markup}</div><div class="season-year-line" data-season-line></div><div class="category-data-actions"><button type="button" data-season-ics>Saglabāt sākuma datumus (ICS) ↓</button><button type="button" data-category-print>Drukāt pārskatu</button></div></section>)+season_method_markup
end

def category_astronomy_markup
 %(<section id="category-workspace" data-astronomy-explorer><div class="category-section-title"><div><span class="eyebrow">VIENOTS DEBESS NOTIKUMU PĀRSKATS</span><h2>Atrodi savu novērošanas vakaru</h2></div></div><form class="category-filter-bar"><label>Pilsēta<select name="city">#{CITIES.map{|c|"<option value=\"#{c['id']}\" #{c['id']=='riga' ? 'selected' : ''}>#{h(c['name'])}</option>"}.join}</select></label><label>Gads<select name="year">#{(2027..2030).map{|y|"<option>#{y}</option>"}.join}</select></label><label>Mēnesis<select name="month"><option value="0">Viss gads</option>#{MONTHS.each_with_index.map{|m,i|"<option value=\"#{i+1}\">#{h(m.capitalize)}</option>"}.join}</select></label><label>Notikums<select name="kind"><option value="all">Visi notikumi</option><option value="phase">Mēness fāzes</option><option value="solar">Saules aptumsumi</option><option value="lunar">Mēness aptumsumi</option><option value="season">Gadalaiku robežas</option><option value="meteor">Perseīdu vakari</option></select></label></form><div class="astronomy-feature" data-astronomy-feature></div><div class="category-result-bar"><p role="status" data-astronomy-count></p><div><button type="button" data-astronomy-ics>Saglabāt ICS ↓</button><button type="button" data-category-print>Drukāt</button></div></div><div class="astronomy-event-list" data-astronomy-results></div></section><section class="category-tools-grid" id="astronomy-tools">#{[['sunrise','/saullekts-saulriets/','Saules ceļš','Saullēkts, saulriets un dienas garums'],['moon-overview','/meness-kalendars/','Mēness kalendārs','Katras dienas apgaismojums un fāze'],['perseids','/perseidas/','Perseīdu naktis','Tumšās debesis un Mēness ietekme']].map{|photo,url,t,p|%(<a class="category-tool-card" href="#{url}"><img src="/assets/astronomy-events/#{photo}.svg" width="110" height="90" alt=""><span><strong>#{t}</strong><small>#{p}</small></span><b>↗</b></a>)}.join}</section><section class="category-source-panel" id="astronomy-method"><h2>Globāls notikums un vietējā redzamība ir divas dažādas lietas.</h2><p>Fāžu un gadalaiku brīži ņemti no USNO. Fāžu ilustrācijas rāda ziemeļu puslodes standarta skatu; tās nav konkrētā novērošanas brīža simulācija. Aptumsumu redzamība aprēķināta pilsētas centra koordinātām ar Astronomy Engine. Globālais maksimums nav automātiski redzams Latvijā. Mākoņi, ēkas un reljefs nav modelēti; Perseīdu naktis ir novērošanas plānošanas periodi, nevis garantēts maksimums.</p><p><a href="/avoti-un-metodika/">Aprēķinu avoti un metodika</a> · <a href="https://aa.usno.navy.mil/data/">USNO dati</a> · <a href="https://github.com/cosinekitty/astronomy">Astronomy Engine</a></p></section>)
end

def category_body_markup(slug,body)
 case slug
 when 'menesa-kalendars','nedelas-kalendars'
  '{% include calendar-workbench.html %}'+(slug=='menesa-kalendars' ? category_month_library : category_week_library)+category_guide('Kalendārs, kas pielāgojas taviem plāniem.',[['Izvēlies periodu','Pārslēdz mēnesi, nedēļu vai dienu, nezaudējot savus notikumus.'],['Pieraksti svarīgo','Pievieno notikumu vai izvēlētās dienas piezīmi. Ieraksti paliek šajā pārlūkā.'],['Saglabā un izdrukā','Lejupielādē kalendāru un saglabā datu dublējumu, lai plānu varētu turpināt.']])
 when 'mainu-grafiks' then category_shift_markup
 when 'varda-dienas' then category_names_markup
 when 'svetki-un-tradicijas' then traditions_guide_markup(category_discovery_markup('traditions'))
 when 'visi-riki' then category_discovery_markup('tools')
 when 'meness-fazes' then category_phase_markup
 when 'gadalaiki' then category_seasons_markup
 when 'astronomiskais-kalendars' then category_astronomy_markup
 when 'gimenes-kalendars'
  body.sub('data-family-planner','id="category-workspace" data-family-planner').sub('<div class="organizer-two-col">','<div class="organizer-two-col" id="family-events">').sub('<h2>Maltīšu plāns</h2>','<h2 id="family-meals">Maltīšu plāns</h2>').sub('data-family-week-title','id="family-overview" data-family-week-title')+category_export_controls('family')+category_guide('Vairāk skaidrības kopīgajā nedēļā.',[['Atšķir cilvēkus','Katram ģimenes loceklim piešķir vārdu un krāsu. Kopīgs plāns var palikt bez viena atbildīgā.'],['Sasaisti ikdienu','Notikumi, mājas darbi un ēdienreizes palīdz saskatīt nedēļas noslodzi vienā vietā.'],['Paturi savu kopiju','Dublējums ietver locekļus, notikumus, maltītes un pirkumus; ICS der kalendāra notikumiem.']])
 when 'stundu-saraksts'
  body.sub('data-timetable-planner','id="category-workspace" data-timetable-planner').sub('data-class-lesson-form','id="timetable-editor" data-class-lesson-form').sub('data-class-task-form','id="timetable-tasks" data-class-task-form').sub('data-class-week-title','id="timetable-overview" data-class-week-title')+category_export_controls('school')
 when 'atvalinajuma-planotajs'
  vacation_planner_markup
 when 'saullekts-saulriets'
  %(<div id="category-workspace">#{body}</div><section class="sun-year-explorer" id="sun-year" data-sun-year><div class="category-section-title"><div><span class="eyebrow">GAISMAS GADS</span><h2>Salīdzini dienas garumu</h2></div><label>Gads<select name="year">#{(2027..2030).map{|y|"<option>#{y}</option>"}.join}</select></label></div><div data-sun-year-chart></div><div class="table-scroll" data-sun-year-table></div><button type="button" data-sun-year-csv>Gada tabula (CSV) ↓</button><p>Rādīts katra mēneša 21. datums izvēlētās pilsētas centrā. Aprēķins izmanto standarta horizontu; tā nav laikapstākļu prognoze.</p></section>)
 when 'meness-kalendars'
  %(<section class="lunar-quick-jump" id="category-workspace"><div><span class="eyebrow">TAVS MĒNESS MĒNESIS</span><h2>Uzreiz pie vajadzīgā datuma</h2></div><form data-lunar-jump><label>Gads<select name="year">#{(2027..2030).map{|y|"<option>#{y}</option>"}.join}</select></label><label>Mēnesis<select name="month">#{MONTHS.each_with_index.map{|m,i|"<option value=\"#{i+1}\">#{h(m.capitalize)}</option>"}.join}</select></label><button type="submit">Atvērt Mēness kalendāru ↗</button></form></section>#{body})+category_guide('Trīs veidi, kā lasīt Mēness kalendāru.',[['Dienas apgaismojums','Mēneša lapā vari atlasīt dienu un apskatīt aprēķināto apgaismojumu.'],['Precīza galvenā fāze','USNO norāda jaunmēness, pilnmēness un ceturkšņu brīžus; tie pārrēķināti Latvijas laikā.'],['Tava vieta','Mēness lēkts un riets ir atkarīgi no pilsētas. Atver novērošanas rīku vietējiem laikiem.']])
 else body
 end
end

def category_export_data
  articles=category_tradition_articles
  usage=articles.group_by{|article|article.fetch('photo').fetch('id')}.transform_values{|items|items.map{|item|item.slice('title','url')}}
  File.write('_data/tradition-photo-usage.json',JSON.pretty_generate(usage)+"\n")
  tools=tool_directory_catalog
  photo_sources=JSON.parse(File.read('_data/category-photos.json')).fetch('sources')
  season_photos=[CITIES.find{|c|c['id']=='iecava'}.fetch('photo')]+%w[summer autumn winter].map{|id|photo_sources.find{|p|p['id']==id}}
  # Keep provenance in the full calendar data; only the values used for
  # lookup, Latgalian labels and exports belong in the shared tool download.
  names = DATA.fetch('names').map { |entry| entry.slice('name', 'day', 'month', 'kind', 'language') }
  File.write('assets/category-data.json',JSON.generate({names:names,namesSource:CURRENT_NAMES.slice('checkedAt','edition','counts').merge('checkedAt'=>JSON.parse(File.read('_data/name-days-verification.json')).fetch('checkedAt')),moon:DATA['moon'],seasons:DATA['seasons'],seasonPhotos:season_photos,seasonScenes:JSON.parse(File.read('_data/season-scenes.json')).fetch('scenes'),articles:articles,tools:tools,years:[2027,2028,2029,2030]}))
end
