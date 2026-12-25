# Read reviewed component styles in cascade order; final HTML reuses hashed bundles.
module CalendarInlineStyles
  def inline_styles(names)
    site = @context.registers[:site]
    names.split(',').map do |name|
      raise ArgumentError, 'Unknown stylesheet' unless %w[style.css pages.css typography.css experience.css sky.css garden.css horoscope.css organizers.css extra-tools.css universities.css lunar.css a3-gallery.css search.css visual-polish.css city-card-redesign.css calendar-print.css hub-pages.css school.css work-calendar.css garden-experience.css category-experience.css category-redesign.css share-entry.css layout-stability.css control-consistency.css home-density.css period-finder.css calendar-collection.css footer.css page-reading.css blog.css weekly-planner.css vacation-planner.css traditions-guide.css staro-riga.css tools-directory.css season-scenes.css ascendant.css internal-navigation.css print-library.css zodiac-interactive.css long-weekends.css trust-pages.css contact-page.css mobile-usability.css home-calendar.css event-guides.css benefit-guides.css guide-reference.css upcoming-events.css pension-guide.css tax-guide.css fishing-guide.css brand-consistency.css practical.css occasion-guide.css advent-calendar.css lv-topics.css lv-detail.css advertising.css laiks/theme.css zinas/theme.css].include?(name)
      File.read(File.join(site.source, 'assets', name), encoding: 'UTF-8')
    end.join("\n")
  end
end
Liquid::Template.register_filter(CalendarInlineStyles)
