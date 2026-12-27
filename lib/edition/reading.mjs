// Count the same visible editorial text for reading time and structured data.
export function writtenText(a){
 return [a.lead,...(a.body||[]).flatMap(b=>b.slice(1)),a.detail?.[1]].filter(Boolean).join(' ');
}
export function wordCount(a){
 return writtenText(a).match(/[\p{L}\p{N}]+(?:[.,’'–-][\p{L}\p{N}]+)*/gu)?.length||0;
}
// Exclude headings, links lists, labels, cards and captions. Check substantive
// words even with a stricter whitespace count, e.g. scorelines.
export function withinEditionRange(a,min=900){
 const n=wordCount(a);
 const separate=writtenText(a).split(/\s+/u).filter(w=>/[\p{L}\p{N}]/u.test(w)).length;
 // Extended, manually edited reports have their own range. Automated
 // briefings retain the shorter publishing limit.
 const extended=a.longform===true&&!a.auto;
 const lower=extended?Math.max(min,1500):min, upper=extended?2000:1500;
 return n>=lower&&n<=upper&&separate>=lower&&separate<=upper;
}
