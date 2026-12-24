import { Metadata } from 'libphonenumber-js/core';
import metadata from 'libphonenumber-js/metadata.max.json';

const lengthsByCountry = new Map();

export function mobileNumberLengths(country) {
  if (!lengthsByCountry.has(country)) {
    const plan = new Metadata(metadata);
    plan.selectNumberingPlan(country);
    const mobile = plan.numberingPlan?.type('MOBILE');
    const lengths = mobile?.possibleLengths() || plan.numberingPlan?.possibleLengths() || [15];
    lengthsByCountry.set(country, lengths);
  }
  return lengthsByCountry.get(country);
}

export function mobileNumberMaxLength(country) {
  return Math.max(...mobileNumberLengths(country));
}

export function cleanMobileNumber(value, country) {
  return String(value || '').replace(/\D/g, '').slice(0, mobileNumberMaxLength(country));
}
