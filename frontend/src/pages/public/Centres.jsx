import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, MapPin, Phone, Mail, UserRound, Search, ArrowRight } from 'lucide-react';
import { publicApi } from '../../services/endpoints.js';
import { useQuery } from '../../hooks/useQuery.js';
import { PageHero, Callout } from '../../components/public/index.jsx';
import { Spinner, EmptyState, ErrorState } from '../../components/ui/index.jsx';

export function Centres() {
  const fetcher = useCallback(() => publicApi.centres(), []);
  const { data: centres, loading, error, refetch } = useQuery(fetcher, []);
  const [search, setSearch] = useState('');
  const [district, setDistrict] = useState('All');

  const districts = useMemo(() => ['All', ...new Set((centres || []).map((c) => c.address?.district).filter(Boolean))], [centres]);
  const filtered = useMemo(() => {
    let list = centres || [];
    if (district !== 'All') list = list.filter((c) => c.address?.district === district);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((c) => [c.name, c.code, c.address?.city, c.address?.district, c.address?.pincode, c.contactPerson].some((v) => String(v || '').toLowerCase().includes(q)));
    }
    return list;
  }, [centres, district, search]);

  return (
    <>
      <PageHero
        eyebrow="Academics"
        title="Affiliated Study Centres"
        subtitle="Find an active WBBVET University study centre near you. Admissions, classes and practical training are delivered through these affiliated centres."
      />
      <section className="container-page py-12 sm:py-16">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {districts.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDistrict(d)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  district === d ? 'border-maroon-700 bg-maroon-700 text-white' : 'border-line bg-white text-ink-light hover:border-maroon-300 hover:text-maroon-800'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by centre, city or pincode…" className="input pl-9" aria-label="Search study centres" />
          </div>
        </div>

        {loading && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading study centres…" /></div>}
        {error && <div className="mt-8"><ErrorState message="Could not load study centres." onRetry={refetch} /></div>}
        {!loading && !error && filtered.length === 0 && (
          <div className="card mt-8">
            <EmptyState icon={Building2} title="No study centres found" description={centres?.length ? 'Try a different district or search term.' : 'The list of affiliated study centres is being updated.'} />
          </div>
        )}

        {filtered.length > 0 && (
          <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((centre) => (
              <article key={centre._id} className="card flex flex-col p-6">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-maroon-700 text-gold-300"><Building2 className="h-5 w-5" /></span>
                  <span className="badge bg-cream-200 font-mono text-ink-light">{centre.code}</span>
                </div>
                <h2 className="mt-4 font-display text-xl font-bold leading-snug text-ink">{centre.name}</h2>
                <div className="mt-3 flex-1 space-y-2.5 text-sm text-ink-light">
                  <p className="flex gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />
                    <span>
                      {[centre.address?.line1, centre.address?.line2, centre.address?.city, centre.address?.district, centre.address?.state, centre.address?.pincode].filter(Boolean).join(', ')}
                    </span>
                  </p>
                  {centre.contactPerson && <p className="flex items-center gap-2.5"><UserRound className="h-4 w-4 shrink-0 text-gold-600" />{centre.contactPerson}</p>}
                  {centre.phone && <p className="flex items-center gap-2.5"><Phone className="h-4 w-4 shrink-0 text-gold-600" /><a href={`tel:${centre.phone}`} className="hover:text-maroon-700">{centre.phone}</a></p>}
                  {centre.email && <p className="flex items-center gap-2.5"><Mail className="h-4 w-4 shrink-0 text-gold-600" /><a href={`mailto:${centre.email}`} className="break-all hover:text-maroon-700">{centre.email}</a></p>}
                </div>
                <Link to="/admissions" className="btn-outline mt-5 w-full">Admission Details <ArrowRight className="h-4 w-4" /></Link>
              </article>
            ))}
          </div>
        )}

        <div className="mt-10">
          <Callout title="Want to apply through a centre?">
            Carry your original documents and photocopies to the centre, complete the admission form and pay the prescribed fee. Once verified, the centre will issue your Enrollment Number. See the{' '}
            <Link to="/admissions" className="link-underline">Admission Information</Link> page for the full checklist.
          </Callout>
        </div>
      </section>
    </>
  );
}
