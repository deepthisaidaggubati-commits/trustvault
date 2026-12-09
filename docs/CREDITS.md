# Credits

Third-party code and assets used by the TrustVault user interface, with their licences.
The UI redesign (P10.4) added **no new dependencies**; everything below was already in `package.json`.

## Libraries

| Package | Version | Licence | Used for |
| --- | --- | --- | --- |
| [next](https://github.com/vercel/next.js) | 16.5.0 | MIT | Framework; `next/font` self-hosts the fonts at build time |
| [radix-ui](https://github.com/radix-ui/primitives) | 1.8.2 | MIT | Accessible dialog, tabs, select, toggle group, tooltip, dropdown primitives |
| [shadcn/ui](https://github.com/shadcn-ui/ui) (`shadcn`) | 4.24.1 | MIT | Starting point for the components in `src/components/ui/`, since restyled |
| [lucide-react](https://github.com/lucide-icons/lucide) | 1.88.0 | ISC | Icons |
| [sonner](https://github.com/emilkowalski/sonner) | 2.0.8 | MIT | Toast notifications |
| [tw-animate-css](https://github.com/Wombosvideo/tw-animate-css) | 1.4.0 | MIT | Enter/exit animation utilities |
| [class-variance-authority](https://github.com/joe-bell/cva) | 0.7.1 | Apache-2.0 | Component variants |

## Fonts

| Font | Licence | Delivery |
| --- | --- | --- |
| [Geist and Geist Mono](https://github.com/vercel/geist-font) | SIL Open Font License 1.1 | Downloaded by `next/font/google` at build time and served from the app's own origin (`font-src 'self'`) |

## Images and illustrations

None from third parties. The logo mark (`src/components/ds/logo.tsx`) and the vault illustration
(`src/components/ds/vault-art.tsx`) are original inline SVGs drawn for this project. No stock photos are used.
