import { useEffect, useMemo, useRef, useState } from "react";

const categories = [
  "Pain relief", "Cold & cough", "Allergy relief", "Digestive care", "Vitamins & supplements",
  "Oral rehydration", "Skin care", "First aid", "Medical devices", "Wound care", "Personal care",
  "Baby care", "Hygiene", "Wellness", "Other",
];
const editableCategories = categories.filter((value) => !["Wellness", "Other"].includes(value));
const catalogFilters = ["All products", "Common", "Most selling", ...categories];
const staffNavigation = [["inventory", "Medicines"]];
const adminNavigation = [["dashboard", "Overview"], ["inventory", "Medicines"], ["profile", "Pharmacy details"], ["prescriptions", "Prescription uploads"], ["enquiries", "Contact messages"]];
const googleMapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
let googleMapsPromise;

async function api(url, options = {}) {
  const headers = new Headers(options.headers || {});
  const isForm = options.body instanceof FormData;
  if (options.body && !isForm) headers.set("Content-Type", "application/json");
  const response = await fetch(url, {
    ...options,
    headers,
    credentials: "include",
    body: options.body && !isForm ? JSON.stringify(options.body) : options.body,
  });
  if (response.status === 204) return {};
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "The request could not be completed.");
  return result;
}

function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authView, setAuthView] = useState("login");
  const [adminMode, setAdminMode] = useState(false);
  const [adminSetupAvailable, setAdminSetupAvailable] = useState(false);
  const [adminSetupStatusError, setAdminSetupStatusError] = useState("");
  const [activeTab, setActiveTab] = useState("catalog");
  const [catalog, setCatalog] = useState([]);
  const [pharmacies, setPharmacies] = useState([]);
  const [pharmaciesLoaded, setPharmaciesLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All products");
  const [authError, setAuthError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [records, setRecords] = useState({});
  const [selectedPharmacy, setSelectedPharmacy] = useState("");
  const [reportPeriod, setReportPeriod] = useState("daily");
  const [revision, setRevision] = useState(0);
  const [selectedMedicineIds, setSelectedMedicineIds] = useState([]);
  const [selectedQuantities, setSelectedQuantities] = useState({});
  const [enquiryPharmacyId, setEnquiryPharmacyId] = useState("");

  useEffect(() => {
    let active = true;
    api("/api/auth/me")
      .then((session) => {
        if (!active) return;
        const admin = session.user?.role === "admin" ? session.user : null;
        setUser(admin);
        if (admin) {
          setActiveTab("inventory");
          setAdminMode(false);
        }
      })
      .catch((error) => setAuthError(error.message))
      .finally(() => active && setAuthLoading(false));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    api("/api/auth/admin-setup/status")
      .then(({ available }) => active && setAdminSetupAvailable(available))
      .catch((error) => active && setAdminSetupStatusError(error.message))
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    api("/api/medicines")
      .then((medicineResult) => {
        if (!active) return;
        setCatalog(medicineResult.data);
      })
      .catch((error) => active && setNotice(error.message));
    api("/api/pharmacies")
      .then((pharmacyResult) => {
        if (!active) return;
        setPharmacies(pharmacyResult.data);
        setSelectedPharmacy((current) => pharmacyResult.data.some((pharmacy) => pharmacy._id === current)
          ? current
          : pharmacyResult.data[0]?._id || "");
        setEnquiryPharmacyId((current) => pharmacyResult.data.some((pharmacy) => pharmacy._id === current)
          ? current
          : pharmacyResult.data[0]?._id || "");
      })
      .catch((error) => active && setNotice(error.message))
      .finally(() => active && setPharmaciesLoaded(true));
    return () => { active = false; };
  }, [revision]);

  useEffect(() => {
    const query = search.trim();
    if (query.length < 2) return undefined;
    const timer = setTimeout(() => {
      api("/api/medicine-searches", { method: "POST", body: { query } })
        .catch((error) => setNotice(error.message));
    }, 650);
    return () => clearTimeout(timer);
  }, [search]);

  const visibleCatalog = useMemo(() => {
    const term = search.trim().toLowerCase();
    return catalog.filter((medicine) => {
      const matchesTerm = !term || [
        medicine.name,
        medicine.genericName,
        medicine.manufacturer,
      ].filter(Boolean).some((value) => value.toLowerCase().includes(term));
      const matchesCategory = category === "All products" ||
        (category === "Common" ? medicine.isCommon :
          category === "Most selling" ? medicine.soldCount > 0 : medicine.category === category);
      return matchesTerm && matchesCategory;
    });
  }, [catalog, search, category]);

  const isCustomer = user?.role === "customer";
  const navigation = user?.role === "admin" ? adminNavigation : staffNavigation;
  const selectedPharmacyId = user?.role === "admin" ? selectedPharmacy : user?.pharmacy || "";
  const scopeQuery = selectedPharmacyId ? `?pharmacyId=${encodeURIComponent(selectedPharmacyId)}` : "";

  useEffect(() => {
    if (!user || activeTab === "catalog" || activeTab === "enquiry") return;
    let active = true;
    setLoading(true);
    const load = async () => {
      if (activeTab === "dashboard") return { dashboard: await api(`/api/operations/dashboard${scopeQuery}`) };
      if (activeTab === "enquiries") return { enquiries: await api(`/api/operations/enquiries${scopeQuery}`) };
      if (activeTab === "inventory") {
        return { inventory: await api(`/api/operations/inventory${scopeQuery}`) };
      }
      if (activeTab === "suppliers") {
        const [suppliers, pharmaciesResult] = await Promise.all([
          api(`/api/operations/suppliers${scopeQuery}`),
          api("/api/pharmacies"),
        ]);
        return { suppliers, pharmacies: pharmaciesResult };
      }
      if (activeTab === "purchases") {
        const [purchases, suppliers, inventory] = await Promise.all([
          api(`/api/operations/purchases${scopeQuery}`),
          api(`/api/operations/suppliers${scopeQuery}`),
          api(`/api/operations/inventory${scopeQuery}`),
        ]);
        return { purchases, suppliers, inventory };
      }
      if (activeTab === "prescriptions") {
        return { prescriptions: await api(`/api/operations/prescriptions${scopeQuery}`) };
      }
      if (activeTab === "sales") {
        const requests = [api(`/api/operations/sales${scopeQuery}`), api(`/api/operations/inventory${scopeQuery}`)];
        if (["admin", "manager", "pharmacist"].includes(user.role)) {
          requests.push(api(`/api/operations/prescriptions?status=approved${scopeQuery ? `&${scopeQuery.slice(1)}` : ""}`));
        }
        const [sales, inventory, prescriptions] = await Promise.all(requests);
        return { sales, inventory, prescriptions: prescriptions || { data: [] } };
      }
      if (activeTab === "returns") {
        const [returns, sales] = await Promise.all([
          api(`/api/operations/returns${scopeQuery}`),
          api(`/api/operations/sales${scopeQuery}`),
        ]);
        return { returns, sales };
      }
      if (activeTab === "reports") return { reports: await api(`/api/operations/reports?period=${reportPeriod}${scopeQuery ? `&${scopeQuery.slice(1)}` : ""}`) };
      if (activeTab === "audit") return { audit: await api(`/api/operations/audit${scopeQuery}`) };
      if (activeTab === "profile" || activeTab === "team") {
        const [pharmaciesResult, usersResult] = await Promise.all([
          user.role === "admin"
            ? api(`/api/operations/pharmacies${scopeQuery}`)
            : api(`/api/operations/my-pharmacy${scopeQuery}`),
          activeTab === "team" ? api(`/api/auth/users${scopeQuery}`) : Promise.resolve(null),
        ]);
        return { pharmacies: pharmaciesResult, ...(usersResult ? { users: usersResult } : {}) };
      }
      return {};
    };
    load()
      .then((result) => active && setRecords((current) => ({ ...current, ...result })))
      .catch((error) => active && setNotice(error.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [user, activeTab, scopeQuery, isCustomer, reportPeriod, revision]);

  async function submit(event, action, successMessage) {
    event.preventDefault();
    setNotice("");
    const formElement = event.currentTarget?.tagName === "FORM" ? event.currentTarget : null;
    try {
      await action(formElement ? new FormData(formElement) : new FormData());
      setNotice(successMessage);
      setRevision((value) => value + 1);
      if (formElement?.dataset.preserveValues !== "true") formElement?.reset();
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function authenticate(event) {
    event.preventDefault();
    setAuthError("");
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const result = await api("/api/auth/login", {
        method: "POST",
        body: values,
      });
      if (result.user.role !== "admin") throw new Error("This sign-in is for the pharmacy administrator only.");
      setUser(result.user);
      setRecords({});
      setActiveTab("inventory");
      setAdminMode(false);
      setAuthView("");
    } catch (error) {
      setAuthError(error.message);
    }
  }

  async function createAdminAccount(event) {
    event.preventDefault();
    setAuthError("");
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const result = await api("/api/auth/admin-setup", { method: "POST", body: values });
      setUser(result.user);
      setRecords({});
      setActiveTab("inventory");
      setAdminSetupAvailable(false);
      setAdminMode(false);
      setAuthView("");
    } catch (error) {
      setAuthError(error.message);
    }
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    setUser(null);
    setRecords({});
    setActiveTab("catalog");
    setSearch("");
    setCategory("All products");
    setAuthView("login");
    setAdminMode(false);
    setNotice("");
  }

  function toggleMedicine(medicineId) {
    const selected = selectedMedicineIds.includes(medicineId);
    setSelectedMedicineIds((current) => selected
      ? current.filter((id) => id !== medicineId)
      : [...current, medicineId]);
    setSelectedQuantities((current) => {
      if (selected) {
        const next = { ...current };
        delete next[medicineId];
        return next;
      }
      return { ...current, [medicineId]: current[medicineId] || 1 };
    });
  }

  function updateMedicineQuantity(medicineId, quantity, maxStock) {
    const parsed = Number(quantity);
    if (!Number.isInteger(parsed) || parsed < 1) return;
    setSelectedQuantities((current) => ({ ...current, [medicineId]: Math.min(parsed, maxStock) }));
  }

  async function mutate(action, successMessage) {
    setNotice("");
    try {
      await action();
      setNotice(successMessage);
      setRevision((value) => value + 1);
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function downloadDocument(documentId) {
    try {
      const response = await fetch(`/api/operations/documents/${documentId}`, { credentials: "include" });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "Could not download the private file.");
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(await response.blob());
      link.download = "private-pharmacy-document";
      link.click();
      URL.revokeObjectURL(link.href);
    } catch (error) {
      setNotice(error.message);
    }
  }

  function runApi(event, endpoint, method, makeBody, success) {
    if (typeof endpoint === "function") return submit(event, endpoint, method);
    return submit(event, async (form) => {
      await api(endpoint, { method, body: makeBody ? makeBody(form) : Object.fromEntries(form) });
    }, success);
  }

  const catalogueView = (
    <Catalog
      catalog={visibleCatalog}
      selectedMedicines={catalog.filter((medicine) => selectedMedicineIds.includes(medicine._id)).map((medicine) => ({
        ...medicine,
        quantity: selectedQuantities[medicine._id] || 1,
      }))}
      selectedMedicineIds={selectedMedicineIds}
      onToggleMedicine={toggleMedicine}
      onQuantity={updateMedicineQuantity}
      search={search}
      onSearch={setSearch}
      category={category}
      onCategory={setCategory}
      pharmacies={pharmacies}
      onContact={(pharmacyId) => {
        setEnquiryPharmacyId(pharmacyId);
        setActiveTab("enquiry");
      }}
    />
  );

  if (authLoading) return <main className="loading-screen">Loading PharmaConnect…</main>;

  return (
    <div className={`app-shell${user ? " app-shell-authenticated" : ""}`} id="top">
      <header className="topbar">
        <Brand onClick={user
          ? (event) => { event.preventDefault(); setActiveTab("inventory"); }
          : (event) => { event.preventDefault(); setAdminMode(false); setActiveTab("catalog"); }} />
        <div className="topbar-actions">
          {user
            ? <div className="account-actions"><button className="button button-quiet" onClick={logout} type="button">Sign out</button></div>
            : <button className="button button-outline" onClick={() => { setAdminMode((current) => !current); setAuthError(""); setAuthView("login"); }} type="button">{adminMode ? "Back to shop" : "Admin"}</button>}
        </div>
      </header>

      {user && (
        <aside className="workspace-sidebar">
          <div className="sidebar-account">
            <span className="avatar">{user.name.charAt(0).toUpperCase()}</span>
            <span><strong>{user.name}</strong><small>{user.role === "admin" ? "Super admin" : user.role}</small><small>{user.role === "customer" ? "Customer space" : "Pharmacy workspace"}</small></span>
          </div>
          <nav className="sidebar-nav" aria-label="Workspace navigation">
            {navigation.map(([key, label]) => (
              <button className={activeTab === key ? "nav-tab active" : "nav-tab"} key={key} onClick={() => { setActiveTab(key); setNotice(""); }} type="button">{label}</button>
            ))}
          </nav>
        </aside>
      )}

      <div className="workspace-main">
        {notice && <div className="toast" role="status">{notice}<button type="button" onClick={() => setNotice("")} aria-label="Dismiss message">×</button></div>}
        {authError && !authView && <div className="toast error-toast" role="alert">{authError}<button type="button" onClick={() => setAuthError("")} aria-label="Dismiss error">×</button></div>}

      {!user && adminMode ? (
        <main className="auth-page">
          <section className="auth-card">
            <h1>{authView === "admin-setup" ? "Create first admin" : "Admin sign in"}</h1>
            {authError && <p className="form-error" role="alert">{authError}</p>}
            <form className="form-stack" onSubmit={authView === "admin-setup" ? createAdminAccount : authenticate}>
              {authView === "admin-setup" && <Field label="Name" name="name" minLength="2" maxLength="120" autoComplete="name" required />}
              <Field label="Email" name="email" type="email" autoComplete="email" required />
              <Field label="Password" name="password" type="password" autoComplete={authView === "login" ? "current-password" : "new-password"} minLength={authView !== "login" ? "12" : undefined} required />
              <button className="button button-primary button-wide" type="submit">{authView === "admin-setup" ? "Create administrator" : "Sign in"}</button>
            </form>
            {authView === "admin-setup" ? (
              <button className="text-button" type="button" onClick={() => { setAuthError(""); setAuthView("login"); }}>Back to admin sign in</button>
            ) : adminSetupAvailable && (
              <button className="text-button" type="button" onClick={() => { setAuthError(""); setAuthView("admin-setup"); }}>
                Create the first admin
              </button>
            )}
            {adminSetupStatusError && <p className="field-note" role="status">{adminSetupStatusError}</p>}
            {authView === "admin-setup"
              ? <p className="field-note">This local-only setup is available once. For production, create the first admin with the server bootstrap command.</p>
              : <p className="field-note">The public catalogue does not require an account. Only the single pharmacy admin can sign in.</p>}
          </section>
        </main>
      ) : !user ? (
        <main className="public-storefront">
          <StorefrontHero
            pharmacy={pharmacies[0]}
            onContact={() => setActiveTab("enquiry")}
            onUpload={() => setActiveTab("prescription-upload")}
          />
          {activeTab === "enquiry" ? (
            <section className="page content-width">
              <PageHeading eyebrow="CONTACT THE PHARMACY" title="How can we help?" description="For medicine availability and price questions, contact the pharmacy directly." />
              <form className="panel form-grid" onSubmit={(event) => runApi(event, "/api/enquiries", "POST", (form) => Object.fromEntries(form), "Enquiry submitted.")}>
                <label className="field"><span>Pharmacy</span><select name="pharmacyId" value={enquiryPharmacyId} onChange={(event) => setEnquiryPharmacyId(event.target.value)} required><option value="">Choose pharmacy</option>{pharmacies.map((pharmacy) => <option key={pharmacy._id} value={pharmacy._id}>{pharmacy.name}</option>)}</select></label>
                <Field label="Your name" name="name" maxLength="120" required />
                <Field label="Email" name="email" type="email" required />
                <label className="field full-field"><span>Message</span><textarea name="message" rows="5" minLength="5" maxLength="2000" required placeholder="Keep enquiries general—no symptoms or patient information." /></label>
                <button className="button button-primary" type="submit" disabled={!pharmacies.length}>Send enquiry</button>
              </form>
              <button className="text-button" type="button" onClick={() => setActiveTab("catalog")}>Back to medicines</button>
            </section>
          ) : activeTab === "prescription-upload" ? (
            <PublicPrescriptionUpload pharmacyReady={Boolean(pharmacies[0])} onSubmit={submit} onBack={() => setActiveTab("catalog")} />
          ) : catalogueView}
        </main>
      ) : activeTab === "catalog" ? (
        catalogueView
      ) : activeTab === "enquiry" ? (
        <section className="page content-width">
          <PageHeading eyebrow="CONTACT PHARMACIST" title="Contact a pharmacy" />
          <form className="panel form-grid" onSubmit={(event) => runApi(event, "/api/enquiries", "POST", (form) => Object.fromEntries(form), "Enquiry submitted.")}>
            <label className="field"><span>Pharmacy</span><select name="pharmacyId" value={enquiryPharmacyId} onChange={(event) => setEnquiryPharmacyId(event.target.value)} required><option value="">Choose pharmacy</option>{pharmacies.map((pharmacy) => <option key={pharmacy._id} value={pharmacy._id}>{pharmacy.name} · {pharmacy.pharmacistName || "Pharmacist"}</option>)}</select></label>
            <Field label="Your name" name="name" maxLength="120" required />
            <Field label="Email" name="email" type="email" required />
            <label className="field full-field"><span>Message</span><textarea name="message" rows="5" minLength="5" maxLength="2000" required placeholder="Keep enquiries general—no symptoms or patient information." /></label>
            <button className="button button-primary" type="submit">Send enquiry</button>
          </form>
        </section>
      ) : activeTab === "dashboard" ? (
        <Dashboard data={records.dashboard?.data} loading={loading} onNavigate={setActiveTab} user={user} />
      ) : activeTab === "enquiries" ? (
        <Enquiries rows={records.enquiries?.data || []} onSubmit={runApi} />
      ) : activeTab === "inventory" ? (
        <Inventory
          user={user}
          inventory={records.inventory?.data || []}
          pharmacies={pharmacies}
          pharmaciesLoaded={pharmaciesLoaded}
          pharmacyId={selectedPharmacyId}
          onSubmit={runApi}
          onMutate={mutate}
          onNavigate={setActiveTab}
        />
      ) : activeTab === "suppliers" ? (
        <Suppliers user={user} pharmacies={pharmacies} suppliers={records.suppliers?.data || []} pharmacyId={selectedPharmacyId} onSubmit={runApi} />
      ) : activeTab === "purchases" ? (
        <Purchases user={user} pharmacies={pharmacies} purchases={records.purchases?.data || []} suppliers={records.suppliers?.data || []} inventory={records.inventory?.data || []} pharmacyId={selectedPharmacyId} onSubmit={runApi} />
      ) : activeTab === "prescriptions" ? (
        isCustomer ? (
          <CustomerPrescriptions prescriptions={records.prescriptions?.data || []} pharmacies={pharmacies} pharmacyId={selectedPharmacyId} onSubmit={submit} />
        ) : (
          <PrescriptionReviews user={user} prescriptions={records.prescriptions?.data || []} onSubmit={runApi} onDownload={downloadDocument} />
        )
      ) : activeTab === "sales" ? (
        <Sales user={user} pharmacies={pharmacies} sales={records.sales?.data || []} inventory={records.inventory?.data || []} pharmacyId={selectedPharmacyId} prescriptions={records.prescriptions?.data || []} onSubmit={runApi} onNavigate={setActiveTab} />
      ) : activeTab === "returns" ? (
        <Returns user={user} returns={records.returns?.data || []} sales={records.sales?.data || []} onSubmit={runApi} />
      ) : activeTab === "reports" ? (
        <Reports report={records.reports?.data} period={reportPeriod} onPeriod={setReportPeriod} />
      ) : activeTab === "profile" ? (
        <PharmacyProfile pharmacies={records.pharmacies?.data || []} onSubmit={runApi} onNavigate={setActiveTab} />
      ) : activeTab === "team" ? (
        <Team user={user} users={records.users?.data || []} pharmacies={pharmacies} onSubmit={runApi} />
      ) : activeTab === "audit" ? (
        <AuditTrail rows={records.audit?.data || []} />
      ) : (
        <section className="page content-width"><p>Choose a workspace section from the navigation.</p></section>
      )}

      {(user || !adminMode) && <footer className="footer">
        <Brand footer />
        <p>Confirm medicine details with the pharmacy. This site does not process orders or payments.</p>
        <a href="#top" onClick={(event) => { event.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Back to top ↑</a>
      </footer>}
      </div>
    </div>
  );
}

function Brand({ footer = false, onClick }) {
  return (
    <a className={`brand${footer ? " footer-brand" : ""}`} href="#top" onClick={onClick} aria-label="PharmaConnect home">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 36 36" focusable="false">
          <path d="M18 8v20M8 18h20" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="3.5" />
        </svg>
      </span>
      <span>Pharma<span className="brand-light">Connect</span></span>
    </a>
  );
}

function StorefrontHero({ pharmacy, onContact, onUpload }) {
  const fullAddress = [...new Set([pharmacy?.address, pharmacy?.area, pharmacy?.city].filter(Boolean))].join(", ");
  const mapsUrl = getGoogleMapsUrl(pharmacy?.latitude, pharmacy?.longitude);
  return (
    <section className="storefront-hero content-width">
      <div className="storefront-copy">
        <span className="eyebrow">YOUR LOCAL PHARMACY</span>
        <h1>{pharmacy?.name || "PharmaConnect"}</h1>
        <p>Browse medicines and medical-store products, check prices and availability, then prepare a selection estimate.</p>
        <div className="storefront-actions">
          <a className="button button-primary" href="#catalog">Browse medicines</a>
          <button className="button button-outline" type="button" onClick={onUpload} disabled={!pharmacy}>Upload prescription</button>
        </div>
      </div>
      <aside className="storefront-details">
        <div className="storefront-details-heading"><span aria-hidden="true">+</span><div><strong>Pharmacy details</strong><small>Contact the shop to confirm current availability.</small></div></div>
        {pharmacy ? (
          <dl>
            <dt>Licence number</dt><dd>{pharmacy.licenseNumber || "Not provided"}</dd>
            <dt>Address</dt><dd>{fullAddress || "Address not provided"}</dd>
            {pharmacy.phone && <><dt>Phone</dt><dd><a href={`tel:${pharmacy.phone.replace(/[^\d+]/g, "")}`}>{pharmacy.phone}</a></dd></>}
          </dl>
        ) : <p className="field-note">Pharmacy details are being set up. Please check back soon.</p>}
        {mapsUrl && <a className="map-link" href={mapsUrl} target="_blank" rel="noreferrer">View location on Google Maps ↗</a>}
        {!mapsUrl && pharmacy && <span className="field-note">Map location has not been selected yet.</span>}
        <button className="text-button" type="button" onClick={onContact} disabled={!pharmacy}>Contact pharmacy</button>
      </aside>
    </section>
  );
}

function getGoogleMapsUrl(latitude, longitude) {
  if (latitude === null || latitude === undefined || latitude === "" ||
      longitude === null || longitude === undefined || longitude === "") return "";
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) return "";
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

function loadGoogleMaps() {
  if (!googleMapsApiKey) return Promise.reject(new Error("Set VITE_GOOGLE_MAPS_API_KEY to enable the interactive Google Map."));
  if (window.google?.maps) return Promise.resolve(window.google.maps);
  if (!googleMapsPromise) {
    googleMapsPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(googleMapsApiKey)}&v=weekly`;
      script.async = true;
      script.defer = true;
      script.onload = () => window.google?.maps
        ? resolve(window.google.maps)
        : reject(new Error("Google Maps loaded without its map library."));
      script.onerror = () => reject(new Error("Could not load Google Maps. Check the API key and Maps JavaScript API settings."));
      document.head.append(script);
    }).catch((error) => {
      googleMapsPromise = undefined;
      throw error;
    });
  }
  return googleMapsPromise;
}

function GoogleMapPicker({ initialLatitude, initialLongitude }) {
  const mapElement = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const [latitude, setLatitude] = useState(initialLatitude === null || initialLatitude === undefined ? "" : String(initialLatitude));
  const [longitude, setLongitude] = useState(initialLongitude === null || initialLongitude === undefined ? "" : String(initialLongitude));
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState("");

  useEffect(() => {
    let active = true;
    loadGoogleMaps().then((maps) => {
      if (!active || !mapElement.current) return;
      const selectedPoint = parseCoordinates(latitude, longitude);
      const map = new maps.Map(mapElement.current, {
        center: selectedPoint || { lat: 19.7515, lng: 75.7139 },
        zoom: selectedPoint ? 16 : 6,
        streetViewControl: false,
        mapTypeControl: true,
        fullscreenControl: true,
      });
      mapRef.current = map;
      map.addListener("click", (event) => {
        if (!event.latLng) return;
        const point = { lat: event.latLng.lat(), lng: event.latLng.lng() };
        setLatitude(point.lat.toFixed(6));
        setLongitude(point.lng.toFixed(6));
        placeMapMarker(maps, map, point, markerRef, setLatitude, setLongitude);
      });
      setMapReady(true);
    }).catch((error) => {
      if (active) setMapError(error.message);
    });
    return () => {
      active = false;
      markerRef.current?.setMap(null);
      markerRef.current = null;
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const point = parseCoordinates(latitude, longitude);
    const map = mapRef.current;
    if (!mapReady || !map || !window.google?.maps) return;
    if (!point) {
      markerRef.current?.setMap(null);
      markerRef.current = null;
      return;
    }
    map.panTo(point);
    map.setZoom(16);
    placeMapMarker(window.google.maps, map, point, markerRef, setLatitude, setLongitude);
  }, [latitude, longitude, mapReady]);

  return (
    <div className="full-field map-picker">
      <div className="map-picker-heading"><strong>Choose pharmacy location</strong><span>Click the map or drag the pin to the exact shop entrance.</span></div>
      <div className="google-map-canvas" ref={mapElement} role="application" aria-label="Interactive Google Maps location picker" />
      {mapError && <p className="field-note" role="status">{mapError} You can still enter the coordinates below.</p>}
      <div className="map-coordinate-fields">
        <Field label="Latitude" name="latitude" type="number" step="any" min="-90" max="90" value={latitude} onChange={(event) => setLatitude(event.target.value)} required />
        <Field label="Longitude" name="longitude" type="number" step="any" min="-180" max="180" value={longitude} onChange={(event) => setLongitude(event.target.value)} required />
      </div>
      <p className="field-note">Save the pin to make the public Google Maps button open this exact point.</p>
    </div>
  );
}

function parseCoordinates(latitude, longitude) {
  if (latitude === "" || longitude === "") return null;
  const lat = Number(latitude);
  const lng = Number(longitude);
  return Number.isFinite(lat) && lat >= -90 && lat <= 90 && Number.isFinite(lng) && lng >= -180 && lng <= 180
    ? { lat, lng }
    : null;
}

function placeMapMarker(maps, map, point, markerRef, setLatitude, setLongitude) {
  if (!map) return null;
  if (markerRef.current) {
    markerRef.current.setPosition(point);
    return markerRef.current;
  }
  markerRef.current = new maps.Marker({ map, position: point, draggable: true });
  markerRef.current.addListener("dragend", (event) => {
    if (!event.latLng) return;
    setLatitude(event.latLng.lat().toFixed(6));
    setLongitude(event.latLng.lng().toFixed(6));
  });
  return markerRef.current;
}

function PublicPrescriptionUpload({ onSubmit, onBack, pharmacyReady }) {
  return (
    <section className="page content-width">
      <PageHeading eyebrow="PRIVATE PHARMACY ENQUIRY" title="Send a prescription photo" description="The pharmacy can contact you to discuss it. Sending a photo does not place an order or authorize dispensing." />
      <div className="notice-panel"><strong>Privacy</strong><p>Your name, phone number, and image are sent to the pharmacy and visible only in its admin area. Upload only if you agree to share this health information.</p></div>
      <form className="panel form-grid" encType="multipart/form-data" onSubmit={(event) => onSubmit(event, async (form) => {
        const body = new FormData();
        body.set("name", form.get("name"));
        body.set("phone", form.get("phone"));
        body.set("consent", form.get("consent") ? "true" : "");
        body.set("file", form.get("file"));
        await api("/api/prescriptions", { method: "POST", body });
      }, "Prescription photo sent privately to the pharmacy.")}>
        <Field label="Your name" name="name" minLength="2" maxLength="120" autoComplete="name" required />
        <Field label="Phone number" name="phone" type="tel" maxLength="24" autoComplete="tel" required />
        <label className="field full-field"><span>Prescription photo · JPEG or PNG · 5 MB maximum</span><input name="file" type="file" accept="image/jpeg,image/png,.jpg,.jpeg,.png" required /></label>
        <label className="check-field full-field"><input name="consent" type="checkbox" value="true" required /><span>I agree to share this image and my contact details privately with the pharmacy for review.</span></label>
        <div className="row-actions full-field">
          <button className="button button-primary" type="submit" disabled={!pharmacyReady}>Send privately</button>
          <button className="button button-outline" type="button" onClick={onBack}>Back to medicines</button>
        </div>
      </form>
    </section>
  );
}

function Catalog({ catalog, selectedMedicines, selectedMedicineIds, onToggleMedicine, onQuantity, search, onSearch, category, onCategory, pharmacies, onContact }) {
  const selectedTotal = selectedMedicines.reduce((total, medicine) => total + medicine.price * medicine.quantity, 0);
  const mostSelling = [...catalog].filter((medicine) => medicine.soldCount > 0)
    .sort((left, right) => right.soldCount - left.soldCount).slice(0, 4);
  const commonMedicines = catalog.filter((medicine) => medicine.isCommon).slice(0, 4);
  const showHighlights = category === "All products" && !search.trim();
  return (
    <>
      <section className="catalog-section content-width customer-catalog" id="catalog">
        <PageHeading eyebrow="PHARMACY CATALOGUE" title="Medicines & store products" />
        <div className="catalog-toolbar">
          <label className="search-box"><span aria-hidden="true">⌕</span><input type="search" value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Search products or company" aria-label="Search products or company" /></label>
          <div className="category-list">
            {catalogFilters.map((item) => <button className={`category-chip${category === item ? " selected" : ""}`} key={item} type="button" aria-pressed={category === item} onClick={() => onCategory(item)}>{item}</button>)}
          </div>
        </div>
        {showHighlights && <>
          <FeaturedMedicines title="Most selling" medicines={mostSelling} emptyText="No completed bills yet." />
          {commonMedicines.length > 0 && <FeaturedMedicines title="Common medicines" medicines={commonMedicines} />}
        </>}
        <h2 className="catalog-list-title">{category === "All products" ? "All products" : category}</h2>
        {catalog.length ? (
          <div className="product-grid medicine-grid">
            {catalog.map((medicine) => (
              <article className="product-card" key={medicine._id}>
                <div className="product-visual">
                  {medicine.imageUrl ? <img className="medicine-image" src={medicine.imageUrl} alt={medicine.name} /> : <span className="product-symbol" aria-hidden="true">+</span>}
                </div>
                <div className="product-info">
                  <span className="product-category">{medicine.productType === "store_product" ? "Store product" : "Medicine"} · {medicine.category}</span>
                  <h3>{medicine.name}</h3>
                  <p className="medicine-company">Company: {medicine.manufacturer || "Not specified"}</p>
                  <div className="medicine-price">₹{Number(medicine.price).toFixed(2)}</div>
                  <div className="catalog-stock">
                    <span className="status-tag neutral-tag">{medicine.stockStatus} · {medicine.stock} units</span>
                    <span>{medicine.productType === "store_product" ? "Expiry: Not applicable" : `Expiry: ${medicine.nextExpiry ? new Date(medicine.nextExpiry).toLocaleDateString() : "Not available"}`}</span>
                  </div>
                  {medicine.updatedAt && <time className="product-updated" dateTime={medicine.updatedAt}>Last updated: {new Date(medicine.updatedAt).toLocaleDateString()}</time>}
                  <button
                    className={selectedMedicineIds.includes(medicine._id) ? "button button-outline buy-button" : "button button-primary buy-button"}
                    type="button"
                    disabled={!medicine.stock && !selectedMedicineIds.includes(medicine._id)}
                    onClick={() => onToggleMedicine(medicine._id)}
                  >
                    {selectedMedicineIds.includes(medicine._id) ? "Remove from list" : "Buy now"}
                  </button>
                  {medicine.requiresPrescription && <span className="rx-label">Prescription required</span>}
                  <PharmacistContact pharmacy={pharmacies.find((item) => item._id === medicine.pharmacy?._id)} onContact={onContact} />
                </div>
              </article>
            ))}
          </div>
        ) : <div className="empty-state">{category === "Most selling" ? "No completed sales yet." : "No products found."}</div>}
        <section className="selected-medicines panel" aria-labelledby="selected-medicines-heading">
          <div className="panel-heading">
            <h2 id="selected-medicines-heading">Selected items</h2>
            <span>{selectedMedicines.length} items</span>
          </div>
          {selectedMedicines.length ? (
            <div className="table-scroll">
              <table>
                <thead><tr><th>Item</th><th>Quantity</th><th>Unit price</th><th>Amount</th><th></th></tr></thead>
                <tbody>{selectedMedicines.map((medicine) => (
                  <tr key={medicine._id}>
                    <td><strong>{medicine.name}</strong><small>{medicine.manufacturer || "Not specified"}</small></td>
                    <td><label className="quantity-field">Qty<input aria-label={`Quantity for ${medicine.name}`} type="number" min="1" max={medicine.stock} value={medicine.quantity} onChange={(event) => onQuantity(medicine._id, event.target.value, medicine.stock)} /></label></td>
                    <td>₹{Number(medicine.price).toFixed(2)}</td>
                    <td>₹{(medicine.quantity * medicine.price).toFixed(2)}</td>
                    <td><button className="text-button" type="button" onClick={() => onToggleMedicine(medicine._id)}>Remove</button></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p className="selected-empty">Choose a product with <strong>Buy now</strong> to add it here.</p>}
          <div className="catalog-selection-bar">
            <strong>Total estimate: ₹{selectedTotal.toFixed(2)}</strong>
            <button className="button button-primary" type="button" disabled={!selectedMedicines.length} onClick={() => window.print()}>Generate PDF</button>
          </div>
          <p className="field-note">This list is a price estimate; it does not place an order.</p>
        </section>
      </section>

      <section className="pdf-sheet" aria-label="Product selection estimate receipt">
        <header className="receipt-header">
          <Brand />
          <span>PRODUCT SELECTION<br /><strong>PRICE ESTIMATE</strong></span>
        </header>
        <h1>Selection estimate</h1>
        <p className="receipt-date">Prepared {new Date().toLocaleString()}</p>
        <table className="receipt-table">
          <thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead>
          <tbody>{selectedMedicines.map((medicine) => (
            <tr key={medicine._id}>
              <td><strong>{medicine.name}</strong><small>{medicine.productType === "store_product" ? "Medical-store product" : "Medicine"} · {medicine.manufacturer || "Not specified"} · Expiry: {medicine.productType === "store_product" ? "Not applicable" : medicine.nextExpiry ? new Date(medicine.nextExpiry).toLocaleDateString() : "Not available"}</small></td>
              <td>{medicine.quantity}</td>
              <td>₹{Number(medicine.price).toFixed(2)}</td>
              <td>₹{(medicine.quantity * medicine.price).toFixed(2)}</td>
            </tr>
          ))}</tbody>
        </table>
        <div className="receipt-total"><span>Estimated total</span><strong>₹{selectedTotal.toFixed(2)}</strong></div>
        <p className="receipt-note">Catalogue estimate only — this does not place an order or record payment. Confirm availability, price, and medicine expiry with the pharmacy. Not a tax invoice.</p>
        <div className="receipt-footer">PharmaConnect · Thank you</div>
      </section>
    </>
  );
}

function FeaturedMedicines({ title, medicines, emptyText }) {
  return (
    <section className="featured-section">
      <h2>{title}</h2>
      {medicines.length ? <div className="featured-grid">{medicines.map((medicine) => (
        <article className="featured-medicine" key={medicine._id}>
          <strong>{medicine.name}</strong>
          <span>₹{Number(medicine.price).toFixed(2)} · {medicine.stockStatus}</span>
        </article>
      ))}</div> : <p className="featured-empty">{emptyText}</p>}
    </section>
  );
}

function PharmacistContact({ pharmacy, onContact }) {
  if (!pharmacy) return null;
  const phone = pharmacy.phone?.replace(/[^\d+]/g, "");
  return (
    <details className="contact-details">
      <summary>Contact pharmacist</summary>
      <div>
        <strong>{pharmacy.pharmacistName || pharmacy.name}</strong>
        {phone && <a href={`tel:${phone}`}>Call {pharmacy.phone}</a>}
        {pharmacy.email && <a href={`mailto:${pharmacy.email}`}>Email pharmacy</a>}
        {!phone && !pharmacy.email && <button className="text-button" type="button" onClick={() => onContact(pharmacy._id)}>Send an enquiry</button>}
      </div>
    </details>
  );
}

function Dashboard({ data, loading, onNavigate, user }) {
  const cards = [
    ["Active products", data?.medicines ?? "—", "inventory"],
    ["Low stock", data?.lowStock ?? "—", "inventory"],
    ["Batches nearing expiry", data?.expiringBatches ?? "—", "inventory"],
    ["Open enquiries", data?.openEnquiries ?? "—", "enquiries"],
    ["Today's invoices", data?.todaysInvoices ?? "—", "sales"],
  ];
  if (["admin", "manager", "pharmacist"].includes(user.role)) {
    cards.splice(4, 0, ["Pending prescription reviews", data?.pendingPrescriptions ?? "—", "prescriptions"]);
  }
  return (
    <section className="page content-width">
      <PageHeading eyebrow="PHARMACY OPERATIONS" title={`Good day, ${user.name.split(" ")[0]}`} description="A single workspace for catalogue, inventory, pharmacist review, billing and reports." />
      {loading && <p className="muted">Refreshing your workspace…</p>}
      <div className="metric-grid">{cards.map(([label, value, tab]) => <button className="metric-card" key={label} type="button" onClick={() => onNavigate(tab)}><span>{label}</span><strong>{value}</strong><small>Open section →</small></button>)}</div>
      <div className="panel dashboard-revenue"><span>Today's recorded sales</span><strong>₹{Number(data?.todaysSales || 0).toFixed(2)}</strong><small>Internal records only; payment processing is not enabled.</small></div>
      {user.role === "admin" && <AdminInsights data={data} onNavigate={onNavigate} />}
      <div className="notice-panel"><strong>Compliance notice</strong><p>This application does not verify pharmacy licences, pharmacist credentials, or regulatory compliance. A prescription review status is not authorization to dispense.</p></div>
    </section>
  );
}

function AdminInsights({ data, onNavigate }) {
  return (
    <div className="admin-insights">
      <div className="panel table-panel">
        <div className="panel-heading"><h2>Recent bills</h2><button className="text-button" type="button" onClick={() => onNavigate("sales")}>All bills</button></div>
        <div className="table-scroll"><table><thead><tr><th>Bill</th><th>Customer</th><th>Medicines</th><th>Total</th><th>Generated by</th></tr></thead><tbody>
          {data?.latestSales?.map((sale) => <tr key={sale._id}><td>{sale.invoiceNumber}<small>{new Date(sale.createdAt).toLocaleString()}</small></td><td>{sale.customer?.name || "Walk-in"}</td><td>{sale.lines?.map((line) => `${line.name} × ${line.quantity}`).join(", ")}</td><td>₹{Number(sale.total).toFixed(2)}</td><td>{sale.recordedBy?.name || "Unknown"}</td></tr>)}
          {!data?.latestSales?.length && <tr><td colSpan="5" className="empty-cell">No bills recorded yet.</td></tr>}
        </tbody></table></div>
      </div>
      <div className="insight-grid">
        <div className="panel table-panel">
          <div className="panel-heading"><h2>Most searched products</h2></div>
          <div className="table-scroll"><table><thead><tr><th>Medicine</th><th>Searches</th></tr></thead><tbody>
            {data?.mostSearched?.map((medicine) => <tr key={medicine._id}><td>{medicine.name}<small>{medicine.category}</small></td><td>{medicine.searchCount}</td></tr>)}
            {!data?.mostSearched?.length && <tr><td colSpan="2" className="empty-cell">No searches recorded yet.</td></tr>}
          </tbody></table></div>
        </div>
        <div className="panel table-panel">
          <div className="panel-heading"><h2>Recently added products</h2><button className="text-button" type="button" onClick={() => onNavigate("inventory")}>Inventory</button></div>
          <div className="table-scroll"><table><thead><tr><th>Medicine</th><th>Added by</th><th>Date</th></tr></thead><tbody>
            {data?.recentMedicines?.map((medicine) => <tr key={medicine._id}><td>{medicine.name}<small>{medicine.manufacturer}</small></td><td>{medicine.createdBy?.name || "Unknown"}</td><td>{new Date(medicine.createdAt).toLocaleDateString()}</td></tr>)}
            {!data?.recentMedicines?.length && <tr><td colSpan="3" className="empty-cell">No medicines added yet.</td></tr>}
          </tbody></table></div>
        </div>
      </div>
    </div>
  );
}

function Enquiries({ rows, onSubmit }) {
  return (
    <section className="page content-width">
      <PageHeading eyebrow="PHASE 2 · CUSTOMER ENQUIRIES" title="Customer enquiries" description="Respond through your own established pharmacy channels. Avoid collecting sensitive medical information here." />
      <div className="card-list">{rows.map((row) => <article className="panel enquiry-card" key={row._id}>
        <div className="review-heading"><div><h2>{row.name}</h2><p>{row.email} · {new Date(row.createdAt).toLocaleString()}</p></div><span className="status-tag">{row.status.replace("_", " ")}</span></div>
        <p>{row.message}</p>
        <form className="row-actions" onSubmit={(event) => onSubmit(event, `/api/operations/enquiries/${row._id}`, "PATCH", (form) => ({ status: form.get("status") }), "Enquiry status updated.")}>
          <SelectField label="Status" name="status" defaultValue={row.status} options={[["new", "New"], ["in_progress", "In progress"], ["resolved", "Resolved"]]} />
          <button className="button button-outline" type="submit">Update status</button>
        </form>
      </article>)}{!rows.length && <div className="empty-state">There are no enquiries for this pharmacy.</div>}</div>
    </section>
  );
}

function Inventory({ user, inventory, pharmacies, pharmaciesLoaded, pharmacyId, onSubmit, onMutate, onNavigate }) {
  const [editing, setEditing] = useState(null);
  const pharmacyDataPending = user.role === "admin" && !pharmaciesLoaded;
  const pharmacySetupNeeded = user.role === "admin" && pharmaciesLoaded && pharmacies.length === 0;
  return (
    <section className="page content-width">
      <PageHeading eyebrow="PHARMACY INVENTORY" title="Medicines & products" description="Add medicines and everyday medical-store products with clear categories." />
      {pharmacyDataPending && <div className="empty-state">Loading your shop…</div>}
      {pharmacySetupNeeded && <div className="panel pharmacy-setup-prompt">
        <div><h2 className="form-title">Set up your shop</h2><p>Add the shop name once, then you can enter medicines directly from this page.</p></div>
        <button className="button button-primary" type="button" onClick={() => onNavigate("profile")}>Set up shop</button>
      </div>}
      {(user.role === "admin" || user.role === "manager") && !pharmacyDataPending && !pharmacySetupNeeded && (
        <form className="panel form-grid" encType="multipart/form-data" onSubmit={(event) => onSubmit(event, async (form) => {
          const body = form;
          if (pharmacyId) body.set("pharmacyId", pharmacyId);
          for (const field of ["price", "quantity", "expiryDate"]) {
            if (body.get(field) === "") body.delete(field);
          }
          await api("/api/operations/medicines", { method: "POST", body });
        }, "Product saved. Incomplete entries stay hidden until a name and price are added.")}>
          <h2 className="form-title full-field">Add a product</h2>
          {user.role === "admin" && !pharmacyId && <SelectField label="Pharmacy" name="pharmacyId" required options={pharmacies.map((p) => [p._id, p.name])} />}
          <SelectField label="Product type" name="productType" defaultValue="medicine" options={[["medicine", "Medicine"], ["store_product", "Medical-store product"]]} required />
          <SelectField label="Category" name="category" options={categories.map((value) => [value, value])} required />
          <Field label="Product name" name="name" maxLength="150" />
          <Field label="Company / brand" name="manufacturer" maxLength="150" />
          <Field label="Price ₹" name="price" type="number" step="0.01" min="0" />
          <Field label="Quantity" name="quantity" type="number" min="0" max="1000000" step="1" />
          <Field label="Expiry date (medicine only)" name="expiryDate" type="date" />
          <label className="field"><span>Product image (optional · JPEG, PNG, WebP · 3 MB max)</span><input name="image" type="file" accept="image/jpeg,image/png,image/webp" /></label>
          <button className="button button-primary" type="submit">Save product</button>
          <p className="field-note full-field">Products need a name and price to appear publicly. Enter an expiry date for medicines with stock.</p>
        </form>
      )}
      {editing && <form className="panel form-grid" onSubmit={(event) => {
        onSubmit(event, `/api/operations/medicines/${editing._id}`, "PATCH", (form) => ({
          name: form.get("name"),
          manufacturer: form.get("manufacturer"),
          productType: form.get("productType"),
          category: form.get("category"),
          price: form.get("price") === "" ? undefined : Number(form.get("price")),
          stock: form.get("quantity") === "" ? undefined : Number(form.get("quantity")),
          expiryDate: form.get("expiryDate") || undefined,
        }), "Product updated.");
        setEditing(null);
      }}>
        <h2 className="form-title full-field">Edit product</h2>
        <SelectField label="Product type" name="productType" defaultValue={editing.productType || "medicine"} options={[["medicine", "Medicine"], ["store_product", "Medical-store product"]]} required />
        <SelectField label="Category" name="category" defaultValue={editing.category || "Pain relief"} options={categories.map((value) => [value, value])} required />
        <Field label="Product name" name="name" defaultValue={editing.name} />
        <Field label="Company / brand" name="manufacturer" defaultValue={editing.manufacturer || ""} />
        <Field label="Unit price ₹" name="price" type="number" step="0.01" min="0" defaultValue={editing.isDraft && (editing.price === 0 || editing.price === null) ? "" : editing.price} />
        <Field label="Quantity" name="quantity" type="number" min="0" max="1000000" step="1" defaultValue={editing.stock} />
        <Field label="Expiry date (medicine only)" name="expiryDate" type="date" defaultValue={editing.expiryDate ? new Date(editing.expiryDate).toISOString().slice(0, 10) : ""} />
        <p className="field-note full-field">Medicine stock requires a valid future expiry date. Medical-store products do not use expiry tracking.</p>
        <div className="row-actions"><button className="button button-primary" type="submit">Save changes</button><button className="button button-quiet" type="button" onClick={() => setEditing(null)}>Cancel</button></div>
      </form>}
      <div className="panel table-panel">
        <div className="panel-heading"><h2>Inventory</h2><span>{inventory.length} items</span></div>
        <div className="table-scroll"><table><thead><tr><th>Image</th><th>Product</th><th>Type</th><th>Category</th><th>Company / brand</th><th>Quantity</th><th>Expiry</th><th>Price</th><th>Last updated</th><th>Status</th><th>Actions</th></tr></thead><tbody>
          {inventory.map((item) => <tr key={item._id}><td>{item.imageUrl ? <img className="inventory-image" src={item.imageUrl} alt="" /> : "—"}</td><td><strong>{item.name || "Untitled draft"}</strong></td><td>{item.productType === "store_product" ? "Store product" : "Medicine"}</td><td>{item.category}</td><td>{item.manufacturer || "Not specified"}</td><td>{item.stock}</td><td>{item.productType === "store_product" ? "—" : item.expiryDate ? new Date(item.expiryDate).toLocaleDateString() : "—"}</td><td>₹{Number(item.price).toFixed(2)}</td><td>{item.updatedAt ? new Date(item.updatedAt).toLocaleDateString() : "—"}</td><td><span className="status-tag">{item.isDraft ? "Draft · hidden" : "Published"}</span></td><td><div className="row-actions">{["admin", "manager"].includes(user.role) && <><button className="text-button" type="button" onClick={() => setEditing(item)}>Edit</button><button className="text-button" type="button" onClick={() => onMutate(() => api(`/api/operations/medicines/${item._id}`, { method: "DELETE" }), "Product archived.")}>Delete</button></>}</div></td></tr>)}
          {!inventory.length && <tr><td colSpan="11" className="empty-cell">No products yet. Add one above.</td></tr>}
        </tbody></table></div>
      </div>
    </section>
  );
}

function Suppliers({ user, pharmacies, suppliers, pharmacyId, onSubmit }) {
  return (
    <section className="page content-width">
      <PageHeading eyebrow="PHASE 3 · PROCUREMENT" title="Supplier directory" description="Store supplier contacts for purchasing records." />
      {(user.role === "admin" || user.role === "manager") && <form className="panel form-grid" onSubmit={(event) => onSubmit(event, "/api/operations/suppliers", "POST", (form) => ({ ...Object.fromEntries(form), pharmacyId: pharmacyId || form.get("pharmacyId") }), "Supplier added.")}>
        <h2 className="form-title full-field">Add a supplier</h2>
        {user.role === "admin" && !pharmacyId && <SelectField label="Pharmacy" name="pharmacyId" required options={pharmacies.map((p) => [p._id, p.name])} />}
        <Field label="Supplier name" name="name" required />
        <Field label="Email" name="email" type="email" />
        <Field label="Phone" name="phone" />
        <button className="button button-primary" type="submit">Save supplier</button>
      </form>}
      <div className="card-list">{suppliers.map((supplier) => <article className="panel supplier-card" key={supplier._id}><span className="pharmacy-avatar">S</span><div><h2>{supplier.name}</h2><p>{supplier.email || "No email"} · {supplier.phone || "No phone"}</p></div><span className="status-tag neutral-tag">Active</span></article>)}{!suppliers.length && <div className="empty-state">No suppliers recorded yet.</div>}</div>
    </section>
  );
}

function Purchases({ user, pharmacies, purchases, suppliers, inventory, pharmacyId, onSubmit }) {
  return (
    <section className="page content-width">
      <PageHeading eyebrow="PHASE 3 · SUPPLIER & PURCHASE MANAGEMENT" title="Purchase receipts" description="Record received supplier stock with batch and expiry details. Entries add quantities to inventory." />
      <form className="panel form-grid" onSubmit={(event) => onSubmit(event, "/api/operations/purchases", "POST", (form) => ({ pharmacyId: pharmacyId || form.get("pharmacyId"), supplierId: form.get("supplierId"), reference: form.get("reference"), lines: [{ medicineId: form.get("medicineId"), batchNumber: form.get("batchNumber"), expiryDate: form.get("expiryDate"), quantity: Number(form.get("quantity")), unitCost: Number(form.get("unitCost")) }] }), "Purchase received and inventory updated.")}>
        <h2 className="form-title full-field">Record a supplier delivery</h2>
        {user.role === "admin" && !pharmacyId && <SelectField label="Pharmacy" name="pharmacyId" required options={pharmacies.map((p) => [p._id, p.name])} />}
        <SelectField label="Supplier" name="supplierId" required options={suppliers.map((item) => [item._id, item.name])} />
        <Field label="Invoice / purchase reference" name="reference" required />
        <SelectField label="Medicine" name="medicineId" required options={inventory.filter((item) => !item.isDraft).map((item) => [item._id, item.name])} />
        <Field label="Batch number" name="batchNumber" required />
        <Field label="Expiry date" name="expiryDate" type="date" required />
        <Field label="Quantity" name="quantity" type="number" min="1" required />
        <Field label="Unit cost (₹)" name="unitCost" type="number" min="0" step="0.01" required />
        <button className="button button-primary" type="submit">Save purchase receipt</button>
      </form>
      <div className="panel table-panel"><div className="panel-heading"><h2>Purchase history</h2><span>{purchases.length} receipts</span></div><div className="table-scroll"><table><thead><tr><th>Reference</th><th>Supplier</th><th>Date</th><th>Items</th><th>Total</th></tr></thead><tbody>{purchases.map((purchase) => <tr key={purchase._id}><td>{purchase.reference}</td><td>{purchase.supplier?.name}</td><td>{new Date(purchase.receivedAt).toLocaleDateString()}</td><td>{purchase.lines?.length || 0}</td><td>₹{Number(purchase.total).toFixed(2)}</td></tr>)}{!purchases.length && <tr><td colSpan="5" className="empty-cell">No purchases recorded yet.</td></tr>}</tbody></table></div></div>
    </section>
  );
}

function CustomerPrescriptions({ prescriptions, pharmacies, onSubmit }) {
  return (
    <section className="page content-width">
      <PageHeading eyebrow="PHASE 4 · PHARMACIST REVIEW" title="Prescription review requests" description="Uploaded files are stored locally. Do not upload real patient records until secure storage and retention controls are in place." />
      <div className="notice-panel"><strong>Important</strong><p>A review status is not authorization to dispense medicine. This application does not place orders or arrange delivery.</p></div>
      <form className="panel form-grid" encType="multipart/form-data" onSubmit={(event) => onSubmit(event, async (form) => {
        const body = new FormData();
        body.set("pharmacyId", form.get("pharmacyId"));
        body.set("file", form.get("file"));
        await api("/api/operations/prescriptions", { method: "POST", body });
      }, "Prescription review request submitted.")}>
        <h2 className="form-title full-field">Submit prescription document</h2>
        <SelectField label="Pharmacy" name="pharmacyId" required options={pharmacies.map((item) => [item._id, item.name])} />
        <label className="field"><span>PDF, JPEG or PNG · 5 MB maximum</span><input name="file" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" required /></label>
        <button className="button button-primary" type="submit">Submit for review</button>
      </form>
      <div className="panel table-panel"><div className="panel-heading"><h2>My review requests</h2></div><div className="table-scroll"><table><thead><tr><th>Pharmacy</th><th>Submitted</th><th>Status</th><th>Review note</th></tr></thead><tbody>{prescriptions.map((item) => <tr key={item._id}><td>{item.pharmacy?.name}</td><td>{new Date(item.createdAt).toLocaleDateString()}</td><td><span className="status-tag">{item.status}</span></td><td>{item.pharmacistNotes || "Awaiting pharmacist review"}</td></tr>)}{!prescriptions.length && <tr><td colSpan="4" className="empty-cell">No review requests submitted.</td></tr>}</tbody></table></div></div>
    </section>
  );
}

function PrescriptionReviews({ user, prescriptions, onSubmit, onDownload }) {
  return (
    <section className="page content-width">
      <PageHeading eyebrow="PRIVATE VISITOR UPLOADS" title="Prescription uploads" description="These images and contact details are private pharmacy records. Access them only for the stated purpose." />
      <div className="notice-panel"><strong>Important</strong><p>A prescription image is not verified clinical advice, an order, or permission to dispense.</p></div>
      <div className="card-list">{prescriptions.map((item) => <article className="panel review-card" key={item._id}>
        <div className="review-heading"><div><h2>{item.submitterName || item.customer?.name || "Account upload"}</h2><p>{item.submitterPhone || item.customer?.email || "No contact detail"} · {item.pharmacy?.name}</p></div><span className="status-tag">{item.status}</span></div>
        <p>Submitted {new Date(item.createdAt).toLocaleString()} · {item.document?.originalName}</p>
        {["image/jpeg", "image/png"].includes(item.document?.contentType) && <img className="prescription-preview" src={`/api/operations/documents/${item.document._id}/preview`} alt={`Private prescription image submitted by ${item.submitterName || "visitor"}`} loading="lazy" />}
        <div className="row-actions"><button className="button button-outline" type="button" onClick={() => onDownload(item.document?._id)}>Download private document</button>
          {item.status === "pending" && user.role === "pharmacist" && ["approved", "rejected"].map((status) => <button className={status === "approved" ? "button button-primary" : "button button-outline"} key={status} type="button" onClick={() => onSubmit({ preventDefault() {} }, async () => api(`/api/operations/prescriptions/${item._id}`, { method: "PATCH", body: { status } }), `Request marked ${status}.`)}>{status === "approved" ? "Record approved" : "Reject"}</button>)}
        </div>
      </article>)}{!prescriptions.length && <div className="empty-state">No prescription requests are waiting for review.</div>}</div>
    </section>
  );
}

function Sales({ user, pharmacies, sales, inventory, pharmacyId, prescriptions, onSubmit, onNavigate }) {
  const [invoiceToPrint, setInvoiceToPrint] = useState(null);
  const approvedPrescriptions = prescriptions.filter((item) => item.status === "approved");
  useEffect(() => {
    if (!invoiceToPrint) return undefined;
    const clearInvoice = () => setInvoiceToPrint(null);
    window.addEventListener("afterprint", clearInvoice, { once: true });
    window.print();
    return () => window.removeEventListener("afterprint", clearInvoice);
  }, [invoiceToPrint]);
  return (
    <>
      <section className="page content-width">
        <PageHeading eyebrow="PHASE 5 · BILLING & SALES" title="Sales register and invoices" description="Record in-pharmacy sales. Online checkout and payment processing are not enabled." />
        {["admin", "manager", "pharmacist", "staff"].includes(user.role) && <form className="panel form-grid" onSubmit={(event) => onSubmit(event, "/api/operations/sales", "POST", (form) => ({ pharmacyId: pharmacyId || form.get("pharmacyId"), customerEmail: form.get("customerEmail") || undefined, lines: [{ medicineId: form.get("medicineId"), quantity: Number(form.get("quantity")), prescriptionId: form.get("prescriptionId") || undefined }] }), "Invoice recorded and batch inventory deducted.")}>
          <h2 className="form-title full-field">Record a bill</h2>
          {user.role === "admin" && !pharmacyId && <SelectField label="Pharmacy" name="pharmacyId" required options={pharmacies.map((item) => [item._id, item.name])} />}
          <Field label="Customer email" name="customerEmail" type="email" />
          <SelectField label="Medicine" name="medicineId" required options={inventory.filter((item) => !item.isDraft && item.stock > 0).map((item) => [item._id, `${item.name} · stock ${item.stock}${item.requiresPrescription ? " · pharmacist review required" : ""}`])} />
          <Field label="Quantity" name="quantity" type="number" min="1" step="1" required />
          <SelectField label="Approved prescription (if required)" name="prescriptionId" options={approvedPrescriptions.map((item) => [item._id, `${item.customer?.name || "Customer"} · ${new Date(item.createdAt).toLocaleDateString()}`])} />
          <button className="button button-primary" type="submit">Create bill</button>
        </form>}
        <div className="panel table-panel"><div className="panel-heading"><h2>Generated bills</h2><span>{sales.length} recorded</span></div><div className="table-scroll"><table><thead><tr><th>Bill</th><th>Date</th><th>Customer</th><th>Medicines</th><th>Total</th><th>Generated by</th><th>PDF</th></tr></thead><tbody>{sales.map((sale) => <tr key={sale._id}><td>{sale.invoiceNumber}<small>{sale.status}</small></td><td>{new Date(sale.createdAt).toLocaleString()}</td><td>{sale.customer?.name || "Walk-in"}</td><td>{sale.lines?.map((line) => `${line.name} × ${line.quantity}`).join(", ")}</td><td>₹{Number(sale.total).toFixed(2)}</td><td>{sale.recordedBy?.name || "Unknown"}</td><td><button className="text-button" type="button" onClick={() => setInvoiceToPrint(sale)}>Save PDF</button></td></tr>)}{!sales.length && <tr><td colSpan="7" className="empty-cell">No bills recorded yet.</td></tr>}</tbody></table></div></div>
        <button className="text-button" type="button" onClick={() => onNavigate("returns")}>View returns →</button>
      </section>
      {invoiceToPrint && <section className="pdf-sheet" aria-label="Invoice PDF">
        <h1>PharmaConnect · Bill</h1>
        <p>{invoiceToPrint.invoiceNumber} · {new Date(invoiceToPrint.createdAt).toLocaleString()}</p>
        <p>Pharmacy: {invoiceToPrint.pharmacy?.name || "Pharmacy"} · Generated by: {invoiceToPrint.recordedBy?.name || "Staff"}</p>
        <p>Customer: {invoiceToPrint.customer?.name || "Walk-in"}{invoiceToPrint.customer?.email ? ` · ${invoiceToPrint.customer.email}` : ""}</p>
        <table>
          <thead><tr><th>Medicine</th><th>Quantity</th><th>Unit price</th><th>Amount</th></tr></thead>
          <tbody>{invoiceToPrint.lines?.map((line, index) => <tr key={`${line.medicine}-${index}`}><td>{line.name}</td><td>{line.quantity}</td><td>₹{Number(line.unitPrice).toFixed(2)}</td><td>₹{(line.quantity * line.unitPrice).toFixed(2)}</td></tr>)}</tbody>
          <tfoot><tr><th colSpan="3">Total</th><th>₹{Number(invoiceToPrint.total).toFixed(2)}</th></tr></tfoot>
        </table>
        <p>Internal sales record · Not a tax invoice.</p>
      </section>}
    </>
  );
}

function Returns({ user, returns, sales, onSubmit }) {
  const canReview = ["admin", "manager"].includes(user.role);
  return (
    <section className="page content-width">
      <PageHeading eyebrow="PHASE 5 · RETURNS" title="Return requests" description="Record requests and review their status. Approved returns do not automatically restock inventory." />
      {!canReview && <form className="panel form-grid" onSubmit={(event) => onSubmit(event, "/api/operations/returns", "POST", (form) => Object.fromEntries(form), "Return request recorded.")}>
        <h2 className="form-title full-field">Request a return against an invoice</h2>
        <SelectField label="Invoice" name="saleId" required options={sales.map((item) => [item._id, `${item.invoiceNumber} · ₹${Number(item.total).toFixed(2)}`])} />
        <label className="field"><span>Reason</span><textarea name="reason" minLength="3" maxLength="1000" required /></label>
        <button className="button button-primary" type="submit">Submit return request</button>
      </form>}
      <div className="card-list">{returns.map((item) => <article className="panel return-card" key={item._id}><div><h2>{item.sale?.invoiceNumber || "Invoice"}</h2><p>{item.reason}</p><small>{new Date(item.createdAt).toLocaleString()}</small></div><span className="status-tag">{item.status}</span>{canReview && item.status === "requested" && <div className="row-actions">{["approved", "declined"].map((status) => <button className="button button-outline" key={status} type="button" onClick={() => onSubmit({ preventDefault() {} }, async () => api(`/api/operations/returns/${item._id}`, { method: "PATCH", body: { status } }), `Return ${status}.`)}>{status}</button>)}</div>}</article>)}{!returns.length && <div className="empty-state">No return requests recorded.</div>}</div>
    </section>
  );
}

function Reports({ report, period, onPeriod }) {
  return (
    <section className="page content-width">
      <PageHeading eyebrow="PHASE 5 · REPORTS" title="Sales reports" description="Summary of recorded sales and invoices." />
      <label className="field period-picker"><span>Reporting period</span><select value={period} onChange={(event) => onPeriod(event.target.value)}><option value="daily">Today</option><option value="monthly">This month</option></select></label>
      <div className="metric-grid report-metrics"><article className="metric-card"><span>Recorded sales</span><strong>₹{Number(report?.sales || 0).toFixed(2)}</strong></article><article className="metric-card"><span>Invoices</span><strong>{report?.invoices ?? "—"}</strong></article></div>
      <div className="panel table-panel"><div className="panel-heading"><h2>Best-selling medicines</h2></div><div className="table-scroll"><table><thead><tr><th>Medicine</th><th>Quantity</th><th>Sales</th></tr></thead><tbody>{report?.topItems?.map((item) => <tr key={item._id}><td>{item._id}</td><td>{item.quantity}</td><td>₹{Number(item.revenue).toFixed(2)}</td></tr>)}{!report?.topItems?.length && <tr><td colSpan="3" className="empty-cell">No sale data in this period.</td></tr>}</tbody></table></div></div>
    </section>
  );
}

function PharmacyProfile({ pharmacies, onSubmit, onNavigate }) {
  const pharmacy = pharmacies[0];
  const endpoint = pharmacy
    ? `/api/operations/pharmacies/${pharmacy._id}/profile`
    : "/api/operations/pharmacies";
  return (
    <section className="page content-width">
      <PageHeading eyebrow="PUBLIC PHARMACY DETAILS" title="Pharmacy profile" description="These details are shown on the public pharmacy storefront. Keep them accurate and up to date." />
      <form className="panel form-grid" data-preserve-values="true" onSubmit={(event) => onSubmit(event, endpoint, pharmacy ? "PATCH" : "POST", (form) => Object.fromEntries(form), "Pharmacy details saved.")}>
        <h2 className="form-title full-field">{pharmacy ? "Update shop details" : "Set up your one shop"}</h2>
        <Field label="Shop name" name="name" defaultValue={pharmacy?.name || ""} minLength="2" maxLength="150" required />
        <Field label="Pharmacy licence number" name="licenseNumber" defaultValue={pharmacy?.licenseNumber || ""} maxLength="100" required />
        <Field label="Full address" name="address" defaultValue={pharmacy?.address || ""} maxLength="500" required />
        <Field label="City" name="city" defaultValue={pharmacy?.city || ""} maxLength="120" />
        <Field label="Area" name="area" defaultValue={pharmacy?.area || ""} maxLength="120" />
        <Field label="Phone" name="phone" type="tel" defaultValue={pharmacy?.phone || ""} maxLength="24" />
        <Field label="Email" name="email" type="email" defaultValue={pharmacy?.email || ""} maxLength="254" />
        <GoogleMapPicker
          key={pharmacy?._id || "new-pharmacy"}
          initialLatitude={pharmacy?.latitude}
          initialLongitude={pharmacy?.longitude}
        />
        <button className="button button-primary full-field" type="submit">Save pharmacy profile</button>
      </form>
      {pharmacy && <div className="panel pharmacy-setup-prompt"><div><h2 className="form-title">{pharmacy.name}</h2><p>One pharmacy profile is available for this admin account.</p></div><button className="button button-outline" type="button" onClick={() => onNavigate("inventory")}>Manage medicines</button></div>}
    </section>
  );
}

function Team({ user, users, pharmacies, onSubmit }) {
  return (
    <section className="page content-width">
      <PageHeading eyebrow="PHASE 1 · ACCOUNT ACCESS" title="Manage users and staff" description="Review registered accounts, change roles or pharmacy assignments, and deactivate access. Public sign-up can only create customer accounts." />
      <form className="panel form-grid" onSubmit={(event) => onSubmit(event, "/api/auth/staff", "POST", (form) => ({ ...Object.fromEntries(form), pharmacy: form.get("pharmacy") || null }), "Staff account created.")}>
        <h2 className="form-title full-field">Create staff account</h2>
        <Field label="Name" name="name" minLength="2" required />
        <Field label="Email" name="email" type="email" required />
        <Field label="Temporary password (12+ characters)" name="password" type="password" minLength="12" required />
        <SelectField label="Role" name="role" required options={["manager", "pharmacist", "staff"].map((role) => [role, role])} />
        <SelectField label="Assigned pharmacy" name="pharmacy" options={pharmacies.map((item) => [item._id, item.name])} />
        <button className="button button-primary" type="submit">Create account</button>
      </form>
      <p className="field-note">Signed in as {user.name}. Provide staff credentials securely; do not share passwords in chat or source control. At least one active administrator must remain.</p>
      <div className="panel table-panel">
        <div className="panel-heading"><h2>User accounts</h2><span>{users.length} accounts</span></div>
        <div className="table-scroll"><table><thead><tr><th>User</th><th>Role</th><th>Assigned pharmacy</th><th>Access</th><th>Update</th></tr></thead><tbody>
          {users.map((account) => <tr key={`${account.id}-${account.role}-${account.isActive}-${account.pharmacy || ""}`}>
            <td><strong>{account.name}</strong><small>{account.email}</small></td>
            <td colSpan="4">
              {account.role === "admin" ? <span className="status-tag">Single administrator account</span> :
              <form className="account-management-row" onSubmit={(event) => onSubmit(event, `/api/auth/users/${account.id}`, "PATCH", (form) => ({
                role: form.get("role"),
                pharmacy: form.get("pharmacy") || null,
                isActive: form.get("isActive") === "on",
              }), "User access updated.")}>
                <SelectField label="Role" name="role" defaultValue={account.role} options={["customer", "manager", "pharmacist", "staff"].map((role) => [role, role])} />
                <SelectField label="Assigned pharmacy" name="pharmacy" defaultValue={account.pharmacy || ""} options={pharmacies.map((item) => [item._id, item.name])} />
                <label className="check-field"><input name="isActive" type="checkbox" defaultChecked={account.isActive} /><span>{account.isActive ? "Active" : "Inactive"}</span></label>
                <button className="button button-outline" type="submit" disabled={account.id === user.id}>Save</button>
              </form>}
            </td>
          </tr>)}
          {!users.length && <tr><td colSpan="5" className="empty-cell">No user accounts found.</td></tr>}
        </tbody></table></div>
      </div>
    </section>
  );
}

function AuditTrail({ rows }) {
  return (
    <section className="page content-width">
      <PageHeading eyebrow="PHASE 6 · ACCOUNTABILITY" title="Audit log" description="Recent operational events. This log is not a tamper-proof compliance archive." />
      <div className="panel table-panel"><div className="table-scroll"><table><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Record</th></tr></thead><tbody>{rows.map((row) => <tr key={row._id}><td>{new Date(row.createdAt).toLocaleString()}</td><td>{row.actor?.name || "System"}</td><td>{row.action}</td><td>{row.entity} {row.entityId}</td></tr>)}{!rows.length && <tr><td colSpan="4" className="empty-cell">No audit events recorded.</td></tr>}</tbody></table></div></div>
    </section>
  );
}

function PageHeading({ eyebrow, title, description }) {
  return <div className="page-heading"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{description && <p>{description}</p>}</div>;
}

function Field({ label, name, type = "text", ...props }) {
  return <label className="field"><span>{label}</span><input name={name} type={type} {...props} /></label>;
}

function SelectField({ label, name, options, ...props }) {
  return <label className="field"><span>{label}</span><select name={name} {...props}><option value="">Choose…</option>{options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>;
}

export default App;
