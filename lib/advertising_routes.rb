# frozen_string_literal: true
require 'json'
require 'pathname'
require 'uri'
module AdvertisingRoutes
  def self.generate(root:, output:, existing_routes: [], excluded_routes: [])
    output = Pathname.new(output)
    paths = Dir[output.join('**/index.html')].select { |file| File.read(file).include?('data-advertising-slot') }.map do |file|
      relative = Pathname.new(file).relative_path_from(output).to_s.delete_suffix('index.html')
      URI::DEFAULT_PARSER.escape('/' + relative)
    end.uniq.sort
    File.write(File.join(root, 'functions/advertising-routes.js'), "// Generated from public HTML containing an advertising slot.\nexport default " + JSON.generate(paths) + ";\n")
    candidates = (existing_routes + paths.map do |path|
      path.count('/') <= 2 ? path : '/' + path.split('/')[1] + '/*'
    end).uniq.sort
    # Cloudflare's /topic/* includes /topic/ itself. An exact rule for
    # the directory as well as its wildcard fails deployment (8000057).
    wildcards = candidates.select { |rule| rule.end_with?('/*') }
    includes = candidates.reject do |path|
      wildcards.any? { |rule| rule != path && path.start_with?(rule.delete_suffix('*')) }
    end
    raise 'Cloudflare advertising route limit exceeded' if includes.size + excluded_routes.size > 100
    raise 'Cloudflare advertising rule too long' if (includes + excluded_routes).any? { |rule| rule.bytesize > 100 }
    File.write(output.join('_routes.json'), JSON.generate({version: 1, include: includes, exclude: excluded_routes}) + "\n")
  end
end
