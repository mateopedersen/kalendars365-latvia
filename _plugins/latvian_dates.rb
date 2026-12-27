require 'date'
module CalendarLatvianDates
  MONTHS = %w[janvāris februāris marts aprīlis maijs jūnijs jūlijs augusts septembris oktobris novembris decembris].freeze
  # Keep the original publication instant in <time> and BlogPosting.
  def journal_date(value)
    date = Date.iso8601(value.to_s)
    return latvian_date(value) if date.year >= 2027
    "#{date.day}. #{MONTHS.fetch(date.month-1)}"
  end

  def latvian_date(value)
    raw=value.to_s
    raise ArgumentError, 'Expected an ISO date' unless raw.match?(/\A\d{4}-\d{2}-\d{2}\z/)
    date=Date.iso8601(raw)
    "#{date.year}. gada #{date.day}. #{MONTHS.fetch(date.month-1)}"
  end
end
Liquid::Template.register_filter(CalendarLatvianDates)
