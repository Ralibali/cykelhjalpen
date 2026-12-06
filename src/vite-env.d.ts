/// <reference types="vite/client" />

declare module 'virtual:seo-route-manifest' {
  const manifest: {
    noindexPaths: Record<'cykelhjalpen' | 'updro', string[]>
    localSlugs: { slug: string; enSlug: string }[]
    comparisonSlugs: string[]
  }
  export default manifest
}
