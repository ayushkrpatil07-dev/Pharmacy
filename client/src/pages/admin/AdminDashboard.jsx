import ModuleCard from "../../components/common/ModuleCard.jsx";
import { PageHeading } from "../../components/common/FormFields.jsx";

const modules = [
  ["hospital-admin", "hospitals", "Hospital", "Manage doctors, consultation and room fees, and diagnostic services.", "H"],
  ["inventory", "pharmacy", "Pharmacy", "Manage medicines and medical-store products, prices, stock, and expiry.", "+"],
  ["lab-admin", "labs", "Lab", "Manage diagnostic tests, fees, and expected result times.", "L"],
];

const AdminDashboard = ({ user, onNavigate }) => {
  return (
    <section className="page content-width admin-overview">
      <PageHeading eyebrow="HEALTH SERVICES WORKSPACE" title={`Welcome, ${user.name.split(" ")[0]}`} description="Choose a service to manage its information." />
      <div className="module-grid" aria-label="Health service modules">
        {modules.map(([tab, module, title, description, icon]) => (
          <ModuleCard
            key={tab}
            module={module}
            title={title}
            description={description}
            icon={icon}
            status={`Manage ${title.toLowerCase()}`}
            onClick={() => onNavigate(tab)}
          />
        ))}
      </div>
    </section>
  );
};

export const StaffDashboard = ({ data, loading, onNavigate, user }) => {
  const cards = [
    ["Active products", data?.medicines ?? "—", "inventory"],
    ["Low stock", data?.lowStock ?? "—", "inventory"],
    ["Batches nearing expiry", data?.expiringBatches ?? "—", "inventory"],
    ["Open enquiries", data?.openEnquiries ?? "—", "enquiries"],
    ["Today's invoices", data?.todaysInvoices ?? "—", "sales"],
  ];
  if (["manager", "pharmacist"].includes(user.role)) {
    cards.splice(4, 0, ["Pending prescription reviews", data?.pendingPrescriptions ?? "—", "prescriptions"]);
  }
  return (
    <section className="page content-width">
      <PageHeading eyebrow="PHARMACY OPERATIONS" title={`Good day, ${user.name.split(" ")[0]}`} description="A single workspace for catalogue, inventory, pharmacist review, billing and reports." />
      {loading && <p className="muted">Refreshing your workspace…</p>}
      <div className="metric-grid">{cards.map(([label, value, tab]) => <button className="metric-card" key={label} type="button" onClick={() => onNavigate(tab)}><span>{label}</span><strong>{value}</strong><small>Open section →</small></button>)}</div>
      <div className="panel dashboard-revenue"><span>Today's recorded sales</span><strong>₹{Number(data?.todaysSales || 0).toFixed(2)}</strong><small>Internal records only; payment processing is not enabled.</small></div>
      <div className="notice-panel"><strong>Compliance notice</strong><p>This application does not verify pharmacy licences, pharmacist credentials, or regulatory compliance. A prescription review status is not authorization to dispense.</p></div>
    </section>
  );
};

export default AdminDashboard;
