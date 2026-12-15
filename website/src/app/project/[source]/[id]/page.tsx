import { Manual } from "../../../../components/Manual";
import { ProjectActions } from "../../../../components/ProjectActions";
import { project } from "../../../../data/catalog";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import "../../../../components/catalog.css";
export default async function Page({
  params,
}: {
  params: Promise<{ source: string; id: string }>;
}) {
  const { source, id } = await params;
  const p = await project(source, id).catch(() => undefined);
  if (p === undefined)
    return (
      <Manual
        active="/modpacks"
        title="Источник недоступен"
        lead="Повторите запрос позже или выберите другой каталог."
      >
        <Link href="/mods">Моды</Link>
      </Manual>
    );
  if (!p) notFound();
  const kind = p.pack ? "modpack" : "mod";
  return (
    <Manual
      active={p.pack ? "/modpacks" : "/mods"}
      title={p.title}
      lead={p.summary}
    >
      <div className="related">
        {p.icon && (
          <Image src={p.icon} width={72} height={72} unoptimized alt="" />
        )}
        <small>
          {source} / {id}
        </small>
        <span>{p.author}</span>
        <span>{p.downloads.toLocaleString("ru")} скачиваний</span>
      </div>
      <ProjectActions
        link={"redpanda-lab://install/" + kind + "/" + source + "/" + id}
        url={p.url}
      />
      <aside>Для установки откройте страницу автора и скачайте нужную версию. Импортируйте архив в RedPanda или добавьте мод через каталог внутри лаунчера.</aside>
      <h2>Совместимость</h2>
      <p>{p.loaders.join(" · ") || "Загрузчик указан на странице автора"} </p>
      <p>
        Minecraft — {p.versions.slice(0, 16).join(", ") || "см. файлы проекта"}
      </p>
      <div className="related">
        <Link href={p.pack ? "/wiki/import" : "/wiki/mods"}>
          Как установить вручную →
        </Link>
        <Link href="/wiki/export">Как поделиться сборкой →</Link>
      </div>
      {p.images.length > 0 && (
        <>
          <h2>Снимки проекта</h2>
          <div className="projectImages">
            {p.images.slice(0, 8).map((src, i) => (
              <a key={src} href={src} target="_blank" rel="noreferrer">
                <Image
                  src={src}
                  width={650}
                  height={400}
                  alt={p.title + " — " + (i + 1)}
                  unoptimized
                />
              </a>
            ))}
          </div>
        </>
      )}
    </Manual>
  );
}
