import type { Warnings } from '../core/index.js'

// A link or a disclosure must never contain the diagnostic button. Keep it
// outside the action and anchor it to the affected field inside the preview.
function place(field: HTMLElement, button: HTMLButtonElement, id: string) {
  const card = field.closest('a[data-zstro-part="card"], summary[data-zstro-part="card"]')
  if (card) {
    const action = card.closest('details') ?? card
    if (!action.parentElement!.classList.contains('zs-warning-card')) {
      const wrapper = document.createElement('div')
      wrapper.className = 'zs-warning-card'
      action.before(wrapper)
      wrapper.append(action)
    }
    field.style.setProperty('anchor-name', '--' + id)
    button.style.setProperty('position-anchor', '--' + id)
    if (field === card || field.matches('img')) button.classList.add('zs-warning-overlay')
    action.after(button)
  } else if (field.matches('[data-zstro-part], nav')) {
    field.prepend(button)
  } else if (field.matches('summary')) {
    field.parentElement!.after(button)
  } else if (field.parentElement!.matches('.zs-copy, .zs-intro, .zs-header nav, .zs-children')) {
    const wrapper = document.createElement('div')
    wrapper.className = 'zs-warning-field'
    field.before(wrapper)
    wrapper.append(field, button)
  } else {
    field.after(button)
  }
}

let active: HTMLButtonElement | undefined
const tip = document.createElement('div')
tip.id = 'zs-warning-message'
tip.className = 'zs-warning-message'
tip.role = 'tooltip'
tip.popover = 'manual'
function position() {
  if (!active) return
  const { left, top, bottom } = active.getBoundingClientRect()
  tip.style.left = Math.max(8, Math.min(left, innerWidth - tip.offsetWidth - 8)) + 'px'
  tip.style.top = (bottom + tip.offsetHeight + 16 <= innerHeight
    ? bottom + 6 : Math.max(8, top - tip.offsetHeight - 6)) + 'px'
}
function hide() {
  active?.removeAttribute('aria-describedby')
  active = undefined
  tip.remove()
}

let count = 0
function warn(field: HTMLElement) {
  const warnings: Warnings = JSON.parse(field.dataset.zstroFallback!)
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'zs-warning'
  button.textContent = '⚠'
  button.ariaLabel = 'Translation warning for ' + Object.keys(warnings).join(', ')
  place(field, button, 'zs-warning-' + ++count)

  function show() {
    if (active === button) return
    hide()
    active = button
    tip.textContent = Object.values(warnings).flat().join('\n')
    button.after(tip)
    button.setAttribute('aria-describedby', tip.id)
    tip.showPopover()
    position()
  }
  button.addEventListener('focus', show)
  button.addEventListener('mouseenter', show)
  button.addEventListener('click', show)
  button.addEventListener('mouseleave', () => {
    if (active === button && document.activeElement !== button) hide()
  })
  button.addEventListener('blur', () => { if (active === button) hide() })
}
function initialize(root: ParentNode) {
  for (const field of root.querySelectorAll<HTMLElement>('[data-zstro-fallback]')) warn(field)
}

initialize(document)
document.addEventListener('zstro:mounted', event => {
  if (event.target instanceof HTMLElement) initialize(event.target)
})
window.addEventListener('scroll', position, true)
window.addEventListener('resize', position)
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !active) return
  event.preventDefault()
  event.stopPropagation()
  active.focus({ preventScroll: true })
  hide()
}, true)
