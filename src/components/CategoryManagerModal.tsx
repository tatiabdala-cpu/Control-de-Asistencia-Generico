import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Layers,
  Plus,
  Edit2,
  Trash2,
  Check,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';
import { Course } from '../types';
import {
  UNASSIGNED_CATEGORY,
  getCourseCategory,
  sortCourseCategories,
} from '../utils/courseCategories';

interface CategoryManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  managedCategories: string[];
  courses: Course[];
  onAddCategory: (name: string) => void;
  onRenameCategory: (oldName: string, newName: string) => void;
  onDeleteCategory: (categoryName: string, reassignTo: string) => void;
  onRestoreDefaultCategories: () => void;
}

export const CategoryManagerModal: React.FC<CategoryManagerModalProps> = ({
  isOpen,
  onClose,
  managedCategories,
  courses,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
  onRestoreDefaultCategories,
}) => {
  const [newCategoryName, setNewCategoryName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Rename state
  const [renamingCategory, setRenamingCategory] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  // Pending delete confirmation state (only shown when courses are assigned)
  const [deletingCategory, setDeletingCategory] = useState<string | null>(null);
  const [reassignTarget, setReassignTarget] = useState<string>(UNASSIGNED_CATEGORY);

  useEffect(() => {
    if (!isOpen) {
      setNewCategoryName('');
      setErrorMsg(null);
      setStatusMsg(null);
      setRenamingCategory(null);
      setRenameValue('');
      setDeletingCategory(null);
      setReassignTarget(UNASSIGNED_CATEGORY);
    }
  }, [isOpen]);

  const sortedCategories = useMemo(
    () => sortCourseCategories(managedCategories),
    [managedCategories]
  );

  const coursesByCategory = useMemo(() => {
    const map = new Map<string, Course[]>();
    courses.forEach(c => {
      const cat = getCourseCategory(c);
      const list = map.get(cat) || [];
      list.push(c);
      map.set(cat, list);
    });
    return map;
  }, [courses]);

  const unassignedCourses = coursesByCategory.get(UNASSIGNED_CATEGORY) || [];

  if (!isOpen) return null;

  const showTempStatus = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => {
      setStatusMsg(prev => (prev === msg ? null : prev));
    }, 3000);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCategoryName.trim();
    if (!clean) return;

    if (
      clean.toLowerCase() === UNASSIGNED_CATEGORY.toLowerCase() ||
      clean.toLowerCase() === 'todos'
    ) {
      setErrorMsg(`"${clean}" es un nombre reservado del sistema.`);
      return;
    }

    const exists = sortedCategories.some(c => c.toLowerCase() === clean.toLowerCase());
    if (exists) {
      setErrorMsg(`La categoría "${clean}" ya existe.`);
      return;
    }

    onAddCategory(clean);
    setNewCategoryName('');
    setErrorMsg(null);
    showTempStatus(`Categoría "${clean}" agregada.`);
  };

  const startRename = (cat: string) => {
    setDeletingCategory(null);
    setRenamingCategory(cat);
    setRenameValue(cat);
    setErrorMsg(null);
  };

  const handleRenameConfirm = (oldName: string) => {
    const clean = renameValue.trim();
    if (!clean) {
      setErrorMsg('El nombre de la categoría no puede estar vacío.');
      return;
    }
    if (
      clean.toLowerCase() === UNASSIGNED_CATEGORY.toLowerCase() ||
      clean.toLowerCase() === 'todos'
    ) {
      setErrorMsg(`"${clean}" es un nombre reservado del sistema.`);
      return;
    }
    const collision = sortedCategories.some(
      c => c.toLowerCase() === clean.toLowerCase() && c.toLowerCase() !== oldName.toLowerCase()
    );
    if (collision) {
      setErrorMsg(`Ya existe otra categoría llamada "${clean}".`);
      return;
    }

    if (clean !== oldName) {
      onRenameCategory(oldName, clean);
      showTempStatus(`Categoría renombrada a "${clean}".`);
    }
    setRenamingCategory(null);
    setRenameValue('');
    setErrorMsg(null);
  };

  const handleRequestDelete = (cat: string) => {
    setRenamingCategory(null);
    setErrorMsg(null);
    const affected = coursesByCategory.get(cat) || [];
    if (affected.length === 0) {
      onDeleteCategory(cat, UNASSIGNED_CATEGORY);
      showTempStatus(`Categoría "${cat}" eliminada.`);
      return;
    }
    setDeletingCategory(cat);
    setReassignTarget(UNASSIGNED_CATEGORY);
  };

  const handleConfirmDeleteWithReassign = () => {
    if (!deletingCategory) return;
    const cat = deletingCategory;
    const target = reassignTarget || UNASSIGNED_CATEGORY;
    onDeleteCategory(cat, target);
    setDeletingCategory(null);
    setReassignTarget(UNASSIGNED_CATEGORY);
    showTempStatus(`Categoría "${cat}" eliminada y cursos reasignados a "${target}".`);
  };

  const handleRestoreDefaults = () => {
    setRenamingCategory(null);
    setDeletingCategory(null);
    setErrorMsg(null);
    onRestoreDefaultCategories();
    showTempStatus('Categorías por defecto restauradas.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={e => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-[#151921] border border-slate-200 dark:border-[#2c3444] shadow-2xl text-slate-900 dark:text-white overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#252c3b] flex items-center justify-between bg-slate-50 dark:bg-[#12151b]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-500/30">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Gestionar Categorías / Años
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Crea, renombra o elimina cualquier categoría preestablecida o personalizada
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={e => {
              e.stopPropagation();
              onClose();
            }}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1"
            aria-label="Cerrar gestor de categorías"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
          {/* Add Category Form */}
          <form onSubmit={handleAddSubmit} className="space-y-1.5">
            <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Nueva Categoría / Año
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Ej. 8vo Año / Mecánica / Ciclo Básico"
                value={newCategoryName}
                onChange={e => {
                  setNewCategoryName(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                className="flex-1 bg-slate-50 dark:bg-[#0e1116] border border-slate-300 dark:border-[#252c3b] rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 font-medium"
              />
              <button
                type="submit"
                disabled={!newCategoryName.trim()}
                className="flex items-center gap-1 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold shadow-xs transition active:scale-95"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Agregar</span>
              </button>
            </div>
          </form>

          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-[11px] font-semibold flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {statusMsg && (
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold flex items-center gap-2">
              <Check className="w-3.5 h-3.5 flex-shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {/* Managed Categories List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              <span>Categorías Disponibles ({sortedCategories.length})</span>
              {unassignedCourses.length > 0 && (
                <span className="text-[10.5px] font-semibold normal-case text-amber-700 dark:text-amber-400">
                  {unassignedCourses.length} curso{unassignedCourses.length === 1 ? '' : 's'} en "{UNASSIGNED_CATEGORY}"
                </span>
              )}
            </div>

            {sortedCategories.length === 0 ? (
              <div className="py-6 px-4 text-center rounded-xl bg-slate-50 dark:bg-[#0e1116] border border-slate-200 dark:border-[#212735] text-slate-500 dark:text-slate-400">
                <p className="font-bold text-slate-700 dark:text-slate-300">
                  No hay categorías configuradas.
                </p>
                <p className="text-[11px] mt-1">
                  Agrega una categoría arriba o usa "Restaurar categorías por defecto" abajo.
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {sortedCategories.map(cat => {
                  const affectedCourses = coursesByCategory.get(cat) || [];
                  const courseCount = affectedCourses.length;
                  const isRenaming = renamingCategory === cat;
                  const isConfirmingDelete = deletingCategory === cat;
                  const otherCategories = sortedCategories.filter(c => c !== cat);

                  return (
                    <div
                      key={cat}
                      className={`rounded-xl border transition ${
                        isConfirmingDelete
                          ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-300 dark:border-rose-800/60'
                          : 'bg-slate-50 dark:bg-[#191e28] border-slate-200 dark:border-[#272f3d]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 px-3 py-2">
                        {isRenaming ? (
                          <div className="flex items-center gap-1.5 flex-1">
                            <input
                              type="text"
                              value={renameValue}
                              onChange={e => setRenameValue(e.target.value)}
                              onKeyDown={e => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleRenameConfirm(cat);
                                } else if (e.key === 'Escape') {
                                  setRenamingCategory(null);
                                  setErrorMsg(null);
                                }
                              }}
                              autoFocus
                              className="flex-1 bg-white dark:bg-[#0e1116] border border-amber-500 rounded-lg px-2.5 py-1 text-xs font-bold text-slate-900 dark:text-white focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleRenameConfirm(cat)}
                              className="p-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition"
                              title="Guardar nombre"
                            >
                              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingCategory(null);
                                setErrorMsg(null);
                              }}
                              className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-300 transition"
                              title="Cancelar"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-bold text-slate-900 dark:text-white truncate">
                                {cat}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold flex-shrink-0 ${
                                  courseCount > 0
                                    ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30'
                                    : 'bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {courseCount} curso{courseCount === 1 ? '' : 's'}
                              </span>
                            </div>

                            <div className="flex items-center gap-1 flex-shrink-0">
                              <button
                                type="button"
                                onClick={() => startRename(cat)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:text-slate-500 dark:hover:text-amber-400 dark:hover:bg-amber-950/40 transition"
                                title={`Renombrar "${cat}"`}
                                aria-label={`Renombrar categoría ${cat}`}
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRequestDelete(cat)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-500 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 transition"
                                title={`Eliminar "${cat}"`}
                                aria-label={`Eliminar categoría ${cat}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>

                      {/* Inline Reassignment Prompt when category has assigned courses */}
                      {isConfirmingDelete && (
                        <div className="px-3 pb-3 pt-1.5 border-t border-rose-200/70 dark:border-rose-900/40 space-y-2.5 text-[11px]">
                          <p className="text-rose-800 dark:text-rose-300 font-semibold leading-snug">
                            "{cat}" tiene {courseCount} curso{courseCount === 1 ? '' : 's'} asociado{courseCount === 1 ? '' : 's'} (
                            {affectedCourses.map(c => c.name).join(', ')}). No se borrará ningún curso.
                          </p>
                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                              Reasignar cursos a:
                            </label>
                            <select
                              value={reassignTarget}
                              onChange={e => setReassignTarget(e.target.value)}
                              className="w-full bg-white dark:bg-[#0e1116] border border-slate-300 dark:border-[#2d3647] rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                            >
                              <option value={UNASSIGNED_CATEGORY}>{UNASSIGNED_CATEGORY}</option>
                              {otherCategories.map(other => (
                                <option key={other} value={other}>
                                  {other}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setDeletingCategory(null)}
                              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={handleConfirmDeleteWithReassign}
                              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold shadow-xs transition"
                            >
                              Eliminar y reasignar
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer with Discreet Restore Defaults Action */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-[#252c3b] bg-slate-50 dark:bg-[#12151b] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleRestoreDefaults}
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 hover:text-amber-700 dark:text-slate-400 dark:hover:text-amber-400 px-2.5 py-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-[#1c222e] transition"
            title="Volver a cargar las categorías preestablecidas originales"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar categorías por defecto</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-[#1f2633] dark:hover:bg-[#273041] text-slate-800 dark:text-slate-200 font-bold text-xs transition"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
