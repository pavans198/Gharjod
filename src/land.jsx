import React, { useEffect, useRef, useState } from 'react';

const ACRE = 43560; // sq.ft. in one acre; the database always keeps sq.ft.
export const isLand = type => type === 'Plot' || type === 'Farm land';
export const homeLoan = type => !type || ['Apartment', 'Villa', 'House'].includes(type);
export const toSqft = (type, value) => !value ? null : isLand(type) ? Math.round(Number(value) * ACRE) : value;
const acres = sqft => +(Number(sqft) / ACRE).toFixed(3);

export function areaText(type, sqft) {
  const n = Number(sqft) || 0;
  if (!isLand(type)) return n.toLocaleString('en-IN') + ' sqft';
  if (!n) return '-';
  const text = acres(n).toLocaleString('en-IN', { maximumFractionDigits: 3 }) + ' acre';
  return n < ACRE / 4 ? text + ' (' + n.toLocaleString('en-IN') + ' sqft)' : text;
}

// follows the property type chosen in the same form
export function useFormType(ref, first = 'Apartment') {
  const [type, setType] = useState(first);
  useEffect(() => {
    const form = ref.current?.closest('form');
    if (!form) return;
    const read = () => setType(form.elements.namedItem('property_type')?.value || first);
    const later = () => setTimeout(read);
    read();
    form.addEventListener('change', read);
    form.addEventListener('reset', later);
    return () => { form.removeEventListener('change', read); form.removeEventListener('reset', later); };
  }, []);
  return type;
}

export function AreaField({ first, sqft }) {
  const ref = useRef(null);
  const type = useFormType(ref, first);
  const land = isLand(type);
  const was = useRef(isLand(first));
  // a number typed in sq.ft. must not be read as acres, and the other way round
  useEffect(() => {
    if (was.current === land) return;
    was.current = land;
    if (ref.current) ref.current.value = '';
  }, [land]);
  return (
    <label ref={node => { if (node) ref.current = node.querySelector('input'); }}>
      {land ? 'Area (acre)' : 'Area (sq.ft.)'}
      <input name="area_sqft" type="number" min="0" step="any" placeholder={land ? 'e.g. 1.5' : 'Area'}
        defaultValue={sqft ? (isLand(first) ? acres(sqft) : sqft) : ''} />
    </label>
  );
}
