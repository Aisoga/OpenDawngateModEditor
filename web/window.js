// The mod editor's side of its window and of Start-Client: the strip's buttons, dragging and the top edge, the close
// that asks first, and the calls of the page's API with this run's token. Every later part of the page uses
// window.modWindow and leaves this file alone.
//
//   modWindow.api(path)            GET /api/...; modWindow.api(path, body) POSTs body as JSON. The answer is fetch's
//   modWindow.shown()              the first screen is drawn: the window comes on the screen (call it once)
//   modWindow.close()              the same as the strip's X
//   modWindow.leave()              close without asking: the player has decided
//   modWindow.title(text)          the text beside the strip's name (a mod's title)
//   modWindow.hooks.unsaved()      true: there are changes that aren't saved, so the window stays and ask() runs
//   modWindow.hooks.ask()          shows the question about them; its "Save" and "Don't save" call leave()
//   modWindow.hooks.draft()        the close is final (Start-Client is gone, no call gets through any more): keep a
//                                  draft in the page's own storage now. At most 3 seconds; a promise is waited for
//
// The window: window.chrome.webview, Start-Client's own (server/internal/appwin: resizable, no title bar). In a browser
// window (a PC without WebView2) the browser has its own buttons, and its "Leave?" question guards unsaved changes.
"use strict";
(function () {
  var token = "";
  var m = /(?:^#|&)t=([0-9a-f]{64})/.exec(location.hash);
  if (m) {
    token = m[1];
    try { sessionStorage.setItem("dg-mod-token", token); } catch (e) { /* no storage: the fragment stays */ }
    try { history.replaceState(null, "", location.pathname); } catch (e) { /* keep it */ }
  } else {
    try { token = sessionStorage.getItem("dg-mod-token") || ""; } catch (e) { token = ""; }
  }

  var $ = function (id) { return document.getElementById(id); };
  var root = document.documentElement;
  var wv = window.chrome && window.chrome.webview;
  function post(msg) { if (wv) { try { wv.postMessage(msg); } catch (e) { /* the window is going */ } } }

  var hooks = { unsaved: function () { return false; }, ask: function () {}, draft: function () {} };
  var leaving = false;
  function leave() { leaving = true; post("close-yes"); }

  // what the window tells the page
  window.appWindowEvent = function (e) {
    if (e.event === "max") {
      root.classList.toggle("max", e.on);
      $("emax").title = e.on ? "Restore" : "Maximise";
      $("emax").setAttribute("aria-label", $("emax").title);
    } else if (e.event === "close" && e.final) {
      Promise.resolve().then(function () { return hooks.draft(); }).then(leave, leave);
    } else if (e.event === "close") {
      if (!hooks.unsaved()) { leave(); return; }
      post("close-no");
      hooks.ask();
    }
  };

  if (!wv) {
    root.classList.add("browser");
    $("emin").hidden = $("emax").hidden = $("eclose").hidden = true;
    window.addEventListener("beforeunload", function (e) { if (!leaving && hooks.unsaved()) e.preventDefault(); });
  }
  $("estrip").addEventListener("mousedown", function (e) {
    if (e.button === 0 && !e.target.closest("button")) post("drag"); // the second press of a double click maximises
  });
  Array.prototype.forEach.call(document.querySelectorAll(".grip"), function (g) {
    g.addEventListener("mousedown", function (e) { if (e.button === 0) post(g.dataset.size); });
  });
  $("emin").addEventListener("click", function () { post("min"); });
  $("emax").addEventListener("click", function () { post("max"); });
  $("eclose").addEventListener("click", function () { post("close"); });
  document.addEventListener("contextmenu", function (e) { if (!e.target.closest(".in")) e.preventDefault(); });
  document.addEventListener("dragstart", function (e) { e.preventDefault(); });

  window.modWindow = {
    hooks: hooks,
    leave: leave,
    close: function () { post("close"); },
    title: function (text) { $("etitle").textContent = text || ""; },
    api: function (path, body) {
      var o = { method: "GET", headers: { "X-Dawngate-Mod-Editor": token }, cache: "no-store", credentials: "omit" };
      if (body !== undefined) {
        o.method = "POST";
        o.headers["Content-Type"] = "application/json";
        o.body = JSON.stringify(body);
      }
      return fetch(path, o);
    },
    // the window stays behind the loading logo until this: sent once the page's type is loaded and two frames are
    // drawn (or, should a font never arrive, after a second)
    shown: function () {
      var said = false, say = function () {
        if (said) return;
        said = true;
        requestAnimationFrame(function () { requestAnimationFrame(function () { post("shown"); }); });
      };
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(say, say);
      setTimeout(say, 1000);
    }
  };
})();
