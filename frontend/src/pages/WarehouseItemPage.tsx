import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, Navigate, useBlocker, useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { getCategoryLeaves } from '../api/categories';
import type { CategoryLeaf } from '../api/categories';
import { getSites } from '../api/sites';
import type { Site } from '../api/sites';
import {
  EDIT_ACTIVE_DEALS,
  editRestriction,
  getWarehouseItem,
  updateWarehouseItem,
  uploadWarehousePhoto,
  warehouseFieldErrors,
} from '../api/warehouse';
import type { WarehouseItemDetail, WarehouseItemUpdateRequest } from '../api/warehouse';
import { useAuth } from '../auth/AuthContext';
import { redirectToKeycloak } from '../auth/keycloak';
import { saveReturnPath } from '../auth/returnPath';
import { DeleteWarehouseItem } from '../components/warehouse/DeleteWarehouseItem';
import { menuRoleFromAuth } from '../config/nav';
import { useSitesContext } from '../context/SitesContext';
import type { SitesContextValue } from '../context/SitesContext';
import { UNIT_LABELS } from '../data/mockWarehouse';
import type { WarehouseUnit } from '../data/mockWarehouse';
import {
  CONDITIONS,
  PHOTO_LIMIT,
  buildUpdateRequest,
  draftFromWarehouseItem,
  emptyItemDraft,
  isAllowedPhoto,
  isEditDraftDirty,
  validateEditItemDraft,
  weightPerUnitKg,
} from '../warehouse/itemDraft';
import type { EditablePhoto, ItemDraft, ItemFieldErrors } from '../warehouse/itemDraft';

const primary =
  'inline-flex min-h-11 items-center justify-center rounded-xl bg-green-600 px-4 text-sm font-semibold text-white hover:bg-green-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600 disabled:cursor-not-allowed disabled:bg-green-300';
const secondary =
  'inline-flex min-h-11 items-center justify-center rounded-xl border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-900 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50';
const UNITS = Object.keys(UNIT_LABELS) as WarehouseUnit[];

const controlClass = (invalid: boolean) =>
  `mt-1 h-11 w-full rounded-xl border bg-white px-[15px] text-sm text-gray-900 outline-none disabled:bg-gray-50 disabled:text-gray-500 ${
    invalid ? 'border-red-400' : 'border-gray-200 focus:border-green-500'
  }`;

interface CardPhoto extends EditablePhoto {
  id: string;
  file?: File;
}

interface SiteOption {
  id: string;
  name: string;
  is_active: boolean;
}

type LoadState =
  | { status: 'loading' }
  | { status: 'unauthorized' | 'forbidden' | 'notFound' | 'error' }
  | { status: 'ready'; item: WarehouseItemDetail; sites: SiteOption[]; categories: CategoryLeaf[] };

type ItemLoader = (id: string, organizationId: string | null, signal?: AbortSignal) => Promise<WarehouseItemDetail>;
type SitesLoader = (context: { userId: string; organizationId: string | null }, signal: AbortSignal) => Promise<Site[]>;
type CategoriesLoader = (signal: AbortSignal, organizationId?: string | null) => Promise<CategoryLeaf[]>;
type PhotoUploader = (file: File, organizationId: string | null, signal?: AbortSignal) => Promise<string>;
type ItemUpdater = (
  id: string,
  body: WarehouseItemUpdateRequest,
  organizationId: string | null,
  signal?: AbortSignal,
) => Promise<WarehouseItemDetail>;

function ownActiveSite(site: Site, context: { userId: string; organizationId: string | null }): boolean {
  if (site.is_active !== true || !site.id || !site.name) return false;
  if (context.organizationId) return site.owner_org_id === context.organizationId && site.owner_user_id == null;
  return site.owner_user_id === context.userId && site.owner_org_id == null;
}

function buildSelectableSites(
  sites: readonly Site[],
  item: Pick<WarehouseItemDetail, 'site_id' | 'site_name' | 'site_is_active'>,
  context: { userId: string; organizationId: string | null },
): SiteOption[] {
  const active: SiteOption[] = sites
    .filter((site) => ownActiveSite(site, context))
    .map((site) => ({ id: site.id, name: site.name, is_active: true }));
  if (active.some((site) => site.id === item.site_id)) return active;
  return [{ id: item.site_id, name: item.site_name, is_active: item.site_is_active }, ...active];
}

function buildSelectableCategories(
  categories: readonly CategoryLeaf[],
  item: Pick<WarehouseItemDetail, 'category_id' | 'category_name'>,
): CategoryLeaf[] {
  if (categories.some((category) => category.id === item.category_id)) return [...categories];
  return [{ id: item.category_id, name: item.category_name, parent_id: null, slug: String(item.category_id) }, ...categories];
}

function formatCreatedAt(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
    .format(date)
    .replace(/\s*г\.?$/, '');
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

function photosFromItem(item: WarehouseItemDetail): CardPhoto[] {
  return item.photos.map((photo, index) => ({
    id: photo.id ?? `existing-${index}-${photo.url}`,
    kind: 'existing',
    url: photo.url,
  }));
}

export function WarehouseItemPage({
  loadItem = getWarehouseItem,
  loadSites = getSites,
  loadCategories = getCategoryLeaves,
  uploadPhoto = uploadWarehousePhoto,
  saveItem = updateWarehouseItem,
}: {
  loadItem?: ItemLoader;
  loadSites?: SitesLoader;
  loadCategories?: CategoriesLoader;
  uploadPhoto?: PhotoUploader;
  saveItem?: ItemUpdater;
} = {}) {
  const { id = '' } = useParams();
  const { status, me } = useAuth();
  const { organizationId, beforeContextChangeRef } = useSitesContext();
  const path = `/warehouse/${encodeURIComponent(id)}`;

  useEffect(() => {
    if (status === 'anonymous') {
      saveReturnPath(path);
      redirectToKeycloak('login');
    }
  }, [status, path]);

  if (status === 'loading' || status === 'anonymous') {
    return <p role="status" className="p-6">{status === 'loading' ? 'Загрузка…' : 'Переход ко входу…'}</p>;
  }
  if (status === 'onboarding') return <Navigate to="/onboarding" replace />;
  if (me?.user?.blocked_at) {
    return (
      <div role="alert" className="p-6">
        <h2 className="text-xl font-semibold">Доступ заблокирован</h2>
        <p className="mt-2">{me.user.blocked_reason || 'Доступ к платформе ограничен'}</p>
      </div>
    );
  }
  if (!me?.user || menuRoleFromAuth(me.user) !== 'user') {
    return <p role="alert" className="p-6">Нет доступа</p>;
  }
  if (!id.trim()) {
    return (
      <div role="alert" className="p-6">
        <p>Позиция не найдена</p>
        <Link to="/warehouse" className="mt-3 inline-flex text-sm font-semibold text-green-700 hover:text-green-800">На склад</Link>
      </div>
    );
  }

  return (
    <ItemEditor
      key={`${me.user.id}:${id}`}
      id={id}
      userId={me.user.id}
      organizationId={organizationId}
      beforeContextChangeRef={beforeContextChangeRef}
      loadItem={loadItem}
      loadSites={loadSites}
      loadCategories={loadCategories}
      uploadPhoto={uploadPhoto}
      saveItem={saveItem}
    />
  );
}

function ItemEditor({
  id,
  userId,
  organizationId,
  beforeContextChangeRef,
  loadItem,
  loadSites,
  loadCategories,
  uploadPhoto,
  saveItem,
}: {
  id: string;
  userId: string;
  organizationId: string | null;
  beforeContextChangeRef?: SitesContextValue['beforeContextChangeRef'];
  loadItem: ItemLoader;
  loadSites: SitesLoader;
  loadCategories: CategoriesLoader;
  uploadPhoto: PhotoUploader;
  saveItem: ItemUpdater;
}) {
  const navigate = useNavigate();
  const openedOrgRef = useRef(organizationId);
  const skipBlockRef = useRef(false);
  const savingRef = useRef(false);
  const dirtyRef = useRef(false);
  const submitAbortRef = useRef<AbortController | null>(null);
  const photosRef = useRef<CardPhoto[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const nextPhotoSeqRef = useRef(0);

  const [attempt, setAttempt] = useState(0);
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [draft, setDraft] = useState<ItemDraft>(() => emptyItemDraft());
  const [baseline, setBaseline] = useState<ItemDraft | null>(null);
  const [photos, setPhotos] = useState<CardPhoto[]>([]);
  const [baselinePhotoUrls, setBaselinePhotoUrls] = useState<string[]>([]);
  const [errors, setErrors] = useState<ItemFieldErrors>({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const dirty = Boolean(baseline && isEditDraftDirty(draft, baseline, photos, baselinePhotoUrls));

  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => () => {
    submitAbortRef.current?.abort();
    photosRef.current.forEach((photo) => {
      if (photo.kind === 'new') URL.revokeObjectURL(photo.url);
    });
  }, []);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !skipBlockRef.current && dirty && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (window.confirm('Данные формы будут потеряны')) blocker.proceed();
    else blocker.reset();
  }, [blocker]);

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
    beforeContextChangeRef.current = () =>
      !savingRef.current && (!dirtyRef.current || window.confirm('Данные формы будут потеряны'));
    return () => {
      beforeContextChangeRef.current = null;
    };
  }, [beforeContextChangeRef]);

  useEffect(() => {
    if (organizationId === openedOrgRef.current) return;
    skipBlockRef.current = true;
    navigate('/warehouse', { replace: true });
  }, [organizationId, navigate]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const applyItem = useCallback((nextItem: WarehouseItemDetail, sites: readonly Site[], categories: readonly CategoryLeaf[]) => {
    const nextDraft = draftFromWarehouseItem(nextItem);
    const nextPhotos = photosFromItem(nextItem);
    photosRef.current.forEach((photo) => {
      if (photo.kind === 'new') URL.revokeObjectURL(photo.url);
    });
    setDraft(nextDraft);
    setBaseline(nextDraft);
    setPhotos(nextPhotos);
    setBaselinePhotoUrls(nextPhotos.map((photo) => photo.url));
    setErrors({});
    setSubmitError('');
    setLoad({
      status: 'ready',
      item: nextItem,
      sites: buildSelectableSites(sites, nextItem, { userId, organizationId }),
      categories: buildSelectableCategories(categories, nextItem),
    });
  }, [userId, organizationId]);

  useEffect(() => {
    const controller = new AbortController();
    const requestContext = { userId, organizationId };
    Promise.all([
      loadItem(id, organizationId, controller.signal),
      loadSites(requestContext, controller.signal),
      loadCategories(controller.signal, organizationId),
    ])
      .then(([item, sites, categories]) => {
        if (controller.signal.aborted) return;
        if (item.deleted_at != null) {
          setLoad({ status: 'notFound' });
          return;
        }
        applyItem(item, sites, categories);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || isAbort(error)) return;
        if (error instanceof ApiError && error.status === 401) {
          saveReturnPath(`/warehouse/${encodeURIComponent(id)}`);
          redirectToKeycloak('login');
          setLoad({ status: 'unauthorized' });
          return;
        }
        if (error instanceof ApiError && error.status === 403) {
          setLoad({ status: 'forbidden' });
          return;
        }
        if (error instanceof ApiError && error.status === 404) {
          setLoad({ status: 'notFound' });
          return;
        }
        setLoad({ status: 'error' });
      });
    return () => controller.abort();
  }, [id, userId, organizationId, attempt, loadItem, loadSites, loadCategories, applyItem]);

  const patch = (partial: Partial<ItemDraft>) => {
    setDraft((current) => ({ ...current, ...partial }));
    setSubmitError('');
    setErrors((current) => {
      const next = { ...current };
      (Object.keys(partial) as (keyof ItemDraft)[]).forEach((key) => {
        if (key === 'lengthCm' || key === 'widthCm' || key === 'heightCm') delete next.dimensions;
        else if (key === 'totalWeightKg') delete next.totalWeightKg;
        else delete next[key as keyof ItemFieldErrors];
      });
      return next;
    });
  };

  const addPhotos = (list: FileList | null) => {
    if (!list?.length) return;
    const next = [...photos];
    let message = '';
    Array.from(list).forEach((file) => {
      if (next.length >= PHOTO_LIMIT) {
        message = 'Загрузите от 1 до 5 фото';
        return;
      }
      const meta = { name: file.name, type: file.type, size: file.size };
      if (!isAllowedPhoto(meta)) {
        message = 'Допустимы JPG, PNG, WEBP до 10 МБ';
        return;
      }
      nextPhotoSeqRef.current += 1;
      next.push({
        id: `new-${nextPhotoSeqRef.current}`,
        kind: 'new',
        url: URL.createObjectURL(file),
        file,
        meta,
      });
    });
    setPhotos(next);
    setSubmitError('');
    setErrors((current) => ({ ...current, photos: message || undefined }));
  };

  const removePhoto = (index: number) => {
    setPhotos((current) => {
      const target = current[index];
      if (target?.kind === 'new') URL.revokeObjectURL(target.url);
      return current.filter((_, photoIndex) => photoIndex !== index);
    });
    setSubmitError('');
    setErrors((current) => ({ ...current, photos: undefined }));
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (load.status !== 'ready' || !baseline || savingRef.current) return;
    if (editRestriction(load.item)) return;

    const nextErrors = validateEditItemDraft(draft, photos, {
      selectableSiteIds: load.sites.map((site) => site.id),
      categoryIds: load.categories.map((category) => category.id),
    });
    setErrors(nextErrors);
    setSubmitError('');
    if (Object.keys(nextErrors).length > 0) return;

    const controller = new AbortController();
    submitAbortRef.current = controller;
    savingRef.current = true;
    setSaving(true);

    try {
      const resolvedUrls: string[] = [];
      const updatedPhotos = [...photos];
      for (let index = 0; index < updatedPhotos.length; index += 1) {
        const photo = updatedPhotos[index];
        if (photo.kind === 'existing') {
          resolvedUrls.push(photo.url);
        } else if (photo.uploadedUrl) {
          resolvedUrls.push(photo.uploadedUrl);
        } else if (photo.file) {
          const uploadedUrl = await uploadPhoto(photo.file, organizationId, controller.signal);
          updatedPhotos[index] = { ...photo, uploadedUrl };
          resolvedUrls.push(uploadedUrl);
        }
      }
      if (controller.signal.aborted) return;
      setPhotos(updatedPhotos);

      const body = buildUpdateRequest(draft, baseline, resolvedUrls, baselinePhotoUrls);
      const updated = await saveItem(id, body, organizationId, controller.signal);
      if (controller.signal.aborted) return;

      const nextDraft = draftFromWarehouseItem(updated);
      const nextPhotos = photosFromItem(updated);
      updatedPhotos.forEach((photo) => {
        if (photo.kind === 'new') URL.revokeObjectURL(photo.url);
      });
      setDraft(nextDraft);
      setBaseline(nextDraft);
      setPhotos(nextPhotos);
      setBaselinePhotoUrls(nextPhotos.map((photo) => photo.url));
      setErrors({});
      setSubmitError('');
      setLoad((current) => {
        if (current.status !== 'ready') return current;
        const hasSite = current.sites.some((site) => site.id === updated.site_id);
        const nextSites = hasSite
          ? current.sites
          : [{ id: updated.site_id, name: updated.site_name, is_active: updated.site_is_active }, ...current.sites];
        return { ...current, item: updated, sites: nextSites };
      });
      setToast('Изменения сохранены');
    } catch (error: unknown) {
      if (controller.signal.aborted || isAbort(error)) return;
      if (error instanceof ApiError && error.status === 401) {
        saveReturnPath(`/warehouse/${encodeURIComponent(id)}`);
        redirectToKeycloak('login');
        return;
      }
      if (error instanceof ApiError && error.status === 403) {
        setLoad({ status: 'forbidden' });
        return;
      }
      if (error instanceof ApiError && error.status === 404) {
        setLoad({ status: 'notFound' });
        return;
      }
      if (error instanceof ApiError && error.status === 409) {
        const body = error.body;
        const message =
          body && typeof body === 'object' && 'message' in body && typeof body.message === 'string' && body.message.trim()
            ? body.message
            : EDIT_ACTIVE_DEALS;
        setSubmitError(message);
        return;
      }
      if (error instanceof ApiError && error.status === 400) {
        const mapped = warehouseFieldErrors(error.body, error.message);
        if (Object.keys(mapped).length > 0) setErrors(mapped);
        else setSubmitError(error.message || 'Проверьте заполнение формы');
        return;
      }
      setSubmitError('Не удалось сохранить изменения. Повторите попытку.');
    } finally {
      submitAbortRef.current = null;
      savingRef.current = false;
      setSaving(false);
    }
  };

  if (load.status === 'unauthorized') return <p role="status" className="p-6">Переход ко входу…</p>;
  if (load.status === 'forbidden') return <p role="alert" className="p-6">Нет доступа</p>;
  if (load.status === 'notFound') {
    return (
      <section className="min-h-full bg-[#F2F2F7] px-4 py-12 md:px-6">
        <div role="alert" className="mx-auto max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center">
          <h2 className="text-xl font-bold text-gray-900">Позиция не найдена</h2>
          <p className="mt-2 text-sm text-gray-500">Возможно, позиция удалена или относится к другому контексту.</p>
          <Link to="/warehouse" className={`${secondary} mt-5`}>На склад</Link>
        </div>
      </section>
    );
  }

  const lockedReason = load.status === 'ready' ? editRestriction(load.item) : null;
  const createdAt = load.status === 'ready' ? formatCreatedAt(load.item.created_at) : null;
  const formDisabled = saving || Boolean(lockedReason);
  const weight = weightPerUnitKg(draft.totalWeightKg, draft.quantity);

  return (
    <section className="min-h-full bg-[#F2F2F7] px-4 py-4 md:px-6 md:py-5" aria-label="Карточка позиции склада">
      <div className="mx-auto w-full max-w-5xl">
        <Link to="/warehouse" className="inline-flex min-h-11 items-center text-sm font-medium text-green-700 hover:text-green-800">
          На склад
        </Link>

        {load.status === 'loading' && <p role="status" className="mt-4 text-sm text-gray-500">Загрузка позиции…</p>}

        {load.status === 'error' && (
          <div role="alert" className="mx-auto mt-5 max-w-xl rounded-2xl border border-gray-200 bg-white p-8 text-center">
            <p className="font-semibold text-gray-900">Не удалось загрузить позицию</p>
            <button
              type="button"
              onClick={() => {
                setLoad({ status: 'loading' });
                setAttempt((value) => value + 1);
              }}
              className={`${secondary} mt-4`}
            >
              Повторить
            </button>
          </div>
        )}

        {load.status === 'ready' && (
          <>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <h1 className="text-xl font-bold text-gray-900">{load.item.title}</h1>
              <span className="inline-flex items-center rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-700">
                {load.item.ui_status_label}
              </span>
              {createdAt && <span className="text-sm text-gray-500">Создана {createdAt}</span>}
              {!load.item.site_is_active && (
                <span className="inline-flex items-center rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                  Площадка неактивна
                </span>
              )}
            </div>

            {toast && (
              <p role="status" className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-800">
                {toast}
              </p>
            )}

            {lockedReason && (
              <p role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                {lockedReason}
              </p>
            )}

            {!load.item.site_is_active && !lockedReason && (
              <p className="mt-4 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-600">
                Текущая площадка неактивна. Можно оставить её или выбрать активную площадку этого контекста.
              </p>
            )}

            <form
              onSubmit={(event) => void onSubmit(event)}
              noValidate
              autoComplete="off"
              className="mt-5 grid gap-x-6 rounded-2xl border border-gray-200 bg-white p-4 md:p-6 lg:grid-cols-2"
            >
              <Field id="item-title" label="Название" error={errors.title}>
                <input
                  id="item-title"
                  value={draft.title}
                  disabled={formDisabled}
                  onChange={(event) => patch({ title: event.target.value })}
                  aria-invalid={Boolean(errors.title)}
                  className={controlClass(Boolean(errors.title))}
                />
              </Field>

              <Field id="item-category" label="Категория" error={errors.categoryId}>
                <select
                  id="item-category"
                  value={draft.categoryId}
                  disabled={formDisabled}
                  onChange={(event) => patch({ categoryId: event.target.value })}
                  aria-invalid={Boolean(errors.categoryId)}
                  className={controlClass(Boolean(errors.categoryId))}
                >
                  <option value="">Выберите конечную категорию</option>
                  {load.categories.map((category) => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </select>
              </Field>

              <Field id="item-description" label="Описание" className="lg:col-span-2">
                <textarea
                  id="item-description"
                  value={draft.description}
                  disabled={formDisabled}
                  onChange={(event) => patch({ description: event.target.value })}
                  rows={3}
                  className={`${controlClass(false)} h-auto py-2`}
                />
              </Field>

              <Field id="item-condition" label="Состояние" error={errors.condition} className="lg:col-span-2">
                <select
                  id="item-condition"
                  value={draft.condition}
                  disabled={formDisabled}
                  onChange={(event) => patch({ condition: event.target.value as ItemDraft['condition'] })}
                  aria-invalid={Boolean(errors.condition)}
                  className={controlClass(Boolean(errors.condition))}
                >
                  <option value="">Выберите состояние</option>
                  {CONDITIONS.map((condition) => (
                    <option key={condition.value} value={condition.value}>{condition.label}</option>
                  ))}
                </select>
              </Field>

              <Field id="item-quantity" label="Количество" error={errors.quantity}>
                <input
                  id="item-quantity"
                  inputMode="decimal"
                  value={draft.quantity}
                  disabled={formDisabled}
                  onChange={(event) => patch({ quantity: event.target.value })}
                  aria-invalid={Boolean(errors.quantity)}
                  className={controlClass(Boolean(errors.quantity))}
                />
              </Field>

              <Field id="item-unit" label="Единица" error={errors.unit}>
                <select
                  id="item-unit"
                  value={draft.unit}
                  disabled={formDisabled}
                  onChange={(event) => patch({ unit: event.target.value as ItemDraft['unit'] })}
                  aria-invalid={Boolean(errors.unit)}
                  className={controlClass(Boolean(errors.unit))}
                >
                  <option value="">Выберите единицу</option>
                  {UNITS.map((unit) => (
                    <option key={unit} value={unit}>{UNIT_LABELS[unit]}</option>
                  ))}
                </select>
              </Field>

              <fieldset className="m-0 mt-4 min-w-0 border-0 p-0 lg:col-span-2">
                <legend className="text-sm font-medium text-gray-700">Габариты, см</legend>
                <div className="mt-1 grid grid-cols-3 gap-3">
                  <input
                    aria-label="Длина, см"
                    inputMode="numeric"
                    value={draft.lengthCm}
                    disabled={formDisabled}
                    onChange={(event) => patch({ lengthCm: event.target.value })}
                    aria-invalid={Boolean(errors.dimensions)}
                    placeholder="Длина"
                    className={controlClass(Boolean(errors.dimensions))}
                  />
                  <input
                    aria-label="Ширина, см"
                    inputMode="numeric"
                    value={draft.widthCm}
                    disabled={formDisabled}
                    onChange={(event) => patch({ widthCm: event.target.value })}
                    aria-invalid={Boolean(errors.dimensions)}
                    placeholder="Ширина"
                    className={controlClass(Boolean(errors.dimensions))}
                  />
                  <input
                    aria-label="Высота, см"
                    inputMode="numeric"
                    value={draft.heightCm}
                    disabled={formDisabled}
                    onChange={(event) => patch({ heightCm: event.target.value })}
                    aria-invalid={Boolean(errors.dimensions)}
                    placeholder="Высота"
                    className={controlClass(Boolean(errors.dimensions))}
                  />
                </div>
                {errors.dimensions && <p className="mt-1 text-sm text-red-600">{errors.dimensions}</p>}
              </fieldset>

              <Field id="item-weight" label="Общий вес, кг" error={errors.totalWeightKg}>
                <input
                  id="item-weight"
                  inputMode="decimal"
                  value={draft.totalWeightKg}
                  disabled={formDisabled}
                  onChange={(event) => patch({ totalWeightKg: event.target.value })}
                  aria-invalid={Boolean(errors.totalWeightKg)}
                  className={controlClass(Boolean(errors.totalWeightKg))}
                />
              </Field>

              <Field id="item-unit-weight" label="Вес единицы, кг">
                <input
                  id="item-unit-weight"
                  readOnly
                  disabled={formDisabled}
                  value={weight === null ? '' : String(weight).replace('.', ',')}
                  className={controlClass(false)}
                />
              </Field>

              <Field id="item-volume" label="Объём единицы, м³" error={errors.volumeM3}>
                <input
                  id="item-volume"
                  inputMode="decimal"
                  value={draft.volumeM3}
                  disabled={formDisabled}
                  onChange={(event) => patch({ volumeM3: event.target.value })}
                  aria-invalid={Boolean(errors.volumeM3)}
                  className={controlClass(Boolean(errors.volumeM3))}
                />
              </Field>

              <Field id="item-site" label="Площадка" error={errors.siteId}>
                <select
                  id="item-site"
                  value={draft.siteId}
                  disabled={formDisabled}
                  onChange={(event) => patch({ siteId: event.target.value })}
                  aria-invalid={Boolean(errors.siteId)}
                  className={controlClass(Boolean(errors.siteId))}
                >
                  <option value="">Выберите площадку</option>
                  {load.sites.map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.is_active ? site.name : `${site.name} (неактивна)`}
                    </option>
                  ))}
                </select>
              </Field>

              <Field id="item-storage" label="Условия хранения" className="lg:col-span-2">
                <textarea
                  id="item-storage"
                  value={draft.storageConditions}
                  disabled={formDisabled}
                  onChange={(event) => patch({ storageConditions: event.target.value })}
                  rows={3}
                  className={`${controlClass(false)} h-auto py-2`}
                />
              </Field>

              <label className="mt-4 flex min-h-11 items-center gap-3 text-sm text-gray-800 lg:col-span-2">
                <input
                  type="checkbox"
                  className="h-5 w-5"
                  checked={draft.loadingRequired}
                  disabled={formDisabled}
                  onChange={(event) => patch({ loadingRequired: event.target.checked })}
                />
                Нужна погрузка
              </label>

              <label className="mt-1 flex min-h-11 items-center gap-3 text-sm text-gray-800 lg:col-span-2">
                <input
                  type="checkbox"
                  className="h-5 w-5"
                  checked={draft.unloadingRequired}
                  disabled={formDisabled}
                  onChange={(event) => patch({ unloadingRequired: event.target.checked })}
                />
                Нужна разгрузка
              </label>

              <div className="mt-4 lg:col-span-2">
                <p className="text-sm font-medium text-gray-700">Фото</p>
                <div
                  onDragOver={(event) => {
                    if (formDisabled) return;
                    event.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(event) => {
                    if (formDisabled) return;
                    event.preventDefault();
                    setDragOver(false);
                    addPhotos(event.dataTransfer.files);
                  }}
                  className={`mt-1 rounded-xl border border-dashed px-4 py-4 ${
                    dragOver && !formDisabled ? 'border-green-600 bg-green-50' : 'border-gray-300'
                  }`}
                >
                  <p className="text-sm text-gray-500">
                    Перетащите JPG, PNG или WEBP, до 10 МБ. Первое фото — обложка. От 1 до 5.
                  </p>
                  <button
                    type="button"
                    disabled={formDisabled || photos.length >= PHOTO_LIMIT}
                    onClick={() => fileRef.current?.click()}
                    className={`${secondary} mt-3`}
                  >
                    Добавить фото
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                    multiple
                    disabled={formDisabled}
                    className="sr-only"
                    onChange={(event) => {
                      addPhotos(event.target.files);
                      event.target.value = '';
                    }}
                  />
                </div>

                {photos.length > 0 && (
                  <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {photos.map((photo, index) => (
                      <li key={photo.id} className="overflow-hidden rounded-xl border border-gray-200">
                        <img src={photo.url} alt={`Фото ${index + 1}`} className="h-28 w-full object-cover" />
                        <div className="flex items-center justify-between gap-2 p-2">
                          {index === 0 ? (
                            <span className="text-xs font-semibold text-green-700">Обложка</span>
                          ) : (
                            <span className="text-xs text-gray-400">{index + 1}</span>
                          )}
                          <button
                            type="button"
                            disabled={formDisabled}
                            onClick={() => removePhoto(index)}
                            className="min-h-11 px-2 text-sm font-semibold text-red-600 disabled:opacity-40"
                          >
                            Удалить
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {errors.photos && <p className="mt-1 text-sm text-red-600">{errors.photos}</p>}
              </div>

              {submitError && <p role="alert" className="mt-4 text-sm text-red-600 lg:col-span-2">{submitError}</p>}

              <div className="mt-6 flex flex-wrap gap-3 lg:col-span-2">
                <button type="submit" disabled={formDisabled} className={primary}>
                  {saving ? 'Сохранение…' : 'Сохранить'}
                </button>
                <Link to="/warehouse" className={secondary}>Отмена</Link>
              </div>
            </form>

            <div className="mt-5 rounded-2xl border border-gray-200 bg-white p-4 md:p-6">
              <h2 className="text-base font-semibold text-gray-900">Удаление позиции</h2>
              <DeleteWarehouseItem
                key={`${userId}:${organizationId ?? 'personal'}:${load.item.id}`}
                item={load.item}
                organizationId={organizationId}
                onDeleted={() => {
                  skipBlockRef.current = true;
                  navigate('/warehouse', { replace: true });
                }}
              />
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function Field({
  id,
  label,
  error,
  children,
  className = '',
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="mt-4 block text-sm font-medium text-gray-700" htmlFor={id}>{label}</label>
      {children}
      {error && <p id={`${id}-error`} className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}
