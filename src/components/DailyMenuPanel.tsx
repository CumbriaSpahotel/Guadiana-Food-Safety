import React, { useState, useEffect, useCallback } from 'react';
import {
  BookOpen,
  Plus,
  Trash2,
  Printer,
  Save,
  Copy,
  Calendar,
  Languages,
  Eye,
  Edit3,
  ChevronUp,
  ChevronDown,
  UtensilsCrossed,
  Sparkles,
  Building2
} from 'lucide-react';
import { supabase } from '../utils/supabase';
import { ALLERGENS_LIST, parseAllergenCodes } from '../utils/allergens';

export type HotelName = 'Hotel Guadiana' | 'Cumbria Spa & Hotel';

export const HOTEL_OPTIONS: { value: HotelName; brand: string; subtitleEs: string; subtitleEn: string }[] = [
  {
    value: 'Hotel Guadiana',
    brand: 'HOTEL GUADIANA',
    subtitleEs: 'Restaurante Hotel Guadiana',
    subtitleEn: 'Hotel Guadiana Restaurant'
  },
  {
    value: 'Cumbria Spa & Hotel',
    brand: 'CUMBRIA SPA & HOTEL',
    subtitleEs: 'Restaurante Cumbria Spa & Hotel',
    subtitleEn: 'Cumbria Spa & Hotel Restaurant'
  }
];

export interface MenuDish {
  id: string;
  food_item_id?: string | null;
  name_es: string;
  name_en: string;
  description_es?: string;
  description_en?: string;
  allergens: number[];
}

export interface MenuSection {
  id: string;
  title_es: string;
  title_en: string;
  items: MenuDish[];
}

export interface DailyMenuRecord {
  id?: string;
  hotel: HotelName;
  menu_date: string;
  title_es: string;
  title_en: string;
  subtitle_es: string;
  subtitle_en: string;
  price: string;
  includes_es: string;
  includes_en: string;
  show_allergens: boolean;
  language_mode: 'bilingual' | 'es' | 'en';
  sections: MenuSection[];
  notes?: string;
}

interface DailyMenuPanelProps {
  foodItems: any[];
  userRole: string;
  currentUserId?: string;
  addToast: (message: string, type?: 'success' | 'error') => void;
}

const uid = () => Math.random().toString(36).slice(2, 10);

const getTodayISO = () => new Date().toISOString().split('T')[0];

const createDefaultSections = (): MenuSection[] => [
  {
    id: uid(),
    title_es: 'Primeros Platos',
    title_en: 'First Courses',
    items: [
      {
        id: uid(),
        name_es: '',
        name_en: '',
        description_es: '',
        description_en: '',
        allergens: []
      }
    ]
  },
  {
    id: uid(),
    title_es: 'Segundos Platos',
    title_en: 'Main Courses',
    items: [
      {
        id: uid(),
        name_es: '',
        name_en: '',
        description_es: '',
        description_en: '',
        allergens: []
      }
    ]
  },
  {
    id: uid(),
    title_es: 'Postres',
    title_en: 'Desserts',
    items: [
      {
        id: uid(),
        name_es: '',
        name_en: '',
        description_es: '',
        description_en: '',
        allergens: []
      }
    ]
  }
];

const createEmptyMenu = (hotel: HotelName = 'Hotel Guadiana'): DailyMenuRecord => {
  const hotelCfg = HOTEL_OPTIONS.find(h => h.value === hotel) || HOTEL_OPTIONS[0];
  return {
    hotel,
    menu_date: getTodayISO(),
    title_es: 'Menú del Día',
    title_en: 'Daily Menu',
    subtitle_es: hotelCfg.subtitleEs,
    subtitle_en: hotelCfg.subtitleEn,
    price: '24,00 €',
    includes_es: 'Incluye pan, agua o copa de vino y postre o café',
    includes_en: 'Includes bread, water or glass of wine and dessert or coffee',
    show_allergens: true,
    language_mode: 'bilingual',
    sections: createDefaultSections(),
    notes: ''
  };
};

const formatMenuDate = (isoDate: string, lang: 'es' | 'en'): string => {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dateObj = new Date(y, (m || 1) - 1, d || 1);
  if (Number.isNaN(dateObj.getTime())) return isoDate;
  return dateObj.toLocaleDateString(lang === 'es' ? 'es-ES' : 'en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
};

export const DailyMenuPanel: React.FC<DailyMenuPanelProps> = ({
  foodItems,
  userRole,
  currentUserId,
  addToast
}) => {
  const canEdit = ['admin', 'gestor', 'cocina'].includes(userRole);
  const canDelete = ['admin', 'gestor'].includes(userRole);

  const [savedMenus, setSavedMenus] = useState<DailyMenuRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [menu, setMenu] = useState<DailyMenuRecord>(() => createEmptyMenu('Hotel Guadiana'));
  const [viewMode, setViewMode] = useState<'split' | 'edit' | 'preview'>(canEdit ? 'split' : 'preview');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [pickerTargetSectionId, setPickerTargetSectionId] = useState<string | null>(null);
  const [openAllergenDishId, setOpenAllergenDishId] = useState<string | null>(null);

  const loadMenus = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('daily_menus')
        .select('*')
        .order('menu_date', { ascending: false })
        .order('updated_at', { ascending: false });

      if (error) throw error;

      const list = ((data || []) as DailyMenuRecord[]).map(m => ({
        ...m,
        hotel: (m.hotel as HotelName) || 'Hotel Guadiana'
      }));
      setSavedMenus(list);
      if (list.length > 0 && !menu.id) {
        setMenu(list[0]);
      }
    } catch (err: any) {
      console.error('Error loading daily menus:', err);
      // Do not spam toast if table doesn't exist yet; user may not have run migration
      if (err?.code !== '42P01') {
        addToast('Error al cargar los menús diarios guardados.', 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadMenus();
  }, [loadMenus]);

  const handleSaveMenu = async () => {
    if (!canEdit || saving) return;
    setSaving(true);
    try {
      const payload = {
        hotel: menu.hotel || 'Hotel Guadiana',
        menu_date: menu.menu_date || getTodayISO(),
        title_es: menu.title_es.trim() || 'Menú del Día',
        title_en: menu.title_en.trim() || 'Daily Menu',
        subtitle_es: menu.subtitle_es.trim(),
        subtitle_en: menu.subtitle_en.trim(),
        price: menu.price.trim(),
        includes_es: menu.includes_es.trim(),
        includes_en: menu.includes_en.trim(),
        show_allergens: menu.show_allergens,
        language_mode: menu.language_mode,
        sections: menu.sections,
        notes: menu.notes || '',
        created_by: currentUserId || null
      };

      if (menu.id) {
        const { data, error } = await supabase
          .from('daily_menus')
          .update(payload)
          .eq('id', menu.id)
          .select()
          .single();
        if (error) throw error;
        setMenu(data as DailyMenuRecord);
        setSavedMenus(prev => prev.map(m => (m.id === data.id ? (data as DailyMenuRecord) : m)));
        addToast('Menú diario actualizado correctamente.', 'success');
      } else {
        const { data, error } = await supabase
          .from('daily_menus')
          .insert(payload)
          .select()
          .single();
        if (error) throw error;
        setMenu(data as DailyMenuRecord);
        setSavedMenus(prev => [data as DailyMenuRecord, ...prev]);
        addToast('Menú diario guardado correctamente.', 'success');
      }
    } catch (err: any) {
      console.error('Error saving daily menu:', err);
      addToast(err.message || 'No se pudo guardar el menú diario.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMenu = async () => {
    if (!canDelete || !menu.id) return;
    if (!window.confirm(`¿Eliminar el menú del ${menu.menu_date}?`)) return;
    try {
      const { error } = await supabase.from('daily_menus').delete().eq('id', menu.id);
      if (error) throw error;
      const remaining = savedMenus.filter(m => m.id !== menu.id);
      setSavedMenus(remaining);
      setMenu(remaining[0] || createEmptyMenu());
      addToast('Menú eliminado.', 'success');
    } catch (err: any) {
      addToast(err.message || 'Error al eliminar el menú.', 'error');
    }
  };

  const handleDuplicateForToday = () => {
    const cloned: DailyMenuRecord = {
      ...menu,
      id: undefined,
      menu_date: getTodayISO(),
      sections: menu.sections.map(sec => ({
        ...sec,
        id: uid(),
        items: sec.items.map(item => ({ ...item, id: uid() }))
      }))
    };
    setMenu(cloned);
    addToast('Menú duplicado con fecha de hoy. Pulsa Guardar para almacenarlo.', 'success');
  };

  const handleNewMenu = () => {
    setMenu(createEmptyMenu(menu.hotel || 'Hotel Guadiana'));
  };

  const handleHotelChange = (newHotel: HotelName) => {
    const prevCfg = HOTEL_OPTIONS.find(h => h.value === menu.hotel);
    const nextCfg = HOTEL_OPTIONS.find(h => h.value === newHotel) || HOTEL_OPTIONS[0];
    setMenu(prev => ({
      ...prev,
      hotel: newHotel,
      subtitle_es:
        !prev.subtitle_es || prev.subtitle_es === prevCfg?.subtitleEs
          ? nextCfg.subtitleEs
          : prev.subtitle_es,
      subtitle_en:
        !prev.subtitle_en || prev.subtitle_en === prevCfg?.subtitleEn
          ? nextCfg.subtitleEn
          : prev.subtitle_en
    }));
  };

  const addSection = () => {
    setMenu(prev => ({
      ...prev,
      sections: [
        ...prev.sections,
        {
          id: uid(),
          title_es: 'Nueva Sección',
          title_en: 'New Section',
          items: []
        }
      ]
    }));
  };

  const updateSection = (sectionId: string, patch: Partial<MenuSection>) => {
    setMenu(prev => ({
      ...prev,
      sections: prev.sections.map(sec => (sec.id === sectionId ? { ...sec, ...patch } : sec))
    }));
  };

  const removeSection = (sectionId: string) => {
    setMenu(prev => ({
      ...prev,
      sections: prev.sections.filter(sec => sec.id !== sectionId)
    }));
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    setMenu(prev => {
      const next = [...prev.sections];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, sections: next };
    });
  };

  const addEmptyDish = (sectionId: string) => {
    const newDish: MenuDish = {
      id: uid(),
      name_es: '',
      name_en: '',
      description_es: '',
      description_en: '',
      allergens: []
    };
    setMenu(prev => ({
      ...prev,
      sections: prev.sections.map(sec =>
        sec.id === sectionId ? { ...sec, items: [...sec.items, newDish] } : sec
      )
    }));
  };

  const addDishFromCatalog = (sectionId: string, foodItem: any) => {
    const codes = parseAllergenCodes(foodItem.allergen_codes);
    const newDish: MenuDish = {
      id: uid(),
      food_item_id: foodItem.id,
      name_es: foodItem.name || '',
      name_en: '',
      description_es: foodItem.ingredients || '',
      description_en: '',
      allergens: codes
    };
    setMenu(prev => ({
      ...prev,
      sections: prev.sections.map(sec =>
        sec.id === sectionId ? { ...sec, items: [...sec.items, newDish] } : sec
      )
    }));
    setPickerTargetSectionId(null);
    setCatalogSearch('');
  };

  const updateDish = (sectionId: string, dishId: string, patch: Partial<MenuDish>) => {
    setMenu(prev => ({
      ...prev,
      sections: prev.sections.map(sec =>
        sec.id === sectionId
          ? {
              ...sec,
              items: sec.items.map(d => (d.id === dishId ? { ...d, ...patch } : d))
            }
          : sec
      )
    }));
  };

  const toggleDishAllergen = (sectionId: string, dishId: string, code: number) => {
    setMenu(prev => ({
      ...prev,
      sections: prev.sections.map(sec => {
        if (sec.id !== sectionId) return sec;
        return {
          ...sec,
          items: sec.items.map(d => {
            if (d.id !== dishId) return d;
            const exists = d.allergens.includes(code);
            const next = exists
              ? d.allergens.filter(c => c !== code)
              : [...d.allergens, code].sort((a, b) => a - b);
            return { ...d, allergens: next };
          })
        };
      })
    }));
  };

  const removeDish = (sectionId: string, dishId: string) => {
    setMenu(prev => ({
      ...prev,
      sections: prev.sections.map(sec =>
        sec.id === sectionId
          ? { ...sec, items: sec.items.filter(d => d.id !== dishId) }
          : sec
      )
    }));
  };

  const filteredCatalog = foodItems.filter(item =>
    (item.name || '').toLowerCase().includes(catalogSearch.toLowerCase()) ||
    (item.category || '').toLowerCase().includes(catalogSearch.toLowerCase())
  );

  const showEs = menu.language_mode === 'bilingual' || menu.language_mode === 'es';
  const showEn = menu.language_mode === 'bilingual' || menu.language_mode === 'en';

  const usedAllergenCodes = Array.from(
    new Set(
      menu.sections.flatMap(sec => sec.items.flatMap(d => d.allergens || []))
    )
  ).sort((a, b) => a - b);

  return (
    <div className="daily-menu-workspace">
      {/* Top Toolbar */}
      <div className="panel no-print daily-menu-toolbar">
        <div className="daily-menu-toolbar-left">
          <div className="daily-menu-select-wrap">
            <Calendar size={16} />
            <select
              className="form-select"
              value={menu.id || ''}
              onChange={e => {
                const found = savedMenus.find(m => m.id === e.target.value);
                if (found) setMenu(found);
              }}
              disabled={loading}
            >
              <option value="">
                {loading ? 'Cargando menús...' : '-- Nuevo borrador / Seleccionar menú --'}
              </option>
              {savedMenus.map(m => (
                <option key={m.id} value={m.id}>
                  {m.menu_date} · {m.hotel || 'Hotel Guadiana'} · {m.title_es} {m.price ? `(${m.price})` : ''}
                </option>
              ))}
            </select>
          </div>

          {canEdit && (
            <>
              <button type="button" className="btn btn-outline btn-sm" onClick={handleNewMenu}>
                <Plus size={15} />
                <span>Nuevo Menú</span>
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={handleDuplicateForToday}>
                <Copy size={15} />
                <span>Duplicar para Hoy</span>
              </button>
            </>
          )}
        </div>

        <div className="daily-menu-toolbar-right">
          {canEdit && (
            <div className="view-mode-pills">
              <button
                type="button"
                className={`pill-btn ${viewMode === 'split' ? 'active' : ''}`}
                onClick={() => setViewMode('split')}
              >
                Editor + Vista
              </button>
              <button
                type="button"
                className={`pill-btn ${viewMode === 'edit' ? 'active' : ''}`}
                onClick={() => setViewMode('edit')}
              >
                <Edit3 size={13} /> Editor
              </button>
              <button
                type="button"
                className={`pill-btn ${viewMode === 'preview' ? 'active' : ''}`}
                onClick={() => setViewMode('preview')}
              >
                <Eye size={13} /> Carta PDF
              </button>
            </div>
          )}

          {canEdit && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSaveMenu}
              disabled={saving}
            >
              <Save size={16} />
              <span>{saving ? 'Guardando...' : menu.id ? 'Guardar Cambios' : 'Guardar Menú'}</span>
            </button>
          )}

          <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
            <Printer size={16} />
            <span>Imprimir / PDF</span>
          </button>

          {canDelete && menu.id && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ color: 'var(--color-danger)', borderColor: 'var(--color-danger)' }}
              onClick={handleDeleteMenu}
              title="Eliminar menú guardado"
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Main Split Grid */}
      <div className={`daily-menu-grid mode-${viewMode}`}>
        {/* Editor Column */}
        {canEdit && viewMode !== 'preview' && (
          <div className="daily-menu-editor no-print">
            {/* General Menu Settings */}
            <div className="panel">
              <div className="panel-header" style={{ marginBottom: '14px' }}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <BookOpen size={18} /> Configuración de la Carta
                </h3>
                <div className="lang-toggle-group">
                  <Languages size={15} />
                  <select
                    className="form-select"
                    style={{ width: 'auto', padding: '5px 10px', fontSize: '0.82rem' }}
                    value={menu.language_mode}
                    onChange={e =>
                      setMenu(prev => ({
                        ...prev,
                        language_mode: e.target.value as 'bilingual' | 'es' | 'en'
                      }))
                    }
                  >
                    <option value="bilingual">Bilingüe (ES / EN)</option>
                    <option value="es">Solo Español</option>
                    <option value="en">Only English</option>
                  </select>
                </div>
              </div>

              <div className="menu-form-grid">
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Building2 size={14} /> Hotel
                  </label>
                  <select
                    className="form-select"
                    value={menu.hotel || 'Hotel Guadiana'}
                    onChange={e => handleHotelChange(e.target.value as HotelName)}
                  >
                    {HOTEL_OPTIONS.map(opt => (
                      <option key={opt.value} value={opt.value}>
                        {opt.value}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Fecha del Menú</label>
                  <input
                    type="date"
                    className="form-input"
                    value={menu.menu_date}
                    onChange={e => setMenu(prev => ({ ...prev, menu_date: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Precio</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ej. 24,00 €"
                    value={menu.price}
                    onChange={e => setMenu(prev => ({ ...prev, price: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Título (Español)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={menu.title_es}
                    onChange={e => setMenu(prev => ({ ...prev, title_es: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Title (English)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={menu.title_en}
                    onChange={e => setMenu(prev => ({ ...prev, title_en: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Subtítulo (Español)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={menu.subtitle_es}
                    onChange={e => setMenu(prev => ({ ...prev, subtitle_es: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Subtitle (English)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={menu.subtitle_en}
                    onChange={e => setMenu(prev => ({ ...prev, subtitle_en: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Incluye (Español)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={menu.includes_es}
                    onChange={e => setMenu(prev => ({ ...prev, includes_es: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Includes (English)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={menu.includes_en}
                    onChange={e => setMenu(prev => ({ ...prev, includes_en: e.target.value }))}
                  />
                </div>
              </div>

              <label className="checkbox-inline" style={{ marginTop: '8px' }}>
                <input
                  type="checkbox"
                  checked={menu.show_allergens}
                  onChange={e => setMenu(prev => ({ ...prev, show_allergens: e.target.checked }))}
                />
                <span>Mostrar alérgenos e información alimentaria en la carta</span>
              </label>
            </div>

            {/* Sections & Dishes */}
            {menu.sections.map((section, secIndex) => (
              <div key={section.id} className="panel menu-section-card">
                <div className="menu-section-header">
                  <div className="menu-section-titles">
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Sección (ES)"
                      value={section.title_es}
                      onChange={e => updateSection(section.id, { title_es: e.target.value })}
                    />
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Section (EN)"
                      value={section.title_en}
                      onChange={e => updateSection(section.id, { title_en: e.target.value })}
                    />
                  </div>
                  <div className="menu-section-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => moveSection(secIndex, -1)}
                      disabled={secIndex === 0}
                      title="Subir sección"
                    >
                      <ChevronUp size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => moveSection(secIndex, 1)}
                      disabled={secIndex === menu.sections.length - 1}
                      title="Bajar sección"
                    >
                      <ChevronDown size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ color: 'var(--color-danger)' }}
                      onClick={() => removeSection(section.id)}
                      title="Eliminar sección"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Dishes List */}
                <div className="menu-dishes-list">
                  {section.items.map(dish => (
                    <div key={dish.id} className="menu-dish-row">
                      <div className="menu-dish-inputs">
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Nombre del plato (Español)"
                          value={dish.name_es}
                          onChange={e => updateDish(section.id, dish.id, { name_es: e.target.value })}
                        />
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Dish name (English)"
                          value={dish.name_en}
                          onChange={e => updateDish(section.id, dish.id, { name_en: e.target.value })}
                        />
                        <input
                          type="text"
                          className="form-input input-subtle"
                          placeholder="Descripción breve opcional (ES)"
                          value={dish.description_es || ''}
                          onChange={e =>
                            updateDish(section.id, dish.id, { description_es: e.target.value })
                          }
                        />
                        <input
                          type="text"
                          className="form-input input-subtle"
                          placeholder="Optional short description (EN)"
                          value={dish.description_en || ''}
                          onChange={e =>
                            updateDish(section.id, dish.id, { description_en: e.target.value })
                          }
                        />
                      </div>

                      <div className="menu-dish-footer">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() =>
                            setOpenAllergenDishId(openAllergenDishId === dish.id ? null : dish.id)
                          }
                        >
                          <span>
                            Alérgenos ({dish.allergens.length > 0 ? dish.allergens.join(', ') : 'Ninguno'})
                          </span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{ color: 'var(--color-danger)' }}
                          onClick={() => removeDish(section.id, dish.id)}
                          title="Quitar plato"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      {openAllergenDishId === dish.id && (
                        <div className="dish-allergen-picker">
                          {ALLERGENS_LIST.map(a => {
                            const active = dish.allergens.includes(a.code);
                            return (
                              <button
                                key={a.code}
                                type="button"
                                className={`allergen-chip-btn ${active ? 'active' : ''}`}
                                onClick={() => toggleDishAllergen(section.id, dish.id, a.code)}
                              >
                                <strong>{a.code}</strong> {a.name}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Add Dish Buttons */}
                <div className="menu-section-add-bar">
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => addEmptyDish(section.id)}
                  >
                    <Plus size={14} />
                    <span>Añadir plato</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() =>
                      setPickerTargetSectionId(
                        pickerTargetSectionId === section.id ? null : section.id
                      )
                    }
                  >
                    <UtensilsCrossed size={14} />
                    <span>Elegir del catálogo ({foodItems.length})</span>
                  </button>
                </div>

                {/* Catalog Picker Dropdown */}
                {pickerTargetSectionId === section.id && (
                  <div className="catalog-picker-box">
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Buscar plato en el catálogo..."
                      value={catalogSearch}
                      onChange={e => setCatalogSearch(e.target.value)}
                      autoFocus
                    />
                    <div className="catalog-picker-results">
                      {filteredCatalog.length === 0 ? (
                        <p className="catalog-empty">No hay platos coincidentes en el catálogo.</p>
                      ) : (
                        filteredCatalog.slice(0, 12).map(item => (
                          <button
                            key={item.id}
                            type="button"
                            className="catalog-picker-item"
                            onClick={() => addDishFromCatalog(section.id, item)}
                          >
                            <span>
                              <strong>{item.name}</strong>
                              {item.category ? ` · ${item.category}` : ''}
                            </span>
                            <span className="catalog-picker-codes">
                              {item.allergen_codes || 'Sin alérgenos'}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}

            <button type="button" className="btn btn-outline" onClick={addSection} style={{ width: '100%', justifyContent: 'center' }}>
              <Plus size={16} />
              <span>Añadir nueva sección (ej. Entrantes, Sugerencias...)</span>
            </button>
          </div>
        )}

        {/* Live Printable Hotel Menu Card */}
        {viewMode !== 'edit' && (
          <div className="daily-menu-preview-wrapper">
            <div
              className={`menu-card-sheet ${menu.hotel === 'Cumbria Spa & Hotel' ? 'theme-cumbria' : ''}`}
              id="printable-daily-menu"
            >
              <div className="menu-card-inner-border">
                {/* Brand Header */}
                <header className="menu-card-header">
                  <div className="menu-card-brand">
                    {(HOTEL_OPTIONS.find(h => h.value === menu.hotel) || HOTEL_OPTIONS[0]).brand}
                  </div>
                  <div className="menu-card-ornament">
                    <span />
                    <Sparkles size={14} />
                    <span />
                  </div>

                  {showEs && <h1 className="menu-card-title">{menu.title_es || 'Menú del Día'}</h1>}
                  {showEn && (
                    <h2 className={showEs ? 'menu-card-title-en' : 'menu-card-title'}>
                      {menu.title_en || 'Daily Menu'}
                    </h2>
                  )}

                  <div className="menu-card-subtitle">
                    {showEs && menu.subtitle_es && <span>{menu.subtitle_es}</span>}
                    {showEs && showEn && menu.subtitle_es && menu.subtitle_en && (
                      <span className="dot-sep">·</span>
                    )}
                    {showEn && menu.subtitle_en && <em>{menu.subtitle_en}</em>}
                  </div>

                  {menu.menu_date && (
                    <div className="menu-card-date">
                      {showEs && <span>{formatMenuDate(menu.menu_date, 'es')}</span>}
                      {showEs && showEn && <span className="dot-sep">·</span>}
                      {showEn && <em>{formatMenuDate(menu.menu_date, 'en')}</em>}
                    </div>
                  )}
                </header>

                {/* Sections */}
                <main className="menu-card-body">
                  {menu.sections.map(section => {
                    const validDishes = section.items.filter(
                      d => d.name_es.trim() || d.name_en.trim()
                    );
                    if (validDishes.length === 0) return null;

                    return (
                      <section key={section.id} className="menu-card-section">
                        <div className="menu-card-section-heading">
                          {showEs && <h3>{section.title_es}</h3>}
                          {showEn && section.title_en && (
                            <span className="section-en">{section.title_en}</span>
                          )}
                        </div>

                        <ul className="menu-card-dishes">
                          {validDishes.map(dish => (
                            <li key={dish.id} className="menu-card-dish">
                              <div className="dish-main-line">
                                {showEs && dish.name_es && (
                                  <span className="dish-name-es">{dish.name_es}</span>
                                )}
                                {menu.show_allergens && dish.allergens.length > 0 && (
                                  <span className="dish-allergen-badges">
                                    {dish.allergens.map(code => (
                                      <span key={code} className="dish-allergen-dot" title={ALLERGENS_LIST.find(a => a.code === code)?.name}>
                                        {code}
                                      </span>
                                    ))}
                                  </span>
                                )}
                              </div>
                              {showEn && dish.name_en && (
                                <div className={showEs ? 'dish-name-en' : 'dish-name-es'}>
                                  {dish.name_en}
                                </div>
                              )}
                              {((showEs && dish.description_es) || (showEn && dish.description_en)) && (
                                <div className="dish-descriptions">
                                  {showEs && dish.description_es && <span>{dish.description_es}</span>}
                                  {showEs && showEn && dish.description_es && dish.description_en && (
                                    <span> / </span>
                                  )}
                                  {showEn && dish.description_en && <em>{dish.description_en}</em>}
                                </div>
                              )}
                            </li>
                          ))}
                        </ul>
                      </section>
                    );
                  })}
                </main>

                {/* Footer: Price, Includes & Allergen Legend */}
                <footer className="menu-card-footer">
                  {menu.price && (
                    <div className="menu-card-price-box">
                      <span>{menu.price}</span>
                    </div>
                  )}

                  <div className="menu-card-includes">
                    {showEs && menu.includes_es && <p>{menu.includes_es}</p>}
                    {showEn && menu.includes_en && <p className="includes-en">{menu.includes_en}</p>}
                  </div>

                  {menu.show_allergens && usedAllergenCodes.length > 0 && (
                    <div className="menu-card-allergen-legend">
                      <div className="legend-title">
                        {showEs && 'Alérgenos'}
                        {showEs && showEn && ' / '}
                        {showEn && 'Allergens'}
                      </div>
                      <div className="legend-items">
                        {usedAllergenCodes.map(code => {
                          const info = ALLERGENS_LIST.find(a => a.code === code);
                          if (!info) return null;
                          return (
                            <span key={code} className="legend-item">
                              <strong>{code}</strong>{' '}
                              {showEs && info.name}
                              {showEs && showEn && ' / '}
                              {showEn && <em>{info.nameEn}</em>}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </footer>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
