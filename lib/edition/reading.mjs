// Count the same visible editorial text for reading time and structured data.
export function writtenText(a){
 return [a.lead,...(a.body||[]).flatMap(b=>b.slice(1)),a.detail?.[1]].filter(Boolean).join(' ');
}
export function wordCount(a){
 return writtenText(a).match(/[\p{L}\p{N}]+(?:[.,’'–-][\p{L}\p{N}]+)*/gu)?.length||0;
}
// Exclude headings, links lists, labels, cards and captions. Require 750
// substantive words even with a stricter whitespace count, e.g. scorelines.
export function withinEditionRange(a){
 const n=wordCount(a);
 const separate=writtenText(a).split(/\s+/u).filter(w=>/[\p{L}\p{N}]/u.test(w)).length;
 return n>=750&&n<=1500&&separate>=750&&separate<=1500;
}
