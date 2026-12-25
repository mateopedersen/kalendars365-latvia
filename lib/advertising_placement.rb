# frozen_string_literal: true

# Public editorial pages only. Never place units in editors, result cards,
# download lists, individual calendar cells, navigation, forms or exports.
module AdvertisingPlacement
  GROUPS = {
    'calendar' => %w[year calendar_month month_index print_index print_month lv_print],
    'week' => %w[week_index iso_week],
    'sky' => %w[weather_hub lunar_year lunar_month moon_city sun_city sky_hub],
    'holidays' => %w[holiday_year holiday_month long_weekends memorial_year occasion latvia_cultural],
    'work' => %w[work_month work_year school_year_calendar school_academic lv_tool],
    'names' => %w[name_calendar name_day_month],
    'guides' => %w[news_hub blog_article blog_index event_guide garden garden_month horoscope benefit_guide lv_guide],
    'directory' => %w[hub latvia_special city_photos lv_hub]
  }.freeze
  # Only the public path chooses this mode. Never inspect inputs, birth data,
  # benefit amounts, locally stored appointments or search terms.
  CONTEXT_ONLY = %w[
    atvalinajuma-planotajs datumu-kalkulators dienas-planotajs dienu-skaititajs
    dzimsanas-dienu-kalendars gimenes-kalendars horoskopa-zimes-kalkulators
    horoskops izveidot-kalendaru kontakti mainu-grafiks meklesana nodoklu-kalkulators
    pabalstu-izmaksas pensiju-izmaksas stundu-saraksts
    algas-pieauguma-kalkulators stundas-likmes-kalkulators gmi-kalkulators
    apsveikumi-varda-diena apsveikumi-dzimsanas-diena vecuma-kalkulators
    kapusvetki uzvardu-kalendars kalendara-neierakstitie-vardi drukajamas-veidnes
  ].freeze

  def self.position(url, family)
    return unless url&.end_with?('/')
    return 'home' if url == '/'
    GROUPS.find { |_, families| families.include?(family) }&.first
  end

  FIELD = '<section class="fieldbook"'
  READING = '<section class="page-reading"'
  # Measure the body independently of the first slot so that moving the lead
  # unit above a long calendar or a form does not qualify it for a second ad.
  BODY_STARTS = {
    '/' => '<section class="card upcoming-card"',
    '/menesa-kalendars/' => '<section class="category-library"',
    '/meness-fazes/' => '<div class="phase-event-grid"',
    '/saullekts-saulriets/' => '<section class="sun-city-options',
    '/varda-dienas/' => '<div class="category-result-bar"'
  }.freeze
  def self.body_start(url, family)
    return BODY_STARTS[url] if BODY_STARTS.key?(url)
    case family
    when 'print_month', 'print_index' then '<div class="calendar-collection-layout"'
    when 'year', 'lunar_year' then '<section class="calendar-period-content"'
    when 'work_month', 'work_year' then '<section class="work-calculator"'
    when 'sun_city', 'moon_city' then '<details class="sky-method"'
    when 'event_guide' then '<div class="event-editorial"'
    when 'blog_article' then '<h2 id="section-3">'
    when 'garden', 'garden_month' then '<section class="g-overview"'
    else FIELD
    end
  end

  # Keep the unit outside the hero, including the two section-based heroes
  # and the bare title on the ISO week that crosses the final year boundary.
  def self.after_introduction(html, url)
    if url.start_with?('/nedelas-kalendars/') && (title = html.match(/\A\s*<div class="page-shell"><h1>[^<]+<\/h1>/))
      return title.end(0)
    end
    start_tag, end_tag = case url
                         when '/' then ['<section class="home-hero"', '</section>']
                         when '/pdf-kalendari/' then ['<section class="print-library-hero"', '</section>']
                         else ['<header', '</header>']
                         end
    h1 = html.index(/<h1\b/)
    opening = h1 && html.rindex(start_tag, h1)
    closing = opening && html.index(end_tag, opening)
    raise "Missing complete advertising introduction on #{url}" unless closing && closing > h1
    closing + end_tag.size
  end

  # Only split on the explicit start of a reviewed section. Do not reserialize
  # document markup, which can alter embedded JSON and printable templates.
  def self.insert(html, url, family, first, later)
    return html if first.to_s.strip.empty? || !position(url, family)
    point = after_introduction(html, url)
    tail = case
           when url == '/' then html.index('<section class="home-useful')
           when %w[/varda-dienas/ /meness-fazes/ /saullekts-saulriets/ /menesa-kalendars/].include?(url)
             html.index(FIELD)
           when family == 'blog_article' then html.index('<div class="journal-article-end"')
           when %w[year lunar_year work_year work_month sun_city moon_city event_guide garden garden_month print_month print_index].include?(family)
             html.index(READING) || html.index(FIELD)
           end
    if tail && tail > point
      # Fewer placements for short pages. Never stack two units around a toolbar.
      from = [body_start(url, family), FIELD, READING].uniq.filter_map { |mark| html.index(mark) }.first || tail
      between = html[[from, point].max...tail].gsub(/<(script|style|svg|template)\b.*?<\/\1>|<[^>]*>/mi, ' ')
      tail = nil if between.scan(/[\p{L}\p{N}]+/u).length < (url == '/' ? 175 : 350)
    end
    output = html.dup
    output.insert(tail, later) if tail && tail > point
    output.insert(point, first)
  end
end
