# frozen_string_literal: true

# Public content is indexable, including pages that honestly report unpublished
# school dates. Missing source data must fail a build instead of silently
# publishing an extra noindex page. Error documents are not content pages.
module CalendarIndexingPolicy
  PHOTO_LICENSE_URL = '/pilsetas-un-fotografijas/'
  ERROR_URLS = %w[/404.html /500.html].freeze
  EXCLUDED_URLS = ([PHOTO_LICENSE_URL] + ERROR_URLS).freeze
  # Cloudflare owns this email-obfuscation endpoint. Old links use fragments,
  # which crawlers discard, so the bare URL has no document to index.
  EMAIL_PROXY = '/cdn-cgi/l/email-protection'

  RESTRICTED_CRAWLERS = %w[Epochal-Search MJ12bot ElevenlabsCrawler tphotobot].freeze

  def self.public_crawl_blocked?(robots)
    approved = RESTRICTED_CRAWLERS.map(&:downcase)
    agents = []
    rules_started = false
    robots.each_line.any? do |line|
      directive, value = line.split('#', 2).first.to_s.strip.split(':', 2)
      value = value.to_s.strip
      case directive.to_s.downcase
      when 'user-agent'
        agents = [] if rules_started
        rules_started = false
        agents << value.downcase
        false
      when 'allow', 'disallow'
        rules_started = true
        directive.casecmp?('disallow') && !value.empty? && value != EMAIL_PROXY &&
          (agents.empty? || !(agents - approved).empty?)
      else
        false
      end
    end
  end

  def self.noindex?(url)
    EXCLUDED_URLS.include?(url)
  end

  # Only binary rendering data lives behind this rule. It is not a page
  # exclusion and must never cover articles, photos or social previews.
  EDITION_BINARY_RULE = '/assets/edition-cache/*.bin'

  def self.validate_headers!(headers)
    path = nil
    headers.each_line do |line|
      path = line.strip if line.match?(/\A[^\s#]/)
      next unless line.match?(/\A\s+X-Robots-Tag:\s*[^\n]*(?:noindex|noimageindex|none)/i)
      next if noindex?(path)
      next if path == EDITION_BINARY_RULE && line.strip.match?(/\AX-Robots-Tag:\s*noindex\z/i)

      raise "Response headers block public content: #{path}"
    end
  end

  def self.validate!(url, noindex)
    return if !!noindex == noindex?(url)

    raise "Unexpected indexing setting for #{url}; only the photo/licensing page and error documents may be noindex"
  end
end
