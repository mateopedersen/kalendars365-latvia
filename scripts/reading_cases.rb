# frozen_string_literal: true
require "date"
require "cgi"

# The question, answer and exact anchor belong to one public page. Never fill
# another route by substituting a year, settlement or month in an old answer.
module ReadingCases
  module_function

  def load_cases
    cases = {}
    texts = {}
    Dir[File.join(__dir__, 'reading', '*.psv')].sort.each do |path|
      File.foreach(path, chomp: true, encoding: 'UTF-8').with_index(1) do |line, index|
        next if line.empty?
        route, question, answer, example_day, extra = line.split('|', -1)
        source = "#{File.basename(path)}:#{index}"
        unless extra.nil? && route&.start_with?('/') && question&.end_with?('?') && answer && answer.length >= 95 && !line.match?(/[<>]/)
          raise "Missing question or example at #{source}"
        end
        raise "Repeated reading case for #{route}" if cases.key?(route)
        raise "Duplicate answer at #{source}" if texts.key?(answer)
        texts[answer] = true
        links = []
        plain = answer.gsub(/\[([^\]]+)\]\((\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\/(?:\?date=(\d{4}-\d{2}-\d{2}))?)\)/) do
          label, target, day = Regexp.last_match.captures
          if day && (!target.match?(%r{\A/(?:meness-lekts-un-riets|saullekts-saulriets)/[a-z-]+/}) || !Date.iso8601(day).year.between?(1901,2099))
            raise "Unsupported sky example at #{source}"
          end
          links << { 'text'=>label, 'url'=>target }
          label
        end
        unless links.size.between?(1, 2) && links.none? { |l| l['url'].split('?').first==route } && !plain.include?('](')
          raise "Review in-text destinations at #{source}"
        end
        if example_day
          day = Date.iso8601(example_day)
          unless route.match?(%r{\A/(?:saullekts-saulriets|meness-lekts-un-riets)/[a-z-]+/\z}) && day.year.between?(1901,2099)
            raise "Unexpected calculator date at #{source}"
          end
        end
        cases[route] = { 'question'=>question, 'text'=>plain, 'links'=>links, 'day'=>example_day, 'markup'=>answer }
      end
    end
    cases.freeze
  end

  ALL = load_cases

  # Complement a case with its primary document where the dedicated
  # chapter would otherwise leave the reader without a way to check it.
  REFERENCES = {
    '/adventes-kalendars/' => ['https://katolis.lv/2023/12/svetdien-pirma-adventa-svetdiena/', 'Par Adventa četrām svētdienām Latvijas Katoļu baznīcas skaidrojumā'],
    '/pdf-kalendari/' => ['https://helpx.adobe.com/acrobat/desktop/print-documents/set-up-and-print-pdfs/page-size.html','PDF lapas mēroga iestatījumi programmā Acrobat'],
    '/biezak-uzdotie-jautajumi/' => ['https://www.iso.org/iso-8601-date-and-time-format.html','ISO 8601 datumu formāts'],
    '/par-projektu/' => ['https://aa.usno.navy.mil/faq/leap_years','Kādēļ februārī ir papildu diena (USNO)'],
    '/nozimigas-dienas/' => ['https://summersound.lv/','Summer Sound rīkotāju paziņojumi par festivālu Liepājā'],
    '/svetki-un-tradicijas/darba-svetki/' => ['https://www.saeima.lv/lv/sasaukumi/satversmes-sapulce/','Saeimas materiāli par Satversmes sapulces sasaukšanu'],
    '/svetki-un-tradicijas/eiropas-diena/' => ['https://european-union.europa.eu/principles-countries-history/eu-countries/latvia_lv','Latvijas dalība Eiropas Savienībā'],
    '/svetki-un-tradicijas/helovins/' => ['https://likumi.lv/ta/id/220215','Pulksteņa rādītāju pagriešanas noteikumi Latvijā'],
    '/svetki-un-tradicijas/pupolu-svetdiena/' => ['https://likumi.lv/ta/id/220215','Pāreja uz vasaras laiku marta pēdējā svētdienā']
  }.freeze

  # Dedicated articles have their own headings and layout. Place the answer
  # by the section it illustrates, without a second, generic reading panel.
  def inline(route)
    example = ALL[route]
    return "" unless example
    markup = CGI.escapeHTML(example.fetch("markup")).gsub(/\[([^\]]+)\]\(([^)]+)\)/) do
      label, target = Regexp.last_match.captures
      %(<a href="#{target}">#{label}</a>)
    end
    source = REFERENCES[route]
    extra = source ? %( <a href="#{CGI.escapeHTML(source.first)}">#{CGI.escapeHTML(source.last)}</a>.) : ""
    %(<div class="worked-example"><h3>#{CGI.escapeHTML(example.fetch("question"))}</h3><p>#{markup}#{extra}</p></div>)
  end

  def attach(route, base)
    example = ALL[route]
    return base unless example
    if example['day']
      date = Date.iso8601(example.fetch('day'))
      base = base.merge('caseDate'=>date.iso8601, 'caseDisplayDate'=>date.strftime('%d.%m.%Y.'))
    end
    base.merge('paragraphs'=>base.fetch('paragraphs') + [example.fetch('text')],
               'caseHeading'=>example.fetch('question'), 'caseLinks'=>example.fetch('links'))
  end
end
