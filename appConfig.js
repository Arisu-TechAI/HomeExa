export const APP_CONFIG = {
  brandName: "HomeExa",
  businessType: "Platform marketplace digital",
  tagline: "Smart Solutions for Every Home",
  description:
    "Platform marketplace digital yang menghubungkan pelanggan dengan penyedia berbagai jasa rumah tangga secara praktis dan mudah.",
  themeColor: {
    primary: "#6cddff", // Light Cyan
    primaryStrong: "#00B4F0", // High Contrast Sky Cyan
    accent: "#fcfdff", // Ghost White
    bgLight: "#FAF8F5", // Warm Neutral Ivory
  },
  contact: {
    whatsapp: "6281234567890",
    email: "concierge@homeexa.id",
    address: "Jl. Jenderal Sudirman Kav. 52, Jakarta Selatan, Indonesia",
  },
  heroImage: "/src/assets/images/hero_homeexa_specialist_1796803097770.jpg",
  categories: [
    {
      id: "home-cleaning",
      name: "Home Cleaning",
      slug: "home-cleaning",
      summary: "Perawatan kebersihan menyeluruh untuk ruang tamu, kamar tidur, dapur, dan kamar mandi.",
      active: true,
    },
    {
      id: "ac-maintenance",
      name: "AC & Appliance Care",
      slug: "ac-maintenance",
      summary: "Servis berkala, cuci AC split, isi freon, dan diagnosa perangkat rumah tangga.",
      active: true,
    },
    {
      id: "balcony-garden",
      name: "Balcony & Outdoor",
      slug: "balcony-garden",
      summary: "Pembersihan teras, kaca balkon, dan penataan area taman apartemen maupun rumah.",
      active: true,
    },
    {
      id: "ironing-laundry",
      name: "Ironing & Folding",
      slug: "ironing-laundry",
      summary: "Setrika uap presisi, pelipatan pakaian rapi, dan perawatan tekstil rumah tangga.",
      active: true,
    },
  ],
  products: [
    {
      id: "srv-home-cleaning",
      categoryId: "home-cleaning",
      name: "Signature Home Cleaning",
      price: 120000,
      unit: "jam",
      durationHours: 2,
      rating: 4.9,
      reviewCount: 312,
      description:
        "Pembersihan menyeluruh ruang keluarga, kamar tidur, kaca jendela, dan sanitasi permukaan sentuh dengan peralatan ramah lingkungan.",
      image: "/src/assets/images/service_home_cleaning_1796803097534.jpg",
      addOns: [
        { id: "addon-balcony", name: "Balcony Cleaning", price: 65000 },
        { id: "addon-fridge", name: "Inside Fridge & Oven", price: 55000 },
        { id: "addon-ironing", name: "Ironing & Folding (1 Jam)", price: 60000 },
      ],
    },
    {
      id: "srv-ac-maintenance",
      categoryId: "ac-maintenance",
      name: "Precision AC Maintenance",
      price: 145000,
      unit: "unit",
      durationHours: 1,
      rating: 4.8,
      reviewCount: 248,
      description:
        "Pencucian unit indoor dan outdoor bertekanan terukur, pengecekan tekanan refrigeran, dan sterilisasi filter udara.",
      image: "/src/assets/images/service_ac_maintenance_1796803097457.jpg",
      addOns: [
        { id: "addon-freon", name: "Top-Up Refrigerant R32", price: 95000 },
        { id: "addon-drain", name: "Pembersihan Pipa Pembuangan", price: 45000 },
      ],
    },
    {
      id: "srv-balcony-care",
      categoryId: "balcony-garden",
      name: "Balcony & Glass Detailing",
      price: 135000,
      unit: "jam",
      durationHours: 2,
      rating: 4.9,
      reviewCount: 164,
      description:
        "Pembersihan kaca geser, lantai dek kayu atau keramik balkon, serta perapian area tanaman hias agar kembali asri.",
      image: "/src/assets/images/service_balcony_cleaning_1796803095807.jpg",
      addOns: [
        { id: "addon-plant-care", name: "Nutrisi & Pemangkasan Tanaman", price: 50000 },
        { id: "addon-glass-coat", name: "Anti-Rain Glass Coating", price: 70000 },
      ],
    },
    {
      id: "srv-ironing-folding",
      categoryId: "ironing-laundry",
      name: "Executive Ironing & Folding",
      price: 110000,
      unit: "jam",
      durationHours: 2,
      rating: 4.8,
      reviewCount: 195,
      description:
        "Layanan setrika uap di rumah untuk kemeja kerja, linen, dan pakaian keluarga dengan teknik pelipatan standar hotel.",
      image: "/src/assets/images/service_ironing_laundry_1796803097203.jpg",
      addOns: [
        { id: "addon-wardrobe", name: "Penataan Lemari Pakaian", price: 60000 },
        { id: "addon-steam-curtain", name: "Steaming Tirai Ruang Tamu", price: 85000 },
      ],
    },
  ],
  gallery: [
    {
      id: "gal-1",
      title: "Living Space Sanitization",
      category: "Home Cleaning",
      caption: "Pembersihan detail meja kayu, sofa, dan jendela panoramik dengan standar higienis tinggi.",
      image: "/src/assets/images/service_home_cleaning_1796803097534.jpg",
    },
    {
      id: "gal-2",
      title: "Climate System Calibration",
      category: "AC & Appliance Care",
      caption: "Teknisi bersertifikat memeriksa suhu keluaran dan kebersihan evaporator AC hunian modern.",
      image: "/src/assets/images/service_ac_maintenance_1796803097457.jpg",
    },
    {
      id: "gal-3",
      title: "Terrace & Glass Restoration",
      category: "Balcony & Outdoor",
      caption: "Area balkon bebas debu dengan kaca geser jernih dan tata tanaman yang tertata rapi.",
      image: "/src/assets/images/service_balcony_cleaning_1796803095807.jpg",
    },
    {
      id: "gal-4",
      title: "Garment Steam & Fold",
      category: "Ironing & Folding",
      caption: "Pakaian kerja dan handuk keluarga tersusun rapi menggunakan teknik setrika uap aman serat.",
      image: "/src/assets/images/service_ironing_laundry_1796803097203.jpg",
    },
  ],
  testimonials: [
    {
      id: "testi-1",
      name: "Nadia Kusuma",
      role: "Pemilik Apartemen Sudirman Suites",
      rating: 5,
      quote:
        "Sebelum memakai HomeExa saya kesulitan mencari mitra kebersihan yang tepat waktu. Setelah beralih ke penjadwalan mitra terverifikasi di HomeExa, apartemen selalu bersih rapi dalam 2 jam tanpa perlu mengawasi berulang.",
    },
    {
      id: "testi-2",
      name: "Rendra Wijaya",
      role: "Kepala Operasional Keluarga, Kemang",
      rating: 5,
      quote:
        "Booking servis AC dan pembersihan balkon kini cukup lewat satu form terpadu. Rincian harga transparan sejak awal dan teknisi datang sesuai slot pagi yang dipilih.",
    },
    {
      id: "testi-3",
      name: "Clarissa Tan",
      role: "Arsitek Interior, Jakarta Barat",
      rating: 4.9,
      quote:
        "Fitur pilih profesional favorit sangat membantu karena kami bisa memesan ulang mitra yang sudah memahami material kayu dan marmer di rumah.",
    },
  ],
  faq: [
    {
      id: "faq-1",
      question: "Bagaimana HomeExa memverifikasi penyedia jasa rumah tangga?",
      answer:
        "Setiap calon penyedia jasa wajib mengunggah dokumen identitas, portofolio keahlian, serta melewati proses pemeriksaan dan persetujuan Admin sebelum akun diaktifkan untuk menerima pesanan pelanggan.",
    },
    {
      id: "faq-2",
      question: "Apakah pelanggan dapat memilih jadwal dan profesional tertentu?",
      answer:
        "Ya. Pada form pemesanan, pelanggan dapat memilih tanggal kunjungan, sesi waktu (Pagi, Siang, Malam), layanan tambahan, serta memilih mitra profesional terverifikasi atau opsi Anyone untuk penugasan tercepat.",
    },
    {
      id: "faq-3",
      question: "Bagaimana jika pesanan ditolak oleh penyedia jasa atau pembayaran terkendala?",
      answer:
        "Jika pembayaran gagal, Anda dapat langsung mengulangi pembayaran pada layar checkout. Jika penyedia jasa menolak pesanan, sistem mengirimkan notifikasi instan agar Anda dapat memilih penyedia lain atau membatalkan pesanan.",
    },
  ],
};

export default APP_CONFIG;
