import { Field, PageHeading, SelectField } from "../../components/common/FormFields.jsx";
import { formatFacilityAddress } from "../public/PublicFacilitiesPage.jsx";

const EnquiriesPage = ({ rows, onSubmit }) => {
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
};

const ReportsPage = ({ report, period, onPeriod }) => {
  return (
    <section className="page content-width">
      <PageHeading eyebrow="PHASE 5 · REPORTS" title="Sales reports" description="Summary of recorded sales and invoices." />
      <label className="field period-picker"><span>Reporting period</span><select value={period} onChange={(event) => onPeriod(event.target.value)}><option value="daily">Today</option><option value="monthly">This month</option></select></label>
      <div className="metric-grid report-metrics"><article className="metric-card"><span>Recorded sales</span><strong>₹{Number(report?.sales || 0).toFixed(2)}</strong></article><article className="metric-card"><span>Invoices</span><strong>{report?.invoices ?? "—"}</strong></article></div>
      <div className="panel table-panel"><div className="panel-heading"><h2>Best-selling medicines</h2></div><div className="table-scroll"><table><thead><tr><th>Medicine</th><th>Quantity</th><th>Sales</th></tr></thead><tbody>{report?.topItems?.map((item) => <tr key={item._id}><td>{item._id}</td><td>{item.quantity}</td><td>₹{Number(item.revenue).toFixed(2)}</td></tr>)}{!report?.topItems?.length && <tr><td colSpan="3" className="empty-cell">No sale data in this period.</td></tr>}</tbody></table></div></div>
    </section>
  );
};

const PharmacyProfilePage = ({ pharmacies, onSubmit, onNavigate }) => {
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
        <Field label="Area" name="area" defaultValue={pharmacy?.area || ""} maxLength="120" />
        <Field label="Phone" name="phone" type="tel" defaultValue={pharmacy?.phone || ""} maxLength="24" />
        <Field label="Email" name="email" type="email" defaultValue={pharmacy?.email || ""} maxLength="254" />
        <Field label="Full address" name="address" defaultValue={formatFacilityAddress(pharmacy?.address, pharmacy?.city)} maxLength="500" autoComplete="street-address" required />
        <button className="button button-primary full-field" type="submit">Save pharmacy profile</button>
      </form>
      {pharmacy && <div className="panel pharmacy-setup-prompt"><div><h2 className="form-title">{pharmacy.name}</h2><p>One pharmacy profile is available for this admin account.</p></div><button className="button button-outline" type="button" onClick={() => onNavigate("inventory")}>Manage medicines</button></div>}
    </section>
  );
};

const TeamManagementPage = ({ user, users, pharmacies, onSubmit }) => {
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
};

const AuditTrailPage = ({ rows }) => {
  return (
    <section className="page content-width">
      <PageHeading eyebrow="PHASE 6 · ACCOUNTABILITY" title="Audit log" description="Recent operational events. This log is not a tamper-proof compliance archive." />
      <div className="panel table-panel"><div className="table-scroll"><table><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Record</th></tr></thead><tbody>{rows.map((row) => <tr key={row._id}><td>{new Date(row.createdAt).toLocaleString()}</td><td>{row.actor?.name || "System"}</td><td>{row.action}</td><td>{row.entity} {row.entityId}</td></tr>)}{!rows.length && <tr><td colSpan="4" className="empty-cell">No audit events recorded.</td></tr>}</tbody></table></div></div>
    </section>
  );
};

export { EnquiriesPage, ReportsPage, PharmacyProfilePage, TeamManagementPage, AuditTrailPage };
