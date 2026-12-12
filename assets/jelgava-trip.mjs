import {citySky, formatTime} from './sky-core.mjs';

const city = {id: 'jelgava', lat: 56.652222, lon: 23.724444};
function minutes(time) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}
function clock(value) {
  return [Math.floor(value / 60), value % 60].map(n => String(n).padStart(2, '0')).join('.');
}

// Compare two independent limits. A walk back in daylight consumes the same
// interval in both limits, never twice in one of them.
export function walkPlan({day, arrive, leave, out, back, train, sun, pause, walkBack}) {
  if (![arrive,leave].every(v => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v)) ||
      ![out,back,train,sun,pause].every(v => Number.isInteger(v) && v >= 0 && v <= 720))
    throw new RangeError('Pārbaudi laikus un ievadi veselas minūtes no 0 līdz 720.');
  if (minutes(leave) <= minutes(arrive))
    throw new RangeError('Atpakaļceļam izvēlies vēlāku vilcienu tajā pašā dienā.');
  const light = citySky(day, city).sun;
  const sunrise = minutes(formatTime(light.sunrise));
  const sunset = minutes(formatTime(light.sunset));
  const start = Math.max(sunrise, minutes(arrive) + out);
  const byTrain = minutes(leave) - back - train;
  const bySun = sunset - sun - (walkBack ? back : 0);
  const end = Math.min(byTrain, bySun);
  const duration = Math.max(0, end - start - pause);
  return {sunrise, sunset, start, end, duration, byTrain, bySun};
}

function attach(form) {
  const output = form.querySelector('output');
  function render() {
    const values = Object.fromEntries(new FormData(form));
    if (!Array.from(form.querySelectorAll('input')).every(el => el.validity.valid)) {
      output.textContent = 'Pārbaudi datumu, vilcienu laikus un minūšu skaitu.';
      return;
    }
    for (const key of ['out','back','train','sun','pause']) values[key] = Number(values[key]);
    let plan;
    try {
      plan = walkPlan(values);
    } catch (error) {
      output.textContent = error instanceof RangeError ? error.message : 'Neizdevās aprēķināt. Pārbaudi datumu.';
      return;
    }
    const {sunrise, sunset, start, end, duration, byTrain, bySun} = plan;
    const window = `Saullēkts plkst. ${clock(sunrise)}, saulriets plkst. ${clock(sunset)}.`;
    if (!duration) {
      output.textContent = window + (end <= start
        ? ' Ar šo vilcienu un rezervju izvēli pastaigai gaismā laika nepaliek. Pamēģini ierasties agrāk.'
        : ` Līdz iziešanai ir tikai ${end-start} min. Izvēlies īsāku pauzi vai citu reisu.`);
      return;
    }
    const limit = byTrain === bySun ? 'Abas laika robežas sakrīt.' :
      byTrain < bySun ? 'Pastaigas beigas nosaka atpakaļceļa vilciens.' : 'Pastaigas beigas nosaka saulriets.';
    const main = document.createElement('strong');
    main.textContent = `Pastaigai pēc pauzēm paliek ${Math.floor(duration/60)} h ${duration%60} min.`;
    output.replaceChildren(main, `Sāc plkst. ${clock(start)}. Dodies uz staciju vēlākais plkst. ${clock(end)}. ${limit} ${window}`);
  }
  form.addEventListener('input', render);
  form.addEventListener('reset', () => queueMicrotask(render));
  form.addEventListener('submit', event => { event.preventDefault(); render(); });
  form.hidden = false;
  render();
}
if (typeof document !== 'undefined') document.querySelectorAll('[data-jelgava-trip]').forEach(attach);
