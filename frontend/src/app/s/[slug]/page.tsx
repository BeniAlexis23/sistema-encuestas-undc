'use client';
import { Suspense, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { SurveyForm } from '@/components/survey-form';
import { Loading, ErrorBox } from '@/components/common';
import { Brand } from '@/components/brand';
import { api } from '@/lib/api';
import type { Survey } from '@/lib/types';
function PublicSurvey() {
  const { slug } = useParams<{ slug: string }>();
  const search = useSearchParams();
  const invitation = search.get('invitacion') || undefined;
  const [survey, setSurvey] = useState<Survey | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api<{ survey: Survey }>(
      `/public/${encodeURIComponent(slug)}${invitation ? `?invitacion=${encodeURIComponent(invitation)}` : ''}`,
    )
      .then((d) => setSurvey(d.survey))
      .catch((e) => setError(e.message));
  }, [slug, invitation]);
  if (error)
    return (
      <main className="mx-auto max-w-xl px-6 py-16">
        <Brand />
        <h1 className="mt-12 mb-5 text-2xl font-semibold">Encuesta no disponible</h1>
        <ErrorBox message={error} />
        <p className="mt-5 text-sm leading-6 text-muted-foreground">
          Si necesitas ayuda, comunícate con la oficina que te compartió el enlace.
        </p>
      </main>
    );
  if (!survey) return <Loading label="Preparando tu encuesta…" />;
  return <SurveyForm survey={survey} invitation={invitation} />;
}
export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <PublicSurvey />
    </Suspense>
  );
}
