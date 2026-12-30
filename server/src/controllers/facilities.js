import mongoose from "mongoose";
import Hospital from "../models/Hospital.js";
import Lab from "../models/Lab.js";
import { recordAudit } from "../services/audit.js";

const createFacilityController = ({ Model, label, validate, singleActive = false }) => {
  const entity = label[0].toUpperCase() + label.slice(1);

  return {
    publicList: async (_request, response, next) => {
      try {
        const data = await Model.find({ isActive: true }).select("-latitude -longitude").sort({ name: 1 }).lean();
        response.json({ data });
      } catch (error) {
        next(error);
      }
    },
    list: async (_request, response, next) => {
      try {
        const data = await Model.find({ isActive: true }).select("-latitude -longitude").sort({ name: 1 }).lean();
        response.json({ data });
      } catch (error) {
        next(error);
      }
    },
    create: async (request, response, next) => {
      try {
        const errorMessage = validate(request.body || {});
        if (errorMessage) return response.status(400).json({ error: errorMessage });
        if (singleActive && await Model.exists({ isActive: true })) {
          return response.status(409).json({ error: "Only one active hospital can be listed at a time. Update the existing hospital instead." });
        }
        const facility = await Model.create(normalizeFacility(request.body, label));
        await recordAudit({
          actor: request.user.id,
          action: `${label}.created`,
          entity,
          entityId: facility.id,
        });
        response.status(201).json({ data: facility });
      } catch (error) {
        if (singleActive && error?.code === 11000) {
          return response.status(409).json({ error: "Only one active hospital can be listed at a time. Update the existing hospital instead." });
        }
        next(error);
      }
    },
    update: async (request, response, next) => {
      try {
        if (!mongoose.isValidObjectId(request.params.id)) {
          return response.status(400).json({ error: `Invalid ${label} id.` });
        }
        const errorMessage = validate(request.body || {});
        if (errorMessage) return response.status(400).json({ error: errorMessage });
        const facility = await Model.findOneAndUpdate(
          { _id: request.params.id, isActive: true },
          normalizeFacility(request.body, label),
          { new: true, runValidators: true },
        );
        if (!facility) return response.status(404).json({ error: `${entity} not found.` });
        await recordAudit({
          actor: request.user.id,
          action: `${label}.updated`,
          entity,
          entityId: facility.id,
        });
        response.json({ data: facility });
      } catch (error) {
        next(error);
      }
    },
    archive: async (request, response, next) => {
      try {
        if (!mongoose.isValidObjectId(request.params.id)) {
          return response.status(400).json({ error: `Invalid ${label} id.` });
        }
        const facility = await Model.findOneAndUpdate(
          { _id: request.params.id, isActive: true },
          { isActive: false },
          { new: true },
        );
        if (!facility) return response.status(404).json({ error: `${entity} not found.` });
        await recordAudit({
          actor: request.user.id,
          action: `${label}.archived`,
          entity,
          entityId: facility.id,
        });
        response.status(204).end();
      } catch (error) {
        next(error);
      }
    },
  };
};

const validateHospital = (input) => {
  const commonError = validateCommon(input);
  if (commonError) return commonError;
  if (!validSampleFlag(input.isSample)) return "Choose whether this listing contains example information.";
  if (typeof input.doctorName !== "string" || input.doctorName.length > 120 ||
      typeof input.doctorEducation !== "string" || input.doctorEducation.length > 200 ||
      typeof input.doctorDegree !== "string" || input.doctorDegree.length > 120) {
    return "Check the main doctor's name, education, and degree.";
  }
  if (!validOptionalMoney(input.firstVisitFee) || !validOptionalMoney(input.followUpFee)) {
    return "Doctor consultation fees must be non-negative amounts.";
  }
  if (!Array.isArray(input.diagnostics) || input.diagnostics.length > 30 ||
      input.diagnostics.some((item) =>
        !item || typeof item.name !== "string" || item.name.trim().length < 2 ||
        item.name.length > 120 || !validMoney(item.fee) ||
        typeof item.resultTime !== "string" || !item.resultTime.trim() || item.resultTime.length > 100)) {
    return "Add hospital tests with a name, non-negative fee, and expected result time.";
  }
  if (!Array.isArray(input.roomCharges) || input.roomCharges.length > 30 ||
      input.roomCharges.some((item) =>
        !item || typeof item.name !== "string" || item.name.trim().length < 2 ||
        item.name.length > 120 || !validMoney(item.fee))) {
    return "Add room charges with a room name and non-negative daily fee.";
  }
  return "";
};

const validateLab = (input) => {
  const commonError = validateCommon(input);
  if (commonError) return commonError;
  if (!validSampleFlag(input.isSample)) return "Choose whether this listing contains example information.";
  if (!Array.isArray(input.tests) || input.tests.length > 100 ||
      input.tests.some((item) =>
        !item || typeof item.name !== "string" || item.name.trim().length < 2 ||
        item.name.length > 120 || !validMoney(item.fee) ||
        typeof item.resultTime !== "string" || !item.resultTime.trim() || item.resultTime.length > 100)) {
    return "Add lab tests with a name, non-negative fee, and result time.";
  }
  return "";
};

const validateCommon = (input) => {
  if (typeof input.name !== "string" || input.name.trim().length < 2 || input.name.length > 150) {
    return "Enter a facility name with at least two characters.";
  }
  if (typeof input.address !== "string" || input.address.trim().length < 3 || input.address.length > 500) {
    return "Enter a full facility address.";
  }
  if (input.city !== undefined && (typeof input.city !== "string" || input.city.length > 120)) {
    return "Enter a valid city.";
  }
  if (input.phone !== undefined && (typeof input.phone !== "string" || input.phone.length > 24)) {
    return "Enter a valid phone number.";
  }
  return "";
};

const validMoney = (value) => {
  return value !== "" && value !== null && Number.isFinite(Number(value)) && Number(value) >= 0;
};

const validOptionalMoney = (value) => {
  return value === undefined || value === null || value === "" || validMoney(value);
};

const validSampleFlag = (value) => {
  return value === undefined || typeof value === "boolean" || value === "true" || value === "false";
};

const normalizeFacility = (input, label) => {
  const { name, address, city, phone } = input;
  const facility = {
    name: name.trim(),
    address: address.trim(),
    city: typeof city === "string" ? city.trim() : "",
    phone: typeof phone === "string" ? phone.trim() : "",
    isSample: input.isSample === true || input.isSample === "true",
  };
  if (Array.isArray(input.tests)) {
    facility.tests = input.tests.map(({ name: testName, fee, resultTime }) => ({
      name: testName.trim(),
      fee: Number(fee),
      resultTime: resultTime.trim(),
    }));
  }
  if (Array.isArray(input.diagnostics)) {
    facility.diagnostics = input.diagnostics.map(({ name: serviceName, fee, resultTime }) => ({
      name: serviceName.trim(),
      fee: Number(fee),
      resultTime: resultTime.trim(),
    }));
  }
  if (label === "hospital") {
    facility.singletonKey = "primary";
    if (Array.isArray(input.roomCharges)) {
      facility.roomCharges = input.roomCharges.map(({ name: roomName, fee }) => ({
        name: roomName.trim(),
        fee: Number(fee),
      }));
      facility.roomFees = { icu: null, normalRoom: null, acRoom: null, generalWard: null };
    }
  }
  if (input.roomFees && !(label === "hospital" && Array.isArray(input.roomCharges))) {
    facility.roomFees = Object.fromEntries(
      ["icu", "normalRoom", "acRoom", "generalWard"].map((key) => [
        key,
        input.roomFees[key] === "" || input.roomFees[key] === undefined || input.roomFees[key] === null
          ? null
          : Number(input.roomFees[key]),
      ]),
    );
  }
  for (const key of ["doctorName", "doctorEducation", "doctorDegree"]) {
    if (typeof input[key] === "string") facility[key] = input[key].trim();
  }
  for (const key of ["firstVisitFee", "followUpFee"]) {
    facility[key] = input[key] === "" || input[key] === undefined || input[key] === null ? null : Number(input[key]);
  }
  return facility;
};

const definitions = {
  hospitals: {
    Model: Hospital,
    label: "hospital",
    validate: validateHospital,
    singleActive: true,
  },
  labs: {
    Model: Lab,
    label: "lab",
    validate: validateLab,
  },
};

export const facilityControllers = Object.fromEntries(
  Object.entries(definitions).map(([key, definition]) => [key, createFacilityController(definition)]),
);
