import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { t } from '../i18n';
import { discountedPrice, discountPercent } from '../pricing';
import { collectionPath } from '../routing';
import { getStorefrontProduct } from '../services/api';
import './HomeMerchandising.css';

const titles = {
  seasonal: 'Shop Seasonal Rugs: Dress Your Home for the Holidays!',
  colors: 'Available in every color of the rainbow - and a few we invented',
  curtains: 'Best Selling Curtains',
  styles: 'Rug-tastic Styles',
  blog: 'The Tanu Rugs Blog'
};
function initialSections(products, categories, pages) {
  const color = /\b(blue|black|white|cream|teal|natural|grey|gray|green|brown|beige|red|pink|yellow|orange|purple|navy|ivory|olive|colou?r)s?\b/i;
  const style = /\b(modern|turkish|persian|geometric|traditional|vintage|abstract|contemporary|kilim|bohemian)s?\b/i;
  const matches = pattern => categories.filter(category => pattern.test(category.name || '')).slice(0, 20)
    .map(category => ({ label: category.name, category: category.name, image: category.image || '' }));
  const productIds = pattern => products.filter(product => pattern.test([product.name, product.type, product.category, product.tag].join(' ')))
    .slice(0, 20).map(product => product._id || product.id);
  return {
    seasonal: { enabled: true, productIds: productIds(/holiday|seasonal|christmas|festive/i) },
    curtains: { enabled: true, productIds: productIds(/curtain|drapery/i) },
    colors: { enabled: true, cards: matches(color) },
    styles: { enabled: true, cards: matches(style) },
    blog: { enabled: true, cards: pages.filter(page => /blog|guide|tips|inspiration/i.test([page.key, page.title].join(' '))).slice(0, 12)
      .map(page => ({ label: page.title || page.key, pageKey: page.key, image: page.image || '' })) }
  };
}
function ProductTile({ product, open }) {
  const [hoverImage, setHoverImage] = useState('');
  const requested = useRef(false);
  async function loadHoverImage() {
    if (requested.current) return;
    requested.current = true;
    const existing = [...new Set([product.image, ...(product.images || [])].filter(Boolean))][1];
    if (existing) { setHoverImage(existing); return; }
    try {
      const { product: detail } = await getStorefrontProduct(product._id || product.id);
      const gallery = [...new Set([detail.image, ...(detail.images || []), ...(detail.sizes || []).flatMap(size => size.images || [])].filter(Boolean))];
      if (gallery[1]) setHoverImage(gallery[1]);
    } catch {
      requested.current = false;
    }
  }
  const sizes = (product.sizes || []).filter(size => Number.isFinite(size.price));
  const prices = sizes.length ? sizes.map(size => discountedPrice({ ...product, ...size })) : [discountedPrice(product)];
  const format = amount => new Intl.NumberFormat('en-US', { style: 'currency', currency: product.currency || 'USD', maximumFractionDigits: 2 }).format(amount || 0);
  const min = Math.min(...prices), max = Math.max(...prices);
  const image = product.image || product.images?.[0];
  return <button className="merch-product" type="button" onClick={() => open(product)} onPointerEnter={event => { if (event.pointerType === 'mouse') loadHoverImage(); }} onFocus={loadHoverImage}>
    <span className="merch-product-image">{image && <img className="merch-primary-image" src={image} alt="" loading="lazy" />}{hoverImage && <img className="merch-hover-image" src={hoverImage} alt="" onError={() => setHoverImage('')} />}{discountPercent(product) > 0 && <b>SALE</b>}</span>
    <span className="merch-product-name">{t(product.name)}</span><strong>{min === max ? format(min) : `${format(min)} – ${format(max)}`}</strong>
  </button>;
}
function HorizontalRail({ count, children, railClass = '' }) {
  const rail = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const [hoveredEdge, setHoveredEdge] = useState('');
  useEffect(() => {
    const element = rail.current;
    if (!element) return;
    const measure = () => setEdges({ start: element.scrollLeft < 2, end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 2 });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element.addEventListener('scroll', measure, { passive: true });
    function onWheel(event) {
      if (event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      const max = element.scrollWidth - element.clientWidth;
      if (max <= 1 || (event.deltaY < 0 && element.scrollLeft <= 1) || (event.deltaY > 0 && element.scrollLeft >= max - 1)) return;
      if (!event.cancelable) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? element.clientWidth : 1;
      element.scrollLeft += event.deltaY * unit;
    }
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => { observer.disconnect(); element.removeEventListener('scroll', measure); element.removeEventListener('wheel', onWheel); };
  }, [count]);
  function scroll(direction) {
    if (rail.current) rail.current.scrollBy({
      left: direction * rail.current.clientWidth,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    });
  }
  function trackEdge(event) {
    if (event.pointerType !== 'mouse' || !rail.current) return;
    const bounds = rail.current.getBoundingClientRect();
    const cardWidth = rail.current.firstElementChild?.getBoundingClientRect().width || 0;
    const x = event.clientX - bounds.left;
    setHoveredEdge(x < cardWidth ? 'prev' : x > bounds.width - cardWidth ? 'next' : '');
  }
  return <div className={`merch-rail-wrap ${railClass ? 'collection-card-rail-wrap' : ''} hover-edge-${hoveredEdge || 'none'}`} onPointerMove={trackEdge} onPointerLeave={() => setHoveredEdge('')} style={{ '--merch-columns': Math.min(count, 5) }}>
    <div className={`merch-rail ${railClass}`} ref={rail}>{children}</div>
    {!(edges.start && edges.end) && <div className="merch-rail-controls">
      {!edges.start && <button type="button" className="merch-prev" aria-label="Previous items" onClick={() => scroll(-1)}><ChevronLeft size={20} /></button>}
      {!edges.end && <button type="button" className="merch-next" aria-label="Next items" onClick={() => scroll(1)}><ChevronRight size={20} /></button>}
    </div>}
  </div>;
}
function ProductRail({ products, open }) {
  return <HorizontalRail count={products.length}>{products.map(product => <ProductTile key={product._id || product.id} product={product} open={open} />)}</HorizontalRail>;
}
export default function HomeMerchandising({ sections = {}, keys, products, categories, pages, navigate, productPath }) {
  const defaults = initialSections(products, categories, pages);
  return keys.map(key => {
    const configured = sections?.[key];
    const section = typeof configured?.enabled === 'boolean' ? configured : defaults[key];
    if (!section?.enabled) return null;
    const selected = (section.productIds || []).map(id => products.find(product => String(product._id || product.id) === String(id))).filter(Boolean);
    const cards = (section.cards || []).map(card => {
      const category = categories.find(item => item.name?.trim().toLowerCase() === card.category?.trim().toLowerCase());
      const page = pages.find(item => item.key === card.pageKey && item.active !== false);
      if (key === 'blog' ? !page : !(category?.name || card.category?.trim())) return null;
      return { ...card, image: card.image || category?.image || '', href: key === 'blog' ? `/pages/${encodeURIComponent(page.key)}` : collectionPath(category?.name || card.category, categories) };
    }).filter(Boolean);
    const productSection = key === 'seasonal' || key === 'curtains';
    const collectionCards = key === 'colors' || key === 'styles';
    if (productSection ? !selected.length : !cards.length) return null;
    const cardLinks = cards.map((card, index) => <a key={`${card.href}-${index}`} className="merch-card" href={card.href} onClick={event => { if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) { event.preventDefault(); navigate(card.href); } }}>
      <span className="merch-card-image">{card.image && <img src={card.image} alt="" loading="lazy" />}</span><strong>{t(card.label)}{collectionCards && <ArrowUpRight size={18} aria-hidden="true" />}</strong>
      {collectionCards && <span className="merch-card-action">{t('Explore collection')}</span>}
    </a>);
    return <section key={key} className={`home-merch home-merch-${key}`}>
      {key === 'seasonal' ? <div className="merch-seasonal-heading"><h2>{t(section.title || titles[key])}</h2></div> :
        collectionCards ? <div className="merch-collection-heading"><span>{t(key === 'colors' ? 'Shop by color' : 'Shop by style')}</span><h2>{t(section.title || titles[key])}</h2></div> : <h2>{t(section.title || titles[key])}</h2>}
      {productSection ? <ProductRail products={selected} open={product => navigate(productPath(product))} /> :
        key === 'colors' ? <HorizontalRail count={cards.length} railClass="merch-cards color-card-rail">{cardLinks}</HorizontalRail> :
        key === 'styles' && cards.length > 1 ? <HorizontalRail count={cards.length} railClass="merch-cards style-card-rail">{cardLinks}</HorizontalRail> :
        <div className="merch-cards">{cardLinks}</div>}
    </section>;
  });
}
