// MSJ-501: business.moroccoaitour.com and partner.moroccoaitour.com (and their pp. preprod hosts) are products of their
// own, apart from the traveller site. Runs in <head>, before the first paint: it keeps the pre-rendered traveller page
// out of sight (index.css hides #root on these hosts until the app has mounted) and gives the tab the space's title.
// The app then sets the title in the reader's language. A plain file and not an inline script: the CSP allows only 'self'.
(function () {
  var m = /^(business|partner)\.(?:pp\.)?moroccoaitour\.com$/.exec(location.hostname);
  if (!m) return;
  document.documentElement.classList.add('space-host', m[1] + '-host');
  document.title = (m[1] === 'business' ? 'Business travel' : 'Partner space') + ' | Morocco AI Tour';
})();
