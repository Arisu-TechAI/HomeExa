export interface ConfigCategory {
  id: string;
  name: string;
  slug: string;
  summary: string;
  active: boolean;
}

export interface ConfigAddOn {
  id: string;
  name: string;
  price: number;
}

export interface ConfigProduct {
  id: string;
  categoryId: string;
  providerId?: string;
  location?: string;
  name: string;
  price: number;
  unit: string;
  durationHours: number;
  rating: number;
  reviewCount: number;
  description: string;
  image: string;
  addOns: ConfigAddOn[];
}

export interface ConfigGalleryItem {
  id: string;
  title: string;
  category: string;
  caption: string;
  image: string;
}

export interface ConfigTestimonial {
  id: string;
  name: string;
  role: string;
  rating: number;
  quote: string;
}

export interface ConfigFaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface AppConfigShape {
  brandName: string;
  businessType: string;
  tagline: string;
  description: string;
  themeColor: {
    primary: string;
    primaryStrong: string;
    accent: string;
    bgLight: string;
  };
  contact: {
    whatsapp: string;
    email: string;
    address: string;
  };
  heroImage: string;
  categories: ConfigCategory[];
  products: ConfigProduct[];
  gallery: ConfigGalleryItem[];
  testimonials: ConfigTestimonial[];
  faq: ConfigFaqItem[];
}

export declare const APP_CONFIG: AppConfigShape;
export default APP_CONFIG;
