import ModuleCard from "../../components/common/ModuleCard.jsx";
import { HospitalIllustration } from "./PublicFacilitiesPage.jsx";

const ServiceHomePage = ({ pharmacies, hospitals, labs, onOpen }) => {
  const modules = [
    ["hospitals", "Hospital", "Hospital location, doctor qualifications, consultation fees, tests, and room charges.", `${hospitals.length} ${hospitals.length === 1 ? "hospital" : "hospitals"} listed`],
    ["pharmacy", "Pharmacy", "Medicines and medical-store products, prices, stock, expiry, and store contact details.", pharmacies.length ? "Open pharmacy catalogue" : "Pharmacy details are being set up"],
    ["labs", "Lab", "Diagnostic tests, fees, and expected result turnaround times.", `${labs.length} ${labs.length === 1 ? "lab" : "labs"} listed`],
  ];
  return (
    <section className="module-home content-width">
      <div className="module-home-services" id="service-modules">
        <div className="module-home-section-title"><div><span className="eyebrow">OUR SERVICES</span><h2>Choose a service</h2></div><span>Three ways to find the care you need</span></div>
        <div className="module-grid">
          {modules.map(([key, title, description, status]) => (
            <ModuleCard
              key={key}
              module={key}
              title={title}
              description={description}
              status={status}
              icon={key === "pharmacy" ? "+" : key === "hospitals" ? "H" : "L"}
              onClick={() => onOpen(key === "pharmacy" ? "catalog" : key)}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

export default ServiceHomePage;
