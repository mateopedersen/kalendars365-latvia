# frozen_string_literal: true

# CSS digests reproduced from ebfe327 and 92da06c. Resolve the matching
# current page each build so a new stylesheet never breaks the old link.
module HistoricalStyles
  PAGES = {
    '99795a64caf0d746873bda6d' => 'meness-kalendars/2030',
    '9cdd6aa08ef8e6a8ffc1ee66' => 'darba-dienu-kalendars/2027',
    'fbfed7a04fa1db16d5e6934f' => 'darba-dienu-kalendars'
  }.freeze

  def self.publish(dest)
    output = File.join(dest, '_redirects')
    rules = File.readlines(output, chomp: true)
    PAGES.each do |digest, page|
      source = "/static/css/#{digest}.css"
      rules.reject! { |line| line.split.first == source }
      next if File.file?(File.join(dest, source))

      html = File.read(File.join(dest, page, 'index.html'), encoding: 'UTF-8')
      target = html[%r{<link rel="stylesheet" href="(/static/css/[0-9a-f]{24}\.css)"}, 1]
      raise "Missing stylesheet for #{page}" unless target && File.file?(File.join(dest, target))

      rules << "#{source} #{target} 302"
    end
    raise 'Too many Pages redirects' if rules.length > 2000

    File.write(output, rules.join("\n") + "\n")
  end
end

if defined?(Jekyll::Hooks)
  Jekyll::Hooks.register(:site, :post_write, priority: :low) { |site| HistoricalStyles.publish(site.dest) }
end
