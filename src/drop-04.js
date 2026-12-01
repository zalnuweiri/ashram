import '@fontsource/libre-baskerville/400.css';
import '@fontsource-variable/ibm-plex-sans';
import '@fontsource/ibm-plex-mono/400.css';
import './style.css';
import { starSvg } from './star-chart.js';
import { HATS } from './hats.js';
import { wireForm } from './forms.js';

const $ = (s) => document.querySelector(s);
$('[data-year]').textContent = new Date().getFullYear();
$('[data-drop]').textContent = HATS.drop;
$('[data-status]').textContent = HATS.status;
$('[data-name]').textContent = HATS.name;
$('[data-blurb]').textContent = HATS.blurb;

// Until there are hat photos, the tatreez star stands in, on dark ground cloth
$('[data-star]').innerHTML = starSvg();

wireForm($('[data-notify-form]'), $('[data-notify-status]'), "You're on the list. We'll email you when the hats drop.");
