import { useEffect, useMemo, useState } from "react";
import { Field, PageHeading, SelectField } from "./components/common/FormFields.jsx";
import Brand from "./components/layout/Brand.jsx";
import { api } from "./lib/api.js";
import AdminDashboard, { StaffDashboard } from "./pages/admin/AdminDashboard.jsx";
import CareFacilityManager from "./pages/admin/CareFacilityManager.jsx";
import { PublicHospitals, PublicLabs } from "./pages/public/PublicFacilitiesPage.jsx";
import ServiceHomePage from "./pages/public/ServiceHomePage.jsx";
import { StorefrontHero, PublicPrescriptionUpload, MedicineCatalog } from "./pages/public/PharmacyStorefront.jsx";
import { InventoryPage } from "./pages/pharmacy/InventoryPage.jsx";
import { SupplierDirectoryPage, PurchaseReceiptsPage } from "./pages/pharmacy/ProcurementPages.jsx";
import { CustomerPrescriptionPage, PrescriptionUploadsPage } from "./pages/pharmacy/PrescriptionPages.jsx";
import { SalesRegisterPage, ReturnsPage } from "./pages/pharmacy/SalesPages.jsx";
import { EnquiriesPage, ReportsPage, PharmacyProfilePage, TeamManagementPage, AuditTrailPage } from "./pages/pharmacy/WorkspacePages.jsx";

const staffNavigation = [["inventory", "Medicines"]];
const adminNavigation = [["dashboard", "Overview"], ["hospital-admin", "Hospital"], ["inventory", "Pharmacy"], ["lab-admin", "Lab"], ["profile", "Pharmacy details"], ["prescriptions", "Prescription uploads"], ["enquiries", "Contact messages"]];

const navigationIcon = (key) => {
  return ({
    dashboard: "⌂",
    "hospital-admin": "✚",
    inventory: "▣",
    "lab-admin": "⌕",
    profile: "⚙",
    prescriptions: "▤",
    enquiries: "✉",
  })[key] || "•";
};

const App = () => {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authView, setAuthView] = useState("login");
  const [adminMode, setAdminMode] = useState(false);
  const [adminSetupAvailable, setAdminSetupAvailable] = useState(false);
  const [adminSetupStatusError, setAdminSetupStatusError] = useState("");
  const [activeTab, setActiveTab] = useState("home");
  const [catalog, setCatalog] = useState([]);
  const [pharmacies, setPharmacies] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [labs, setLabs] = useState([]);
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
          setActiveTab("dashboard");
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
    api("/api/hospitals")
      .then((result) => active && setHospitals(result.data))
      .catch((error) => active && setNotice(error.message));
    api("/api/labs")
      .then((result) => active && setLabs(result.data))
      .catch((error) => active && setNotice(error.message));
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
    if (activeTab === "dashboard" && user.role === "admin") {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    const load = async () => {
      if (activeTab === "dashboard") return { dashboard: await api(`/api/operations/dashboard${scopeQuery}`) };
      if (activeTab === "hospital-admin") return { hospitals: await api("/api/operations/hospitals") };
      if (activeTab === "lab-admin") return { labs: await api("/api/operations/labs") };
      if (activeTab === "enquiries") return { enquiries: await api(`/api/operations/enquiries${scopeQuery}`) };
      if (activeTab === "inventory") {
        if (user.role === "admin") {
          const [inventory, dashboard] = await Promise.all([
            api(`/api/operations/inventory${scopeQuery}`),
            api(`/api/operations/dashboard${scopeQuery}`),
          ]);
          return { inventory, dashboard };
        }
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

  const submit = async (event, action, successMessage) => {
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
  };

  const authenticate = async (event) => {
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
      setActiveTab("dashboard");
      setAdminMode(false);
      setAuthView("");
    } catch (error) {
      setAuthError(error.message);
    }
  };

  const createAdminAccount = async (event) => {
    event.preventDefault();
    setAuthError("");
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const result = await api("/api/auth/admin-setup", { method: "POST", body: values });
      setUser(result.user);
      setRecords({});
      setActiveTab("dashboard");
      setAdminSetupAvailable(false);
      setAdminMode(false);
      setAuthView("");
    } catch (error) {
      setAuthError(error.message);
    }
  };

  const logout = async () => {
    await api("/api/auth/logout", { method: "POST" });
    setUser(null);
    setRecords({});
    setActiveTab("home");
    setSearch("");
    setCategory("All products");
    setAuthView("login");
    setAdminMode(false);
    setNotice("");
  };

  const toggleMedicine = (medicineId) => {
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
  };

  const updateMedicineQuantity = (medicineId, quantity, maxStock) => {
    const parsed = Number(quantity);
    if (!Number.isInteger(parsed) || parsed < 1) return;
    setSelectedQuantities((current) => ({ ...current, [medicineId]: Math.min(parsed, maxStock) }));
  };

  const mutate = async (action, successMessage) => {
    setNotice("");
    try {
      await action();
      setNotice(successMessage);
      setRevision((value) => value + 1);
    } catch (error) {
      setNotice(error.message);
    }
  };

  const downloadDocument = async (documentId) => {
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
  };

  const runApi = (event, endpoint, method, makeBody, success) => {
    if (typeof endpoint === "function") return submit(event, endpoint, method);
    return submit(event, async (form) => {
      await api(endpoint, { method, body: makeBody ? makeBody(form) : Object.fromEntries(form) });
    }, success);
  };

  const catalogueView = (
    <MedicineCatalog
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
          ? (event) => { event.preventDefault(); setActiveTab("dashboard"); }
          : (event) => { event.preventDefault(); setAdminMode(false); setActiveTab("home"); }} />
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
            <span><strong>{user.name}</strong><small>{user.role === "admin" ? "Super admin" : user.role}</small><small>{user.role === "customer" ? "Customer space" : "Health services workspace"}</small></span>
          </div>
          <nav className="sidebar-nav" aria-label="Workspace navigation">
            {navigation.map(([key, label]) => (
              <button className={activeTab === key ? "nav-tab active" : "nav-tab"} key={key} onClick={() => { setActiveTab(key); setNotice(""); }} type="button">
                <span className="nav-tab-icon" aria-hidden="true">{navigationIcon(key)}</span><span>{label}</span>
              </button>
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
          {activeTab === "home" ? (
            <ServiceHomePage
              pharmacies={pharmacies}
              hospitals={hospitals}
              labs={labs}
              onOpen={setActiveTab}
            />
          ) : activeTab === "hospitals" ? (
            <PublicHospitals hospitals={hospitals} onBack={() => setActiveTab("home")} />
          ) : activeTab === "labs" ? (
            <PublicLabs labs={labs} onBack={() => setActiveTab("home")} />
          ) : activeTab === "enquiry" ? (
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
          ) : (
            <>
              <StorefrontHero
                pharmacy={pharmacies[0]}
                onContact={() => setActiveTab("enquiry")}
                onUpload={() => setActiveTab("prescription-upload")}
                onBack={() => setActiveTab("home")}
              />
              {catalogueView}
            </>
          )}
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
        user.role === "admin"
          ? <AdminDashboard user={user} onNavigate={setActiveTab} />
          : <StaffDashboard data={records.dashboard?.data} loading={loading} onNavigate={setActiveTab} user={user} />
      ) : activeTab === "hospital-admin" ? (
        <CareFacilityManager type="hospital" facilities={records.hospitals?.data || []} onSubmit={runApi} onMutate={mutate} />
      ) : activeTab === "lab-admin" ? (
        <CareFacilityManager type="lab" facilities={records.labs?.data || []} onSubmit={runApi} onMutate={mutate} />
      ) : activeTab === "enquiries" ? (
        <EnquiriesPage rows={records.enquiries?.data || []} onSubmit={runApi} />
      ) : activeTab === "inventory" ? (
        <InventoryPage
          user={user}
          inventory={records.inventory?.data || []}
          pharmacies={pharmacies}
          pharmaciesLoaded={pharmaciesLoaded}
          pharmacyId={selectedPharmacyId}
          dashboard={records.dashboard?.data}
          onSubmit={runApi}
          onMutate={mutate}
          onNavigate={setActiveTab}
        />
      ) : activeTab === "suppliers" ? (
        <SupplierDirectoryPage user={user} pharmacies={pharmacies} suppliers={records.suppliers?.data || []} pharmacyId={selectedPharmacyId} onSubmit={runApi} />
      ) : activeTab === "purchases" ? (
        <PurchaseReceiptsPage user={user} pharmacies={pharmacies} purchases={records.purchases?.data || []} suppliers={records.suppliers?.data || []} inventory={records.inventory?.data || []} pharmacyId={selectedPharmacyId} onSubmit={runApi} />
      ) : activeTab === "prescriptions" ? (
        isCustomer ? (
          <CustomerPrescriptionPage prescriptions={records.prescriptions?.data || []} pharmacies={pharmacies} pharmacyId={selectedPharmacyId} onSubmit={submit} />
        ) : (
          <PrescriptionUploadsPage user={user} prescriptions={records.prescriptions?.data || []} onSubmit={runApi} onDownload={downloadDocument} />
        )
      ) : activeTab === "sales" ? (
        <SalesRegisterPage user={user} pharmacies={pharmacies} sales={records.sales?.data || []} inventory={records.inventory?.data || []} pharmacyId={selectedPharmacyId} prescriptions={records.prescriptions?.data || []} onSubmit={runApi} onNavigate={setActiveTab} />
      ) : activeTab === "returns" ? (
        <ReturnsPage user={user} returns={records.returns?.data || []} sales={records.sales?.data || []} onSubmit={runApi} />
      ) : activeTab === "reports" ? (
        <ReportsPage report={records.reports?.data} period={reportPeriod} onPeriod={setReportPeriod} />
      ) : activeTab === "profile" ? (
        <PharmacyProfilePage pharmacies={records.pharmacies?.data || []} onSubmit={runApi} onNavigate={setActiveTab} />
      ) : activeTab === "team" ? (
        <TeamManagementPage user={user} users={records.users?.data || []} pharmacies={pharmacies} onSubmit={runApi} />
      ) : activeTab === "audit" ? (
        <AuditTrailPage rows={records.audit?.data || []} />
      ) : (
        <section className="page content-width"><p>Choose a workspace section from the navigation.</p></section>
      )}

      {(user || !adminMode) && <footer className="footer">
        <Brand footer />
        <p>Confirm services, prices, and availability directly with each facility. This site does not process bookings, orders, or payments.</p>
        <a href="#top" onClick={(event) => { event.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Back to top ↑</a>
      </footer>}
      </div>
    </div>
  );
};







































export default App;
