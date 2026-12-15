import { notFound } from "next/navigation";
import Link from "next/link";
import { Manual, Steps } from "../../../components/Manual";
import { guides } from "../../../data/guides";
type Props = { params: Promise<{ slug: string }> };
export function generateStaticParams() {
  return guides.map(({ slug }) => ({ slug }));
}
async function find({ params }: Props) {
  const { slug } = await params;
  return guides.find((g) => g.slug === slug) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const g = await find(props);
  return {
    title: g.title + " — Wiki RedPanda",
    description: g.lead,
    alternates: { canonical: "/wiki/" + g.slug },
  };
}
export default async function Article(props: Props) {
  const g = await find(props),
    next = guides.find((a) => a.slug === g.next)!;
  return (
    <Manual title={g.title} lead={g.lead} active="/wiki">
      <Steps items={g.steps} />
      <div className="related">
        <Link href="/wiki">← Все инструкции</Link>
        <Link href={"/wiki/" + next.slug}>{next.title} →</Link>
      </div>
      <div className="related">
        <Link href="/migration">Переход из другого лаунчера</Link>
        <Link href="/security">Проверить установщик</Link>
        <Link href="/status">Статус сервисов</Link>
        <Link href="/contacts">Поддержка</Link>
      </div>
    </Manual>
  );
}
