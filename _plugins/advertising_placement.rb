require_relative '../lib/advertising_placement'

module CalendarAdvertisingPlacement
  def advertising_position(page)
    return unless @context.registers[:site].data.dig('advertising', 'enabled') == true
    return if %w[internal_preview preview_only].any? { |key| page[key] }
    AdvertisingPlacement.position(page['url'], page['family'])
  end

  def context_only_ads(url)
    AdvertisingPlacement::CONTEXT_ONLY.include?(url.to_s.split('/')[1])
  end

  def advertising_breaks(content, page, first, later)
    AdvertisingPlacement.insert(content, page['url'], page['family'], first, later)
  end
end
Liquid::Template.register_filter(CalendarAdvertisingPlacement)
