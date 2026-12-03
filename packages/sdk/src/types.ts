/** Shared domain types for the SDK, the Studio and the seed script. */

export type Platform = 'demo' | 'shopify' | 'tiendanube' | 'sfcc';

export interface Product {
  id: string;
  title: string;
  price: number;
  /** Struck-through price, optional. */
  compareAt?: number;
  image: string;
  url?: string;
  sizes?: string[];
  /** Platform variant/SKU id per size (Shopify variant id, SFCC variant pid…). */
  variants?: Record<string, string>;
}

export interface Story {
  id: string;
  title: string;
  creator: string;
  video: string;
  poster?: string;
  productIds: string[];
}

/** Remote placement: lets the vendor drop a widget into a page without touching the merchant's code. */
export interface Placement {
  selectors: string[];
  position: InsertPosition;
  /** Only apply on URLs whose pathname matches this regex. */
  path?: string;
}

export interface EmbedConfig {
  id: string;
  type: 'stories' | 'live';
  title: string;
  subtitle?: string;
  storyIds?: string[];
  placement?: Placement;
}

export interface StoreConfig {
  id: string;
  name: string;
  currency: string;
  locale: string;
  accent: string;
  platform: Platform;
  /** SFCC: Cart-AddProduct URL, Shopify: ignored. */
  addToCartUrl?: string;
  checkoutUrl?: string;
  products: Product[];
  stories: Story[];
  embeds: Record<string, EmbedConfig>;
}

export interface LiveState {
  status: 'live' | 'offline';
  title: string;
  host: string;
  streamUrl: string;
  poster?: string;
  pinnedProductId: string | null;
  hearts: number;
  /** Simulated audience added on top of real presence (clearly labelled in Studio). */
  audienceBoost: number;
  startedAt: number | null;
  nextShowAt: number | null;
}

export interface ChatMessage {
  id: string;
  name: string;
  text: string;
  ts: number;
  role: 'host' | 'viewer';
}

export type EventName =
  | 'widget_impression'
  | 'story_open'
  | 'story_view'
  | 'video_complete'
  | 'product_click'
  | 'add_to_cart'
  | 'begin_checkout'
  | 'purchase'
  | 'live_join'
  | 'chat_message'
  | 'heart'
  | 'sdk_error';

export interface TrackEvent {
  id: string;
  name: EventName;
  ts: number;
  storeId: string;
  sessionId: string;
  anonId: string;
  page: string;
  embedId?: string;
  storyId?: string;
  productId?: string;
  value?: number;
  currency?: string;
  orderId?: string;
  /** Last story the shopper engaged with in this session (attribution). */
  attributedStoryId?: string;
  meta?: string;
}

export interface CartLine {
  product: Product;
  size?: string;
  qty: number;
  storyId?: string;
}

/** Host integration contract. The SDK never touches the merchant's cart directly except via an adapter. */
export interface CartAdapter {
  name: string;
  add(line: CartLine): Promise<{ count?: number } | void>;
  /** Return true if the SDK should run its in-video express checkout, or navigate yourself. */
  checkout?(lines: CartLine[]): Promise<'in-video' | 'redirect'> | 'in-video' | 'redirect';
}
