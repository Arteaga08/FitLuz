// jsdom has no modal dialogs. This mimics the parts of the browser behaviour the app relies on.
HTMLDialogElement.prototype.showModal = function showModal() {
  this.setAttribute('open', '');
};

HTMLDialogElement.prototype.close = function close() {
  if (!this.hasAttribute('open')) return;
  this.removeAttribute('open');
  this.dispatchEvent(new Event('close'));
};

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') document.querySelector<HTMLDialogElement>('dialog[open]')?.close();
});
