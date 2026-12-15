export type Params = Record<string, string | string[] | undefined>;
export type Source = "modrinth" | "curseforge";
export type Item = {
  source: Source;
  id: string;
  title: string;
  summary: string;
  icon: string;
  downloads: number;
  author: string;
};
export type Project = Item & {
  pack: boolean;
  url: string;
  images: string[];
  versions: string[];
  loaders: string[];
};
export const loaders = ["Fabric", "Forge", "NeoForge", "Quilt"];
const types = [4, 1, 6, 5];
const safe = (s?: string) =>
  /^https:\/\/(cdn\.modrinth\.com|(?:media|mediafilez|edge)\.forgecdn\.net)\//i.test(
    s || "",
  )
    ? s!
    : "";
async function request(
  source: Source,
  path: string,
  params: Record<string, string> = {},
) {
  const cf = source === "curseforge";
  const headers: Record<string, string> = {
    "User-Agent": "t1m0nch1k/RedPandaSiteLab/0.3.8",
  };
  if (cf) {
    const key = process.env.CURSEFORGE_API_KEY;
    if (!key) throw Error("CurseForge API key not configured");
    headers["x-api-key"] = key;
  }
  const url = new URL(
    (cf ? "https://api.curseforge.com/v1/" : "https://api.modrinth.com/v2/") +
      path,
  );
  url.search = new URLSearchParams(params).toString();
  const res = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(12000),
    redirect: "error",
    next: { revalidate: 600 },
  });
  if (!res.ok) throw Error(String(res.status));
  return res.json();
}
type MR = {
  project_id: string;
  id: string;
  slug: string;
  title: string;
  description: string;
  author: string;
  downloads: number;
  icon_url: string;
  gallery: { url: string }[];
  loaders: string[];
  game_versions: string[];
  project_type: string;
};
type CF = {
  id: number;
  slug: string;
  name: string;
  summary: string;
  authors: { name: string }[];
  downloadCount: number;
  logo?: { thumbnailUrl: string };
  screenshots: { url: string }[];
  latestFilesIndexes: { gameVersion: string; modLoader?: number }[];
  gameId: number;
  classId: number;
};
function mr(m: MR): Item {
  return {
    source: "modrinth",
    id: m.project_id || m.id,
    title: m.title,
    summary: m.description,
    icon: safe(m.icon_url),
    downloads: m.downloads,
    author: m.author || "",
  };
}
function cf(m: CF): Item {
  return {
    source: "curseforge",
    id: String(m.id),
    title: m.name,
    summary: m.summary,
    icon: safe(m.logo?.thumbnailUrl),
    downloads: m.downloadCount,
    author: m.authors[0]?.name || "",
  };
}
export async function search(
  pack: boolean,
  source: Source,
  q: string,
  game: string,
  loader: string,
  page: number,
) {
  const offset = page * 12;
  if (source === "modrinth") {
    const facets = [
      ["project_type:" + (pack ? "modpack" : "mod")],
      ["client_side:required", "client_side:optional", "client_side:unknown"],
    ];
    if (game) facets.push(["versions:" + game]);
    if (loader) facets.push(["categories:" + loader.toLowerCase()]);
    const r = await request(source, "search", {
      query: q,
      facets: JSON.stringify(facets),
      index: q ? "relevance" : "downloads",
      limit: "12",
      offset: String(offset),
    });
    return { items: r.hits.map(mr) as Item[], total: Number(r.total_hits) };
  }
  const r = await request(source, "mods/search", {
    gameId: "432",
    classId: pack ? "4471" : "6",
    searchFilter: q,
    sortField: q ? "1" : "6",
    sortOrder: "desc",
    index: String(offset),
    pageSize: "12",
    ...(game && { gameVersion: game }),
    ...(loader && { modLoaderType: String(types[loaders.indexOf(loader)]) }),
  });
  return {
    items: r.data.map(cf) as Item[],
    total: Number(r.pagination.totalCount),
  };
}
export async function project(
  source: string,
  id: string,
): Promise<Project | null> {
  if (source === "modrinth" && /^[a-zA-Z0-9]{8}$/.test(id)) {
    const m: MR = await request(source, "project/" + id);
    if (!["modpack", "mod"].includes(m.project_type) || m.id !== id)
      return null;
    return {
      ...mr(m),
      pack: m.project_type === "modpack",
      url: "https://modrinth.com/" + m.project_type + "/" + m.slug,
      images: m.gallery.map((x) => safe(x.url)).filter(Boolean),
      versions: m.game_versions.slice().reverse(),
      loaders: m.loaders,
    };
  }
  if (source === "curseforge" && /^\d{1,10}$/.test(id)) {
    const m: CF = (await request(source, "mods/" + id)).data;
    if (
      m.gameId !== 432 ||
      ![4471, 6].includes(m.classId) ||
      String(m.id) !== id
    )
      return null;
    const pack = m.classId === 4471;
    return {
      ...cf(m),
      pack,
      url:
        "https://www.curseforge.com/minecraft/" +
        (pack ? "modpacks" : "mc-mods") +
        "/" +
        m.slug,
      images: m.screenshots.map((x) => safe(x.url)).filter(Boolean),
      versions: [...new Set(m.latestFilesIndexes.map((x) => x.gameVersion))],
      loaders: loaders.filter((_, i) =>
        m.latestFilesIndexes.some((x) => x.modLoader === types[i]),
      ),
    };
  }
  return null;
}
