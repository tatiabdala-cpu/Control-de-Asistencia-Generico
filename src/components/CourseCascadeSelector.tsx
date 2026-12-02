import React from 'react';
import { ChevronDown, Layers, GraduationCap } from 'lucide-react';
import { Student } from '../types';
import { useCourse } from '../context/CourseContext';

interface CourseCascadeSelectorProps {
  students?: Student[];
  showStudentCountSummary?: boolean;
  compact?: boolean;
}

export const CourseCascadeSelector: React.FC<CourseCascadeSelectorProps> = ({
  students,
  showStudentCountSummary = false,
  compact = false,
}) => {
  const {
    courses,
    categories,
    filteredCourses,
    selectedCategory,
    setSelectedCategory,
    selectedCourse,
    setSelectedCourseId,
  } = useCourse();

  const activeCourseStudentCount =
    students && selectedCourse
      ? students.filter(s => s.courseId === selectedCourse.id && s.active).length
      : null;

  const hasSelectedCategoryInList =
    selectedCategory === 'todos' || categories.some(c => c.category === selectedCategory);

  return (
    <div className="space-y-2">
      {!compact && (
        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <span>Seleccionar Curso:</span>
          {showStudentCountSummary && selectedCourse && activeCourseStudentCount !== null && (
            <span className="text-amber-600 dark:text-amber-400/90 font-medium lowercase">
              {activeCourseStudentCount} alumno{activeCourseStudentCount === 1 ? '' : 's'} en lista
            </span>
          )}
        </div>
      )}

      <div className={`grid grid-cols-1 ${compact ? 'sm:grid-cols-2 gap-2' : 'sm:grid-cols-12 gap-2.5'}`}>
        {/* Nivel 1: Categoría / Año */}
        <div className={compact ? '' : 'sm:col-span-5'}>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            Categoría / Año
          </label>
          <div className="relative">
            <Layers className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={selectedCategory}
              onChange={e => setSelectedCategory(e.target.value)}
              aria-label="Seleccionar Categoría o Año"
              className="w-full appearance-none bg-slate-50 dark:bg-[#0e1116] hover:bg-slate-100/80 dark:hover:bg-[#141923] border border-slate-300 dark:border-[#252c3b] rounded-xl pl-8 pr-8 py-2.5 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40 cursor-pointer transition"
            >
              <option value="todos">Todos los años ({courses.length})</option>
              {!hasSelectedCategoryInList && selectedCategory && (
                <option value={selectedCategory}>{selectedCategory} (0)</option>
              )}
              {categories.map(({ category, count }) => (
                <option key={category} value={category}>
                  {category} ({count})
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* Nivel 2: Curso / División filtrada */}
        <div className={compact ? '' : 'sm:col-span-7'}>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            Curso / División
          </label>
          <div className="relative">
            <GraduationCap className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={selectedCourse?.id || ''}
              onChange={e => setSelectedCourseId(e.target.value)}
              disabled={filteredCourses.length === 0}
              aria-label="Seleccionar Curso o División"
              className="w-full appearance-none bg-slate-50 dark:bg-[#0e1116] hover:bg-slate-100/80 dark:hover:bg-[#141923] disabled:opacity-60 disabled:cursor-not-allowed border border-slate-300 dark:border-[#252c3b] rounded-xl pl-8 pr-8 py-2.5 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40 cursor-pointer transition"
            >
              {filteredCourses.length === 0 ? (
                <option value="">Sin cursos en esta categoría</option>
              ) : (
                filteredCourses.map(c => {
                  const count = students
                    ? students.filter(s => s.courseId === c.id && s.active).length
                    : null;
                  return (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.shift || 'Mañana'})
                      {count !== null ? ` · ${count} alum.` : ''}
                    </option>
                  );
                })
              )}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>
    </div>
  );
};
