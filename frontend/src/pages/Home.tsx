import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import EventCard from '../components/EventCard';
import SearchFilters, { EMPTY_FILTERS, toEventFilters } from '../components/SearchFilters';
import type { FilterForm } from '../components/SearchFilters';
import BookingModal from '../components/BookingModal';
import { useAuth } from '../context/AuthContext';
import { eventsApi, getErrorMessage } from '../lib/api';
import { CATEGORY_META, CATEGORY_ORDER } from '../lib/format';
import type { Category, EventItem } from '../types';

function Hero({ children }: { children: ReactNode }) {
  return (
    <section className="relative overflow-hidden bg-ink text-white">
      <div
        className="absolute inset-0 bg-[radial-gradient(circle_at_85%_0%,rgba(224,105,60,0.45),transparent_55%)]"
        aria-hidden
      />
      <div className="container-page relative py-14 sm:py-20">
        <h1 className="max-w-2xl text-3xl font-extrabold leading-tight sm:text-5xl">
          Discover live art, music &amp; theatre across India
        </h1>
        <p className="mt-3 max-w-xl text-slate-300">
          Book verified tickets to concerts, plays, conferences, matches and exhibitions.
        </p>
        <div className="mt-8 max-w-3xl">{children}</div>
      </div>
    </section>
  );
}

// What visitors see before logging in: no event data, every click leads to login
function Landing() {
  const navigate = useNavigate();
  const goToLogin = () => navigate('/login', { state: { from: '/' } });

  return (
    <>
      <Hero>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            goToLogin();
          }}
          className="card flex flex-col gap-3 p-3 text-ink sm:flex-row sm:p-4"
        >
          <input className="input flex-1" placeholder="What are you looking for?" aria-label="Search events" />
          <button type="submit" className="btn btn-primary sm:w-40">
            Search events
          </button>
        </form>
      </Hero>

      <div className="container-page py-10">
        <h2 className="text-xl font-bold">Explore by category</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {CATEGORY_ORDER.map((category) => {
            const meta = CATEGORY_META[category];
            return (
              <button
                key={category}
                onClick={goToLogin}
                className={`flex h-28 flex-col items-center justify-center gap-1 rounded-xl bg-gradient-to-br ${meta.gradient} text-white shadow-sm transition-transform hover:-translate-y-0.5`}
              >
                <span className="text-3xl" aria-hidden>{meta.icon}</span>
                <span className="text-sm font-semibold">{meta.label}</span>
              </button>
            );
          })}
        </div>

        <div className="card mt-10 flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold">Sign in to see what's on</h2>
            <p className="mt-1 text-sm text-slate-600">
              Create a free account to browse upcoming events, book tickets and manage your bookings.
            </p>
          </div>
          <div className="flex gap-2">
            <Link to="/login" className="btn btn-outline">Sign in</Link>
            <Link to="/register" className="btn btn-primary">Create account</Link>
          </div>
        </div>
      </div>
    </>
  );
}

function CategoryChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
        active
          ? 'border-brand-600 bg-brand-600 text-white'
          : 'border-line bg-white text-slate-700 hover:border-brand-500 hover:text-brand-600'
      }`}
    >
      {children}
    </button>
  );
}

// What logged-in users see: real events from the API
// What logged-in users see: real events from the API
function Discovery() {
  const [draft, setDraft] = useState<FilterForm>(EMPTY_FILTERS); // what the form shows
  const [applied, setApplied] = useState<FilterForm>(EMPTY_FILTERS); // what was last searched
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [bookingId, setBookingId] = useState<string | null>(null); // event open in the popup

  // Search whenever the applied filters change; "ignore" drops answers from outdated requests
  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError('');
    eventsApi
      .search(toEventFilters(applied))
      .then((data) => {
        if (!ignore) setEvents(data);
      })
      .catch((err) => {
        if (!ignore) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [applied, reloadKey]);

  // Quiet reload after a booking: updates seat counts without showing the loading skeleton
  const refresh = useCallback(() => {
    eventsApi
      .search(toEventFilters(applied))
      .then(setEvents)
      .catch(() => undefined);
  }, [applied]);

  // The popup reads its event from the list, so it always shows the latest seat count
  const bookingEvent = events.find((event) => event.id === bookingId);

  function chooseCategory(category: Category | '') {
    const next = { ...draft, category };
    setDraft(next);
    setApplied(next);
  }

  function clearFilters() {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
  }

  const hasFilters = Object.keys(toEventFilters(applied)).length > 0;

  return (
    <>
      <Hero>
        <SearchFilters value={draft} onChange={setDraft} onSubmit={() => setApplied(draft)} onClear={clearFilters} />
      </Hero>

      <div className="container-page py-8">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          <CategoryChip active={applied.category === ''} onClick={() => chooseCategory('')}>
            All events
          </CategoryChip>
          {CATEGORY_ORDER.map((category) => (
            <CategoryChip key={category} active={applied.category === category} onClick={() => chooseCategory(category)}>
              {CATEGORY_META[category].icon} {CATEGORY_META[category].label}
            </CategoryChip>
          ))}
        </div>

        <div className="mb-4 mt-8 flex items-baseline justify-between">
          <h2 className="text-xl font-bold">Upcoming events</h2>
          {!loading && !error && (
            <p className="text-sm text-slate-500">
              {events.length} {events.length === 1 ? 'event' : 'events'}
            </p>
          )}
        </div>

        {error ? (
          <div role="alert" className="card flex flex-col items-start gap-3 border-red-200 bg-red-50 p-5 text-red-700">
            <p>{error}</p>
            <button className="btn btn-outline" onClick={() => setReloadKey((key) => key + 1)}>
              Try again
            </button>
          </div>
        ) : loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="card h-72 animate-pulse bg-slate-100" />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="card px-6 py-14 text-center">
            <p className="text-lg font-semibold">No events match your search</p>
            <p className="mt-1 text-sm text-slate-500">Try a different name, category or date range.</p>
            {hasFilters && (
              <button onClick={clearFilters} className="btn btn-primary mt-5">
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} onBook={(chosen) => setBookingId(chosen.id)} />
            ))}
          </div>
        )}
      </div>

      {bookingEvent && (
        <BookingModal event={bookingEvent} onClose={() => setBookingId(null)} onChanged={refresh} />
      )}
    </>
  );
}

export default function Home() {
  const { user, loading } = useAuth();
  // Wait for a saved login to be restored so logged-in users never see the landing page flash
  if (loading) return <div className="py-24 text-center text-slate-500">Loading…</div>;
  return user ? <Discovery /> : <Landing />;
}