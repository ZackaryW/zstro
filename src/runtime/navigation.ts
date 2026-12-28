for (const menu of document.querySelectorAll<HTMLDetailsElement>('.zs-language, .zs-sections')) {
  const trigger = menu.querySelector('summary')!
  menu.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || !menu.open) return
    menu.open = false
    trigger.focus()
  })

  function dismiss(event: Event) {
    if (!menu.contains(event.target as Node)) menu.open = false
  }
  document.addEventListener('click', dismiss)
  document.addEventListener('focusin', dismiss)

  // Close section links on same-page navigation too.
  menu.querySelector('nav')?.addEventListener('click', () => { menu.open = false })
}

function fragmentTarget() {
  try {
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)))
    if (target?.matches('[data-zstro-module], [data-zstro-part="body"][id]')) return target
  } catch { /* Ignore malformed percent escapes in shared links. */ }
}

function trackSections(main: HTMLElement) {
  const sections = Array.from(main.querySelectorAll<HTMLElement>(':scope > [data-zstro-module]'))
  if (!sections.length) return
  const header = document.querySelector<HTMLElement>('.zs-header')!
  const anchors = header.querySelectorAll<HTMLAnchorElement>('nav a[href^="#"]')
  const menu = header.querySelector('.zs-language')
  const languages = Array.from(header.querySelectorAll<HTMLAnchorElement>('.zs-language a'),
    link => ({ link, url: link.getAttribute('href')! }))

  function refreshLanguages() {
    const suffix = location.search + (fragmentTarget() ? location.hash : '')
    for (const { link, url } of languages) link.setAttribute('href', url + suffix)
  }

  function readingLine() {
    return document.documentElement.classList.contains('zs-fixed')
      ? header.getBoundingClientRect().bottom + 8 : 0
  }

  function visibleSection(line: number) {
    if (scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 1) {
      return sections[sections.length - 1]
    }
    return sections.findLast(section => section.getBoundingClientRect().top <= line + 1) ?? sections[0]
  }

  let current: HTMLElement | undefined
  function highlight(section: HTMLElement) {
    if (current === section) return
    current = section
    for (const link of anchors) {
      if (link.hash === '#' + section.id) link.setAttribute('aria-current', 'location')
      else link.removeAttribute('aria-current')
    }
  }

  // Loading media, restoring history and focusing controls can scroll the
  // browser too. Only a reader gesture should replace a shared address.
  let reading = false
  function restore() {
    reading = false
    highlight(fragmentTarget()?.closest<HTMLElement>('[data-zstro-module]') ?? visibleSection(readingLine()))
    refreshLanguages()
  }
  function begin() { reading = true }
  window.addEventListener('wheel', begin, { passive: true })
  window.addEventListener('touchmove', begin, { passive: true })
  window.addEventListener('pointerdown', event => {
    if (event.button === 1 || event.clientX >= document.documentElement.clientWidth) begin()
  })
  window.addEventListener('keydown', event => {
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) begin()
  })
  window.addEventListener('scrollend', () => { reading = false })
  window.addEventListener('scroll', () => {
    if (!reading) return
    const line = readingLine()
    const target = fragmentTarget()
    if (target?.matches('[data-zstro-part="body"]')) {
      const rect = target.getBoundingClientRect()
      if (rect.bottom > line && rect.top < innerHeight) return
    }
    const section = visibleSection(line)
    highlight(section)
    if (target === section) return
    history.replaceState(history.state, '', '#' + section.id)
    // Replacing a history entry doesn't fire hashchange.
    refreshLanguages()
  })
  restore()
  window.addEventListener('pageshow', restore)
  window.addEventListener('hashchange', restore)
  window.addEventListener('popstate', restore)
  menu?.addEventListener('toggle', refreshLanguages)
}

const main = document.querySelector<HTMLElement>('main[data-zstro-sections]')
if (main) trackSections(main)
