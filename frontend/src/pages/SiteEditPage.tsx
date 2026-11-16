import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { siteFieldErrors, activateSite, deactivateSite, getSite, siteStatusPatch, updateSite, type SiteDto, type SitePatch } from '../api/sites';
import { useAuth } from '../auth/AuthContext';
import type { MeResponse } from '../auth/AuthContext';
import { redirectToKeycloak } from '../auth/keycloak';
import { saveReturnPath } from '../auth/returnPath';
import { Button, Icon } from '../components/home/ui';
import { addressReady, pointInRange, reverseGeocode, searchAddresses, type AddressSuggestion } from '../components/sites/geocode';
import { SitePointMap, type MapPoint } from '../components/sites/SitePointMap';
import { DEACTIVATE_CONFIRM, DEACTIVATE_LOCKED_TEXT, STATUS_CHANGE_ERROR, TOAST_ACTIVATED, TOAST_DEACTIVATED } from '../components/sites/statusCopy';
import { menuRoleFromAuth } from '../config/nav';
import { useSitesContext } from '../context/SitesContext';

const DEFAULT_CENTER: MapPoint = { lat: 55.751244, lng: 37.618423 };
const POINT_LOCKED_TEXT = 'Точку нельзя изменить: по позициям площадки есть активные сделки';

interface FieldErrors {
  name?: string;
  address?: string;
  point?: string;
}

interface Baseline {
  name: string;
  address: string;
  lat: number | null;
  lng: number | null;
}

type PageError = 'forbidden' | 'notFound' | 'load';

function plural(n: number, one: string, few: string, many: string) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

function formatCreatedAt(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
    .format(date)
    .replace(/\s*г\.?$/, '');
}

function isAbort(error: unknown) {
  return error instanceof DOMException && error.name === 'AbortError';
}

function fieldFromMessage(message: string): FieldErrors | null {
  if (message === 'Введите название') return { name: message };
  if (message === 'Введите адрес') return { address: message };
  if (message === 'Укажите точку на карте' || message === 'Укажите корректную точку на карте' || message.startsWith('Точку нельзя изменить')) {
    return { point: message };
  }
  return null;
}

const blockedReason = (me: MeResponse | null) => {
  const user = me?.user as { blocked_at?: string | null; block_reason?: string | null } | null;
  if (!user?.blocked_at) return null;
  return user.block_reason?.trim() || 'Доступ к платформе ограничен';
};

const Notice = ({ title, text }: { title: string; text: string }) => (
  <div className="flex min-h-full items-start justify-center bg-[#F2F2F7] px-4 py-16">
    <div className="w-full max-w-md self-start rounded-[20px] border border-gray-200 bg-white p-8 text-center">
      <h1 className="text-xl font-bold text-gray-900">{title}</h1>
      <p className="mt-2 text-sm text-gray-500">{text}</p>
      <Link to="/sites" className="mt-6 inline-flex text-sm font-semibold text-green-600 hover:text-green-700">
        К списку площадок
      </Link>
    </div>
  </div>
);

const StatusPill = ({ active }: { active: boolean }) =>
  active ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-600">
      <span className="h-1.5 w-1.5 rounded-full bg-green-600" />
      Активна
    </span>
  ) : (
    <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-500">
      Неактивна
    </span>
  );

export const SiteEditPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { me } = useAuth();
  const { organizationId, beforeContextChangeRef } = useSitesContext();
  const admin = menuRoleFromAuth(me?.user) === 'admin';
  const reason = blockedReason(me);

  const [site, setSite] = useState<SiteDto | null>(null);
  const [loadTick, setLoadTick] = useState(0);
  const [loadResult, setLoadResult] = useState<{ key: string; error: PageError | null } | null>(null);
  const [actionError, setActionError] = useState<PageError | null>(null);
  const [redirecting, setRedirecting] = useState(false);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [point, setPoint] = useState<MapPoint | null>(null);
  const [center, setCenter] = useState(DEFAULT_CENTER);
  const [focusToken, setFocusToken] = useState(0);
  const [baseline, setBaseline] = useState<Baseline | null>(null);
  const [pointLocked, setPointLocked] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusRetry, setStatusRetry] = useState<'deactivate' | 'activate' | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const reverseAbortRef = useRef<AbortController | null>(null);
  const reverseSeqRef = useRef(0);
  const searchAbortRef = useRef<AbortController | null>(null);
  const searchSeqRef = useRef(0);
  const skipBlock = useRef(false);
  const openedOrg = useRef(organizationId);
  const organizationIdRef = useRef(organizationId);
  const busyRef = useRef(false);
  useLayoutEffect(() => {
    organizationIdRef.current = organizationId;
  }, [organizationId]);

  const dirty = Boolean(
    baseline &&
      (name !== baseline.name ||
        address !== baseline.address ||
        (point?.lat ?? null) !== baseline.lat ||
        (point?.lng ?? null) !== baseline.lng),
  );
  const dirtyRef = useRef(false);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !skipBlock.current && dirty && currentLocation.pathname !== nextLocation.pathname,
  );

  const applySite = useCallback((next: SiteDto) => {
    const lat = Number(next.location?.lat);
    const lng = Number(next.location?.lon);
    const nextPoint = Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
    setSite(next);
    setName(next.name ?? '');
    setAddress(next.address_text ?? '');
    setPoint(nextPoint);
    if (nextPoint) setCenter(nextPoint);
    setBaseline({
      name: next.name ?? '',
      address: next.address_text ?? '',
      lat: nextPoint?.lat ?? null,
      lng: nextPoint?.lng ?? null,
    });
    setPointLocked(next.has_active_deals === true);
    setErrors({});
    setFormError(null);
    setStatusError(null);
    setSuggestions([]);
    setSuggestionsOpen(false);
  }, []);

  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (window.confirm('Данные формы будут потеряны')) blocker.proceed();
    else blocker.reset();
  }, [blocker]);

  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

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
    beforeContextChangeRef.current = () => !busyRef.current && (!dirtyRef.current || window.confirm('Данные формы будут потеряны'));
    return () => { beforeContextChangeRef.current = null; };
  }, [beforeContextChangeRef]);

  useEffect(() => {
    if (organizationId === openedOrg.current) return;
    skipBlock.current = true;
    navigate('/sites', { replace: true });
  }, [organizationId, navigate]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!deactivateOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDeactivateOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [deactivateOpen]);

  const requestKey = `${id ?? ''}:${loadTick}`;
  const loading = Boolean(id) && !reason && loadResult?.key !== requestKey;
  const pageError: PageError | null = !id
    ? 'notFound'
    : (actionError ?? (loadResult?.key === requestKey ? loadResult.error : null));

  useEffect(() => {
    if (reason || !id) return;
    const controller = new AbortController();
    let cancelled = false;
    const key = `${id}:${loadTick}`;

    getSite(id, organizationId, controller.signal)
      .then((next) => {
        if (cancelled) return;
        setActionError(null);
        applySite(next);
        setLoadResult({ key, error: null });
      })
      .catch((error: unknown) => {
        if (cancelled || isAbort(error)) return;
        if (error instanceof ApiError && error.status === 401) {
          saveReturnPath(`${window.location.pathname}${window.location.search}`);
          setRedirecting(true);
          redirectToKeycloak('login');
          return;
        }
        if (error instanceof ApiError && error.status === 403) {
          setLoadResult({ key, error: 'forbidden' });
          return;
        }
        if (error instanceof ApiError && error.status === 404) {
          setLoadResult({ key, error: 'notFound' });
          return;
        }
        setLoadResult({ key, error: 'load' });
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [id, loadTick, reason, applySite, organizationId]);

  const goLogin = () => {
    saveReturnPath(`${window.location.pathname}${window.location.search}`);
    setRedirecting(true);
    redirectToKeycloak('login');
  };

  const searchAddress = async () => {
    const query = address.trim();
    if (admin || !addressReady(query)) return;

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
      const next = await searchAddresses(query, controller.signal);
      if (seq !== searchSeqRef.current) return;
      setSuggestions(next);
      setSuggestionsOpen(true);
      setActiveIndex(next.length > 0 ? 0 : -1);
    } catch (error) {
      if (seq !== searchSeqRef.current || isAbort(error)) return;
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
    setAddress(suggestion.label);
    if (!pointLocked && !admin) {
      const next = { lat: suggestion.lat, lng: suggestion.lng };
      setPoint(next);
      setCenter(next);
      setFocusToken((token) => token + 1);
    }
    setSuggestions([]);
    setSuggestionsOpen(false);
    setSearching(false);
    setActiveIndex(-1);
    setErrors((prev) => ({ ...prev, address: undefined, point: pointLocked ? prev.point : undefined }));
  };

  const fillAddressFromPoint = async (next: MapPoint) => {
    if (pointLocked || admin) return;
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
      const label = await reverseGeocode(next, controller.signal);
      if (seq !== reverseSeqRef.current) return;
      if (!label) {
        setAddress('');
        setErrors((prev) => ({ ...prev, address: 'Не удалось определить адрес' }));
        return;
      }
      setAddress(label);
    } catch (error) {
      if (seq !== reverseSeqRef.current || isAbort(error)) return;
      setAddress('');
      setErrors((prev) => ({ ...prev, address: 'Не удалось определить адрес' }));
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
    if (!id || admin || busyRef.current) return;
    const nextErrors = validate();
    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length > 0 || !point) return;

    const body: SitePatch = {
      name: name.trim(),
      address_text: address.trim(),
    };
    const pointChanged = point.lat !== baseline?.lat || point.lng !== baseline?.lng;
    if (!pointLocked && pointChanged) {
      body.location = { lat: point.lat, lon: point.lng };
    }

    busyRef.current = true;
    setSaving(true);
    try {
      const updated = await updateSite(id, body, organizationId);
      applySite(updated);
      setToast('Изменения сохранены');
    } catch (error) {
      if (isAbort(error)) return;
      if (error instanceof ApiError && error.status === 401) {
        goLogin();
        return;
      }
      if (error instanceof ApiError && error.status === 409) {
        setPointLocked(true);
        setSite((prev) => (prev ? { ...prev, has_active_deals: true } : prev));
        if (baseline?.lat != null && baseline.lng != null) {
          const restored = { lat: baseline.lat, lng: baseline.lng };
          setPoint(restored);
          setCenter(restored);
        }
        setErrors((prev) => ({ ...prev, point: POINT_LOCKED_TEXT }));
        return;
      }
      if (error instanceof ApiError && error.status === 403) {
        setActionError('forbidden');
        return;
      }
      if (error instanceof ApiError && error.status === 404) {
        setActionError('notFound');
        return;
      }
      if (error instanceof ApiError && error.status === 400) {
        const mapped = siteFieldErrors(error.body);
        const fields = Object.keys(mapped).length ? mapped : fieldFromMessage(error.message);
        if (fields) setErrors(fields);
        else setFormError(error.message);
        return;
      }
      setFormError('Не удалось сохранить изменения');
    } finally {
      busyRef.current = false;
      setSaving(false);
    }
  };

  const applyStatus = (next: unknown) => {
    const patch = siteStatusPatch(next);
    if (!patch) return false;
    setSite((prev) => prev ? { ...prev, is_active: patch.is_active, has_active_deals: patch.has_active_deals } : prev);
    setPointLocked(patch.has_active_deals === true);
    setStatusError(null);
    setStatusRetry(null);
    setToast(patch.is_active ? TOAST_ACTIVATED : TOAST_DEACTIVATED);
    return true;
  };

  const onDeactivate = async () => {
    if (!id || admin || busyRef.current || pointLocked) return;
    const requestOrg = organizationId;
    setDeactivateOpen(false);
    busyRef.current = true;
    setStatusBusy(true);
    setStatusError(null);
    setStatusRetry(null);
    try {
      const next = await deactivateSite(id, requestOrg);
      if (organizationIdRef.current !== requestOrg) return;
      if (!applyStatus(next)) {
        setStatusError(STATUS_CHANGE_ERROR);
        setStatusRetry('deactivate');
      }
    } catch (error) {
      if (isAbort(error) || organizationIdRef.current !== requestOrg) return;
      if (error instanceof ApiError && error.status === 401) {
        goLogin();
        return;
      }
      if (error instanceof ApiError && error.status === 409) {
        setPointLocked(true);
        setSite((prev) => (prev ? { ...prev, has_active_deals: true } : prev));
        setStatusError(DEACTIVATE_LOCKED_TEXT);
        return;
      }
      if (error instanceof ApiError && error.status === 403) {
        setActionError('forbidden');
        return;
      }
      if (error instanceof ApiError && error.status === 404) {
        setActionError('notFound');
        return;
      }
      setStatusError(STATUS_CHANGE_ERROR);
      setStatusRetry('deactivate');
    } finally {
      busyRef.current = false;
      setStatusBusy(false);
    }
  };

  const onActivate = async () => {
    if (!id || admin || busyRef.current) return;
    const requestOrg = organizationId;
    busyRef.current = true;
    setStatusBusy(true);
    setStatusError(null);
    setStatusRetry(null);
    try {
      const next = await activateSite(id, requestOrg);
      if (organizationIdRef.current !== requestOrg) return;
      if (!applyStatus(next)) {
        setStatusError(STATUS_CHANGE_ERROR);
        setStatusRetry('activate');
      }
    } catch (error) {
      if (isAbort(error) || organizationIdRef.current !== requestOrg) return;
      if (error instanceof ApiError && error.status === 401) {
        goLogin();
        return;
      }
      if (error instanceof ApiError && error.status === 403) {
        setActionError('forbidden');
        return;
      }
      if (error instanceof ApiError && error.status === 404) {
        setActionError('notFound');
        return;
      }
      setStatusError(STATUS_CHANGE_ERROR);
      setStatusRetry('activate');
    } finally {
      busyRef.current = false;
      setStatusBusy(false);
    }
  };

  if (reason) return <Notice title="Доступ ограничен" text={reason} />;
  if (loading || redirecting) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center gap-3 bg-[#F2F2F7] text-gray-500">
        <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-green-200 border-t-green-600" />
        <span className="text-sm">{redirecting ? 'Вход…' : 'Загрузка…'}</span>
      </div>
    );
  }
  if (pageError === 'forbidden') return <Notice title="Нет доступа" text="Нет доступа" />;
  if (pageError === 'load') {
    return (
      <div className="flex min-h-full items-start justify-center bg-[#F2F2F7] px-4 py-16">
        <div className="w-full max-w-md self-start rounded-[20px] border border-gray-200 bg-white p-8 text-center">
          <h1 className="text-xl font-bold text-gray-900">Не удалось загрузить площадку</h1>
          <p className="mt-2 text-sm text-gray-500">Проверьте соединение и повторите попытку.</p>
          <button
            type="button"
            onClick={() => setLoadTick((tick) => tick + 1)}
            className="mt-6 rounded-xl bg-green-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-700"
          >
            Повторить
          </button>
        </div>
      </div>
    );
  }
  if (pageError === 'notFound' || !site) return <Notice title="Площадка не найдена" text="Площадка не найдена" />;

  const created = formatCreatedAt(site.created_at);
  const positions =
    typeof site.positions_count === 'number'
      ? `${site.positions_count} ${plural(site.positions_count, 'позиция', 'позиции', 'позиций')} на складе`
      : null;
  const mapReadOnly = saving || statusBusy || admin || pointLocked;
  const inputClass = (invalid: boolean) =>
    `h-11 w-full rounded-xl border px-[15px] text-sm text-gray-900 outline-none placeholder:text-gray-400 disabled:bg-gray-50 disabled:text-gray-500 ${
      invalid ? 'border-red-400' : 'border-gray-200 focus:border-green-500'
    }`;

  return (
    <div className="flex min-h-full flex-col gap-5 bg-[#F2F2F7] px-4 py-4 md:px-6 md:py-5 lg:h-full">
      <div>
        <Link
          to="/sites"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium leading-none text-green-600 hover:text-green-700"
        >
          <Icon name="arrowLeft" className="h-4 w-4" />
          Мои площадки
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-gray-900">{name.trim() || site.name}</h1>
          <StatusPill active={site.is_active} />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-500">
          {positions &&
            (admin ? (
              <span>{positions}</span>
            ) : (
              <Link to="/warehouse" className="inline-flex items-center gap-1 font-semibold text-green-600 hover:text-green-700">
                {positions}
                <Icon name="arrow" className="h-3.5 w-3.5" />
              </Link>
            ))}
          {created && <span>Создана {created}</span>}
          {site.has_active_deals && <span className="font-medium text-amber-700">Есть активные сделки</span>}
        </div>
      </div>

      {!site.is_active && (
        <p className="flex items-start gap-2 rounded-xl bg-white px-4 py-3 text-sm text-gray-600">
          <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
          Площадка неактивна: её позиции не выставляются в продажу и не попадают в подбор. Позиции и остатки на складе сохранены.
        </p>
      )}

      <div className="flex min-h-0 flex-1 flex-col gap-5 lg:flex-row">
        <div className="flex w-full shrink-0 flex-col gap-5 lg:w-[640px]">
          <form onSubmit={onSubmit} className="relative z-10 rounded-[20px] border border-gray-200 bg-white p-[25px]" noValidate>
            <h2 className="text-base font-semibold text-gray-900">Основное</h2>

            <label className="mt-4 block text-sm font-medium text-gray-700" htmlFor="site-name">
              Название
            </label>
            <input
              id="site-name"
              value={name}
              disabled={admin || saving || statusBusy}
              onChange={(event) => {
                setName(event.target.value);
                setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              placeholder="Склад на Ленина"
              aria-invalid={Boolean(errors.name)}
              className={`mt-1 ${inputClass(Boolean(errors.name))}`}
            />
            {errors.name && <p className="mt-1 text-sm text-red-600">{errors.name}</p>}

            <label className="mt-4 block text-sm font-medium text-gray-700" htmlFor="site-address">
              Адрес
            </label>
            <div className="relative mt-1">
              <input
                id="site-address"
                role="combobox"
                aria-expanded={suggestionsOpen}
                aria-controls="site-address-list"
                aria-autocomplete="list"
                aria-activedescendant={suggestionsOpen && activeIndex >= 0 ? `site-address-option-${activeIndex}` : undefined}
                value={address}
                disabled={admin || saving || statusBusy}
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
                placeholder="Введите адрес площадки"
                aria-invalid={Boolean(errors.address)}
                className={`${inputClass(Boolean(errors.address))} pr-10`}
              />
              {!admin && (
                <button
                  type="button"
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-50"
                  aria-label="Найти адрес"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => void searchAddress()}
                >
                  <Icon name="chevronDown" className="h-4 w-4" />
                </button>
              )}
              {suggestionsOpen && (
                <ul
                  id="site-address-list"
                  role="listbox"
                  className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-xl border border-gray-200 bg-white py-1 shadow-lg"
                >
                  {searching && suggestions.length === 0 && <li className="px-3 py-2 text-sm text-gray-400">Ищем адреса…</li>}
                  {!searching && suggestions.length === 0 && <li className="px-3 py-2 text-sm text-gray-400">Ничего не найдено</li>}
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

            <p className={`mt-4 text-sm ${pointLocked ? 'text-amber-800' : errors.point ? 'text-red-600' : 'text-gray-500'}`}>
              {pointLocked
                ? POINT_LOCKED_TEXT
                : point
                  ? `Точка на карте: ${point.lat.toFixed(5)}, ${point.lng.toFixed(5)} — нажмите на карту или перетащите метку, чтобы изменить`
                  : errors.point || 'Укажите точку на карте'}
            </p>
            {!pointLocked && errors.point && point && <p className="mt-1 text-sm text-red-600">{errors.point}</p>}
            {formError && <p className="mt-3 text-sm text-red-600">{formError}</p>}

            <div className="mt-5 flex flex-wrap gap-3">
              {!admin && (
                <Button type="submit" disabled={saving || statusBusy}>
                  {saving ? 'Сохранение…' : 'Сохранить'}
                </Button>
              )}
              <Button type="button" variant="secondary" onClick={() => navigate('/sites')}>
                Отмена
              </Button>
            </div>
          </form>

          <section className="rounded-[20px] border border-gray-200 bg-white p-[25px]">
            <h2 className="text-base font-semibold text-gray-900">Статус площадки</h2>
            {site.is_active ? (
              <p className="mt-2 text-sm leading-relaxed text-gray-500">
                Неактивная площадка скрывается: её позиции исчезнут с карты и из подбора. Позиции и остатки на складе не изменятся. Площадку можно вернуть кнопкой «Активировать».
              </p>
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-gray-500">
                Активация вернёт позиции площадки в продажу и подбор, если они не удалены и по ним есть активная продажа. Площадка снова появится в выборе при добавлении позиции на склад.
              </p>
            )}
            {!admin && site.is_active && (
              <button
                type="button"
                onClick={() => setDeactivateOpen(true)}
                disabled={pointLocked || statusBusy || saving}
                className="mt-4 rounded-xl border border-red-300 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:border-gray-200 disabled:bg-gray-50 disabled:text-gray-400"
              >
                Деактивировать
              </button>
            )}
            {!admin && !site.is_active && (
              <div className="mt-4">
                <Button type="button" disabled={statusBusy || saving} onClick={() => void onActivate()}>
                  Активировать
                </Button>
              </div>
            )}
            {(pointLocked && site.is_active) || statusError ? (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
                {statusError || DEACTIVATE_LOCKED_TEXT}
              </p>
            ) : null}
            {statusRetry && (
              <button
                type="button"
                disabled={statusBusy || saving}
                onClick={() => void (statusRetry === 'deactivate' ? onDeactivate() : onActivate())}
                className="mt-3 text-sm font-semibold text-green-700 underline disabled:text-gray-400"
              >
                Повторить
              </button>
            )}
          </section>
        </div>

        <section className="relative min-h-[360px] flex-1 overflow-hidden rounded-[20px] border border-gray-200">
          <SitePointMap
            key={site.id}
            center={center}
            zoom={16}
            focusToken={focusToken}
            point={point}
            readOnly={mapReadOnly}
            label={site.name}
            active={site.is_active}
            hint={
              pointLocked
                ? POINT_LOCKED_TEXT
                : admin
                  ? 'Точка площадки'
                  : point
                    ? 'Нажмите на карту или перетащите метку, чтобы уточнить точку'
                    : 'Нажмите на карту или выберите адрес, чтобы указать точку'
            }
            hintTone={pointLocked ? 'warning' : 'default'}
            onPointChange={(next) => {
              if (mapReadOnly) return;
              setPoint(next);
              setErrors((prev) => ({ ...prev, point: undefined }));
              void fillAddressFromPoint(next);
            }}
          />
        </section>
      </div>

      {deactivateOpen && (
        <div
          className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/40 px-4"
          onClick={() => setDeactivateOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="deactivate-title"
            className="w-full max-w-md rounded-[20px] border border-gray-200 bg-white p-6 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="deactivate-title" className="text-lg font-bold text-gray-900">
              Деактивировать площадку
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-600">{DEACTIVATE_CONFIRM}</p>
            <div className="mt-5 flex flex-wrap justify-end gap-3">
              <Button type="button" variant="secondary" onClick={() => setDeactivateOpen(false)}>
                Отмена
              </Button>
              <button
                type="button"
                onClick={() => void onDeactivate()}
                className="rounded-xl bg-red-600 px-[18px] py-3 text-[15px] font-semibold text-white hover:bg-red-700"
              >
                Деактивировать
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-[1000] -translate-x-1/2 rounded-xl bg-gray-900 px-4 py-3 text-sm font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
};
