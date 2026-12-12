import assert from "node:assert/strict";
import test from "node:test";
import type { BookingOrder, ProviderProfile, PublicUser, ServiceCategory } from "../types/marketplace";
import {
  EMAIL_CHANGE_COOLDOWN_MS,
  calculateBookingTotal,
  canChangeEmail,
  canTransitionOrderStatus,
  computeAdminMetrics,
  filterProvidersByVerification,
  filterServicesByCategoryAndQuery,
  formatCoordinatesLabel,
  formatRemainingCooldown,
  isSafeAvatarUrl,
  parseReverseGeocodePayload,
  sanitizeDocumentPreview,
  sanitizeImageDataUrl,
  sanitizeLocationCoords,
  validateBookingDraft,
  validateProfileUpdateInput,
  validateProviderChatMessage,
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
      location: "Jakarta Selatan",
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
      location: "Samarinda Seberang",
      image: "",
      active: true,
      addOns: [],
    },
  ];
  assert.equal(filterServicesByCategoryAndQuery(services, "ac-maintenance", "").length, 1);
  assert.equal(filterServicesByCategoryAndQuery(services, "all", "apartment").length, 1);
  assert.equal(filterServicesByCategoryAndQuery(services, "all", "samarinda").length, 1);
});

test("canChangeEmail enforces 1x24 hour cooldown between email changes", () => {
  const baseMs = Date.parse("2026-12-10T10:00:00.000Z");

  assert.equal(canChangeEmail(undefined, baseMs).allowed, true);

  const twoHoursLater = baseMs + 2 * 60 * 60 * 1000;
  const blocked = canChangeEmail("2026-12-10T10:00:00.000Z", twoHoursLater);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remainingMs, EMAIL_CHANGE_COOLDOWN_MS - 2 * 60 * 60 * 1000);
  assert.equal(formatRemainingCooldown(blocked.remainingMs), "22 jam");

  const exact24Hours = baseMs + EMAIL_CHANGE_COOLDOWN_MS;
  assert.equal(canChangeEmail("2026-12-10T10:00:00.000Z", exact24Hours).allowed, true);
});

test("validateProfileUpdateInput checks required profile fields and safe avatars", () => {
  const invalid = validateProfileUpdateInput({
    name: "A",
    email: "bad-email",
    phone: "123",
    address: "J",
    role: "customer",
  });
  assert.equal(invalid.length, 4);

  const valid = validateProfileUpdateInput({
    name: "Siti Rahma",
    email: "siti@homeexa.id",
    phone: "081288991122",
    address: "Jl. Sambaliung No. 9, Samarinda",
    role: "customer",
  });
  assert.equal(valid.length, 0);

  assert.equal(isSafeAvatarUrl("data:image/jpeg;base64,/9j/4AAQSkZJRg=="), true);
  assert.equal(isSafeAvatarUrl("/assets/aistudio/Gambar_1_090f4dfa.jpeg"), true);
  assert.equal(isSafeAvatarUrl("/api/files/file-abc123def456"), true);
  assert.equal(isSafeAvatarUrl("/api/files/../etc/passwd"), false);
  assert.equal(isSafeAvatarUrl("data:image/svg+xml;base64,PHN2Zz4="), false);
  assert.equal(isSafeAvatarUrl("javascript:alert(1)"), false);

  assert.equal(
    sanitizeDocumentPreview("data:application/pdf;base64,JVBERi0xLjQK"),
    "data:application/pdf;base64,JVBERi0xLjQK",
  );
  assert.equal(
    sanitizeDocumentPreview("/api/files/file-doc987654"),
    "/api/files/file-doc987654",
  );
  assert.equal(sanitizeDocumentPreview("data:text/html;base64,PHNjcmlwdD4="), undefined);
  assert.equal(sanitizeDocumentPreview("data:image/png;base64,AAAA", 10), undefined);
});

test("sanitizeLocationCoords validates geographic bounds and formats label", () => {
  assert.equal(sanitizeLocationCoords(null), undefined);
  assert.equal(sanitizeLocationCoords({ lat: 95, lng: 106 }), undefined);
  assert.equal(sanitizeLocationCoords({ lat: -6.2, lng: 200 }), undefined);
  const valid = sanitizeLocationCoords({ lat: -6.2087634, lng: 106.845599 });
  assert.deepEqual(valid, { lat: -6.208763, lng: 106.845599 });
  assert.equal(formatCoordinatesLabel(valid!), "-6.20876, 106.84560");
});

test("validateBookingDraft enforces required date, slot, address, and hours", () => {
  const errors = validateBookingDraft({
    bookingDate: "",
    timeSlot: "",
    address: "Jl.",
    hours: 0,
  });
  assert.equal(errors.length, 4);

  const ok = validateBookingDraft({
    bookingDate: "2026-12-15",
    timeSlot: "08:00 am",
    address: "Jl. Jenderal Sudirman No. 52, Jakarta",
    hours: 2,
  });
  assert.equal(ok.length, 0);
});

test("parseReverseGeocodePayload safely extracts address from v4 or v3 responses", () => {
  assert.deepEqual(parseReverseGeocodePayload(null), {
    formattedAddress: null,
    placeId: null,
  });
  assert.deepEqual(
    parseReverseGeocodePayload({
      results: [{ formattedAddress: "Jl. Thamrin No. 1, Jakarta", placeId: "ChIJ123" }],
    }),
    { formattedAddress: "Jl. Thamrin No. 1, Jakarta", placeId: "ChIJ123" },
  );
  assert.deepEqual(
    parseReverseGeocodePayload({
      results: [{ formatted_address: "Jl. Kemang Raya No. 8", place_id: "ChIJ456" }],
    }),
    { formattedAddress: "Jl. Kemang Raya No. 8", placeId: "ChIJ456" },
  );
});

test("filterProvidersByVerification filters active, pending, and rejected providers", () => {
  const providers: ProviderProfile[] = [
    {
      id: "p1",
      userId: "u1",
      displayName: "Regina",
      categoryId: "home-cleaning",
      specialty: "Cleaning",
      experienceYears: 4,
      hourlyRate: 120000,
      serviceArea: "Jakarta",
      bio: "Bio",
      avatarUrl: "",
      rating: 5,
      reviewCount: 10,
      available: true,
      verificationStatus: "approved",
      documentName: "doc1.pdf",
      documentType: "application/pdf",
      updatedAt: "2026-12-12T00:00:00Z",
    },
    {
      id: "p2",
      userId: "u2",
      displayName: "Hendra",
      categoryId: "balcony-garden",
      specialty: "Balcony",
      experienceYears: 2,
      hourlyRate: 130000,
      serviceArea: "Jakarta",
      bio: "Bio",
      avatarUrl: "",
      rating: 4.7,
      reviewCount: 0,
      available: true,
      verificationStatus: "pending_verification",
      documentName: "doc2.jpg",
      documentType: "image/jpeg",
      updatedAt: "2026-12-12T00:00:00Z",
    },
    {
      id: "p3",
      userId: "u3",
      displayName: "Budi",
      categoryId: "ac-maintenance",
      specialty: "AC",
      experienceYears: 1,
      hourlyRate: 110000,
      serviceArea: "Depok",
      bio: "Bio",
      avatarUrl: "",
      rating: 4.5,
      reviewCount: 0,
      available: true,
      verificationStatus: "rejected",
      rejectionReason: "Foto KTP buram",
      documentName: "doc3.jpg",
      documentType: "image/jpeg",
      updatedAt: "2026-12-12T00:00:00Z",
    },
  ];

  assert.equal(filterProvidersByVerification(providers, "all").length, 3);
  assert.deepEqual(
    filterProvidersByVerification(providers, "approved").map((p) => p.id),
    ["p1"],
  );
  assert.deepEqual(
    filterProvidersByVerification(providers, "pending_verification").map((p) => p.id),
    ["p2"],
  );
  assert.deepEqual(
    filterProvidersByVerification(providers, "rejected").map((p) => p.id),
    ["p3"],
  );
});

test("validateProviderChatMessage enforces non-empty and length bounds", () => {
  assert.ok(validateProviderChatMessage(""));
  assert.ok(validateProviderChatMessage("   "));
  assert.ok(validateProviderChatMessage(null));
  assert.ok(validateProviderChatMessage("x".repeat(1001)));
  assert.equal(
    validateProviderChatMessage("Halo Admin, apakah sertifikat BNSP saya sudah sesuai?"),
    null,
  );
});

test("sanitizeImageDataUrl validates safe image data URLs and enforces bounds", () => {
  assert.equal(
    sanitizeImageDataUrl("data:image/jpeg;base64,/9j/4AAQSkZJRg=="),
    "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
  );
  assert.equal(sanitizeImageDataUrl("data:image/svg+xml;base64,PHN2Zz4="), undefined);
  assert.equal(sanitizeImageDataUrl("javascript:alert(1)"), undefined);
  assert.equal(sanitizeImageDataUrl("data:image/png;base64,AAAA", 12), undefined);
});


