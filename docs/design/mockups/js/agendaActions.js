import { $, btn, toast, open } from './ui.js';
import { PATIENTS, events, find } from './agendaData.js';
import { eventDetail, appointmentForm, taskForm, editAppointment, rescheduleForm, cancelQuestion, paidQuestion } from './agendaDialogs.js';

// `sheet` opens the main dialog; `refresh` repaints the section behind it.
const agendaActions = ({ sheet, refresh }) => {
  const confirm = () => $('#confirm');
  const show = (id) => sheet(eventDetail(find(id)));
  const done = (id, text) => {
    confirm().close();
    refresh();
    show(id);
    toast(text);
  };
  const value = (id) => $(`#sheet #${id}`)?.value ?? '';

  const save = (arg) => {
    const [mode, id] = arg.split('|');
    const fail = (text) => { $('#sheet #formError').textContent = text; };
    if (mode === 'appointment' && !PATIENTS.includes(value('fPatient'))) return fail('Elige un paciente de la lista.');
    if ((mode === 'task' || (mode === 'edit' && find(id).kind === 'task')) && !value('fTitle').trim()) return fail('Escribe qué hay que hacer.');
    const day = Number(value('fDay').slice(-2));
    const base = { id: `n${events.length}`, day, time: value('fTime'), label: value('fLabel') };
    if (mode === 'appointment') events.push({ ...base, kind: 'appointment', patient: value('fPatient'), status: 'pending_confirmation', fee: Number(value('fFee')) || 0, paid: false, minutes: Number(value('fMinutes')) });
    if (mode === 'task') events.push({ ...base, kind: 'task', title: value('fTitle'), patient: value('fPatient'), status: 'open' });
    if (mode === 'move') Object.assign(find(id), { day, time: value('fTime'), status: 'pending_confirmation' });
    if (mode === 'edit') {
      const event = find(id);
      if (event.kind === 'task') Object.assign(event, { title: value('fTitle'), label: value('fLabel'), day, time: value('fTime') });
      else Object.assign(event, { label: value('fLabel'), fee: Number(value('fFee')) || 0 });
    }
    refresh();
    if (id) show(id);
    else $('#sheet').close();
    toast(mode === 'move' ? 'Cita cambiada.' : mode === 'task' || find(id)?.kind === 'task' ? 'Pendiente guardado.' : 'Cita guardada.');
  };

  const statusText = { confirmed: 'Cita confirmada.', no_show: 'Quedó como no asistió.', cancelled: 'Cita cancelada.', done: 'Pendiente hecho.', open: 'Quedó por hacer.' };

  const search = (input) => {
    const list = input.parentElement.querySelector('.pick-list');
    const text = input.value.trim().toLowerCase();
    const found = PATIENTS.filter((name) => name.toLowerCase().includes(text));
    list.innerHTML = found.map((name) => `<button type="button" role="option" data-act="pickPatient" data-arg="${name}">${name}</button>`).join('') || '<p class="muted small">Sin resultados</p>';
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  };
  document.addEventListener('input', (e) => { if (e.target.dataset.input === 'patientSearch') search(e.target); });
  document.addEventListener('focusin', (e) => { if (e.target.dataset?.input === 'patientSearch') search(e.target); });

  document.addEventListener('click', (e) => {
    document.querySelectorAll('.patient-pick').forEach((picker) => { if (!picker.contains(e.target)) picker.querySelector('.pick-list').hidden = true; });
  });

  return {
    event: (el) => show(el.dataset.arg),
    newAppointment: (el) => {
      const [first, hour] = (el.dataset.arg || '').split('|');
      sheet(appointmentForm(hour ? { day: Number(first), time: hour } : { patient: first }));
    },
    newTask: () => sheet(taskForm()),
    editEvent: (el) => { const event = find(el.dataset.arg); sheet(event.kind === 'task' ? taskForm(event) : editAppointment(event)); },
    reschedule: (el) => sheet(rescheduleForm(find(el.dataset.arg))),
    saveForm: (el) => save(el.dataset.arg),
    pickPatient: (el) => {
      const picker = el.closest('.patient-pick');
      picker.querySelector('input').value = el.dataset.arg;
      picker.querySelector('.pick-list').hidden = true;
    },
    setStatus: (el) => {
      const [id, status] = el.dataset.arg.split('|');
      find(id).status = status;
      done(id, statusText[status]);
    },
    askCancel: (el) => open(confirm(), cancelQuestion(find(el.dataset.arg))),
    attended: (el) => {
      const event = find(el.dataset.arg);
      if (!event.fee) { event.status = 'attended'; return done(event.id, 'Cita atendida.'); }
      open(confirm(), paidQuestion(event));
    },
    attendedPaid: (el) => {
      const [id, answer] = el.dataset.arg.split('|');
      const event = find(id);
      event.status = 'attended';
      if (answer === 'yes' && $('#mockFail').checked) {
        refresh();
        show(id);
        $('#confirm .d-foot').innerHTML = `<p class="error small spacer" role="alert">La cita quedó atendida, pero no pudimos marcar el pago.</p>${btn('Cerrar', { act: 'close' })}${btn('Reintentar el pago', { kind: 'primary', act: 'markPaid', arg: id })}`;
        return;
      }
      event.paid = answer === 'yes';
      done(id, event.paid ? 'Atendida y pagada.' : 'Atendida. Quedó pendiente de pago.');
    },
    markPaid: (el) => { find(el.dataset.arg).paid = true; done(el.dataset.arg, 'Pago registrado.'); },
  };
};

export { agendaActions };
