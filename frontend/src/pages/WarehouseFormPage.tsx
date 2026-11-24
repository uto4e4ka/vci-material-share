import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { getCategoryLeaves } from '../api/categories';
import type { CategoryLeaf } from '../api/categories';
import { getSites } from '../api/sites';
import type { Site } from '../api/sites';
import { createWarehouseItem } from '../api/warehouse';
import { useAuth } from '../auth/AuthContext';
import { redirectToKeycloak } from '../auth/keycloak';
import { saveReturnPath } from '../auth/returnPath';
import { menuRoleFromAuth } from '../config/nav';
import { useSitesContext } from '../context/SitesContext';
import type { SitesContextValue } from '../context/SitesContext';
import { UNIT_LABELS } from '../data/mockWarehouse';
import type { WarehouseUnit } from '../data/mockWarehouse';
import {
  CONDITIONS,
  PHOTO_LIMIT,
  emptyItemDraft,
  isAllowedPhoto,
  isItemDraftDirty,
  parseCreateErrors,
  validateItemDraft,
  weightPerUnitKg,
} from '../warehouse/itemDraft';
import type { ItemDraft, ItemFieldErrors } from '../warehouse/itemDraft';

const primary = 'inline-flex min-h-11 items-center justify-center rounded-xl bg-green-600 px-4 text-sm font-semibold text-white hover:bg-green-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600 disabled:cursor-not-allowed disabled:bg-green-300';
const secondary = 'inline-flex min-h-11 items-center justify-center rounded-xl border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-900 hover:bg-gray-50';
const UNITS = Object.keys(UNIT_LABELS) as WarehouseUnit[];

type SitesLoader = (context: { userId: string; organizationId: string | null }, signal: AbortSignal) => Promise<Site[]>;
type CategoriesLoader = (signal: AbortSignal, organizationId: string | null) => Promise<CategoryLeaf[]>;
type ItemSaver = typeof createWarehouseItem;

interface LocalPhoto {
  file: File;
  url: string;
}

type LoadState =
  | { status: 'loading' }
  | { status: 'error' | 'forbidden' | 'unauthorized' }
  | { status: 'ready'; sites: Site[]; categories: CategoryLeaf[] };

const controlClass = (invalid: boolean) =>
  `mt-1 h-11 w-full rounded-xl border bg-white px-[15px] text-sm text-gray-900 outline-none disabled:bg-gray-50 disabled:text-gray-400 ${
    invalid ? 'border-red-400' : 'border-gray-200 focus:border-green-500'
  }`;

function ownActiveSite(site: Site, context: { userId: string; organizationId: string | null }): boolean {
  if (site.is_active !== true || !site.id || !site.name) return false;
  if (context.organizationId) return site.owner_org_id === context.organizationId && site.owner_user_id == null;
  return site.owner_user_id === context.userId && site.owner_org_id == null;
}

function returnedSite(state: unknown): Site | null {
  if (!state || typeof state !== 'object' || !('site' in state)) return null;
  const site = state.site;
  if (!site || typeof site !== 'object') return null;
  const row = site as Site;
  if (typeof row.id !== 'string' || !row.id || typeof row.name !== 'string' || row.is_active !== true) return null;
  return row;
}

function returnedSiteId(state: unknown): string {
  if (!state || typeof state !== 'object' || !('site_id' in state) || typeof state.site_id !== 'string') return '';
  return state.site_id;
}

export function WarehouseFormPage({
  loadSites = getSites,
  loadCategories = getCategoryLeaves,
  saveItem = createWarehouseItem,
}: {
  loadSites?: SitesLoader;
  loadCategories?: CategoriesLoader;
  saveItem?: ItemSaver;
} = {}) {
  const { status, me } = useAuth();
  const { organizationId, beforeContextChangeRef } = useSitesContext();
  useEffect(() => {
    if (status === 'anonymous') {
      saveReturnPath('/warehouse/new');
      redirectToKeycloak('login');
    }
  }, [status]);
  if (status === 'loading' || status === 'anonymous') {
    return <p role="status" className="p-6">{status === 'loading' ? 'Загрузка…' : 'Переход ко входу…'}</p>;
  }
  if (me?.user?.blocked_at) {
    return (
      <div role="alert" className="p-6">
        <h2 className="text-xl font-semibold">Доступ заблокирован</h2>
        <p className="mt-2">{me.user.blocked_reason || 'Доступ к платформе ограничен'}</p>
      </div>
    );
  }
  if (!me?.user || menuRoleFromAuth(me.user) !== 'user') return <p role="alert" className="p-6">Нет доступа</p>;
  return (
    <ItemForm
      key={`${me.user.id}:${organizationId ?? 'personal'}`}
      userId={me.user.id}
      organizationId={organizationId}
      beforeContextChangeRef={beforeContextChangeRef}
      loadSites={loadSites}
      loadCategories={loadCategories}
      saveItem={saveItem}
    />
  );
}

function ItemForm({
  userId,
  organizationId,
  beforeContextChangeRef,
  loadSites,
  loadCategories,
  saveItem,
}: {
  userId: string;
  organizationId: string | null;
  beforeContextChangeRef?: SitesContextValue['beforeContextChangeRef'];
  loadSites: SitesLoader;
  loadCategories: CategoriesLoader;
  saveItem: ItemSaver;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [attempt, setAttempt] = useState(0);
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [draft, setDraft] = useState<ItemDraft>(() => ({ ...emptyItemDraft(), siteId: returnedSiteId(location.state) }));
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [errors, setErrors] = useState<ItemFieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const savingRef = useRef(false);
  const saveControllerRef = useRef<AbortController | null>(null);
  const photosRef = useRef<LocalPhoto[]>([]);
  const dirty = isItemDraftDirty(draft, photos.length);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => () => {
    saveControllerRef.current?.abort();
    photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.url));
  }, []);

  useEffect(() => {
    if (!beforeContextChangeRef) return;
    beforeContextChangeRef.current = () => !savingRef.current && (!dirty || window.confirm('Данные формы будут потеряны'));
    return () => {
      beforeContextChangeRef.current = null;
    };
  }, [beforeContextChangeRef, dirty]);

  useEffect(() => {
    const controller = new AbortController();
    const requestContext = { userId, organizationId };
    Promise.all([loadSites(requestContext, controller.signal), loadCategories(controller.signal, organizationId)])
      .then(([sites, categories]) => {
        if (controller.signal.aborted) return;
        const active = sites.filter((site) => ownActiveSite(site, requestContext));
        const created = returnedSite(location.state);
        const choices = created && ownActiveSite(created, requestContext) && !active.some((site) => site.id === created.id)
          ? [created, ...active]
          : active;
        setLoad({ status: 'ready', sites: choices, categories });
        setDraft((current) => (choices.some((site) => site.id === current.siteId) ? current : { ...current, siteId: '' }));
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError && error.status === 401) {
          saveReturnPath('/warehouse/new');
          redirectToKeycloak('login');
          setLoad({ status: 'unauthorized' });
          return;
        }
        setLoad({ status: error instanceof ApiError && error.status === 403 ? 'forbidden' : 'error' });
      });
    return () => controller.abort();
  }, [userId, organizationId, loadSites, loadCategories, attempt, location.state]);

  const patch = (partial: Partial<ItemDraft>) => {
    setDraft((current) => ({ ...current, ...partial }));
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
      if (!isAllowedPhoto(file)) {
        message = 'Допустимы JPG, PNG, WEBP до 10 МБ';
        return;
      }
      next.push({ file, url: URL.createObjectURL(file) });
    });
    setPhotos(next);
    setErrors((current) => ({ ...current, photos: message || undefined }));
  };

  const removePhoto = (index: number) => {
    setPhotos((current) => {
      const photo = current[index];
      if (photo) URL.revokeObjectURL(photo.url);
      return current.filter((_, photoIndex) => photoIndex !== index);
    });
    setErrors((current) => ({ ...current, photos: undefined }));
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (load.status !== 'ready' || !load.sites.length || savingRef.current) return;
    const files = photos.map(({ file }) => file);
    const nextErrors = validateItemDraft(draft, files, {
      activeSiteIds: load.sites.map((site) => site.id),
      categoryIds: load.categories.map((category) => category.id),
    });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    savingRef.current = true;
    setSaving(true);
    setSubmitError('');
    const controller = new AbortController();
    saveControllerRef.current = controller;
    void saveItem(draft, files, organizationId, controller.signal)
      .then(() => {
        if (controller.signal.aborted) return;
        navigate('/warehouse', { state: { message: 'Позиция создана' } });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        savingRef.current = false;
        saveControllerRef.current = null;
        setSaving(false);
        if (error instanceof ApiError && error.status === 401) {
          saveReturnPath('/warehouse/new');
          redirectToKeycloak('login');
          return;
        }
        if (error instanceof ApiError && error.status === 403) {
          setSubmitError('Нет доступа');
          return;
        }
        if (error instanceof ApiError && error.status === 400) {
          const { fields, message } = parseCreateErrors(error.body);
          setErrors(fields);
          if (Object.keys(fields).length || message) {
            setSubmitError(message ?? '');
            return;
          }
        }
        setSubmitError('Не удалось сохранить позицию. Повторите сохранение.');
      });
  };

  if (load.status === 'forbidden') return <p role="alert" className="p-6">Нет доступа</p>;
  if (load.status === 'unauthorized') return <p role="status" className="p-6">Переход ко входу…</p>;

  const noSites = load.status === 'ready' && load.sites.length === 0;
  const noCategories = load.status === 'ready' && load.categories.length === 0;
  const weight = weightPerUnitKg(draft.totalWeightKg, draft.quantity);
  const saveDisabled = saving || load.status !== 'ready' || noSites || noCategories;

  return (
    <section className="min-h-full bg-[#F2F2F7] px-4 py-4 md:px-6 md:py-5" aria-label="Новая позиция склада">
      <div className="mx-auto w-full max-w-5xl">
      <Link to="/warehouse" className="inline-flex min-h-11 items-center text-sm font-medium text-green-700 hover:text-green-800">На склад</Link>
      <h2 className="mt-2 text-xl font-bold text-gray-900">Новая позиция</h2>

      {load.status === 'loading' && <p role="status" className="mt-5 text-sm text-gray-500">Загрузка…</p>}
      {load.status === 'error' && (
        <div role="alert" className="mx-auto mt-5 max-w-xl rounded-2xl border border-gray-200 bg-white p-8 text-center">
          <p className="font-semibold text-gray-900">Не удалось загрузить данные формы</p>
          <button type="button" onClick={() => { setLoad({ status: 'loading' }); setAttempt((value) => value + 1); }} className={`${secondary} mt-4`}>Повторить</button>
        </div>
      )}

      {load.status === 'ready' && (
        <form onSubmit={onSubmit} noValidate autoComplete="off" className="mt-5 grid gap-x-6 rounded-2xl border border-gray-200 bg-white p-4 md:p-6 lg:grid-cols-2">
          {noCategories && <p role="status" className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 lg:col-span-2">Категории ещё не заданы</p>}
          {noSites && (
            <p role="status" className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 lg:col-span-2">
              Нет активных площадок.{' '}
              <Link to="/sites/new" state={{ returnTo: '/warehouse/new' }} className="font-semibold text-green-700 underline">Создать площадку</Link>
            </p>
          )}

          <Field id="item-title" label="Название" error={errors.title}>
            <input id="item-title" value={draft.title} onChange={(event) => patch({ title: event.target.value })} aria-invalid={Boolean(errors.title)} className={controlClass(Boolean(errors.title))} />
          </Field>

          <Field id="item-category" label="Категория" error={errors.categoryId}>
            <select id="item-category" value={draft.categoryId} disabled={noCategories} onChange={(event) => patch({ categoryId: event.target.value })} aria-invalid={Boolean(errors.categoryId)} className={controlClass(Boolean(errors.categoryId))}>
              <option value="">Выберите конечную категорию</option>
              {load.categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </Field>

          <Field id="item-description" label="Описание" error={errors.description} className="lg:col-span-2">
            <textarea id="item-description" value={draft.description} onChange={(event) => patch({ description: event.target.value })} aria-invalid={Boolean(errors.description)} rows={3} className={`${controlClass(Boolean(errors.description))} h-auto py-2`} />
          </Field>

          <Field id="item-condition" label="Состояние" error={errors.condition} className="lg:col-span-2">
            <select id="item-condition" value={draft.condition} onChange={(event) => patch({ condition: event.target.value as ItemDraft['condition'] })} aria-invalid={Boolean(errors.condition)} className={controlClass(Boolean(errors.condition))}>
              <option value="">Выберите состояние</option>
              {CONDITIONS.map((condition) => <option key={condition.value} value={condition.value}>{condition.label}</option>)}
            </select>
          </Field>

          <Field id="item-quantity" label="Количество" error={errors.quantity}>
            <input id="item-quantity" inputMode="decimal" value={draft.quantity} onChange={(event) => patch({ quantity: event.target.value })} aria-invalid={Boolean(errors.quantity)} className={controlClass(Boolean(errors.quantity))} />
          </Field>
          <Field id="item-unit" label="Единица" error={errors.unit}>
              <select id="item-unit" value={draft.unit} onChange={(event) => patch({ unit: event.target.value as ItemDraft['unit'] })} aria-invalid={Boolean(errors.unit)} className={controlClass(Boolean(errors.unit))}>
                <option value="">Выберите единицу</option>
                {UNITS.map((unit) => <option key={unit} value={unit}>{UNIT_LABELS[unit]}</option>)}
              </select>
          </Field>

          <fieldset className="m-0 mt-4 min-w-0 border-0 p-0 lg:col-span-2">
            <legend className="text-sm font-medium text-gray-700">Габариты, см</legend>
            <div className="mt-1 grid grid-cols-3 gap-3">
              <input aria-label="Длина, см" inputMode="numeric" value={draft.lengthCm} onChange={(event) => patch({ lengthCm: event.target.value })} aria-invalid={Boolean(errors.dimensions)} placeholder="Длина" className={controlClass(Boolean(errors.dimensions))} />
              <input aria-label="Ширина, см" inputMode="numeric" value={draft.widthCm} onChange={(event) => patch({ widthCm: event.target.value })} aria-invalid={Boolean(errors.dimensions)} placeholder="Ширина" className={controlClass(Boolean(errors.dimensions))} />
              <input aria-label="Высота, см" inputMode="numeric" value={draft.heightCm} onChange={(event) => patch({ heightCm: event.target.value })} aria-invalid={Boolean(errors.dimensions)} placeholder="Высота" className={controlClass(Boolean(errors.dimensions))} />
            </div>
            {errors.dimensions && <p className="mt-1 text-sm text-red-600">{errors.dimensions}</p>}
          </fieldset>

          <Field id="item-weight" label="Общий вес, кг" error={errors.totalWeightKg}>
            <input id="item-weight" inputMode="decimal" value={draft.totalWeightKg} onChange={(event) => patch({ totalWeightKg: event.target.value })} aria-invalid={Boolean(errors.totalWeightKg)} className={controlClass(Boolean(errors.totalWeightKg))} />
          </Field>
          <Field id="item-unit-weight" label="Вес единицы, кг">
              <input id="item-unit-weight" readOnly value={weight === null ? '' : String(weight).replace('.', ',')} className={controlClass(false)} />
            </Field>

          <Field id="item-volume" label="Объём единицы, м³" error={errors.volumeM3}>
            <input id="item-volume" inputMode="decimal" value={draft.volumeM3} onChange={(event) => patch({ volumeM3: event.target.value })} aria-invalid={Boolean(errors.volumeM3)} className={controlClass(Boolean(errors.volumeM3))} />
          </Field>

          <Field id="item-site" label="Площадка" error={errors.siteId}>
            <select id="item-site" value={draft.siteId} disabled={noSites} onChange={(event) => patch({ siteId: event.target.value })} aria-invalid={Boolean(errors.siteId)} className={controlClass(Boolean(errors.siteId))}>
              <option value="">{noSites ? 'Нет активных площадок' : 'Выберите площадку'}</option>
              {load.sites.map((site) => <option key={site.id} value={site.id}>{site.name}</option>)}
            </select>
          </Field>

          <Field id="item-storage" label="Условия хранения" error={errors.storageConditions} className="lg:col-span-2">
            <textarea id="item-storage" value={draft.storageConditions} onChange={(event) => patch({ storageConditions: event.target.value })} aria-invalid={Boolean(errors.storageConditions)} rows={3} className={`${controlClass(Boolean(errors.storageConditions))} h-auto py-2`} />
          </Field>

          <label className="mt-4 flex min-h-11 items-center gap-3 text-sm text-gray-800 lg:col-span-2">
            <input type="checkbox" className="h-5 w-5" checked={draft.loadingRequired} onChange={(event) => patch({ loadingRequired: event.target.checked })} />
            <span>Нужна погрузка{errors.loadingRequired && <span className="block text-red-600">{errors.loadingRequired}</span>}</span>
          </label>
          <label className="mt-1 flex min-h-11 items-center gap-3 text-sm text-gray-800 lg:col-span-2">
            <input type="checkbox" className="h-5 w-5" checked={draft.unloadingRequired} onChange={(event) => patch({ unloadingRequired: event.target.checked })} />
            <span>Нужна разгрузка{errors.unloadingRequired && <span className="block text-red-600">{errors.unloadingRequired}</span>}</span>
          </label>

          <div className="mt-4 lg:col-span-2">
            <p className="text-sm font-medium text-gray-700">Фото</p>
            <div
              onDragOver={(event) => { event.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(event) => { event.preventDefault(); setDragOver(false); addPhotos(event.dataTransfer.files); }}
              className={`mt-1 rounded-xl border border-dashed px-4 py-4 ${dragOver ? 'border-green-600 bg-green-50' : 'border-gray-300'}`}
            >
              <p className="text-sm text-gray-500">Перетащите JPG, PNG или WEBP, до 10 МБ. Первое фото — обложка. От 1 до 5.</p>
              <button type="button" onClick={() => fileRef.current?.click()} className={`${secondary} mt-3`}>Добавить фото</button>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                multiple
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
                  <li key={photo.url} className="overflow-hidden rounded-xl border border-gray-200">
                    <img src={photo.url} alt={`Фото ${index + 1}`} className="h-28 w-full object-cover" />
                    <div className="flex items-center justify-between gap-2 p-2">
                      {index === 0 ? <span className="text-xs font-semibold text-green-700">Обложка</span> : <span className="text-xs text-gray-400">{index + 1}</span>}
                      <button type="button" onClick={() => removePhoto(index)} className="min-h-11 px-2 text-sm font-semibold text-red-600">Удалить</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {errors.photos && <p className="mt-1 text-sm text-red-600">{errors.photos}</p>}
          </div>

          {submitError && <p role="alert" className="mt-4 text-sm text-red-600 lg:col-span-2">{submitError}</p>}
          <div className="mt-6 flex flex-wrap gap-3 lg:col-span-2">
            <button type="submit" disabled={saveDisabled} className={primary}>{saving ? 'Сохранение…' : 'Сохранить'}</button>
            <Link to="/warehouse" className={secondary}>Отмена</Link>
          </div>
        </form>
      )}
      </div>
    </section>
  );
}

function Field({ id, label, error, children, className = '' }: { id: string; label: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label className="mt-4 block text-sm font-medium text-gray-700" htmlFor={id}>{label}</label>
      {children}
      {error && <p id={`${id}-error`} className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}
