# frozen_string_literal: true
require 'open3'
module Izdevums
  SECTIONS = {
    'weather_hub'=>{
      url:'/laikapstakli/',title:'Laikapstākļi Latvijā',icon:'sunrise',
      description:'Laika prognoze 15 dienām Latvijas pilsētās, novados, pagastos un ciemos. Salīdzini divas vietas, apskati nokrišņus, vēju, gaisa kvalitāti un ceļu stāvokli.',
      heading:'Kuru laiku izvēlēties pastaigai?',
      paragraphs:[
        'Nokrišņu daudzums un to varbūtība atbild uz atšķirīgiem jautājumiem. Pirmais raksturo prognozēto ūdens slāni milimetros, bet otrais rāda, cik liela ir iespēja, ka konkrētajā intervālā būs nokrišņi. Ja pārgājiens ilgst divas stundas, apskati abas stundas, arī atpakaļceļu.',
        'Dienas garums ir atkarīgs no datuma un vietas. Pat ja gaisa temperatūra divās pilsētās sakrīt, rietumos saule parasti riet vēlāk. Plānojot izbraucienu, izmanto agrāko saulrietu un atstāj laiku, lai paspētu atpakaļ arī tad, ja ceļš aizņem ilgāk.'
      ],
      sources:[{'url'=>'https://api.met.no/weatherapi/locationforecast/2.0/documentation','title'=>'MET Norway laikapstākļu dati'}],
      related:[{'url'=>'/saullekts-saulriets/','title'=>'Saules laiki Latvijas pilsētās'}],
      plan:{kind:'check',kicker:'Divas vietas',title:'Kas jāņem vērā ceļā?',lead:'Ja no rīta dodies no Rīgas uz Liepāju, izbraukšanas vietā var būt sauss, bet pie jūras līst. Salīdzini apstākļus tajā stundā, kad būsi katrā vietā.',
      items:['Izvēlies abas vietas un izlabo izbraukšanas un atgriešanās datumus.','Salīdzini prognozēto nokrišņu daudzumu ar satiksmes kartē redzamo ceļa seguma stāvokli.','Pirms došanās ceļā pārbaudi arī Latvijas brīdinājumu karti.'],
      links:[{url:'/saullekts-saulriets/liepaja/',label:'Saullēkts un saulriets Liepājā'}]}
    }
  }.freeze
  def self.build(notes,revision_date)
    rendered,err,status=Open3.capture3(ENV.fetch('NODE','node'),'scripts/build-sections.mjs')
    raise "Cannot render Latvian sections: #{err}" unless status.success?
    sections=JSON.parse(rendered)
    SECTIONS.map do |family,r|
      url=r.fetch(:url)
      front={'layout'=>'default','title'=>r[:title],'permalink'=>url,'description'=>r[:description],'family'=>family,'reading_notes'=>true}
      front.merge!(yield(url))
      body=sections.fetch(family)
      path="generated#{url}index.html"
      FileUtils.mkdir_p(File.dirname(path))
      File.write(path,front.to_yaml+"---\n"+body+"\n")
      notes[url]=r.slice(:heading,:paragraphs,:sources,:icon,:related).transform_keys(&:to_s)
      question, lead, anchor, path_to, ending =
        ['Cikos beigt pastaigu Liepājā, lai atgrieztos gaismā?', 'Ja izvēlētajā dienā ',
         'saule Liepājā riet', '/saullekts-saulriets/liepaja/',
         ' plkst. 16.00 un līdz pieturai jāiet 25 minūtes, atpakaļceļš jāsāk līdz plkst. 15.35. Pieskaitot desmit minūšu rezervi, dodies prom jau plkst. 15.25.']
      link={'text'=>anchor,'url'=>path_to}
      notes[url]['caseHeading']=question
      notes[url]['caseLinks']=[link]
      notes[url]['paragraphs']=[*r[:paragraphs],lead+anchor+ending]
      {url:url,family:family,title:r[:title],description:r[:description],indexable:true,status:'ready',lastmod:revision_date,
       contentSha256:Digest::SHA256.hexdigest(JSON.generate([body,r]))}
    end
  end
end

