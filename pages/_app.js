/* ============================================================
   pages/_app.js — Next.js App Wrapper
   Imports global styles so they apply to every page.
   ============================================================ */

import '../styles/globals.css';

/**
 * @param {{ Component: React.ComponentType, pageProps: Object }} props
 */
export default function App({ Component, pageProps }) {
  return <Component {...pageProps} />;
}
