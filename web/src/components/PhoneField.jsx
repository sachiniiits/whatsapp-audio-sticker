import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { searchCountries } from '../countries.js';
import { CheckIcon } from '../ui.jsx';

const ChevronDown = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true" className="icon-xs">
    <path d="M5.5 8l4.5 4.5L14.5 8" />
  </svg>
);
const SearchIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true" className="icon-xs">
    <circle cx="9" cy="9" r="5.5" />
    <path d="M13 13l3.5 3.5" />
  </svg>
);

// Scroll a row into view inside the list only (scrollIntoView would also scroll the page).
function revealRow(list, row, center = false) {
  if (!list || !row) return;
  if (center) list.scrollTop = row.offsetTop - list.clientHeight / 2 + row.offsetHeight / 2;
  else if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
  else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight) {
    list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight;
  }
}

/**
 * Phone number field with a country code picker inside it.
 * Valid/invalid rings and the 0.8s pattern hint follow the design rules.
 */
const defaultValidText = (digits) => `Sends to +${digits}. Use your own number to get it in “Message yourself”.`;

export default function PhoneField({ label = 'Send to', country, onCountryChange, value, onChange, check, validText = defaultValidText }) {
  const id = useId();
  const listId = `${id}-list`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [focused, setFocused] = useState(false);
  const [touched, setTouched] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);
  const searchRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const hintTimer = useRef(null);

  const results = useMemo(() => searchCountries(query), [query]);

  // Open: focus search and highlight the current country.
  useEffect(() => {
    if (!open) return undefined;
    setQuery('');
    const index = searchCountries('').findIndex((c) => c.iso === country.iso);
    setActive(Math.max(0, index));
    requestAnimationFrame(() => {
      searchRef.current?.focus({ preventScroll: true });
      revealRow(listRef.current, listRef.current?.querySelector('[aria-selected="true"]'), true);
    });
    const onDown = (e) => !wrapRef.current?.contains(e.target) && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    if (open) revealRow(listRef.current, listRef.current?.children[active]);
  }, [active, open]);

  useEffect(() => () => clearTimeout(hintTimer.current), []);

  function choose(c) {
    onCountryChange(c);
    setOpen(false);
    requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
  }

  function onSearchKey(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(results.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (results[active]) choose(results[active]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      buttonRef.current?.focus({ preventScroll: true });
    }
  }

  const onFocus = () => {
    setFocused(true);
    clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setShowHint(true), 800);
  };
  const onBlur = () => {
    setFocused(false);
    setTouched(true);
    clearTimeout(hintTimer.current);
    setShowHint(false);
  };

  const showError = Boolean(check.error) && (touched || !focused || value.replace(/\D/g, '').length >= (country.len || 8));
  const ring = showError ? 'bad' : check.valid ? 'ok' : focused ? 'focus' : '';
  let message = null;
  if (showError) message = <p className="hint bad" role="alert">{check.error}</p>;
  else if (check.valid) message = <p className="hint ok">{validText(check.digits)}</p>;
  else if (showHint) message = <p className="hint">Your number without the country code{country.len ? `, ${country.len} digits` : ''}.</p>;

  return (
    <div className="field phone-field" ref={wrapRef}>
      <label className="field-label" htmlFor={`${id}-input`}>{label}</label>
      <div className={`input phone-input ${ring}`}>
        <button
          ref={buttonRef}
          type="button"
          className="country-button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`Country code: ${country.name} +${country.dial}. Change`}
          onClick={() => setOpen((o) => !o)}
        >
          <span className="country-iso">{country.iso}</span>
          <span className="country-dial">+{country.dial}</span>
          <ChevronDown />
        </button>
        <span className="phone-divider" aria-hidden="true" />
        <input
          ref={inputRef}
          id={`${id}-input`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={onFocus}
          onBlur={onBlur}
          inputMode="tel"
          autoComplete="tel-national"
          placeholder={country.len ? `${country.len} digit number` : 'Phone number'}
          aria-invalid={showError || undefined}
        />
      </div>
      {message}

      {open && (
        <div className="country-menu glide" role="dialog" aria-label="Choose a country">
          <div className="country-search">
            <SearchIcon />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onSearchKey}
              placeholder="Search country or code"
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={results[active] ? `${id}-${results[active].iso}` : undefined}
              aria-autocomplete="list"
            />
          </div>
          <ul className="country-list" id={listId} role="listbox" ref={listRef}>
            {results.length === 0 && <li className="country-empty">No matches</li>}
            {results.map((c, i) => {
              const selected = c.iso === country.iso;
              return (
                <li
                  key={c.iso}
                  id={`${id}-${c.iso}`}
                  role="option"
                  aria-selected={selected}
                  className={`country-row ${selected ? 'on' : ''} ${i === active ? 'active' : ''}`}
                  onPointerEnter={() => setActive(i)}
                  onClick={() => choose(c)}
                >
                  <span className="country-name">{c.name}</span>
                  <span className="country-row-dial">+{c.dial}</span>
                  <span className="country-check">{selected && <CheckIcon />}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
