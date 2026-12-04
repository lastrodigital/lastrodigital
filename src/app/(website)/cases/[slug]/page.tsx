import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CaseStudy } from "@/components/sections/case/CaseStudy";
import { caseStudies, getCaseStudy } from "@/components/sections/case/case.data";

type Params = PageProps<"/cases/[slug]">["params"];

/** cases cadastrados (dados locais até o CMS); outros slugs respondem 404 (notFound) */
export function generateStaticParams() {
  return caseStudies.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/cases/[slug]">): Promise<Metadata> {
  const study = getCaseStudy((await params).slug);
  if (!study) return {};
  return {
    title: study.title,
    description: study.description,
    alternates: { canonical: `/cases/${study.slug}` },
  };
}

/*
 * `params` fica dentro de <Suspense> (Cache Components / navegação instantânea): mesmo com
 * generateStaticParams, a página continua pré-renderizada no build.
 */
export default function CasePage({ params }: PageProps<"/cases/[slug]">) {
  return (
    <Suspense fallback={null}>
      <CaseContent params={params} />
    </Suspense>
  );
}

async function CaseContent({ params }: { params: Params }) {
  const study = getCaseStudy((await params).slug);
  if (!study) notFound();
  return <CaseStudy study={study} />;
}
