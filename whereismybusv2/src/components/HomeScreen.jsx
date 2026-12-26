import BusResults from './BusResults';
import SearchForm from './SearchForm';
import TripDetails from './TripDetails';

export default function HomeScreen({
  allStops,
  loadingStops,
  searchState,
  tripState,
  error,
  onSearch,
  onSelectTrip,
}) {
  const { results, searching, hasSearched, error: searchError } = searchState;
  const { details, travelDate, loading } = tripState;
  const displayError = error || searchError;

  return (
    <div className="two-col">
      <div className="left-panel">
        {/* Search Form */}
        {loadingStops ? (
          <div className="status-msg">
            <span className="spinner" /> Loading stops…
          </div>
        ) : (
          <SearchForm allStops={allStops} onSearch={onSearch} />
        )}

        {/* Results Header */}
        {(hasSearched || searching) && (
          <div className="section-header" style={{ marginTop: 8 }}>
            Results
          </div>
        )}

        {/* Status Messages */}
        {searching && (
          <div className="status-msg">
            <span className="spinner" /> Searching…
          </div>
        )}
        {displayError && <div className="status-msg error">⚠ {displayError}</div>}

        {/* Bus Results */}
        {!searching && hasSearched && !displayError && <BusResults results={results} onSelectTrip={onSelectTrip} />}
      </div>

      <div className="right-panel">
        {/* Trip Details Loading */}
        {loading && (
          <div className="status-msg">
            <span className="spinner" /> Loading trip…
          </div>
        )}

        {/* Trip Details */}
        {details && <TripDetails details={details} travelDate={travelDate} />}
      </div>
    </div>
  );
}
