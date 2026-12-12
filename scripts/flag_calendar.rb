# frozen_string_literal: true
require 'date'

# Article 7 of https://likumi.lv/ta/id/200642-latvijas-valsts-karoga-likums
# A single-year import. Do not turn the first Sunday in December into a fixed date.
module FlagCalendar
  module_function

  def entries
    first = Date.new(2027, 12, 1)
    dates = %w[05-01 05-04 08-21 11-11 11-18].map { |md| [Date.iso8601("2027-#{md}"), false] }
    dates.concat(%w[03-25 06-14 06-17 07-04].map { |md| [Date.iso8601("2027-#{md}"), true] })
    dates.push([first + ((7 - first.wday) % 7), true]).sort_by(&:first)
  end

  def export(root)
    data = %w[BEGIN:VCALENDAR VERSION:2.0 CALSCALE:GREGORIAN]
    data << 'PRODID:-//Kalendars365.lv//Latvijas karoga dienas 2027//LV'
    entries.each do |day, mourning|
      key = day.strftime('%Y%m%d')
      title = mourning ? 'Latvijas valsts karogs sēru noformējumā' : 'Latvijas valsts karogs'
      data.concat(['BEGIN:VEVENT', "UID:karogs-#{key}@kalendars365.lv", 'DTSTAMP:20261212T000000Z',
                   "DTSTART;VALUE=DATE:#{key}", "DTEND;VALUE=DATE:#{day.next_day.strftime('%Y%m%d')}",
                   "SUMMARY:#{title}", 'TRANSP:TRANSPARENT', 'END:VEVENT'])
    end
    data << 'END:VCALENDAR'
    raise 'Fold long iCalendar lines before writing' if data.any? { |line| line.bytesize > 75 }
    File.binwrite(File.join(root, 'assets/blog/karoga-dienas-2027.ics'), data.join("\r\n") + "\r\n")
    entries.map { |day, mourning| { 'iso'=>day.iso8601, 'mourning'=>mourning } }
  end
end
