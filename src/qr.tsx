import encodeQR from 'qr'

export function qrSvg(text: string): string {
  return encodeQR(text, 'svg', { ecc: 'medium', border: 2 })
}

export function QrMark({ value, label }: { value: string; label?: string }) {
  const svg = qrSvg(value)
  return (
    <div className="qr-frame" role="img" aria-label={label ?? value} dangerouslySetInnerHTML={{ __html: svg }} />
  )
}
