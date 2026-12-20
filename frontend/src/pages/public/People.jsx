import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Phone, Quote, UserRound, ArrowRight } from 'lucide-react';
import { publicApi } from '../../services/endpoints.js';
import { useQuery } from '../../hooks/useQuery.js';
import { PageHero, Callout } from '../../components/public/index.jsx';
import { Spinner, EmptyState, ErrorState } from '../../components/ui/index.jsx';
import { initials } from '../../utils/format.js';

function PersonCard({ person, featured }) {
  if (featured) {
    return (
      <article id={person.type === 'vice_chancellor' ? 'vice-chancellor' : person.type} className="card scroll-mt-24 overflow-hidden">
        <div className="grid md:grid-cols-[260px_minmax(0,1fr)]">
          <div className="flex items-center justify-center bg-gradient-to-br from-maroon-800 to-maroon-950 p-8">
            {person.photo ? (
              <img src={person.photo} alt={person.name} className="h-44 w-44 rounded-full border-4 border-gold-400/70 object-cover shadow-xl" />
            ) : (
              <span className="flex h-44 w-44 items-center justify-center rounded-full border-4 border-gold-400/70 bg-maroon-700 font-display text-5xl font-bold text-gold-200 shadow-xl">
                {initials(person.name)}
              </span>
            )}
          </div>
          <div className="p-6 sm:p-8">
            <p className="eyebrow">{person.type === 'chancellor' ? 'Chancellor' : 'Vice Chancellor'}</p>
            <h2 className="mt-1.5 font-display text-2xl font-bold text-ink sm:text-3xl">{person.name}</h2>
            <p className="mt-1 text-sm font-semibold text-maroon-700">{person.designation}</p>
            {person.qualification && <p className="mt-0.5 text-xs text-ink-muted">{person.qualification}</p>}
            {person.message && (
              <blockquote className="relative mt-5 rounded-xl bg-cream-100 p-5 pl-12 text-[15px] italic leading-relaxed text-ink-light">
                <Quote className="absolute left-4 top-5 h-5 w-5 text-gold-600" />
                {String(person.message).split(/\n{2,}/).map((p, i) => <p key={i} className={i ? 'mt-3' : undefined}>{p}</p>)}
              </blockquote>
            )}
            {person.bio && (
              <div className="mt-4 space-y-3 text-sm leading-relaxed text-ink-light">
                {String(person.bio).split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
              </div>
            )}
            {(person.email || person.phone) && (
              <div className="mt-5 flex flex-wrap gap-4 border-t border-line pt-4 text-xs font-medium text-ink-light">
                {person.email && <a href={`mailto:${person.email}`} className="flex items-center gap-1.5 hover:text-maroon-700"><Mail className="h-3.5 w-3.5 text-gold-600" />{person.email}</a>}
                {person.phone && <a href={`tel:${person.phone}`} className="flex items-center gap-1.5 hover:text-maroon-700"><Phone className="h-3.5 w-3.5 text-gold-600" />{person.phone}</a>}
              </div>
            )}
          </div>
        </div>
      </article>
    );
  }
  return (
    <article className="card flex gap-4 p-5">
      {person.photo ? (
        <img src={person.photo} alt={person.name} className="h-20 w-20 shrink-0 rounded-xl object-cover" />
      ) : (
        <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-maroon-50 font-display text-2xl font-bold text-maroon-700">
          {initials(person.name)}
        </span>
      )}
      <div className="min-w-0">
        <h3 className="font-display text-lg font-bold leading-snug text-ink">{person.name}</h3>
        <p className="mt-0.5 text-sm font-semibold text-maroon-700">{person.designation}</p>
        {person.qualification && <p className="mt-0.5 text-xs text-ink-muted">{person.qualification}</p>}
        {person.bio && <p className="mt-2 text-xs leading-relaxed text-ink-light">{person.bio}</p>}
        {(person.email || person.phone) && (
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-light">
            {person.email && <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3 text-gold-600" />{person.email}</span>}
            {person.phone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3 text-gold-600" />{person.phone}</span>}
          </p>
        )}
      </div>
    </article>
  );
}

export function Administration() {
  const fetcher = useCallback(() => publicApi.people({ type: 'administration' }), []);
  const { data: people, loading, error, refetch } = useQuery(fetcher, []);
  return (
    <>
      <PageHero
        eyebrow="About Us"
        title="Administration"
        subtitle="The officers and academic leaders who guide WBBVET University's academic, examination and administrative functions."
      />
      <section className="container-page py-12 sm:py-16">
        {loading && <div className="flex justify-center py-12"><Spinner label="Loading administration…" /></div>}
        {error && <ErrorState message="Could not load administration details." onRetry={refetch} />}
        {!loading && !error && (!people || people.length === 0) && (
          <EmptyState icon={UserRound} title="Administration details are being updated" description="Please check back soon or contact the University office for assistance." />
        )}
        {people?.length > 0 && (
          <div className="grid gap-5 md:grid-cols-2">
            {people.map((p) => <PersonCard key={p._id} person={p} />)}
          </div>
        )}
        <div className="mt-10">
          <Callout title="Need to reach a specific department?">
            Visit the <Link to="/contact" className="link-underline">Contact Us</Link> page for office hours, phone numbers and email addresses.
          </Callout>
        </div>
      </section>
    </>
  );
}

export function Chancellor() {
  const fetcher = useCallback(async () => {
    const [chancellors, vcs] = await Promise.all([
      publicApi.people({ type: 'chancellor' }),
      publicApi.people({ type: 'vice_chancellor' }),
    ]);
    return { chancellor: chancellors[0] || null, viceChancellor: vcs[0] || null };
  }, []);
  const { data, loading, error, refetch } = useQuery(fetcher, []);
  return (
    <>
      <PageHero
        eyebrow="About Us"
        title="Chancellor & Vice Chancellor"
        subtitle="Messages from the University's leadership on our shared commitment to vocational excellence and dignified employment."
      />
      <section className="container-page space-y-8 py-12 sm:py-16">
        {loading && <div className="flex justify-center py-12"><Spinner label="Loading leadership profiles…" /></div>}
        {error && <ErrorState message="Could not load leadership profiles." onRetry={refetch} />}
        {!loading && !error && !data?.chancellor && !data?.viceChancellor && (
          <EmptyState icon={UserRound} title="Leadership profiles are being updated" description="Messages from the Chancellor and Vice Chancellor will appear here shortly." />
        )}
        {data?.chancellor && <PersonCard person={data.chancellor} featured />}
        {data?.viceChancellor && <PersonCard person={data.viceChancellor} featured />}
        {!loading && !error && (data?.chancellor || data?.viceChancellor) && (
          <div className="flex flex-wrap gap-3">
            <Link to="/administration" className="btn-outline">View Administration <ArrowRight className="h-4 w-4" /></Link>
            <Link to="/academic-council" className="btn-outline">Academic Council</Link>
          </div>
        )}
      </section>
    </>
  );
}

export function AcademicCouncil() {
  const fetcher = useCallback(() => publicApi.people({ type: 'academic_council' }), []);
  const { data: people, loading, error, refetch } = useQuery(fetcher, []);
  return (
    <>
      <PageHero
        eyebrow="About Us"
        title="Academic Council"
        subtitle="The Academic Council advises on curriculum, assessment policy, academic standards and the introduction of new programmes."
      />
      <section className="container-page py-12 sm:py-16">
        {loading && <div className="flex justify-center py-12"><Spinner label="Loading Academic Council…" /></div>}
        {error && <ErrorState message="Could not load Academic Council members." onRetry={refetch} />}
        {!loading && !error && (!people || people.length === 0) && (
          <EmptyState icon={UserRound} title="Council members are being updated" description="The list of Academic Council members will appear here shortly." />
        )}
        {people?.length > 0 && (
          <div className="card overflow-hidden">
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th className="w-16">#</th>
                    <th>Member</th>
                    <th>Designation in Council</th>
                    <th>Qualification / Role</th>
                  </tr>
                </thead>
                <tbody>
                  {people.map((p, i) => (
                    <tr key={p._id}>
                      <td className="font-mono text-xs text-ink-muted">{String(i + 1).padStart(2, '0')}</td>
                      <td>
                        <div className="flex items-center gap-3">
                          {p.photo ? <img src={p.photo} alt="" className="h-9 w-9 rounded-full object-cover" /> : (
                            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-maroon-50 text-xs font-bold text-maroon-700">{initials(p.name)}</span>
                          )}
                          <span className="font-semibold text-ink">{p.name}</span>
                        </div>
                      </td>
                      <td className="text-ink-light">{p.designation}</td>
                      <td className="text-ink-light">{p.qualification || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        <div className="mt-10">
          <Callout title="About the Academic Council">
            The Council meets each semester to review results, approve examination schedules and recommend curriculum revisions to the Board of Management.
          </Callout>
        </div>
      </section>
    </>
  );
}
