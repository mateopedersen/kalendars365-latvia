// Count the same visible editorial text for reading time and structured data.
export function wordCount(a){
 const text=[a.lead,...(a.body||[]).flatMap(b=>b.slice(1)),a.detail?.[1]].filter(Boolean).join(' ');
 return text.match(/[\p{L}\p{N}]+(?:[.,’'–-][\p{L}\p{N}]+)*/gu)?.length||0;
}
