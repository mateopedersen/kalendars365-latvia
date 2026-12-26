// JSON loader shared by Node and the Cloudflare Pages build environment.
module.exports = {
  rows: require('../../assets/laiks/vietas.json'),
  stations: require('../../assets/laiks/stacijas.json'),
  counties: require('../../_data/weather-photos.json'),
  portraits: require('./portraits.json'),
  geo: require('../../assets/laiks/karte.json'),
  surfaces: require('./surfaces.json'),
};
