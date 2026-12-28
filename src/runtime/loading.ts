// Included as an inline module only in documents with deferred sections.
const pending = document.querySelectorAll<HTMLElement>('main[data-zstro-sections] > [data-zstro-src]')
let destination: HTMLElement | undefined

function navigate() {
  try {
    destination = document.getElementById(decodeURIComponent(location.hash.slice(1))) ?? undefined
  } catch {
    destination = undefined
  }
  const section = destination?.closest<HTMLElement>('[data-zstro-src]')
  if (section) load(section)
}

// A slow request must never return a reader who has scrolled away to an old link.
function cancelJump() {
  destination = undefined
}
window.addEventListener('wheel', cancelJump, { passive: true })
window.addEventListener('touchmove', cancelJump, { passive: true })
window.addEventListener('pointerdown', event => {
  if (event.button === 1 || event.clientX >= document.documentElement.clientWidth) cancelJump()
})
window.addEventListener('keydown', event => {
  if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) cancelJump()
})
window.addEventListener('hashchange', navigate)
window.addEventListener('popstate', navigate)

function mount(section: HTMLElement, content: Element) {
  const jump = destination && section.contains(destination) ? destination.id : undefined
  const focus = section.contains(document.activeElement) ? document.activeElement?.id || section.id : undefined
  const next = section.nextElementSibling
  const top = next?.getBoundingClientRect().top
  const line = document.querySelector('.zs-fixed .zs-header')?.getBoundingClientRect().bottom ?? 0
  const atEnd = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 1
  section.replaceChildren(...content.childNodes)
  section.dispatchEvent(new Event('zstro:mounted', { bubbles: true }))
  delete section.dataset.zstroSrc
  section.removeAttribute('aria-busy')
  if (focus) {
    const target = document.getElementById(focus) ?? section
    target.tabIndex = -1
    target.focus({ preventScroll: true })
  }
  if (jump) {
    destination = undefined
    document.getElementById(jump)?.scrollIntoView({ block: 'start', behavior: 'instant' })
  } else if (next && top !== undefined && (top <= line + 1 || atEnd)) {
    // If the browser already anchored this sibling the displacement is zero.
    window.scrollBy(0, next.getBoundingClientRect().top - top)
  }
}

async function load(section: HTMLElement, retry = false) {
  const src = section.dataset.zstroSrc
  const button = section.querySelector<HTMLButtonElement>('[data-zstro-retry]')
  if (!src || !button || section.hasAttribute('aria-busy') || (!retry && !button.hidden)) return
  section.setAttribute('aria-busy', 'true')
  button.setAttribute('aria-disabled', 'true')
  try {
    const response = await fetch(src, { mode: 'same-origin', redirect: 'error' })
    if (!response.ok) throw Error('Unavailable module')
    const page = new DOMParser().parseFromString(await response.text(), 'text/html')
    const resource = page.querySelector<HTMLElement>('main[data-zstro-resource]')
    const content = resource?.querySelector<HTMLElement>(':scope > section[data-zstro-module]')
    if (resource?.dataset.zstroResource !== src || page.documentElement.lang !== document.documentElement.lang ||
        content?.id !== section.id || content.dataset.zstroModule !== section.dataset.zstroModule ||
        content.dataset.zstroTemplate !== section.dataset.zstroTemplate) throw Error('Mismatched module')
    if (!content.querySelector('[data-zstro-part]')) throw Error('Empty module')
    for (const link of section.querySelectorAll('[data-zstro-item]')) {
      if (!content.contains(page.getElementById(link.id))) throw Error('Missing item')
    }
    for (const script of content.querySelectorAll('script')) script.remove()
    mount(section, content)
  } catch {
    section.removeAttribute('aria-busy')
    button.removeAttribute('aria-disabled')
    button.hidden = false
  }
}

navigate()
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue
    observer.unobserve(entry.target)
    load(entry.target as HTMLElement)
  }
}, { rootMargin: '320px 0px' })
for (const section of pending) {
  section.querySelector('[data-zstro-retry]')!.addEventListener('click', () => load(section, true))
  observer.observe(section)
}
