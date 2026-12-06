import * as model from './data.js';
import {mountDashboard} from './app.js';
let notice;
try {
  const response = await fetch('./notices.json', {cache: 'no-cache'});
  if (!response.ok) throw Error();
  notice = await response.json();
} catch {
  notice = {items: [], status: 'failed'};
}
mountDashboard(model, notice);
