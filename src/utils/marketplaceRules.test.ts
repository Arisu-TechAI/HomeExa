import assert from "node:assert/strict";
import test from "node:test";
import type { BookingOrder, ProviderProfile, PublicUser, ServiceCategory } from "../types/marketplace";
import {
  calculateBookingTotal,
  canTransitionOrderStatus,
  computeAdminMetrics,
  filterServicesByCategoryAndQuery,
  validateRegistrationInput,
} from "./marketplaceRules";

test("calculateBookingTotal computes base, add-ons, 5% platform fee, and total accurately", () => {
  const result = calculateBookingTotal(120000, 2, [
    { id: "a1", name: "Balcony Cleaning", price: 65000 },
  ]);
  assert.equal(result.baseSubtotal, 240000);
  assert.equal(result.addOnsSubtotal, 65000);
  assert.equal(result.platformFee, 15250);
  assert.equal(result.totalAmount, 320250);
});

test("validateRegistrationInput enforces provider documents and valid fields", () => {
  const missingDocErrors = validateRegistrationInput({
    role: "provider",
    name: "Hendra Kusuma",
    email: "hendra@homeexa.id",
    phone: "08123456789",
    password: "secret123",
    address: "Jl. Sudirman No. 1, Jakarta",
    specialty: "Teknisi AC",
    categoryId: "ac-maintenance",
    experienceYears: 3,
    hourlyRate: 120000,
    documentName: "",
  });
  assert.equal(missingDocErrors.length, 1);
  assert.match(missingDocErrors[0], /Dokumen pendukung/);

  const validCustomerErrors = validateRegistrationInput({
    role: "customer",
    name: "Siti Rahma",
    email: "siti@homeexa.id",
    phone: "08123456789",
    password: "secret123",
    address: "Jl. Kemang Raya No. 10",
  });
  assert.equal(validCustomerErrors.length, 0);
});

test("canTransitionOrderStatus enforces Flowchart 2 and Flowchart 4 order lifecycle", () => {
  assert.equal(canTransitionOrderStatus("pending_payment", "payment_failed"), true);
  assert.equal(canTransitionOrderStatus("payment_failed", "waiting_provider"), true);
  assert.equal(canTransitionOrderStatus("waiting_provider", "accepted"), true);
  assert.equal(canTransitionOrderStatus("waiting_provider", "rejected_by_provider"), true);
  assert.equal(canTransitionOrderStatus("rejected_by_provider", "waiting_provider"), true);
  assert.equal(canTransitionOrderStatus("accepted", "in_progress"), true);
  assert.equal(canTransitionOrderStatus("in_progress", "completed"), true);
  assert.equal(canTransitionOrderStatus("completed", "cancelled"), false);
});

test("computeAdminMetrics aggregates revenue and provider verification counts", () => {
  const categories: ServiceCategory[] = [
    { id: "home-cleaning", name: "Home Cleaning", slug: "home-cleaning", summary: "Desc", active: true },
  ];
  const users: PublicUser[] = [
    { id: "u1", name: "Siti", email: "s@x.id", phone: "0812", address: "Jkt", role: "customer", createdAt: "" },
  ];
  const providers: ProviderProfile[] = [
    {
      id: "p1",
      userId: "u2",
      displayName: "Regina",
      categoryId: "home-cleaning",
      specialty: "Cleaning",
      experienceYears: 5,
      hourlyRate: 120000,
      serviceArea: "Jkt",
      bio: "Bio",
      avatarUrl: "",
      rating: 5,
      reviewCount: 10,
      available: true,
      verificationStatus: "approved",
      documentName: "doc.pdf",
      documentType: "application/pdf",
      updatedAt: "",
    },
    {
      id: "p2",
      userId: "u3",
      displayName: "Hendra",
      categoryId: "home-cleaning",
      specialty: "Balcony",
      experienceYears: 2,
      hourlyRate: 110000,
      serviceArea: "Jkt",
      bio: "Bio",
      avatarUrl: "",
      rating: 4.8,
      reviewCount: 0,
      available: true,
      verificationStatus: "pending_verification",
      documentName: "ktp.jpg",
      documentType: "image/jpeg",
      updatedAt: "",
    },
  ];
  const orders: BookingOrder[] = [
    {
      id: "o1",
      customerId: "u1",
      customerName: "Siti",
      customerPhone: "0812",
      providerId: "p1",
      providerName: "Regina",
      serviceId: "s1",
      serviceName: "Cleaning",
      categoryId: "home-cleaning",
      bookingDate: "2026-12-10",
      timePeriod: "Morning",
      timeSlot: "08:00 am",
      hours: 2,
      address: "Jkt",
      notes: "",
      selectedAddOns: [],
      baseSubtotal: 240000,
      addOnsSubtotal: 0,
      platformFee: 12000,
      totalAmount: 252000,
      paymentMethod: "QRIS",
      status: "completed",
      createdAt: "",
      updatedAt: "",
    },
  ];

  const report = computeAdminMetrics(orders, users, providers, categories);
  assert.equal(report.totalRevenue, 252000);
  assert.equal(report.completedOrders, 1);
  assert.equal(report.approvedProviders, 1);
  assert.equal(report.pendingProviders, 1);
});

test("filterServicesByCategoryAndQuery filters active services properly", () => {
  const services = [
    {
      id: "1",
      categoryId: "home-cleaning",
      name: "Signature Home Cleaning",
      price: 120000,
      unit: "jam",
      durationHours: 2,
      rating: 4.9,
      reviewCount: 100,
      description: "Clean apartment",
      image: "",
      active: true,
      addOns: [],
    },
    {
      id: "2",
      categoryId: "ac-maintenance",
      name: "AC Repair",
      price: 145000,
      unit: "unit",
      durationHours: 1,
      rating: 4.8,
      reviewCount: 50,
      description: "Fix AC",
      image: "",
      active: true,
      addOns: [],
    },
  ];
  assert.equal(filterServicesByCategoryAndQuery(services, "ac-maintenance", "").length, 1);
  assert.equal(filterServicesByCategoryAndQuery(services, "all", "apartment").length, 1);
});
