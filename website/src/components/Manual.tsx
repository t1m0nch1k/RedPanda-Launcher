import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import Link from "next/link";
import "./manual.css";
export function Manual({
  title,
  lead,
  active,
  children,
}: {
  title: string;
  lead: string;
  active: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <Navbar />
      <main className="manual">
        <nav aria-label="Разделы">
          {(["/mods", "/modpacks", "/share"].includes(active)
            ? [
                ["/modpacks", "Модпаки"],
                ["/mods", "Моды"],
                ["/share", "Обмен"],
                ["/wiki/import", "Помощь"],
              ]
            : [
                ["/wiki", "Wiki"],
                ["/migration", "Переход"],
                ["/security", "Безопасность"],
                ["/faq", "FAQ"],
              ]
          ).map(([href, name]) => (
            <Link
              key={href}
              href={href}
              aria-current={href === active ? "page" : undefined}
            >
              {name}
            </Link>
          ))}
        </nav>
        <header>
          <small>
            RedPanda / Windows / v{process.env.NEXT_PUBLIC_APP_VERSION}
          </small>
          <h1>{title}</h1>
          <p>{lead}</p>
        </header>
        {children}
      </main>
      <Footer />
    </>
  );
}
export function Steps({ items }: { items: string[] }) {
  return (
    <ol>
      {items.map((s, i) => (
        <li key={s}>
          <b>{String(i + 1).padStart(2, "0")}</b>
          <span>{s}</span>
        </li>
      ))}
    </ol>
  );
}
