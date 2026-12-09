import { icon } from './ui.js';

const data = (pairs) => `<dl class="data">${pairs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const was = (now, change) => `${now} <span class="muted small">${change}</span>`;

const mineView = () => `
  <div><h2 class="mine-title">Hola, Ana</h2><p class="muted">Objetivo: bajar grasa</p></div>
  <section class="ex"><h3>Tu próxima consulta</h3>
    <p class="strong">${icon('calendar-blank')} Martes 29 de diciembre, 09:00</p><p class="muted small">Seguimiento · Por confirmar</p></section>
  <section class="ex"><h3>Tu última consulta</h3><p>Martes 1 de diciembre</p></section>
  <section class="ex"><h3>Nutrición</h3><p class="muted small">1 de diciembre, y el cambio desde el 7 de septiembre</p>
    ${data([['Peso', was('68.4 kg', '−5.8')], ['Grasa corporal', was('28.1 %', '−3.9')], ['Grasa visceral', was('6', '−3')], ['IMC', was('25.4', '−2.2')], ['Músculo', was('27.4 %', '+1.6')], ['Metabolismo basal', was('1,431 kcal', '−45')], ['Cintura', was('76 cm', '−7')], ['Abdomen', was('84 cm', '−9')], ['Cadera', was('98 cm', '−5')]])}</section>
  <section class="ex"><h3>Entrenamiento</h3><p class="muted small">Últimos 30 días</p>
    ${data([['Entrenamientos', '12'], ['Ejercicios con progreso', '7 de 10'], ['Peso total movido', '28,450 kg']])}</section>`;

export { mineView };
