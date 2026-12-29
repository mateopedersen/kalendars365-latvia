#!/usr/bin/env bash
set -euo pipefail
export LANG=C.UTF-8
export LC_ALL=C.UTF-8
export RUBYOPT=-EUTF-8:UTF-8
cd "$(dirname "${BASH_SOURCE[0]}")/.."
npm ci --prefix tooling/critical-css --ignore-scripts --no-audit --no-fund
npm ci --prefix tooling/social-cards --ignore-scripts --no-audit --no-fund
source scripts/bootstrap-ruby.sh

# The platform's initial Ruby only starts the build; the site uses 4.0.9.
ruby -v
ruby -ropenssl -rpsych -e 'puts "OpenSSL and Psych loaded successfully"'
if ! gem list --local --installed bundler --version 4.0.20 >/dev/null; then
  gem install bundler --version 4.0.20 --no-document
fi
export BUNDLE_PATH="${K365_BUNDLE_PATH:-$PWD/node_modules/.cache/bundle}"
export BUNDLE_FROZEN=true
bundle _4.0.20_ install --jobs 2 --retry 3
bundle _4.0.20_ exec ruby scripts/generate.rb
JEKYLL_ENV=production bundle _4.0.20_ exec jekyll build --trace
node tooling/social-cards/edition.mjs --site
node scripts/weather-preview.mjs
node scripts/edition-previews.mjs
node scripts/edition-copy.mjs
node --test test/social-covers.test.cjs test/edition-social.test.mjs test/edition-preparation.test.mjs
