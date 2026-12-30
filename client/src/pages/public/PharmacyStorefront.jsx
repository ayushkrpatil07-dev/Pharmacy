import Brand from "../../components/layout/Brand.jsx";
import { Field, PageHeading } from "../../components/common/FormFields.jsx";
import { api } from "../../lib/api.js";
import { catalogFilters } from "../../constants/productCategories.js";
import { formatFacilityAddress } from "./PublicFacilitiesPage.jsx";

const StorefrontHero = ({ pharmacy, onContact, onUpload, onBack }) => {
  const fullAddress = [...new Set([formatFacilityAddress(pharmacy?.address, pharmacy?.city), pharmacy?.area].filter(Boolean))].join(", ");
  return (
    <section className="storefront-hero content-width">
      <div className="storefront-copy">
        <span className="eyebrow">YOUR LOCAL PHARMACY</span>
        <h1>{pharmacy?.name || "PharmaConnect"}</h1>
        <p>Browse medicines and medical-store products, check prices and availability, then prepare a selection estimate.</p>
        <div className="storefront-actions">
          <button className="button button-outline" type="button" onClick={onBack}>All modules</button>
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
        <button className="text-button" type="button" onClick={onContact} disabled={!pharmacy}>Contact pharmacy</button>
      </aside>
    </section>
  );
};

const PublicPrescriptionUpload = ({ onSubmit, onBack, pharmacyReady }) => {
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
};

const MedicineCatalog = ({ catalog, selectedMedicines, selectedMedicineIds, onToggleMedicine, onQuantity, search, onSearch, category, onCategory, pharmacies, onContact }) => {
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
};

const FeaturedMedicines = ({ title, medicines, emptyText }) => {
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
};

const PharmacistContact = ({ pharmacy, onContact }) => {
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
};

export { StorefrontHero, PublicPrescriptionUpload, MedicineCatalog };
