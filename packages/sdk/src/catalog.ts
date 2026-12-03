/**
 * Demo catalogs. Used (1) by `npm run seed` to write stores/{id} into Firestore and
 * (2) as the bundled offline fallback when Firestore is unreachable.
 * Media: Mixkit (Mixkit Stock Video Free License) + Pexels (Pexels License), hotlinked.
 */
import type { LiveState, StoreConfig } from './types';

const img = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=600`;
const clip = (id: number) => `https://assets.mixkit.co/videos/${id}/${id}-720.mp4`;
const thumb = (id: number) => `https://assets.mixkit.co/videos/${id}/${id}-thumb-720-0.jpg`;

const SIZES = ['XS', 'S', 'M', 'L'];

export const HLS_TEST_STREAM = 'https://devstreaming-cdn.apple.com/videos/streaming/examples/bipbop_16x9/bipbop_16x9_variant.m3u8';

const lumen: StoreConfig = {
  id: 'lumen',
  name: 'Lumen',
  currency: 'EUR',
  locale: 'es-ES',
  accent: '#e8336d',
  platform: 'demo',
  products: [
    { id: 'p-slip-dress', title: 'Satin Slip Dress', price: 49.99, image: img(32054829), sizes: SIZES },
    { id: 'p-lbd', title: 'Little Black Dress', price: 39.99, compareAt: 59.99, image: img(19895958), sizes: SIZES },
    { id: 'p-sequin-skirt', title: 'Sequin Mini Skirt', price: 35.99, image: img(14531784), sizes: SIZES },
    { id: 'p-lace-top', title: 'Lace Cami Top', price: 25.99, image: img(15576203), sizes: SIZES },
    { id: 'p-blazer', title: 'Oversized Linen Blazer', price: 69.99, image: img(9168856), sizes: ['S', 'M', 'L'] },
    { id: 'p-handbag', title: 'Leather Shoulder Bag', price: 59.99, image: img(7953286) },
    { id: 'p-hoops', title: 'Gold Hoop Earrings', price: 15.99, image: img(15785528) },
    { id: 'p-heels', title: 'Chain Strap Heels', price: 45.99, image: img(17826424), sizes: ['36', '37', '38', '39', '40'] },
    { id: 'p-sunglasses', title: 'Cat-Eye Sunglasses', price: 19.99, compareAt: 25.99, image: img(8360292) },
    { id: 'p-scarf', title: 'Polka Dot Silk Scarf', price: 17.99, image: img(25524049) },
    { id: 'p-jeans', title: 'Straight Leg Jeans', price: 39.99, image: img(10133274), sizes: ['34', '36', '38', '40', '42'] },
  ],
  stories: [
    { id: 's-red-dress', title: 'Red dress, party mode', creator: 'mila.styles', video: clip(39894), poster: thumb(39894), productIds: ['p-slip-dress', 'p-heels', 'p-hoops'] },
    { id: 's-neon', title: 'Neon night out', creator: 'nightshift.lu', video: clip(50462), poster: thumb(50462), productIds: ['p-sequin-skirt', 'p-lace-top', 'p-heels'] },
    { id: 's-gold', title: 'Gold on gold', creator: 'aurelie.jewels', video: clip(50782), poster: thumb(50782), productIds: ['p-hoops', 'p-sunglasses'] },
    { id: 's-street', title: 'Street style in 15s', creator: 'kai.walks', video: clip(1227), poster: thumb(1227), productIds: ['p-jeans', 'p-sunglasses', 'p-handbag'] },
    { id: 's-coat', title: 'The coat that does it all', creator: 'theo.tailored', video: clip(41491), poster: thumb(41491), productIds: ['p-blazer', 'p-scarf'] },
    { id: 's-white-dress', title: 'White dress, red boots', creator: 'lena.daily', video: clip(52278), poster: thumb(52278), productIds: ['p-lbd', 'p-handbag', 'p-hoops'] },
  ],
  embeds: {
    'party-stories': {
      id: 'party-stories',
      type: 'stories',
      title: 'Shop the moment',
      subtitle: 'Real looks from our community. Tap a video and shop it without leaving.',
    },
    live: { id: 'live', type: 'live', title: 'Live shopping' },
  },
};


// ---- Parfois (SFCC / SFRA) — used for the live injection demo on parfois.com ----------------------
const pfImg = (path: string) =>
  `https://www.parfois.com/dw/image/v2/BBKR_PRD/on/demandware.static/-/Sites-parfois-master-catalog/default/${path}?sw=600`;
const pfUrl = (path: string) => `https://www.parfois.com/es/es/${path}`;
const cld = (path: string) => `https://res.cloudinary.com/parfois/video/upload/${path}`;
const sized = (base: string, sizes: string[]) => Object.fromEntries(sizes.map((s) => [s, `${base}${s}`]));

const parfois: StoreConfig = {
  id: 'parfois',
  name: 'Parfois',
  currency: 'EUR',
  locale: 'es-ES',
  accent: '#1a1a1a',
  platform: 'sfcc',
  addToCartUrl: '/on/demandware.store/Sites-PAR_ES-Site/es_ES/Cart-AddProduct',
  checkoutUrl: '/on/demandware.store/Sites-PAR_ES-Site/es_ES/Cart-Show',
  products: [
    { id: '254729_BK', title: 'Blazer de cuello redondo con botones', price: 59.99, image: pfImg('dwfaff1c21/images/hi-res/271/64/254729_BK_6yf.jpg'), url: pfUrl('ropa/chaquetas-y-abrigos/blazer-de-cuello-redondo-con-botones/254729.html'), sizes: ['S', 'M', 'L'], variants: sized('254729_BK', ['S', 'M', 'L']) },
    { id: '254766_BK', title: 'Pantalón recto liso', price: 49.99, image: pfImg('dwfaf7f326/images/hi-res/271/64/254766_BK_7yf.jpg'), url: pfUrl('ropa/pantalones/pantalon-recto-liso/254766.html'), sizes: ['36', '38', '40', '42'], variants: sized('254766_BK', ['36', '38', '40', '42']) },
    { id: '253860_MD', title: 'Bolso de mano efecto pelo con cadena M', price: 35.99, image: pfImg('dwf51833ae/images/hi-res/271/54/253860_MD_1yf.jpg'), url: pfUrl('bolsos/bandoleras/bolso-de-mano-efecto-pelo-con-cadena-m/253860.html'), variants: { default: '253860_MDM' } },
    { id: '254824_EC', title: 'Blusa satinada con pañuelo integrado', price: 39.99, image: pfImg('dwa20b9b68/images/hi-res/271/64/254824_EC_5yf.jpg'), url: pfUrl('ropa/camisas/blusa-satinada-con-panuelo-integrado/254824.html'), sizes: ['M', 'L'], variants: sized('254824_EC', ['M', 'L']) },
    { id: '254733_BK', title: 'Pantalón cintura drapeada y pliegues', price: 49.99, image: pfImg('dw2601c1c7/images/hi-res/271/64/254733_BK_8yf.jpg'), url: pfUrl('ropa/pantalones/pantalon-cintura-drapeada-y-pliegues/254733.html'), sizes: ['36', '38', '40', '42'], variants: sized('254733_BK', ['36', '38', '40', '42']) },
    { id: '248990_BK', title: 'Bailarinas de piel con banda elástica', price: 39.99, image: pfImg('dw0792dd0e/images/hi-res/262/53/248990_BK_1yf.jpg'), url: pfUrl('zapatos/bailarinas/bailarinas-de-piel-con-banda-elastica/248990.html'), sizes: ['36', '37', '38'], variants: sized('248990_BK', ['36', '37', '38']) },
    { id: '254762_BK', title: 'Top de tirantes con encaje', price: 39.99, image: pfImg('dwa93ba2ee/images/hi-res/271/64/254762_BK_5yf.jpg'), url: pfUrl('ropa/tops-y-camisetas/top-de-tirantes-con-encaje/254762.html'), sizes: ['S', 'M', 'L'], variants: sized('254762_BK', ['S', 'M', 'L']) },
    { id: '254726_BK', title: 'Pantalón de terciopelo', price: 49.99, image: pfImg('dw2383cfc6/images/hi-res/271/64/254726_BK_5yf.jpg'), url: pfUrl('ropa/pantalones/pantalon-de-terciopelo/254726.html'), sizes: ['S', 'M', 'L'], variants: sized('254726_BK', ['S', 'M', 'L']) },
  ],
  stories: [
    { id: 'pf-look19', title: 'Blazer & faux fur', creator: 'arina', video: cld('c_limit,w_1280,h_1280/ezawvljxkqo5zopmeocf.mp4'), poster: cld('so_0,c_limit,w_600/ezawvljxkqo5zopmeocf.jpg'), productIds: ['254729_BK', '254766_BK', '253860_MD'] },
    { id: 'pf-look3', title: 'Satin & scarf', creator: 'arina', video: cld('h_720,c_limit,f_auto,q_auto:best/sktll2baxhskpunlo0ez.mp4'), poster: cld('h_720,c_limit,f_auto,q_auto:best,so_0/sktll2baxhskpunlo0ez.jpg'), productIds: ['254824_EC', '254733_BK', '248990_BK'] },
    { id: 'pf-look7', title: 'Lace & velvet', creator: 'arina', video: cld('h_720,c_limit,f_auto,q_auto:best/ja5gixbenkqag5njahlo.mp4'), poster: cld('h_720,c_limit,f_auto,q_auto:best,so_0/ja5gixbenkqag5njahlo.jpg'), productIds: ['254762_BK', '254726_BK', '248990_BK'] },
    { id: 'pf-party', title: 'Party edit', creator: 'arina', video: cld('h_720,c_limit,f_auto,q_auto:best/wjwly8v7azk4jxdcvrpv.mp4'), poster: cld('h_720,c_limit,f_auto,q_auto:best,so_0/wjwly8v7azk4jxdcvrpv.jpg'), productIds: ['254762_BK', '254729_BK', '253860_MD'] },
  ],
  embeds: {
    'party-stories': {
      id: 'party-stories',
      type: 'stories',
      title: 'Party edit: shop the video',
      subtitle: "Arina's party looks. Tap a video and add to your bag without leaving it.",
      placement: { selectors: ['#maincontent > .hp-banner'], position: 'afterend' },
    },
    live: {
      id: 'live',
      type: 'live',
      title: 'Live shopping',
      placement: { selectors: ['#maincontent > .cat-banners-container'], position: 'afterend' },
    },
  },
};

export const catalogs: Record<string, StoreConfig> = { lumen, parfois };

export const defaultLive = (store: StoreConfig): LiveState => ({
  status: 'offline',
  title: store.id === 'parfois' ? 'Party Edit LIVE with Arina' : 'Party Edit LIVE with Mila',
  host: store.stories[0]?.creator ?? 'host',
  streamUrl: store.stories[0]?.video ?? HLS_TEST_STREAM,
  poster: store.stories[0]?.poster,
  pinnedProductId: null,
  hearts: 0,
  audienceBoost: 0,
  startedAt: null,
  nextShowAt: null,
});
