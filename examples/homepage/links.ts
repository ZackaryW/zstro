export const repo = 'https://github.com/ZackaryW/zstro'
export const source = (site: string) => repo + '/blob/main/examples/' + site + '/zstro.yaml'

// The standalone example links to source and individual walkthroughs.
// A combined build also ships every runnable edition beside this page.
export const bundled = process.env.ZSTRO_SHOWCASE === '1'
export function demo(site: string, variant?: string) {
  return import.meta.env.BASE_URL.replace(/\/?$/, '/') + 'examples/' + site + '/' +
    (variant && variant !== 'default' ? variant + '/' : '')
}
