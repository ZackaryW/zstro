// Keep the disclosure functional until the browser can open a native dialog.
// Move the existing body so custom templates keep their state and unique IDs.
function initialize(modal: Element) {
  const details = modal.querySelector('details')!
  const trigger = details.querySelector('summary')!
  const body = details.querySelector(':scope > article')!
  const dialog = modal.querySelector(':scope > dialog') as HTMLDialogElement
  if (!dialog.showModal || trigger.hasAttribute('aria-haspopup')) return
  trigger.setAttribute('aria-haspopup', 'dialog')

  trigger.addEventListener('click', event => {
    if (details.open) return
    event.preventDefault()
    dialog.append(body)
    dialog.showModal()
  })
  dialog.addEventListener('close', () => {
    details.append(body)
    trigger.focus({ preventScroll: true })
  })
}

customElements.define('zstro-modal', class extends HTMLElement {
  connectedCallback() {
    initialize(this)
  }
})
