# frozen_string_literal: true
require 'date'

# An editor can replace a single ISO week or subject/month without changing any
# sibling page. The design number refers to the existing A3 download manifest.
module LatviaFieldnotes
  module_function
  def rows(name, length)
    source = File.join(__dir__, 'fieldnotes', "#{name}.psv")
    notes = {}
    File.foreach(source, chomp: true, encoding: 'utf-8') do |line|
      next if line.empty?
      key, *fields = line.split('|', -1)
      raise "Check #{source}: #{key}" if fields.length != length || notes.key?(key) || fields.any? { |s| s.empty? || s != s.strip }
      notes[key] = fields.freeze
    end
    notes.freeze
  end

  # Each entry is tied to a public local reference. Keep the city centre as
  # the ephemeris origin; these are ideas for framing, not surveyed sightlines.
  SIGHTS = rows('sightlines', 7).transform_values do |parts|
    place, month, light, morning_or_evening, night, moon, url = parts
    raise "Check reference for #{place}" unless url.start_with?('https://') && %w[early late].include?(light)
    raise "Check months for #{place}" unless [month, night].all? { |m| (1..12).include?(Integer(m)) }
    {place:place, month:Integer(month), light:light, sun:morning_or_evening,
      night:Integer(night), moon:moon, url:url}.freeze
  end.freeze

  WEEKS = (2027..2031).to_h do |year|
    list = rows("weeks-#{year}", 1)
    count = year == 2031 ? 1 : Date.new(year, 12, 28).cweek
    raise "Incorrect week coverage: #{year}" unless list.keys == (1..count).map { |n| format('%02d', n) }
    [year, list]
  end
  PERIODS = (2027..2030).to_h do |year|
    list = rows("periods-#{year}", 6)
    raise "Incomplete month coverage: #{year}" unless list.keys == (0..12).map { |n| format('%02d', n) }
    [year, list]
  end
  def week(year, week)
    WEEKS.fetch(year).fetch(format('%02d', week)).first
  end
  def period(year, month)
    keys = %i[calendar work holiday moon design printing]
    keys.zip(PERIODS.fetch(year).fetch(format('%02d', month || 0))).to_h
  end
end
