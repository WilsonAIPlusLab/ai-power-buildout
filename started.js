/* If the page has not started after ten seconds, say so and point to the pages that need nothing from outside. Pages set window.__ready. */
setTimeout(function () {
  if (window.__ready) return;
  var d = document.createElement("div");
  d.id = "slow"; d.setAttribute("role", "status");
  d.style.cssText = "position:fixed;left:16px;right:16px;bottom:16px;z-index:50;max-width:640px;margin:0 auto;padding:16px 20px;border-radius:10px;background:#191919;color:#f2f2f2;border:1px solid #666;font:16px/1.5 system-ui,sans-serif";
  d.innerHTML = 'This page is loading slowly, or your network is blocking part of it. These pages load without anything extra: <a style="color:inherit" href="campus/index.html">AI data center sites</a>, <a style="color:inherit" href="power.html">Power</a> and <a style="color:inherit" href="about.html">Sources and data</a>.';
  document.body.appendChild(d);
  var n = setInterval(function () { if (window.__ready) { d.remove(); clearInterval(n); } }, 1000);
}, 10000);
