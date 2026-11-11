import React, { useEffect, useRef, useState } from 'react';
import { Link, useBlocker, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import type { MeResponse } from '../auth/AuthContext';
import { Button, Icon } from '../components/home/ui';
import { SitePointMap, type MapPoint } from '../components/sites/SitePointMap';
import { menuRoleFromAuth } from '../config/nav';

import { createSite, siteFieldErrors } from '../api/sites';
import { ApiError } from '../api/client';
import { useSitesContext } from '../context/SitesContext';
import { saveReturnPath } from '../auth/returnPath';
import { redirectToKeycloak } from '../auth/keycloak';

const DEFAULT_CENTER: MapPoint = { lat: 55.751244, lng: 37.618423 };

interface FieldErrors {
  name?: string;
  address?: string;
  point?: string;
}

const pointInRange = (point: MapPoint) =>
  point.lat >= -90 && point.lat <= 90 && point.lng >= -180 && point.lng <= 180;

// Не ищем по первым двум буквам, но обычная улица уже подходит.
const addressReady = (query: string) => query.length >= 5;

interface NominatimAddress {
  house_number?: string;
  road?: string;
  pedestrian?: string;
  residential?: string;
  footway?: string;
  neighbourhood?: string;
  suburb?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  hamlet?: string;
  state?: string;
  amenity?: string;
  building?: string;
}

interface NominatimPlace {
  lat?: string;
  lon?: string;
  display_name?: string;
  address?: NominatimAddress;
}

interface AddressSuggestion {
  label: string;
  lat: number;
  lng: number;
}

const formatAddress = (place: NominatimPlace) => {
  const address = place.address;
  if (!address) return place.display_name?.trim() ?? '';
  const streetName = address.road || address.pedestrian || address.residential || address.footway;
  const street = [streetName, address.house_number].filter(Boolean).join(', ');
  const locality =
    address.city || address.town || address.village || address.municipality || address.hamlet;
  const parts = [
    street || address.amenity || address.building || address.neighbourhood || address.suburb,
    locality,
    address.state,
  ].filter((part): part is string => Boolean(part));
  const unique = parts.filter((part, index) => parts.indexOf(part) === index);
  return unique.join(', ') || place.display_name?.trim() || '';
};

const toSuggestion = (place: NominatimPlace): AddressSuggestion | null => {
  const lat = Number(place.lat);
  const lng = Number(place.lon);
  const label = formatAddress(place);
  if (!label || !Number.isFinite(lat) || !Number.isFinite(lng) || !pointInRange({ lat, lng })) return null;
  return { label, lat, lng };
};

const nominatimHeaders = { 'Accept-Language': 'ru' };

const blockedReason = (me: MeResponse | null) => {
  const user = me?.user as { blocked_at?: string | null; block_reason?: string | null } | null;
  if (!user?.blocked_at) return null;
  return user.block_reason?.trim() || 'Доступ к платформе ограничен';
};

const Notice = ({ title, text }: { title: string; text: string }) => (
  <div className="min-h-full bg-[#F2F2F7] px-4 py-16 flex justify-center">
    <div className="w-full max-w-md rounded-[20px] border border-gray-200 bg-white p-8 text-center">
      <h1 className="text-xl font-bold text-gray-900">{title}</h1>
      <p className="mt-2 text-sm text-gray-500">{text}</p>
    </div>
  </div>
);

export const SiteFormPage: React.FC = () => {
  const { organizationId } = useSitesContext();
  const { me } = useAuth();
  return <SiteForm key={`${me?.user?.id}:${organizationId ?? 'personal'}`} />;
};
const SiteForm: React.FC = () => {
  const navigate = useNavigate();
  const route = useLocation();
  const { organizationId, beforeContextChangeRef } = useSitesContext();
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [savedSite, setSavedSite] = useState<Awaited<ReturnType<typeof createSite>> | null>(null);
  const submitting = useRef(false);
  const { me } = useAuth();
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [point, setPoint] = useState<MapPoint | null>(null);
  const [center, setCenter] = useState(DEFAULT_CENTER);
  const [focusToken, setFocusToken] = useState(0);
  const [errors, setErrors] = useState<FieldErrors>({});
  const reverseAbortRef = useRef<AbortController | null>(null);
  const reverseSeqRef = useRef(0);
  const searchAbortRef = useRef<AbortController | null>(null);
  const searchSeqRef = useRef(0);

  const dirty = !savedSite && (name.trim() !== '' || address.trim() !== '' || point !== null);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !savedSite && (saving || dirty) && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (saving) { blocker.reset(); return; }
    if (window.confirm('Данные формы будут потеряны')) blocker.proceed();
    else blocker.reset();
  }, [blocker, saving]);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    if (!beforeContextChangeRef) return;
    beforeContextChangeRef.current = () => !submitting.current && (!dirty || window.confirm('Данные формы будут потеряны'));
    return () => { beforeContextChangeRef.current = null; };
  }, [beforeContextChangeRef, dirty]);
  useEffect(() => {
    if (!savedSite) return;
    navigate(route.state?.returnTo === '/warehouse/new' ? '/warehouse/new' : '/sites', {
      replace: true, state: { message: 'Площадка создана', site_id: savedSite.id, site: savedSite, organizationId },
    });
  }, [savedSite, navigate, route.state, organizationId]);
  useEffect(() => () => { searchAbortRef.current?.abort(); reverseAbortRef.current?.abort(); }, []);

  const searchAddress = async () => {
    const query = address.trim();
    if (!addressReady(query)) return;

    const seq = searchSeqRef.current + 1;
    searchSeqRef.current = seq;
    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;
    setSearching(true);
    setSuggestions([]);
    setSuggestionsOpen(true);
    setActiveIndex(-1);
    try {
      const params = new URLSearchParams({
        format: 'jsonv2',
        q: query,
        limit: '5',
        addressdetails: '1',
        countrycodes: 'ru',
      });
      const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
        signal: controller.signal,
        headers: nominatimHeaders,
      });
      if (seq !== searchSeqRef.current) return;
      if (!response.ok) {
        setSuggestions([]);
        setSuggestionsOpen(true);
        setActiveIndex(-1);
        return;
      }
      const data: unknown = await response.json();
      if (seq !== searchSeqRef.current) return;
      const places = Array.isArray(data) ? (data as NominatimPlace[]) : [];
      const next = places.flatMap((place) => {
        const suggestion = toSuggestion(place);
        return suggestion ? [suggestion] : [];
      }).filter((suggestion, index, all) =>
        all.findIndex((item) => item.label === suggestion.label) === index
      );
      setSuggestions(next);
      setSuggestionsOpen(true);
      setActiveIndex(next.length > 0 ? 0 : -1);
    } catch (error) {
      if (seq !== searchSeqRef.current) return;
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setSuggestions([]);
      setActiveIndex(-1);
    } finally {
      if (seq === searchSeqRef.current) setSearching(false);
    }
  };

  const selectSuggestion = (suggestion: AddressSuggestion) => {
    searchSeqRef.current += 1;
    searchAbortRef.current?.abort();
    reverseSeqRef.current += 1;
    reverseAbortRef.current?.abort();
    const next = { lat: suggestion.lat, lng: suggestion.lng };
    setAddress(suggestion.label);
    setPoint(next);
    setCenter(next);
    setFocusToken((token) => token + 1);
    setSuggestions([]);
    setSuggestionsOpen(false);
    setSearching(false);
    setActiveIndex(-1);
    setErrors((prev) => ({ ...prev, address: undefined, point: undefined }));
  };

  const clearUnresolvedAddress = () => {
    setAddress('');
    setSuggestions([]);
    setSuggestionsOpen(false);
    setSearching(false);
    setActiveIndex(-1);
    setErrors((prev) => ({ ...prev, address: 'Не удалось определить адрес' }));
  };

  const fillAddressFromPoint = async (next: MapPoint) => {
    searchSeqRef.current += 1;
    searchAbortRef.current?.abort();
    setSuggestions([]);
    setSuggestionsOpen(false);
    setSearching(false);
    setActiveIndex(-1);
    const seq = reverseSeqRef.current + 1;
    reverseSeqRef.current = seq;
    reverseAbortRef.current?.abort();
    const controller = new AbortController();
    reverseAbortRef.current = controller;
    setErrors((prev) => ({ ...prev, address: undefined }));
    try {
      const params = new URLSearchParams({
        format: 'jsonv2',
        lat: String(next.lat),
        lon: String(next.lng),
        addressdetails: '1',
      });
      const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`, {
        signal: controller.signal,
        headers: nominatimHeaders,
      });
      if (seq !== reverseSeqRef.current) return;
      if (!response.ok) {
        clearUnresolvedAddress();
        return;
      }
      const place: NominatimPlace = await response.json();
      if (seq !== reverseSeqRef.current) return;
      const label = formatAddress(place);
      if (!label) {
        clearUnresolvedAddress();
        return;
      }
      setAddress(label);
      setSuggestions([]);
      setSuggestionsOpen(false);
      setSearching(false);
      setActiveIndex(-1);
      setErrors((prev) => ({ ...prev, address: undefined }));
    } catch (error) {
      if (seq !== reverseSeqRef.current) return;
      if (error instanceof DOMException && error.name === 'AbortError') return;
      clearUnresolvedAddress();
    }
  };

  const onAddressKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setSuggestionsOpen(false);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      if (suggestionsOpen && suggestions.length > 0) {
        const suggestion = suggestions[activeIndex] ?? suggestions[0];
        if (suggestion) selectSuggestion(suggestion);
        return;
      }
      void searchAddress();
      return;
    }
    if (!suggestionsOpen || suggestions.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
    }
  };

  const reason = blockedReason(me);
  if (reason) return <Notice title="Доступ ограничен" text={reason} />;
  if (menuRoleFromAuth(me?.user?.role) === 'admin') {
    return <Notice title="Нет доступа" text="Нет доступа" />;
  }

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    if (!name.trim()) next.name = 'Введите название';
    if (!address.trim()) next.address = 'Введите адрес';
    if (!point) next.point = 'Укажите точку на карте';
    else if (!pointInRange(point)) next.point = 'Укажите корректную точку на карте';
    return next;
  };

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting.current || savedSite || !me?.user) return;
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    if (!point) return;
    submitting.current = true;
    setSaving(true);
    setSubmitError('');
    searchSeqRef.current += 1;
    reverseSeqRef.current += 1;
    searchAbortRef.current?.abort();
    reverseAbortRef.current?.abort();
    try {
      setSavedSite(await createSite({ name, address_text: address, location: { lat: point.lat, lon: point.lng } },
        { userId: me.user.id, organizationId }));
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        saveReturnPath('/sites/new'); redirectToKeycloak('login');
      } else if (error instanceof ApiError && error.status === 403) setSubmitError('Нет доступа');
      else if (error instanceof ApiError && error.status === 400) {
        const message = error.message;
        const fields: FieldErrors = siteFieldErrors(error.body);
        if (message === 'Введите название') fields.name = message;
        else if (message === 'Введите адрес') fields.address = message;
        else if (message === 'Укажите точку на карте' || message === 'Укажите корректную точку на карте') fields.point = message;
        setErrors(fields);
        setSubmitError(Object.keys(fields).length ? '' : 'Проверьте название, адрес и точку на карте');
      } else setSubmitError('Не удалось создать площадку. Повторите сохранение.');
    } finally { submitting.current = false; setSaving(false); }
  };

  return (
    <div className="min-h-full lg:h-full flex flex-col gap-5 bg-[#F2F2F7] px-4 py-4 md:px-6 md:py-5">
      <div>
        <Link to="/sites" className="inline-flex items-center gap-1.5 text-[13px] font-medium leading-none text-green-600 hover:text-green-700">
          <Icon name="arrowLeft" className="w-4 h-4" />
          Мои площадки
        </Link>
        <h1 className="mt-3 text-2xl font-bold text-gray-900">Новая площадка</h1>
      </div>

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-5">
        <form
          onSubmit={onSubmit}
          className="relative z-10 w-full lg:w-[640px] shrink-0 self-start rounded-[20px] border border-gray-200 bg-white p-[25px]"
          noValidate
        >
          <fieldset disabled={saving || Boolean(savedSite)} className="m-0 min-w-0 border-0 p-0">
          <h2 className="text-base font-semibold text-gray-900">Основное</h2>

          <label className="mt-4 block text-sm font-medium text-gray-700" htmlFor="site-name">
            Название
          </label>
          <input
            id="site-name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setErrors((prev) => ({ ...prev, name: undefined }));
            }}
            placeholder="Введите название"
            aria-invalid={Boolean(errors.name)}
            className={`mt-1 h-11 w-full rounded-xl border px-[15px] text-sm text-gray-900 outline-none placeholder:text-gray-400 ${
              errors.name ? 'border-red-400' : 'border-gray-200 focus:border-green-500'
            }`}
          />
          {errors.name && <p className="mt-1 text-sm text-red-600">{errors.name}</p>}

          <label className="mt-4 block text-sm font-medium text-gray-700" htmlFor="site-address">
            Адрес
          </label>
          <div className="relative">
            <input
              id="site-address"
              role="combobox"
              aria-expanded={suggestionsOpen}
              aria-controls="site-address-list"
              aria-autocomplete="list"
              aria-activedescendant={
                suggestionsOpen && activeIndex >= 0 ? `site-address-option-${activeIndex}` : undefined
              }
              value={address}
              autoComplete="off"
              onChange={(event) => {
                searchSeqRef.current += 1;
                searchAbortRef.current?.abort();
                reverseSeqRef.current += 1;
                reverseAbortRef.current?.abort();
                setAddress(event.target.value);
                setSuggestions([]);
                setSuggestionsOpen(false);
                setSearching(false);
                setActiveIndex(-1);
                setErrors((prev) => ({ ...prev, address: undefined }));
              }}
              onKeyDown={onAddressKeyDown}
              onBlur={() => setSuggestionsOpen(false)}
              placeholder="Введите адрес и нажмите Enter"
              aria-invalid={Boolean(errors.address)}
              className={`mt-1 h-11 w-full rounded-xl border px-[15px] text-sm text-gray-900 outline-none placeholder:text-gray-400 ${
                errors.address ? 'border-red-400' : 'border-gray-200 focus:border-green-500'
              }`}
            />
            {suggestionsOpen && (
              <ul
                id="site-address-list"
                role="listbox"
                className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-xl border border-gray-200 bg-white py-1 shadow-lg"
              >
                {searching && suggestions.length === 0 && (
                  <li className="px-3 py-2 text-sm text-gray-400">Ищем адреса…</li>
                )}
                {!searching && suggestions.length === 0 && (
                  <li className="px-3 py-2 text-sm text-gray-400">Ничего не найдено</li>
                )}
                {suggestions.map((suggestion, index) => (
                  <li key={`${suggestion.label}-${suggestion.lat}-${suggestion.lng}`} role="presentation">
                    <button
                      id={`site-address-option-${index}`}
                      type="button"
                      role="option"
                      aria-selected={index === activeIndex}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => selectSuggestion(suggestion)}
                      className={`block w-full px-3 py-2 text-left text-sm ${
                        index === activeIndex ? 'bg-green-50 text-gray-900' : 'text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      {suggestion.label}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {errors.address && <p className="mt-1 text-sm text-red-600">{errors.address}</p>}

          <p className={`mt-4 text-sm ${errors.point ? 'text-red-600' : 'text-gray-500'}`}>
            {errors.point || (point
              ? `Точка на карте: ${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`
              : 'Укажите точку на карте')}
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <Button type="submit" disabled={saving || Boolean(savedSite)}>{saving ? 'Сохранение…' : 'Сохранить'}</Button>
            <Button type="button" variant="secondary" onClick={() => navigate('/sites')}>
              Отмена
            </Button>
          </div>
          </fieldset>
          {saving && <p role="status" className="mt-3 text-sm">Сохранение площадки…</p>}
          {submitError && <p role="alert" className="mt-3 text-sm text-red-600">{submitError}</p>}
        </form>

        <section className="relative flex-1 min-h-[360px] rounded-[20px] overflow-hidden border border-gray-200">
          <SitePointMap
            center={center}
            focusToken={focusToken}
            point={point}
            onPointChange={(next) => {
              if (saving || savedSite) return;
              setPoint(next);
              setErrors((prev) => ({ ...prev, point: undefined }));
              void fillAddressFromPoint(next);
            }}
          />
        </section>
      </div>
    </div>
  );
};
