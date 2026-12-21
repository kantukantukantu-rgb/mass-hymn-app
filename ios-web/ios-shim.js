// 아이폰용 웹 버전 연결 파일
// 안드로이드 앱은 앱 껍데기가 굿뉴스 페이지를 대신 받아 화면에 넘겨줌.
// 웹(아이폰)에서는 GitHub가 하루 두 번 받아 둔 pages.json 에서 같은 페이지를 꺼내 똑같이 넘겨줌.
// → 화면 코드(www/index.html)는 안드로이드와 똑같은 것이 그대로 돌아감.
(function () {
  var load = fetch("pages.json", { cache: "no-store" }).then(function (r) { return r.json(); }).catch(function () { return null; });
  function keyOf(url) {
    var t = /missatype=MO/.test(url) ? "MO" : "DA";
    var g = (url.match(/gomonth=([\d-]+)/) || [])[1] || "";
    var id = (url.match(/missaid=(\d+)/) || [])[1] || "";
    return t + "|" + g + "|" + id;
  }
  window.Capacitor = { Plugins: { CapacitorHttp: { get: function (o) {
    return load.then(function (d) {
      var h = d && d.pages && d.pages[keyOf(o.url)];
      if (!h) throw new Error("웹 버전 자료에 없음");
      return { data: h };
    });
  } } } };
  // 폰 화면(작고 낮은 화면)에 맞춘 보정: 도움말 버튼이 가려지지 않게, 아래 안내 글씨는 위로
  var css = "body{-webkit-touch-callout:none}" +
    ".pg{padding-bottom:max(8vh,64px)!important}#help{z-index:3}" +
    "@media (max-width:900px){#tag{top:4px;bottom:auto!important;font-size:11px;max-width:96vw;text-align:right}}";
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();
