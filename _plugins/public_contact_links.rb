# frozen_string_literal: true

# Do not let the CDN replace public contact links with crawlable
# /cdn-cgi/l/email-protection paths. Do not change scripts, structured data,
# user input or unrelated addresses.
public_contacts = %w[kalendars365@gmail.com soc@riga.lv pasts@dvi.gov.lv studijas@venta.lv studijas@mil.lv].freeze
address = Regexp.union(public_contacts)
contact = /(?<![\w.+-])#{address}(?![\w.-]*[\w-])/
tokens = %r{<script\b[^>]*>.*?</script>|<style\b[^>]*>.*?</style>|<!--.*?-->|<a\b[^>]*href="mailto:#{address}"[^>]*>.*?</a>|<[^>]*>|#{contact}}m
Jekyll::Hooks.register :pages, :post_render do |page|
  next unless page.output_ext == '.html' && page.output.match?(address)

  page.output.gsub!(tokens) do |token|
    token.start_with?('<a ') || public_contacts.include?(token) ? "<!--email_off-->#{token}<!--/email_off-->" : token
  end
end
