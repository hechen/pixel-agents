// Run "swift script/check-render.swift dist/Studio.html" after npm run build.
// This isolated WebKit probe never contacts the clock. It checks the real
// renderer, including a current request to the public Seattle weather feed.
import AppKit
import WebKit

@MainActor final class Probe: NSObject, WKNavigationDelegate {
  let view: WKWebView = {
    let config = WKWebViewConfiguration()
    config.websiteDataStore = .nonPersistent()
    return WKWebView(frame:NSRect(x:0,y:0,width:800,height:880),configuration:config)
  }()
  func run(_ url:URL){
    view.navigationDelegate=self
    view.loadFileURL(url,allowingReadAccessTo:url)
  }
  func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!) {
    let js = """
    const el=id=>document.getElementById(id)
    const check=(ok,reason)=>{ if(!ok)throw new Error(reason) }
    const key=(target,key,metaKey=false)=>target.dispatchEvent(new KeyboardEvent('keydown',{key,metaKey,bubbles:true}))
    const search=text=>{
      key(document,'k',true)
      check(el('chooser').open,'Missing quick switcher')
      el('find').value=text
      el('find').dispatchEvent(new Event('input'))
    }
    document.querySelector('#library [data-go=message]').click()
    el('first').value='DRAFT'
    search('day')
    key(el('find'),'Enter')
    check(!el('chooser').open && el('heading').textContent==='Local feed','Wrong destination')
    el('try').click()
    check(el('previewKind').textContent==='Demo preview','Day Progress unavailable')
    search('no results here')
    check(!el('noMatches').hidden,'Missing empty state')
    key(el('find'),'Escape')
    check(!el('chooser').open && el('heading').textContent==='Local feed','Cancel changed selection')
    search('messages')
    key(el('find'),'Enter')
    check(el('first').value==='DRAFT','Draft changed during navigation')
    document.querySelector('#library [data-go=agents]').click()
    el('officeMode').click()
    el('showSessions').click()
    el('stageLibrary').open=true
    const render=(activity,slot=1)=>window.renderOffice('work','idle',{
      id:'a'.repeat(24),state:'work',agent:'codex',slot,activity
    },0,1)
    const thinking=render('thinking'),tools=render('tools'),other=render('thinking',2)
    const draft=localStorage.getItem('draft')
    el('editStage').click()
    check(el('stageEditor').open,'No stage editor')
    el('motion-del').click()
    el('motionCancel').click()
    check(render('thinking')===thinking,'Cancel changed the session')
    el('editStage').click()
    el('motion-del').click()
    el('motionSave').click()
    check(render('thinking')!==thinking && render('tools')===tools &&
      render('thinking',2)===other,'Wrong stage or character changed')
    el('editStage').click()
    el('motionReset').click()
    el('motionSave').click()
    check(render('thinking')===thinking && localStorage.getItem('draft')===draft,'Stage reset failed')
    const frames = []
    for(const settings of [{kind:'world',id:'SEA',other:'SHA',view:'pair'},
      {kind:'weather',id:'SEA',unit:'F',view:'temp'},
      {kind:'plugin',plugin:'focus'},{kind:'day'}]){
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
