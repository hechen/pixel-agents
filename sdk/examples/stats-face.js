// One 52 × 16 frame, indexed with the SDK's 16-color palette.
const metrics = [
  ['stars', 7,  [8, 28, 127, 62, 28, 54, 34]],
  ['forks', 8,  [99, 99, 34, 62, 8, 28, 28]],
  ['prs', 12,   [100, 110, 37, 33, 33, 99, 99]],
  ['issues', 14,[28, 34, 65, 73, 65, 34, 28]]
]
const font = {
  '0':'7555557','1':'2622227','2':'7117447','3':'7117117','4':'5557111',
  '5':'7447117','6':'3447557','7':'7111222','8':'7557557','9':'7557116',
  '.':'0000002',K:'5556555',M:'5775555',B:'6556556'
}
const wide = [
  [14,17,17,17,17,17,14], [4,12,4,4,4,4,14], [14,17,1,2,4,8,31],
  [30,1,1,14,1,1,30], [2,6,10,18,31,2,2], [31,16,16,30,1,1,30],
  [14,16,16,30,17,17,14], [31,1,2,4,8,8,8], [14,17,17,14,17,17,14], [14,17,17,15,1,1,14]
]
export function compact(n) {
  if (!Number.isSafeInteger(n) || n < 0) throw Error('Expected a nonnegative count.')
  if (n < 10000) return String(n)
  for (const [scale, suffix] of [[1000,'K'],[1000000,'M'],[1000000000,'B']]) {
    const value = n / scale
    if (value >= 999.5) continue
    return String(Number(value.toFixed(value < 10 ? 1 : 0))) + suffix
  }
  return '999B'
}
export function statsFrame(data) {
  const frame = new Uint8Array(52 * 16)
  metrics.forEach(([key, color, icon], i) => {
    const x = 1 + (i % 2) * 26, y = i < 2 ? 0 : 9
    icon.forEach((bits,row) => {
      for (let col = 0; col < 7; col++) if (bits & (64 >> col)) frame[(y+row)*52+x+col] = color
    })
    const digits = compact(data[key])
    const width = data[key] < 100 ? 5 : 3
    const step = width===5 ? 7 : 4
    const offset = x + 9 + Math.floor((15 - (step*(digits.length-1)+width))/2)
    for (const [k,ch] of [...digits].entries()) {
      for (let v = 0; v < 7; v++) {
        const row = width===5 ? wide[Number(ch)][v] : font[ch][v]
        for (let u = 0; u < width; u++) if (row & (1 << (width-u-1))) {
          frame[(y+v)*52 + offset + k*step + u] = 1
        }
      }
    }
  })
  return frame
}
export function statsScene(data) {
  return {type:'frames', delay:1000, frames:[Array.from(statsFrame(data), n=>n.toString(16)).join('')]}
}
