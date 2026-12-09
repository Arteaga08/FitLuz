import { icon, btn, closeBtn, field, open } from './ui.js';
import { progressChip } from './progress.js';

const chart = `
<svg class="chart" viewBox="0 0 600 160" width="100%" role="img" aria-label="Peso: de 74.2 kg en septiembre a 68.4 kg en diciembre">
  <g stroke="var(--border)"><path d="M0 30H600M0 80H600M0 130H600"/></g>
  <polyline fill="none" stroke="var(--brand)" stroke-width="3" points="20,28 205,62 390,98 575,126"/>
  <g fill="var(--brand)"><circle cx="20" cy="28" r="5"/><circle cx="205" cy="62" r="5"/><circle cx="390" cy="98" r="5"/><circle cx="575" cy="126" r="5"/></g>
  <g fill="var(--ink)" font-size="13" font-weight="600"><text x="12" y="18">74.2</text><text x="190" y="52">72.1</text><text x="376" y="88">70.0</text><text x="548" y="116">68.4</text></g>
  <g fill="var(--muted)" font-size="12"><text x="8" y="154">Sep</text><text x="193" y="154">Oct</text><text x="378" y="154">Nov</text><text x="562" y="154">Dic</text></g>
</svg>`;

const dl = (pairs) => `<dl class="data">${pairs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const actions = (primary, ...rest) => `<div class="row wrap" style="gap:8px;padding:8px 0">${btn(primary, { kind: 'primary', ico: 'plus' })}<span class="spacer"></span>${rest.join('')}</div>`;

const tabs = {
  data: ['Datos', () => `
    <div class="row" style="padding:8px 0">${btn('Editar', { kind: 'primary', ico: 'pencil-simple' })}<span class="spacer"></span>${btn('PDF del expediente', { ico: 'file-pdf' })}</div>
    <div class="block">${dl([['Teléfono', '55 1234 5678'], ['Correo', 'ana@ejemplo.com'], ['Nacimiento', '14 de marzo de 1994'], ['Sexo', 'Mujer'], ['Estatura', '164 cm'], ['Etiquetas', 'En línea · Mensual']])}</div>
    <div class="block"><h3>Datos clínicos</h3>${dl([['Lesiones', 'Rodilla izquierda'], ['Alergias', 'Nuez'], ['Padecimientos', 'Ninguno'], ['Notas', 'Entrena por la tarde']])}</div>
    <div class="block row wrap">${btn('Desactivar paciente')}${btn('Borrar paciente', { kind: 'danger', ico: 'trash' })}</div>`],
  follow: ['Seguimiento', () => `
    ${actions('Nueva medición', btn('CSV', { ico: 'download-simple' }), btn('PDF', { ico: 'file-pdf' }))}
    <div class="block"><h3>1 de diciembre contra 3 de noviembre</h3>${dl([['Peso', '68.4 kg <span class="muted small">−1.6</span>'], ['Grasa corporal', '28.1 % <span class="muted small">−1.2</span>'], ['Grasa visceral', '6 <span class="muted small">−1</span>'], ['IMC', '25.4 <span class="muted small">−0.6</span>'], ['Músculo', '27.4 % <span class="muted small">+0.5</span>'], ['Metabolismo basal', '1,431 kcal <span class="muted small">−12</span>'], ['Cintura', '76 cm <span class="muted small">−2</span>'], ['Abdomen', '84 cm <span class="muted small">−3</span>'], ['Cadera', '98 cm <span class="muted small">−1</span>']])}</div>
    <div class="block"><div class="seg" style="background:var(--raised);margin-bottom:12px"><button type="button" aria-pressed="true" data-act="demo">Peso</button><button type="button" aria-pressed="false" data-act="demo">Grasa</button><button type="button" aria-pressed="false" data-act="demo">Músculo</button></div>${chart}</div>
    <div class="block"><div class="row wrap" style="margin-bottom:10px"><h3 class="spacer">Historial</h3>${btn('Comparar dos fechas')}</div>
      <div class="row" style="justify-content:space-between;margin-bottom:8px">${btn('Anteriores', { kind: 'ghost', ico: 'caret-left' })}<button type="button" class="btn ghost" disabled>Recientes${icon('caret-right')}</button></div>
      <table class="measures"><tr><th scope="col">Medida</th><th scope="col">1 dic</th><th scope="col">3 nov</th><th scope="col">5 oct</th><th scope="col">7 sep</th></tr>
      <tr><th scope="row">Peso</th><td>68.4 <small>kg</small></td><td>70.0 <small>kg</small></td><td>72.1 <small>kg</small></td><td>74.2 <small>kg</small></td></tr><tr><th scope="row">Grasa corporal</th><td>28.1 <small>%</small></td><td>29.3 <small>%</small></td><td>30.8 <small>%</small></td><td>32.0 <small>%</small></td></tr><tr><th scope="row">Grasa visceral</th><td>6</td><td>7</td><td>8</td><td>9</td></tr><tr><th scope="row">IMC</th><td>25.4</td><td>26.0</td><td>26.8</td><td>27.6</td></tr><tr><th scope="row">Músculo</th><td>27.4 <small>%</small></td><td>26.9 <small>%</small></td><td>26.3 <small>%</small></td><td>25.8 <small>%</small></td></tr><tr><th scope="row">Metabolismo basal</th><td>1,431 <small>kcal</small></td><td>1,443 <small>kcal</small></td><td>1,458 <small>kcal</small></td><td>1,476 <small>kcal</small></td></tr><tr><th scope="row">Cintura</th><td>76 <small>cm</small></td><td>78 <small>cm</small></td><td>81 <small>cm</small></td><td>83 <small>cm</small></td></tr><tr><th scope="row">Abdomen</th><td>84 <small>cm</small></td><td>87 <small>cm</small></td><td>90 <small>cm</small></td><td>93 <small>cm</small></td></tr><tr><th scope="row">Cadera</th><td>98 <small>cm</small></td><td>99 <small>cm</small></td><td>101 <small>cm</small></td><td>103 <small>cm</small></td></tr></table></div>`],
  plans: ['Planes', () => `
    ${actions('Nuevo plan', btn('Duplicar anterior', { ico: 'copy' }), btn('Aplicar plantilla'))}
    <div class="block"><div class="row wrap"><div class="spacer"><h3>Definición · Fase 2</h3><p class="muted small">16 de noviembre al 12 de diciembre</p></div><span class="chip ok">${icon('check')}Activo</span></div>
      <div class="row wrap" style="gap:8px;margin-top:12px">${btn('Editar', { ico: 'pencil-simple' })}${btn('PDF', { ico: 'file-pdf' })}${btn('Compartir', { ico: 'share-network' })}</div></div>
    <div class="block"><h3>Borradores</h3><div class="line"><span class="spacer">Definición · Fase 3</span>${btn('Editar', { kind: 'ghost' })}</div></div>
    <div class="block"><h3>Anteriores</h3><div class="line"><span class="spacer">Definición · Fase 1<br><span class="muted small">12 de octubre al 15 de noviembre</span></span>${btn('Ver', { kind: 'ghost' })}</div></div>`],
  log: ['Libreta', () => `
    <div class="block row wrap"><span class="chip ok">${icon('check')}Acceso activo</span><span class="muted small">Vence el 29 de diciembre, con su siguiente cita</span><span class="spacer"></span>${btn('Revocar acceso', { kind: 'danger' })}</div>
    <div class="block"><h3>Lunes 7 de diciembre · Pierna</h3>
      <p class="strong">Sentadilla con barra</p>
      <div class="scroll-x"><table><tr><th>Serie</th><th>Reps</th><th>Peso</th><th>RER</th><th>Nota del paciente</th></tr><tr class="muted"><td>Aprox.</td><td>10</td><td>20 kg</td><td></td><td></td></tr><tr><td>1</td><td>10</td><td>40 kg</td><td>3</td><td></td></tr><tr><td>2</td><td>10</td><td>45 kg</td><td>2</td><td></td></tr><tr><td>3</td><td>8</td><td>45 kg</td><td>1</td><td>Me molestó la rodilla</td></tr></table></div>
      <div style="margin-top:10px">${progressChip('up')}</div>
      <label class="field" style="margin-top:12px">Tu comentario<textarea class="input" rows="2" placeholder="Escribe lo que quieres que vea"></textarea></label>
      <div class="row" style="justify-content:flex-end;margin-top:8px">${btn('Guardar comentario')}</div></div>
    <div class="block"><button type="button" class="line" data-act="demo"><span class="spacer">Viernes 4 de diciembre · Empuje</span>${icon('caret-right')}</button></div>`],
  visits: ['Citas y cobros', () => `
    ${actions('Nueva cita')}
    <div class="block"><h3>Próximas</h3><div class="line"><span class="spacer">29 de diciembre, 09:00<br><span class="muted small">Seguimiento</span></span><span class="chip warn">${icon('clock')}Por confirmar</span><span class="strong">$700</span></div></div>
    <div class="block"><h3>Pasadas</h3>
      <div class="line"><span class="spacer">8 de diciembre, 09:00</span><span class="chip">Atendida</span><span class="chip ok">${icon('check')}Pagada</span><span class="strong">$700</span></div>
      <div class="line"><span class="spacer">1 de diciembre, 09:00</span><span class="chip">Atendida</span><span class="chip bad">${icon('warning')}Pendiente</span><span class="strong">$700</span>${btn('Marcar pagada')}</div></div>`],
  consent: ['Consentimiento', () => `
    ${actions('Generar enlace')}
    <div class="block row wrap"><span class="chip ok">${icon('check')}Aceptado</span><span class="muted small">Versión 2 del aviso de privacidad</span></div>
    <div class="block"><h3>Historial</h3><div class="line"><span class="spacer">3 de noviembre, 18:42</span><span class="muted small">Versión 2</span></div><div class="line"><span class="spacer">2 de septiembre, 10:15</span><span class="muted small">Versión 1</span></div></div>`],
};

const showFile = (dialog, current = 'follow') => {
  open(dialog, `
    <div class="d-head">
      <div class="spacer"><h1>Ana López</h1>
        <p class="muted">32 años · Bajar grasa</p>
        <div class="row wrap" style="gap:6px;margin-top:8px"><span class="chip">Activa</span><span class="chip ok">${icon('check')}Consentimiento aceptado</span><span class="chip bad">${icon('warning')}Debe $700</span></div></div>
      ${btn('<span class="small">WhatsApp</span>', { ico: 'whatsapp-logo' })}${closeBtn}
    </div>
    <div class="tabs" role="tablist">${Object.entries(tabs).map(([id, [label]]) => `<button type="button" role="tab" aria-selected="${id === current}" data-act="file" data-arg="${id}">${label}</button>`).join('')}</div>
    <div class="d-body" role="tabpanel">${tabs[current][1]()}</div>`);
};

const patientForm = () => `
  <div class="d-head"><h2 class="spacer">Nuevo paciente</h2>${closeBtn}</div>
  <div class="d-body"><div class="grid2">
    ${field('Nombre')}${field('Apellidos')}${field('Teléfono', 'placeholder="+52 55 1234 5678"')}${field('Correo (opcional)', 'type="email"')}
    ${field('Fecha de nacimiento', 'type="date"')}<label class="field">Sexo<select class="input"><option>Mujer</option><option>Hombre</option><option>Otro</option></select></label>
    ${field('Estatura (cm)', 'inputmode="numeric"')}${field('Objetivo')}
  </div></div>
  <div class="d-foot">${btn('Cancelar', { act: 'close' })}${btn('Guardar paciente', { kind: 'primary', act: 'created' })}</div>`;

export { showFile, patientForm };
