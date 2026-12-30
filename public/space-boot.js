// MSJ-501: business.moroccoaitour.com (and business.pp.) is its own product, apart from the traveller site.
// Runs in <head>, before the first paint: it keeps the pre-rendered traveller page out of sight (index.css
// hides #root on this host until the app has mounted) and gives the tab the business title. The app then sets
// the title in the reader's language. A plain file and not an inline script: the CSP allows only 'self'.
(function () {
  if (!/^business\.(?:pp\.)?moroccoaitour\.com$/.test(location.hostname)) return;
  document.documentElement.classList.add('business-host');
  document.title = 'Business travel | Morocco AI Tour';
})();
