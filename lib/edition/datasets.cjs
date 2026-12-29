// JSON loader shared by Node and the Cloudflare Pages build environment.
module.exports = {
  programme: require('./programme.json'),
  applications: require('./applications.json'),
  fed: require('./federations.json'),
  portraits: require('../lv-weather/portraits.json'),
  seed: require('./stories.json'),
  retired: require('./retired.json'),
  photos: require('./pictures.json'),
  attributions: require('./attributions.json'),
  previews: require('./card-images.json'),
};
