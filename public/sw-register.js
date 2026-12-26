/* Register OTS Business Desk Service Worker safely under strict CSP */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {
      // Ignore registration issues in restricted sandboxes or non-HTTPS origins
    });
  });
}
