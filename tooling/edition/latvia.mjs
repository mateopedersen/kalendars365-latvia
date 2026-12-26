// A Latvian publisher may cover the whole world. Locality must be in the
// reporting itself. These inflected names are a conservative first pass,
// followed by the editorial check against the evidence.
const local=/(?<!\p{L})(?:latvij(?:a|as|ā|u|ai)|latvie(?:šu|ši|tis|te|tes|tēm|šiem|tim|ti)|rīg(?:a|ā|as|ai|u)|pierīg\p{L}*|daugavpil\p{L}+|rēzekn\p{L}+|jelgav\p{L}+|jēkabpil\p{L}+|ventspil\p{L}+|liepāj\p{L}+|jūrmal(?:a|ā|as)|valmier\p{L}+|vidzem\p{L}+|kurzem\p{L}+|zemgal\p{L}+|latgal\p{L}+|sēlij\p{L}+|saeim\p{L}+|cēs(?:is|īs|u|īm)|baltijas valstu|bausk\p{L}+|siguld\p{L}+|krāslav\p{L}+|madon\p{L}+|aizkraukl\p{L}+|tals(?:os|u|i)|alūksn\p{L}+|tukum(?:s|ā|a)|salaspil\p{L}+|латви[ияюе]\p{L}*|латыш\p{L}*|риг[аеуи]|даугавпилс\p{L}*|лиепа[яиеую]|вентспилс\p{L}*)(?!\p{L})/iu;
export function localSubject(text=''){
 const clean=text.normalize('NFC')
  .replace(/(?:pēc |по )?(?:latvijas|rīgas) laika|pēc mūsu laika|латвийскому времени|Latvijas (?:Televīzij\p{L}*|Radio|Sabiedrisk\p{L}* (?:medij|raidorganizācij)\p{L}*|Avīz\p{L}*)/giu,' ');
 return local.test(clean);
}
export function domesticLead(row,source){
 if(!source)return false;
 // A municipal bulletin or Latvian sporting league has an identified local
 // jurisdiction even if its headline mentions only a village or two teams.
 if(source.primary&&(source.section==='novadi'||['floor','lvc'].includes(source.id)))return true;
 return localSubject((row.title||'')+' '+(row.intro||''));
}
