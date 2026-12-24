import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getCountries, getCountryCallingCode } from 'libphonenumber-js';
import { ChevronDown } from 'lucide-react';
import { mobileNumberMaxLength } from './checkoutPhoneNumbers';
import './CheckoutPhone.css';

const flagUrls = import.meta.glob('../../node_modules/flag-icons/flags/4x3/*.svg', {
  eager: true, query: '?url&no-inline', import: 'default'
});
const names = new Intl.DisplayNames(['en'], { type: 'region' });
const countries = getCountries().map(code => ({
  code, name: names.of(code) || code, dial: getCountryCallingCode(code)
})).sort((a, b) => a.name.localeCompare(b.name));

function Flag({ code }) {
  const url = flagUrls[`../../node_modules/flag-icons/flags/4x3/${code.toLowerCase()}.svg`];
  return url ? <img className="country-flag" src={url} alt="" aria-hidden="true" /> : null;
}

export default function CheckoutPhone({ country, number, onCountryChange, onNumberChange, error }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const root = useRef(null);
  const trigger = useRef(null);
  const selected = countries.find(item => item.code === country) || countries.find(item => item.code === 'IN');
  const maxDigits = mobileNumberMaxLength(selected.code);
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return countries.filter(item => `${item.name} ${item.code} +${item.dial}`.toLowerCase().includes(term));
  }, [search]);
  useEffect(() => {
    if (!open) return;
    const close = event => { if (!root.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);
  function choose(code) {
    onCountryChange(code);
    setOpen(false);
    setSearch('');
    trigger.current?.focus();
  }
  return <div className="checkout-phone" ref={root} onKeyDown={event => {
    if (event.key === 'Escape' && open) { setOpen(false); trigger.current?.focus(); }
  }}>
    <label htmlFor="checkout-mobile">Mobile number</label>
    <div className="checkout-phone-row">
      <button type="button" ref={trigger} className="checkout-phone-trigger" aria-label={`Country code, ${selected.name} +${selected.dial}`} aria-expanded={open} aria-controls="checkout-country-list" onClick={() => { setOpen(value => !value); setSearch(''); }}>
        <Flag code={selected.code} /><span>+{selected.dial}</span><ChevronDown size={15} />
      </button>
      <input id="checkout-mobile" type="tel" inputMode="numeric" autoComplete="tel-national" required maxLength={maxDigits} value={number} onChange={event => onNumberChange(event.target.value)} onPaste={event => {
        event.preventDefault();
        const input = event.currentTarget;
        const pasted = event.clipboardData.getData('text').trim();
        if (pasted.startsWith('+')) { onNumberChange(pasted); return; }
        const digits = pasted.replace(/\D/g, '');
        onNumberChange(number.slice(0, input.selectionStart ?? 0) + digits + number.slice(input.selectionEnd ?? number.length));
      }} placeholder="Enter mobile number" aria-invalid={Boolean(error)} aria-describedby={error ? 'checkout-phone-error' : undefined} />
    </div>
    {open && <div className="checkout-country-menu" id="checkout-country-list">
      <input type="search" autoFocus value={search} onChange={event => setSearch(event.target.value)} placeholder="Search country or code" aria-label="Search country or code" />
      <div className="checkout-country-options">
        {filtered.length ? filtered.map(item => <button type="button" key={item.code} className={item.code === country ? 'is-selected' : ''} onClick={() => choose(item.code)}>
          <Flag code={item.code} /><span>{item.name}</span><small>+{item.dial}</small>
        </button>) : <p>No countries found.</p>}
      </div>
    </div>}
    {error && <small id="checkout-phone-error" className="checkout-phone-error" role="alert">{error}</small>}
  </div>;
}
