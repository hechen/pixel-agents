// Run "swift script/check-render.swift dist/Studio.html" after npm run build.
// This isolated WebKit probe never contacts the clock. It checks the real
// renderer, including a current request to the public Seattle weather feed.
import AppKit
import WebKit

@MainActor final class Probe: NSObject, WKNavigationDelegate {
  let view = WKWebView(frame:NSRect(x:0,y:0,width:800,height:880))
  func run(_ url:URL){
    view.navigationDelegate=self
    view.loadFileURL(url,allowingReadAccessTo:url)
  }
  func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!) {
    let js = """
    const frames = []
    for(const settings of [{kind:'world',id:'SEA',other:'SHA',view:'pair'},
      {kind:'weather',id:'SEA',unit:'F',view:'temp'},
      {kind:'plugin',plugin:'focus'}]){
      const encoded = await window.renderLive(JSON.stringify(settings))
      if(!encoded.startsWith('R0lG') || encoded.length>59970) throw new Error('Bad GIF')
      frames.push(encoded.length)
    }
    window.openFace('focus')
    if(document.querySelector('#plugins').hidden) throw new Error('Missing timer')
    window.openFace('weather')
    await new Promise(resolve=>setTimeout(resolve,50))
    return document.getElementById('weatherStatus').textContent+' · '+frames.join(', ')
    """
    webView.callAsyncJavaScript(js,arguments:[:],in:nil,in:.page){ result in
      switch result {
      case .success(let output):
        print(output ?? "No result")
        exit((output as? String)?.contains("°F")==true ? 0:1)
      case .failure(let error): print(error);exit(1)
      }
    }
  }
}
MainActor.assumeIsolated {
 let app = NSApplication.shared
 let probe=Probe()
 probe.run(URL(fileURLWithPath:CommandLine.arguments[1]))
 DispatchQueue.main.asyncAfter(deadline:.now()+90){print("Renderer timeout");exit(1)}
 withExtendedLifetime(probe){app.run()}
}
