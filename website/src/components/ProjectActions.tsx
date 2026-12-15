"use client";
import {useState} from "react";
export function ProjectActions({url}:{link:string,url:string}){
 const [msg,set]=useState("");
 return <><div className="related"><a className="launchLab" href={url}>Открыть страницу автора ↗</a>
 <button onClick={async()=>{try{await navigator.clipboard.writeText(location.href);set("Ссылка скопирована.")}catch{set("Скопируйте адрес из строки браузера.")}}}>Поделиться</button></div><p role="status">{msg}</p></>
}
