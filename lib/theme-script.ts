// Constant pre-hydration theme script (no user data). Kept in one place so
// the Content-Security-Policy hash in proxy.ts always matches it.
export const RESTORE_THEME =
  "try{var t=localStorage.getItem('onebite-theme');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t}catch(e){}";
