/* 2K Car Care: New Year 2027 and Sankranti greeting strips */
(function () {
  // "until" = the moment each strip hides itself (India time)
  var strips = [
    {
      id: 'hk-newyear',
      until: '2027-01-08T00:00:00+05:30',
      icons: ['🎉', '🎆'],
      messages: [
        'Happy New Year 2027!',
        'నూతన సంవత్సర శుభాకాంక్షలు',
        'Wishing you safe and happy drives, from 2K Car Care Vijayawada'
      ]
    },
    {
      id: 'hk-sankranti',
      until: '2027-01-17T00:00:00+05:30',
      icons: ['🪁', '🌾'],
      messages: [
        'Happy Sankranti!',
        'మీకు మరియు మీ కుటుంబ సభ్యులకు సంక్రాంతి శుభాకాంక్షలు',
        'Bhogi, Sankranti and Kanuma wishes from 2K Car Care Vijayawada'
      ]
    }
  ];

  var css =
    '#hk-strips{position:relative;z-index:10}' +
    '.hk-strip{overflow:hidden;white-space:nowrap;padding:10px 0;font-weight:700;font-size:.95rem;line-height:1.6}' +
    '#hk-newyear{background:linear-gradient(90deg,#3b0764,#1e3a8a,#3b0764);color:#fde68a;border-bottom:2px solid #fbbf24}' +
    '#hk-sankranti{background:linear-gradient(90deg,#f59e0b,#fbbf24,#f59e0b);color:#431407;border-bottom:4px dotted #9f1239}' +
    '.hk-track{display:inline-flex;width:max-content;animation:hk-scroll 28s linear infinite}' +
    '#hk-sankranti .hk-track{animation-direction:reverse}' +
    '.hk-strip:hover .hk-track{animation-play-state:paused}' +
    '.hk-group{display:flex;flex-shrink:0;min-width:100vw;justify-content:space-around}' +
    '.hk-group span{padding:0 28px}' +
    '@keyframes hk-scroll{from{transform:translateX(0)}to{transform:translateX(-50%)}}' +
    '#hk-strips~#home{min-height:auto;padding-top:40px;padding-bottom:40px}' +
    '@media (prefers-reduced-motion:reduce){.hk-strip{white-space:normal;text-align:center}' +
    '.hk-track{animation:none!important;display:block;width:auto}.hk-group{display:block;min-width:0}' +
    '.hk-group+.hk-group{display:none}}';

  function init() {
    var main = document.getElementById('main');
    var active = strips.filter(function (s) { return Date.now() < Date.parse(s.until); });
    if (!main || !active.length) return;

    var style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);

    var wrap = document.createElement('div');
    wrap.id = 'hk-strips';

    active.forEach(function (s) {
      var group = s.messages.map(function (m, i) {
        return '<span>' + s.icons[i % 2] + ' ' + m + '</span>';
      }).join('');
      var strip = document.createElement('div');
      strip.id = s.id;
      strip.className = 'hk-strip';
      // The group is repeated so the scroll loops without a gap
      strip.innerHTML = '<div class="hk-track"><div class="hk-group">' + group +
        '</div><div class="hk-group" aria-hidden="true">' + group + '</div></div>';
      wrap.appendChild(strip);
    });

    main.insertBefore(wrap, main.firstChild);

    // Keep the strips below the fixed navbar
    function place() {
      var nav = document.getElementById('navbar');
      if (nav) wrap.style.marginTop = nav.offsetHeight + 'px';
    }
    place();
    window.addEventListener('resize', place);
    window.addEventListener('load', place);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
