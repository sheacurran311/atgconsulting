import {useRef,type ReactNode} from "react";
export default function PrintableAgreement({title,children}:{title:string;children:ReactNode}){
  const content=useRef<HTMLDivElement>(null);
  function print(){
    if(!content.current)return;
    const page=window.open("","_blank");
    if(!page)return;
    page.opener=null;
    page.document.title=title;
    const style=page.document.createElement("style");
    style.textContent="body{font:12pt/1.5 sans-serif;max-width:48rem;margin:2rem auto;color:#111}dt,h3,h4{font-weight:bold}dd{margin:0 0 0.6rem}p,dd{white-space:pre-line}h3,h4,dt{break-after:avoid}";
    page.document.head.appendChild(style);
    page.document.body.appendChild(page.document.importNode(content.current,true));
    page.print();
  }
  return <><div ref={content}>{children}</div><button type="button" className="btn-ghost" onClick={print}>Print or save {title} as PDF</button></>;
}
