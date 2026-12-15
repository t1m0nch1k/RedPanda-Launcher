import Catalog from "../../components/Catalog";
import type { Params } from "../../data/catalog";
export const metadata = {
  title: "Модпаки Minecraft | RedPanda",
  alternates: { canonical: "/modpacks" },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  return <Catalog pack={true} params={await searchParams} />;
}
