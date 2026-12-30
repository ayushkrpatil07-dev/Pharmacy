import { useEffect, useMemo, useState } from "react";

const categories = ["All items", "Pain relief", "Wellness", "First aid"];

function App() {
  const [medicines, setMedicines] = useState([]);
  const [pharmacies, setPharmacies] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All items");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [basketCount, setBasketCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadCatalog() {
      setLoading(true);
      setError("");

      try {
        const [medicineResponse, pharmacyResponse] = await Promise.all([
          fetch("/api/medicines", { signal: controller.signal }),
          fetch("/api/pharmacies", { signal: controller.signal }),
        ]);
        if (!medicineResponse.ok || !pharmacyResponse.ok) {
          throw new Error("The catalog service returned an error. Please try again.");
        }
        const [medicineResult, pharmacyResult] = await Promise.all([
          medicineResponse.json(),
          pharmacyResponse.json(),
        ]);
        setMedicines(medicineResult.data);
        setPharmacies(pharmacyResult.data);
      } catch (loadError) {
        if (loadError.name !== "AbortError") {
          setError(loadError.message || "Could not load the catalog.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadCatalog();
    return () => controller.abort();
  }, []);

  const visibleMedicines = useMemo(() => {
    const term = search.trim().toLowerCase();
    return medicines.filter((medicine) => {
      const matchesTerm =
        !term ||
        [medicine.name, medicine.genericName, medicine.pharmacy?.name]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(term));
      const matchesCategory = category === "All items" || medicine.category === category;
      return matchesTerm && matchesCategory;
    });
  }, [medicines, search, category]);

  return (
    <main>
      <header className="topbar">
        <a className="brand" href="#" aria-label="Aushadhi Market home">
          <span className="brand-mark" aria-hidden="true">+</span>
          <span>Aushadhi<span className="brand-light">Market</span></span>
        </a>
        <nav className="top-nav" aria-label="Main navigation">
          <a href="#catalog">Browse catalog</a>
          <a href="#pharmacies">Our pharmacies</a>
        </nav>
        <button className="basket-button" type="button" aria-label={`Basket, ${basketCount} items`}>
          <span aria-hidden="true">▢</span> Basket <span className="basket-count">{basketCount}</span>
        </button>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow"><span className="live-dot" /> YOUR NEIGHBORHOOD, WELL CARED FOR</span>
          <h1>Good health starts<br />close to <em>home.</em></h1>
          <p>Discover a sample catalog from independent neighborhood pharmacies. Thoughtful care, right around the corner.</p>
          <a className="primary-link" href="#catalog">Explore the catalog <span aria-hidden="true">→</span></a>
          <div className="hero-note"><span aria-hidden="true">✳</span> Sample catalog only · No medicines are sold here</div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="sun-disc" />
          <div className="bottle">
            <div className="bottle-cap" />
            <div className="bottle-label"><span>daily</span><strong>care</strong><i>wellness essentials</i></div>
          </div>
          <div className="leaf leaf-one" /><div className="leaf leaf-two" /><div className="leaf leaf-three" />
          <span className="sparkle sparkle-one">✳</span><span className="sparkle sparkle-two">✳</span>
          <div className="art-caption">CARE, GROWN LOCALLY</div>
        </div>
      </section>

      <section className="trust-strip" aria-label="Marketplace information">
        <div><span className="trust-icon">⌂</span><span><strong>{pharmacies.length || "Local"} independent</strong><small>sample pharmacies</small></span></div>
        <div><span className="trust-icon">✿</span><span><strong>People-first</strong><small>community care</small></span></div>
        <div><span className="trust-icon">◇</span><span><strong>Browse with care</strong><small>no checkout available</small></span></div>
      </section>

      <section className="catalog-section" id="catalog">
        <div className="section-heading">
          <div>
            <span className="eyebrow">THE NEIGHBORHOOD EDIT</span>
            <h2>Explore the catalog<span className="heading-period">.</span></h2>
            <p>Sample listings from participating local pharmacies.</p>
          </div>
          <label className="search-box">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              placeholder="Search products or pharmacies"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search products or pharmacies"
            />
            <kbd>⌘ K</kbd>
          </label>
        </div>

        <div className="catalog-toolbar">
          <div className="category-list" aria-label="Filter by category">
            {categories.map((item) => (
              <button
                className={`category-chip${category === item ? " selected" : ""}`}
                key={item}
                onClick={() => setCategory(item)}
                type="button"
                aria-pressed={category === item}
              >
                {item}
              </button>
            ))}
          </div>
          <span className="result-count">{visibleMedicines.length} sample items</span>
        </div>

        {loading && <div className="notice" role="status">Loading the sample catalog…</div>}
        {error && <div className="notice error-notice" role="alert">{error} Make sure the API and MongoDB are running.</div>}
        {!loading && !error && visibleMedicines.length === 0 && (
          <div className="notice">No sample items match that search. Try another name or category.</div>
        )}
        {!loading && !error && visibleMedicines.length > 0 && (
          <div className="product-grid">
            {visibleMedicines.map((medicine) => (
              <article className="product-card" key={medicine._id}>
                <div className={`product-visual visual-${medicine.category.toLowerCase().replaceAll(" ", "-")}`}>
                  <span className="product-symbol" aria-hidden="true">{medicine.category === "First aid" ? "✚" : medicine.category === "Wellness" ? "✿" : "＋"}</span>
                  <span className="demo-tag">SAMPLE</span>
                </div>
                <div className="product-info">
                  <div className="product-category">{medicine.category}</div>
                  <h3>{medicine.name}</h3>
                  <p className="generic-name">{medicine.genericName} · {medicine.strength}</p>
                  {medicine.requiresPrescription && <span className="rx-label">Prescription-only sample</span>}
                  <div className="pharmacy-line"><span className="pharmacy-pin">⌖</span>{medicine.pharmacy?.name || "Sample pharmacy"}<span className="distance">· {medicine.pharmacy?.area || "Pune"}</span></div>
                  <div className="product-footer">
                    <span className="price">₹{medicine.price.toFixed(2)}<small> sample price</small></span>
                    <button className="add-button" type="button" onClick={() => setBasketCount((count) => count + 1)} aria-label={`Add sample ${medicine.name} to basket`}>
                      <span aria-hidden="true">+</span> Add
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="pharmacy-section" id="pharmacies">
        <div className="section-heading pharmacy-heading">
          <div>
            <span className="eyebrow">GOOD PEOPLE, GOOD CARE</span>
            <h2>Local pharmacies<span className="heading-period">.</span></h2>
          </div>
          <span className="sample-note">Fictional demo listings</span>
        </div>
        <div className="pharmacy-grid">
          {pharmacies.map((pharmacy) => (
            <article className="pharmacy-card" key={pharmacy._id}>
              <div className="pharmacy-avatar" aria-hidden="true">{pharmacy.name.charAt(0)}</div>
              <div><h3>{pharmacy.name}</h3><p>{pharmacy.area}, {pharmacy.city}</p></div>
              <a href="#catalog" aria-label={`Browse ${pharmacy.name} sample listings`}>↗</a>
            </article>
          ))}
          {!loading && !error && pharmacies.length === 0 && <p className="empty-pharmacies">Pharmacy listings will appear here when sample data is loaded.</p>}
        </div>
      </section>

      <footer className="footer">
        <a className="brand footer-brand" href="#"><span className="brand-mark" aria-hidden="true">+</span><span>Aushadhi<span className="brand-light">Market</span></span></a>
        <p>Demo marketplace · Not for medical advice, dispensing, or real transactions.</p>
        <a href="#catalog">Back to top ↑</a>
      </footer>
    </main>
  );
}

export default App;
