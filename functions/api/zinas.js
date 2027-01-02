import { retiredNews } from '../../lib/retired-news.mjs';

export function onRequest({ request }) {
  return retiredNews(request);
}
