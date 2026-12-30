import { Field, PageHeading, SelectField } from "../../components/common/FormFields.jsx";

const SupplierDirectoryPage = ({ user, pharmacies, suppliers, pharmacyId, onSubmit }) => {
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
};

const PurchaseReceiptsPage = ({ user, pharmacies, purchases, suppliers, inventory, pharmacyId, onSubmit }) => {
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
};

export { SupplierDirectoryPage, PurchaseReceiptsPage };
