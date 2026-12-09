import { open } from './ui.js';

let dialog;
let next;

// One centred dialog for the notebook. `then` runs after it closes, by button or Escape.
const popup = (html, then) => {
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.className = 'finish';
    dialog.addEventListener('close', () => {
      const run = next;
      next = undefined;
      run?.();
    });
    document.body.append(dialog);
  }
  next = then;
  open(dialog, html);
};

const closePopup = () => dialog?.close();

export { popup, closePopup };
