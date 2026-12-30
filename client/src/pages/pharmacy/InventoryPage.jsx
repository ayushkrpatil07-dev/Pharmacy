import { useState } from "react";
import { Field, PageHeading, SelectField } from "../../components/common/FormFields.jsx";
import { api } from "../../lib/api.js";
import { categories } from "../../constants/productCategories.js";
import PharmacyOverview from "../admin/PharmacyOverview.jsx";

const InventoryPage = ({ user, inventory, pharmacies, pharmaciesLoaded, pharmacyId, dashboard, onSubmit, onMutate, onNavigate }) => {
  const [editing, setEditing] = useState(null);
  const pharmacyDataPending = user.role === "admin" && !pharmaciesLoaded;
  const pharmacySetupNeeded = user.role === "admin" && pharmaciesLoaded && pharmacies.length === 0;
  return (
    <section className="page content-width">
      <PageHeading eyebrow="PHARMACY INVENTORY" title="Medicines & products" description="Add medicines and everyday medical-store products with clear categories." />
      {user.role === "admin" && dashboard && <PharmacyOverview data={dashboard} onNavigate={onNavigate} />}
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
};

export { InventoryPage };
