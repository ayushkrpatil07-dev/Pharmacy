import { PageHeading, SelectField } from "../../components/common/FormFields.jsx";
import { api } from "../../lib/api.js";

const CustomerPrescriptionPage = ({ prescriptions, pharmacies, onSubmit }) => {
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
};

const PrescriptionUploadsPage = ({ user, prescriptions, onSubmit, onDownload }) => {
  return (
    <section className="page content-width">
      <PageHeading eyebrow="PRIVATE VISITOR UPLOADS" title="Prescription uploads" description="These images and contact details are private pharmacy records. Access them only for the stated purpose." />
      <div className="notice-panel"><strong>Important</strong><p>A prescription image is not verified clinical advice, an order, or permission to dispense.</p></div>
      <div className="card-list">{prescriptions.map((item) => <article className="panel review-card" key={item._id}>
        <div className="review-heading"><div><h2>{item.submitterName || item.customer?.name || "Account upload"}</h2><p>{item.submitterPhone || item.customer?.email || "No contact detail"} · {item.pharmacy?.name}</p></div><span className="status-tag">{item.status}</span></div>
        <p>Submitted {new Date(item.createdAt).toLocaleString()} · {item.document?.originalName}</p>
        {["image/jpeg", "image/png"].includes(item.document?.contentType) && <img className="prescription-preview" src={`/api/operations/documents/${item.document._id}/preview`} alt={`Private prescription image submitted by ${item.submitterName || "visitor"}`} loading="lazy" />}
        <div className="row-actions"><button className="button button-outline" type="button" onClick={() => onDownload(item.document?._id)}>Download private document</button>
          {item.status === "pending" && user.role === "pharmacist" && ["approved", "rejected"].map((status) => <button className={status === "approved" ? "button button-primary" : "button button-outline"} key={status} type="button" onClick={() => onSubmit({ preventDefault: () => {} }, async () => api(`/api/operations/prescriptions/${item._id}`, { method: "PATCH", body: { status } }), `Request marked ${status}.`)}>{status === "approved" ? "Record approved" : "Reject"}</button>)}
        </div>
      </article>)}{!prescriptions.length && <div className="empty-state">No prescription requests are waiting for review.</div>}</div>
    </section>
  );
};

export { CustomerPrescriptionPage, PrescriptionUploadsPage };
