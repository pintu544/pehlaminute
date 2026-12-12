"use client";

import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Icon } from "./icons";

const routes = [
  { href: "/", name: "राइड", english: "Ride", icon: "road" },
  { href: "/dashboard", name: "रिस्पॉन्डर", english: "Responder", icon: "dashboard" },
  { href: "/bystander", name: "प्राथमिक मदद", english: "Bystander", icon: "qr" },
  { href: "/evidence", name: "साक्ष्य", english: "Evidence", icon: "book" },
];

export function Bi({ hi, en }: { hi: string; en: string }) {
  return <><span lang="hi">{hi}</span><span className="english" lang="en">{en}</span></>;
}

export function Chrome({ children }: { children: ReactNode }) {
  const path = usePathname();
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return <>
    <a className="skip-link" href="#main">मुख्य भाग / Skip to content</a>
    <header className="topbar">
      <div className="shell header-inner">
        <a href="/" className="brand" aria-label="PehlaMinute home">
          <span className="brand-mark"><Icon name="mark" size={25} /></span>
          <span>Pehla<span className="accent">Minute</span><small lang="hi">पहला मिनट</small></span>
        </a>
        <nav aria-label="मुख्य नेविगेशन / Main navigation">
          {routes.map((item) => <a key={item.href} href={item.href} aria-current={path === item.href ? "page" : undefined}>
            <Icon name={item.icon} size={17}/><span><Bi hi={item.name} en={item.english}/></span>
          </a>)}
        </nav>
      </div>
    </header>
    <main className="shell" id="main" tabIndex={-1}>{children}</main>
    <footer className="shell footer"><span>PehlaMinute · IIT Madras Road Safety Hackathon · Theme 03</span><a href="/evidence">सीमाएँ / Prototype limits <Icon name="external" size={14}/></a></footer>
  </>;
}
