"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Bi } from "./chrome";
import { Icon } from "./icons";

export function GuideCard() {
  const [url, setUrl] = useState("");
  const [path, setPath] = useState<{ data: string; size: number }>();
  const [status, setStatus] = useState("");
  const link = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const direct = new URL("/bystander", window.location.origin).href;
    setUrl(direct);
    try {
      const { modules } = QRCode.create(direct, { errorCorrectionLevel: "M" });
      const data: string[] = [];
      for (let y = 0; y < modules.size; y++) {
        for (let x = 0; x < modules.size; x++) {
          if (modules.get(y, x)) data.push(`M${x + 4} ${y + 4}h1v1h-1z`);
        }
      }
      setPath({ data: data.join(""), size: modules.size + 8 });
    } catch { /* The copyable link remains available. */ }
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setStatus("लिंक कॉपी हो गया / Guide link copied.");
    } catch {
      link.current?.focus();
      link.current?.select();
      setStatus("लिंक चुना गया / Use your device’s Copy action.");
    }
  }

  return <section className="panel guide-card" aria-labelledby="qr-title">
    {path && <svg className="qr-code" role="img" aria-label="QR code for the bystander first-aid guide" viewBox={`0 0 ${path.size} ${path.size}`} shapeRendering="crispEdges">
      <rect width={path.size} height={path.size} fill="white"/><path fill="#121212" d={path.data}/>
    </svg>}
    <div><h2 id="qr-title"><Bi hi="मदद गाइड का QR" en="Share the first-aid guide"/></h2>
      <p className="muted">Scan to open this guide. To scan with another phone, first open this page at an address reachable from that phone.</p>
      <div className="button-row"><input aria-label="Bystander guide URL" value={url} readOnly ref={link}/>
        <button type="button" disabled={!url} onClick={copy} className="button secondary"><Icon name="copy" size={17}/> कॉपी / Copy guide link</button></div>
      <p role="status" className="inline-status">{status}</p>
    </div>
  </section>;
}
