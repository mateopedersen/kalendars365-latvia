# frozen_string_literal: true

# Public editorial pages only. Never place units in editors, result cards,
# download lists, individual calendar cells, navigation, forms or exports.
module AdvertisingPlacement
  GROUPS = {
    'calendar' => %w[year calendar_month month_index print_index print_month],
    'week' => %w[week_index iso_week],
    'sky' => %w[lunar_year lunar_month moon_city sun_city sky_hub],
    'holidays' => %w[holiday_year holiday_month long_weekends memorial_year occasion latvia_cultural],
    'work' => %w[work_month work_year school_year_calendar school_academic],
    'names' => %w[name_calendar name_day_month],
    'guides' => %w[blog_article blog_index event_guide garden garden_month horoscope benefit_guide],
    'directory' => %w[hub latvia_special city_photos]
  }.freeze
  # Only the public path chooses this mode. Never inspect inputs, birth data,
  # benefit amounts, locally stored appointments or search terms.
  CONTEXT_ONLY = %w[
    atvalinajuma-planotajs datumu-kalkulators dienas-planotajs dienu-skaititajs
    dzimsanas-dienu-kalendars gimenes-kalendars horoskopa-zimes-kalkulators
    horoskops izveidot-kalendaru kontakti mainu-grafiks meklesana nodoklu-kalkulators
    pabalstu-izmaksas pensiju-izmaksas stundu-saraksts
  ].freeze

  def self.position(url, family)
    return unless url&.end_with?('/')
    return 'home' if url == '/'
    GROUPS.find { |_, families| families.include?(family) }&.first
  end

  FIELD = '<section class="fieldbook"'
  READING = '<section class="page-reading"'
  PAGE_BREAKS = {
    '/' => '<section class="card upcoming-card"',
    '/meklesana/' => READING,
    '/skolas-brivlaiki/' => '<section class="school-month-section"',
    '/pabalstu-izmaksas/' => '<section class="benefit-hub-intro"',
    '/pensiju-izmaksas/' => '<section class="pension-section"',
    '/pilsetas-un-fotografijas/' => '<section class="city-photo-credits',
    '/menesa-kalendars/' => '<section class="category-library"',
    '/meness-fazes/' => '<div class="phase-event-grid"',
    '/saullekts-saulriets/' => '<section class="sun-city-options',
    '/svetku-dienas/' => '<section class="hub-section"',
    '/varda-dienas/' => '<div class="category-result-bar"'
  }.freeze
  def self.breakpoint(url, family)
    return PAGE_BREAKS[url] if PAGE_BREAKS.key?(url)
    case family
    when 'benefit_guide' then '<section class="benefit-chapter"'
    when 'horoscope' then '<section class="sign-profile-lead"'
    when 'iso_week' then '<section class="card upcoming-card"'
    when 'week_index' then '<div class="week-results"'
    when 'print_month', 'print_index' then '<div class="calendar-collection-layout"'
    when 'holiday_year', 'memorial_year', 'holiday_month' then '<section class="content-card"'
    when 'name_calendar' then '<section class="content-card print-section"'
    when 'name_day_month' then '<div class="name-book-days"'
    when 'blog_index' then '<div class="journal-grid"'
    when 'calendar_month', 'year', 'lunar_year', 'lunar_month' then '<section class="calendar-period-content"'
    when 'work_month', 'work_year' then '<section class="work-calculator"'
    when 'sun_city', 'moon_city', 'sky_hub' then '<details class="sky-method"'
    when 'occasion', 'latvia_cultural' then '<section class="occasion-practical"'
    when 'event_guide' then '<div class="event-editorial"'
    when 'blog_article' then '<h2 id="section-3">'
    when 'garden', 'garden_month' then '<section class="g-overview"'
    when 'school_year_calendar', 'school_academic' then READING
    else FIELD
    end
  end

  # Only split on the explicit start of a reviewed section. Do not reserialize
  # document markup, which can alter embedded JSON and printable templates.
  def self.insert(html, url, family, first, later)
    return html if first.to_s.strip.empty? || !position(url, family)
    point = [breakpoint(url, family), FIELD, READING].uniq.filter_map { |mark| html.index(mark) }.first
    raise "Missing public advertising break on #{url}" unless point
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
      between = html[point...tail].gsub(/<(script|style|svg|template)\b.*?<\/\1>|<[^>]*>/mi, ' ')
      tail = nil if between.scan(/[\p{L}\p{N}]+/u).length < (url == '/' ? 175 : 350)
    end
    output = html.dup
    output.insert(tail, later) if tail && tail > point
    output.insert(point, first)
  end
end
