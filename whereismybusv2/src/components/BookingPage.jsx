import { useCallback, useEffect, useState } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { getApiUrl } from '../apiConfig';
import BusList from './BusList';
import SearchSection from './SearchSection';
import SeatLayout from './SeatLayout';
import PaymentPage from './PaymentPage';
import BookingConfirmed from './BookingConfirmed';

const BOOKING_DRAFT_KEY = 'where-is-my-bus.booking-draft.v1';

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function readBookingDraft() {
  let serialized;
  try {
    serialized = sessionStorage.getItem(BOOKING_DRAFT_KEY);
  } catch (error) {
    console.error('Unable to read the booking draft from session storage.', error);
    return null;
  }
  if (!serialized) return null;

  try {
    const draft = JSON.parse(serialized);
    if (!isRecord(draft)) throw new Error('Saved booking draft is not an object.');
    return draft;
  } catch (error) {
    console.error('Unable to restore the saved booking draft.', error);
    try {
      sessionStorage.removeItem(BOOKING_DRAFT_KEY);
    } catch (storageError) {
      console.error('Unable to clear the invalid booking draft.', storageError);
    }
    return null;
  }
}

// ── Main BookingPage ─────────────────────────────────────────────
export default function BookingPage({ user, onRequestLogin }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [draft] = useState(readBookingDraft);

  // Stages: search | results | seats | payment | confirmed
  const [results, setResults] = useState(() => Array.isArray(draft?.results) ? draft.results : []);
  const [searchInfo, setSearchInfo] = useState(() => isRecord(draft?.searchInfo) ? draft.searchInfo : {});
  const [selectedTrip, setSelectedTrip] = useState(() => isRecord(draft?.selectedTrip) ? draft.selectedTrip : null);
  const [confirmedData, setConfirmedData] = useState(() => isRecord(draft?.confirmedData) ? draft.confirmedData : null);
  const [confirmedSeats, setConfirmedSeats] = useState(() => Array.isArray(draft?.confirmedSeats) ? draft.confirmedSeats : []);
  const [confirmedPassengers, setConfirmedPassengers] = useState(() => Array.isArray(draft?.confirmedPassengers) ? draft.confirmedPassengers : []);
  const [paymentSeats, setPaymentSeats] = useState(() => Array.isArray(draft?.paymentSeats) ? draft.paymentSeats : []);
  const [paymentPassengers, setPaymentPassengers] = useState(() => Array.isArray(draft?.paymentPassengers) ? draft.paymentPassengers : []);
  const [seatStep, setSeatStep] = useState(() => draft?.seatStep === 'passenger' ? 'passenger' : 'seats');
  const [bookingError, setBookingError] = useState('');

  useEffect(() => {
    try {
      sessionStorage.setItem(BOOKING_DRAFT_KEY, JSON.stringify({
        results,
        searchInfo,
        selectedTrip,
        confirmedData,
        confirmedSeats,
        confirmedPassengers,
        paymentSeats,
        paymentPassengers,
        seatStep,
      }));
    } catch (error) {
      console.error('Unable to save the booking draft to session storage.', error);
    }
  }, [results, searchInfo, selectedTrip, confirmedData, confirmedSeats, confirmedPassengers, paymentSeats, paymentPassengers, seatStep]);

  // Determine protection based on path
  const currentPath = location.pathname.split('/').pop() || 'search';
  const isProtected = ['search', 'results', 'seats'].includes(currentPath);

  const handleSeatDraftChange = useCallback((seats, passengers, step) => {
    setPaymentSeats(seats);
    setPaymentPassengers(passengers);
    setSeatStep(step);
  }, []);

  if (!user && isProtected) {
    return (
      <div style={{ padding: '80px 20px', textAlign: 'center' }}>
        <div style={{ fontSize: 60, marginBottom: 20 }}>🔐</div>
        <div style={{ fontSize: 24, fontWeight: 800, color: '#1e293b', marginBottom: 12 }}>Authentication Required</div>
        <div style={{ color: '#64748b', marginBottom: 24 }}>You must be logged in to search and book tickets.</div>
        <button onClick={onRequestLogin} style={{ padding: '14px 28px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: 10, fontSize: 16, fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 16px rgba(37,99,235,0.2)' }}>
          Login / Register
        </button>
      </div>
    );
  }

  const handleResults = (data, info) => {
    setResults(data);
    setSearchInfo(info);
    setSelectedTrip(null);
    setPaymentSeats([]);
    setPaymentPassengers([]);
    setSeatStep('seats');
    setConfirmedData(null);
    setConfirmedSeats([]);
    setConfirmedPassengers([]);
    navigate('/book/results');
  };

  const handleSelect = (trip) => {
    setSelectedTrip(trip);
    setPaymentSeats([]);
    setPaymentPassengers([]);
    setSeatStep('seats');
    navigate('/book/seats');
  };

  // Called from SeatLayout after passenger validation
  const handleGoToPayment = (seats, passengers) => {
    setPaymentSeats(seats);
    setPaymentPassengers(passengers);
    setSeatStep('passenger');
    navigate('/book/payment');
  };

  // Called after payment succeeds — now actually book via API
  const handlePaymentSuccess = async () => {
    setBookingError('');
    const refs = [];
    try {
      for (const p of paymentPassengers) {
        const token = localStorage.getItem('bus_token');
        const res = await fetch(getApiUrl('/api/booking/book'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            tripId: selectedTrip.tripId,
            seatNo: p.seatNo,
            passengerName: p.name,
            passengerAge: p.age || null,
            passengerGender: p.gender,
            passengerPhone: p.phone,
            passengerEmail: p.email,
            fromStop: searchInfo.from,
            toStop: searchInfo.to,
            amount: (paymentSeats.find(s => typeof s === 'object' && s.seatNo === p.seatNo) || {}).price || selectedTrip.price,
            travelDate: searchInfo.date || '',
            userId: user ? user.id : null
          }),
        });
        const data = await res.json();
        if (data.error) {
          setBookingError(`Seat ${p.seatNo}: ${data.error}`);
          navigate('/book/seats');
          return;
        }
        refs.push(data.bookingRef);
      }
      setConfirmedData({ bookingRefs: refs, count: paymentPassengers.length, trip: selectedTrip });
      setConfirmedSeats(paymentSeats);
      setConfirmedPassengers(paymentPassengers);
      setPaymentSeats([]);
      setPaymentPassengers([]);
      setSeatStep('seats');
      navigate('/book/confirmed');
    } catch {
      setBookingError('Booking failed after payment. Contact support.');
      navigate('/book/seats');
    }
  };

  const handleBookMore = () => {
    navigate('/book/seats');
    setConfirmedData(null); setConfirmedSeats([]); setConfirmedPassengers([]);
    setPaymentSeats([]); setPaymentPassengers([]); setSeatStep('seats');
  };

  const reset = () => {
    navigate('/book/search'); setResults([]); setSearchInfo({}); setSelectedTrip(null);
    setConfirmedData(null); setConfirmedSeats([]); setConfirmedPassengers([]);
    setPaymentSeats([]); setPaymentPassengers([]); setSeatStep('seats'); setBookingError('');
  };

  const seatLayout = selectedTrip ? (
    <SeatLayout
      trip={selectedTrip}
      searchInfo={searchInfo}
      user={user}
      initialSelectedSeats={paymentSeats}
      initialPassengers={paymentPassengers}
      initialStep={seatStep}
      onDraftChange={handleSeatDraftChange}
      onGoToPayment={handleGoToPayment}
    />
  ) : <Navigate to="/book/search" replace />;

  return (
    <div style={{ padding: '32px 16px', minHeight: '80vh', background: '#f8fafc' }}>

      {/* Back navigation */}
      {!['search', 'confirmed', 'payment'].includes(currentPath) && (
        <button onClick={() => navigate(currentPath === 'seats' ? '/book/results' : '/book/search')}
          style={{
            background: 'none', border: 'none', cursor: 'pointer', color: '#2563eb',
            fontWeight: 600, fontSize: 14, marginBottom: 16, display: 'block'
          }}>
          {'\u2190'} Back
        </button>
      )}

      {/* Booking error from payment */}
      {bookingError && (
        <div style={{
          maxWidth: 600, margin: '0 auto 16px', padding: '12px 18px',
          background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10,
          color: '#ef4444', fontSize: 14, display: 'flex', alignItems: 'center', gap: 8
        }}>
          {'\u26a0'} {bookingError}
          <button onClick={() => setBookingError('')}
            style={{
              marginLeft: 'auto', background: 'none', border: 'none',
              color: '#ef4444', cursor: 'pointer', fontSize: 16
            }}>{'\u2715'}</button>
        </div>
      )}

      <Routes>
        <Route path="/" element={
          selectedTrip && !confirmedData ? seatLayout : <Navigate to="search" replace />
        } />
        <Route path="search" element={<SearchSection onResults={handleResults} initialSearchInfo={searchInfo} />} />
        <Route path="results" element={<BusList results={results} searchInfo={searchInfo} onSelect={handleSelect} />} />
        <Route path="seats" element={seatLayout} />
        <Route path="payment" element={
          selectedTrip && paymentSeats.length > 0 && paymentPassengers.length > 0 ? (
            <PaymentPage
              trip={selectedTrip}
              searchInfo={searchInfo}
              seats={paymentSeats}
              passengers={paymentPassengers}
              onPaymentSuccess={handlePaymentSuccess}
              onBack={() => navigate('/book')}
            />
          ) : <Navigate to="/book/search" replace />
        } />
        <Route path="confirmed" element={
          confirmedData && selectedTrip ? (
            <BookingConfirmed
              bookingData={confirmedData}
              trip={selectedTrip}
              seats={confirmedSeats}
              passengers={confirmedPassengers}
              onDone={reset}
              onBookMore={handleBookMore}
              searchInfo={searchInfo}
            />
          ) : <Navigate to="/book/search" replace />
        } />
      </Routes>
    </div>
  );
}