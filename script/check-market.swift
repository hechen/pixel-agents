// swift script/check-market.swift dist/Studio.html
// Only the public registry is contacted. Use an isolated WebKit data store.
import AppKit
import WebKit

@MainActor final class MarketProbe: NSObject, WKNavigationDelegate {
  let view: WKWebView
  var reloaded = false
  override init() {
    let config = WKWebViewConfiguration()
    config.websiteDataStore = .nonPersistent()
    view = WKWebView(frame: NSRect(x:0,y:0,width:810,height:880),configuration:config)
    super.init()
    view.navigationDelegate = self
  }
  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    let script = """
    const el = selector => document.querySelector(selector)
    const ensure = (test,msg) => {if (!test) throw Error(msg+' / '+el('.registryStatus').textContent)}
    if(!reloaded)window.reviewPlugin('last-light')
    else el('#library [data-go=market]').click()
    for(let i=0;el('.community .reload').disabled && i<160;i++) await new Promise(r=>setTimeout(r,100))
    const listing = () => Array.from(document.querySelectorAll('.community article')).find(c=>c.querySelector('h3').textContent==='Last Light')
    if(!reloaded){
      ensure(el('.registryStatus').textContent.includes('From GitHub'),'Unavailable')
      ensure(listing() && document.querySelectorAll('.community article').length===1,'Wrong listing')
      ensure(el('.mine').textContent.endsWith('0'),'Unexpected automatic install')
      listing().querySelector('button').click()
      ensure(el('.mine').textContent.endsWith('1'),'Install failed')
      return 'Fetched and installed'
    }
    const shortcut='#library [data-go="installed/last-light"]'
    ensure(el(shortcut),'Missing installed shortcut')
    el(shortcut).click()
    ensure(el('.mine').getAttribute('aria-pressed')==='true','Expected installed listing')
    ensure(listing(),'Missing after reload')
    listing().querySelector('button').click()
    ensure(!el('#paint').hidden && el('#counter').textContent==='1 / 16','Editor mismatch')
    el('#library [data-go=market]').click()
    listing().querySelector('button:last-child').click()
    ensure(!listing()&&!el(shortcut),'Remove failed')
    el('.browse').click()
    ensure(!el('.community input').value,'Search filter leaked into Discover')
    return 'Restored, opened and removed a 16-frame plugin'
    """
    webView.callAsyncJavaScript(script, arguments:["reloaded":reloaded], in:nil, in:.page) { result in
      switch result {
      case .success(let value):
        print(value ?? "No result")
        if self.reloaded {exit(0)}
        self.reloaded = true
        self.view.reload()
      case .failure(let error):
        print(error)
        exit(1)
      }
    }
  }
}
MainActor.assumeIsolated {
  let app = NSApplication.shared
  let probe = MarketProbe()
  let url = URL(fileURLWithPath: CommandLine.arguments[1])
  probe.view.loadFileURL(url,allowingReadAccessTo:url)
  DispatchQueue.main.asyncAfter(deadline:.now()+50){print("Marketplace probe timeout");exit(1)}
  withExtendedLifetime(probe){app.run()}
}
