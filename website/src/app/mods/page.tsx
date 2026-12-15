import Catalog from "../../components/Catalog";
import type { Params } from "../../data/catalog";
export const metadata = {
  title: "Моды Minecraft | RedPanda",
  alternates: { canonical: "/mods" },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  return <Catalog pack={false} params={await searchParams} />;
}
