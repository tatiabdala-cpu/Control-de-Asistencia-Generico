/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useCallback } from 'react';
import { Header } from './components/Header';
import { BottomNav, NavTab } from './components/BottomNav';
import { AttendanceView } from './components/AttendanceView';
import { CoursesManagement } from './components/CoursesManagement';
import { HistoryAndReports } from './components/HistoryAndReports';
import { SettingsView } from './components/SettingsView';
import { SplashScreen } from './components/SplashScreen';
import { ConfirmModal } from './components/ConfirmModal';
import { CourseProvider } from './context/CourseContext';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { useTheme } from './hooks/useTheme';
import { CheckCircle2 } from 'lucide-react';
import {
  AttendanceRecordMap,
  AttendanceStatus,
  Course,
  SchoolConfig,
  Student,
  StudentGender,
  UndoAction,
} from './types';
import {
  getTodayDateString,
  loadAttendance,
  loadCategories,
  loadConfig,
  loadCourses,
  loadStudents,
  loadSelectedCourseId,
  saveSelectedCourseId,
  loadSelectedCategory,
  saveSelectedCategory,
  saveAttendance,
  saveCategories,
  saveConfig,
  saveCourses,
  saveStudents,
  resetDefaultCategories,
  cleanCourseName,
} from './utils/storage';
import {
  UNASSIGNED_CATEGORY,
  getCourseCategory,
  inferCourseCategory,
  sortCourseCategories,
} from './utils/courseCategories';
import { sortAndIndexStudents, getFilterByGender } from './utils/studentSorting';

export default function App() {
  const isOnline = useOnlineStatus();
  const { theme, toggleTheme } = useTheme();
  const [currentTab, setCurrentTab] = useState<NavTab>('attendance');
  const [currentDate, setCurrentDate] = useState<string>(getTodayDateString());
  const [isAttendanceLocked, setIsAttendanceLocked] = useState<boolean>(true);

  // Application State
  const [courses, setCourses] = useState<Course[]>(() => loadCourses());
  const [managedCategories, setManagedCategories] = useState<string[]>(() => loadCategories(loadCourses()));
  const [students, setStudents] = useState<Student[]>(() => loadStudents());
  const [attendance, setAttendance] = useState<AttendanceRecordMap>(() => loadAttendance());
  const [config, setConfig] = useState<SchoolConfig>(() => loadConfig());
  const [selectedCourseId, setSelectedCourseId] = useState<string>(() => {
    const loaded = loadCourses();
    const saved = loadSelectedCourseId();
    if (saved && loaded.some(c => c.id === saved)) {
      return saved;
    }
    return loaded[0]?.id || '';
  });
  const [selectedCategory, setSelectedCategory] = useState<string>(() => {
    const loaded = loadCourses();
    const savedCourseId = loadSelectedCourseId();
    const activeCourse = loaded.find(c => c.id === savedCourseId) || loaded[0];
    const savedCategory = loadSelectedCategory();

    if (savedCategory === 'todos') {
      return 'todos';
    }
    if (activeCourse && savedCategory === getCourseCategory(activeCourse)) {
      return savedCategory;
    }
    return activeCourse ? getCourseCategory(activeCourse) : 'todos';
  });

  // Global Undo Action Buffer & Confirmation Modal State
  const [undoStack, setUndoStack] = useState<UndoAction[]>([]);
  const [isUndoConfirmModalOpen, setIsUndoConfirmModalOpen] = useState(false);
  const [undoToastMessage, setUndoToastMessage] = useState<string | null>(null);

  const pushUndo = useCallback((description: string, undoFn: () => void) => {
    setUndoStack(prev => [
      {
        id: `undo-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        description,
        timestamp: Date.now(),
        undo: undoFn,
      },
      ...prev.slice(0, 29), // Retener las últimas 30 acciones en el buffer
    ]);
  }, []);

  const handleConfirmUndo = () => {
    if (undoStack.length === 0) {
      setIsUndoConfirmModalOpen(false);
      return;
    }
    const [actionToUndo, ...remainingStack] = undoStack;
    try {
      actionToUndo.undo();
      setUndoStack(remainingStack);
      setIsUndoConfirmModalOpen(false);
      setUndoToastMessage('Acción revertida correctamente');
      setTimeout(() => {
        setUndoToastMessage(null);
      }, 3500);
    } catch (err) {
      console.error('Error al ejecutar reversión de acción:', err);
      setIsUndoConfirmModalOpen(false);
    }
  };

  // Reload all state from localStorage when backup restored or factory reset
  const reloadFromStorage = useCallback(() => {
    const freshCourses = loadCourses();
    const freshCategories = loadCategories(freshCourses);
    const freshStudents = loadStudents();
    const freshAttendance = loadAttendance();
    const freshConfig = loadConfig();

    setCourses(freshCourses);
    setManagedCategories(freshCategories);
    setStudents(freshStudents);
    setAttendance(freshAttendance);
    setConfig(freshConfig);

    if (freshCourses.length > 0) {
      const savedCourseId = loadSelectedCourseId();
      let nextCourse = freshCourses.find(c => c.id === savedCourseId);
      if (!nextCourse) {
        nextCourse = freshCourses.find(c => c.id === selectedCourseId) || freshCourses[0];
      }
      setSelectedCourseId(nextCourse.id);
      saveSelectedCourseId(nextCourse.id);

      const nextCat = getCourseCategory(nextCourse);
      setSelectedCategory(nextCat);
      saveSelectedCategory(nextCat);
    } else {
      setSelectedCourseId('');
      saveSelectedCourseId('');
      setSelectedCategory('todos');
      saveSelectedCategory('todos');
    }
    // Clear undo history on hard reload
    setUndoStack([]);
  }, [selectedCourseId]);

  // Sync Courses changes
  const handleAddCourse = (courseData: Omit<Course, 'id' | 'createdAt'>) => {
    const cleanedName = cleanCourseName(courseData.name);
    const resolvedCategory = courseData.yearCategory?.trim() || inferCourseCategory(cleanedName);
    const newCourse: Course = {
      ...courseData,
      name: cleanedName,
      yearCategory: resolvedCategory,
      id: `course-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    const prevCourses = [...courses];
    const prevCategories = [...managedCategories];
    const prevSelectedCourseId = selectedCourseId;
    const prevSelectedCategory = selectedCategory;
    const updated = [...courses, newCourse];
    setCourses(updated);
    saveCourses(updated);

    if (
      resolvedCategory !== UNASSIGNED_CATEGORY &&
      !managedCategories.some(c => c.toLowerCase() === resolvedCategory.toLowerCase())
    ) {
      const nextCategories = sortCourseCategories([...managedCategories, resolvedCategory]);
      setManagedCategories(nextCategories);
      saveCategories(nextCategories);
    }

    setSelectedCourseId(newCourse.id);
    saveSelectedCourseId(newCourse.id);

    if (selectedCategory !== 'todos') {
      setSelectedCategory(resolvedCategory);
      saveSelectedCategory(resolvedCategory);
    }

    pushUndo(`la creación del curso "${newCourse.name}"`, () => {
      setCourses(prevCourses);
      saveCourses(prevCourses);
      setManagedCategories(prevCategories);
      saveCategories(prevCategories);
      setSelectedCourseId(prevSelectedCourseId);
      saveSelectedCourseId(prevSelectedCourseId);
      setSelectedCategory(prevSelectedCategory);
      saveSelectedCategory(prevSelectedCategory);
    });
  };

  const handleUpdateCourse = (updatedCourse: Course) => {
    const prevCourses = [...courses];
    const prevCategories = [...managedCategories];
    const prevSelectedCategory = selectedCategory;
    const oldCourse = courses.find(c => c.id === updatedCourse.id);
    const cleanedName = cleanCourseName(updatedCourse.name);
    const resolvedCategory = updatedCourse.yearCategory?.trim() || inferCourseCategory(cleanedName);
    const cleaned: Course = {
      ...updatedCourse,
      name: cleanedName,
      yearCategory: resolvedCategory,
    };
    const updated = courses.map(c => (c.id === updatedCourse.id ? cleaned : c));
    setCourses(updated);
    saveCourses(updated);

    if (
      resolvedCategory !== UNASSIGNED_CATEGORY &&
      !managedCategories.some(c => c.toLowerCase() === resolvedCategory.toLowerCase())
    ) {
      const nextCategories = sortCourseCategories([...managedCategories, resolvedCategory]);
      setManagedCategories(nextCategories);
      saveCategories(nextCategories);
    }

    if (updatedCourse.id === selectedCourseId && selectedCategory !== 'todos') {
      setSelectedCategory(resolvedCategory);
      saveSelectedCategory(resolvedCategory);
    }

    pushUndo(`la modificación del curso "${oldCourse?.name || updatedCourse.name}"`, () => {
      setCourses(prevCourses);
      saveCourses(prevCourses);
      setManagedCategories(prevCategories);
      saveCategories(prevCategories);
      setSelectedCategory(prevSelectedCategory);
      saveSelectedCategory(prevSelectedCategory);
    });
  };

  const handleDeleteCourse = (courseId: string) => {
    const deletedCourse = courses.find(c => c.id === courseId);
    const prevCourses = [...courses];
    const prevStudents = [...students];
    const prevAttendance = { ...attendance };
    const prevSelectedCourseId = selectedCourseId;
    const prevSelectedCategory = selectedCategory;

    const updated = courses.filter(c => c.id !== courseId);
    setCourses(updated);
    saveCourses(updated);

    const updatedStudents = students.filter(s => s.courseId !== courseId);
    setStudents(updatedStudents);
    saveStudents(updatedStudents);

    let nextAttendanceMap: AttendanceRecordMap = { ...attendance };
    const prefix = `${courseId}_`;
    let changed = false;
    Object.keys(nextAttendanceMap).forEach(key => {
      if (key.startsWith(prefix)) {
        delete nextAttendanceMap[key];
        changed = true;
      }
    });
    if (changed) {
      setAttendance(nextAttendanceMap);
      saveAttendance(nextAttendanceMap);
    }

    if (selectedCourseId === courseId) {
      const sameCategoryNext =
        selectedCategory !== 'todos'
          ? updated.find(c => getCourseCategory(c) === selectedCategory)
          : undefined;
      const nextCourse = sameCategoryNext || updated[0];
      const nextSelected = nextCourse?.id || '';
      setSelectedCourseId(nextSelected);
      saveSelectedCourseId(nextSelected);

      if (nextCourse && selectedCategory !== 'todos' && !sameCategoryNext) {
        const nextCat = getCourseCategory(nextCourse);
        setSelectedCategory(nextCat);
        saveSelectedCategory(nextCat);
      } else if (!nextCourse) {
        setSelectedCategory('todos');
        saveSelectedCategory('todos');
      }
    }

    pushUndo(`la eliminación del curso "${deletedCourse?.name || 'curso'}"`, () => {
      setCourses(prevCourses);
      saveCourses(prevCourses);
      setStudents(prevStudents);
      saveStudents(prevStudents);
      setAttendance(prevAttendance);
      saveAttendance(prevAttendance);
      setSelectedCourseId(prevSelectedCourseId);
      saveSelectedCourseId(prevSelectedCourseId);
      setSelectedCategory(prevSelectedCategory);
      saveSelectedCategory(prevSelectedCategory);
    });
  };

  const handleClearCourseStudents = (courseId: string) => {
    const targetCourse = courses.find(c => c.id === courseId);
    const prevStudents = [...students];
    const prevAttendance = { ...attendance };

    const studentsToRemove = students.filter(s => s.courseId === courseId);
    const studentIdsToRemove = new Set(studentsToRemove.map(s => s.id));

    const updatedStudents = students.filter(s => s.courseId !== courseId);
    setStudents(updatedStudents);
    saveStudents(updatedStudents);

    // Delete attendance records for these removed students
    let changed = false;
    const nextMap: AttendanceRecordMap = {};
    Object.entries(attendance).forEach(([key, dayRecord]) => {
      let dayChanged = false;
      const newDayRecord = { ...dayRecord };
      studentIdsToRemove.forEach(id => {
        if (newDayRecord[id]) {
          delete newDayRecord[id];
          dayChanged = true;
        }
      });
      if (dayChanged) {
        changed = true;
        nextMap[key] = newDayRecord;
      } else {
        nextMap[key] = dayRecord;
      }
    });
    if (changed) {
      setAttendance(nextMap);
      saveAttendance(nextMap);
    }

    pushUndo(`el vaciado de la nómina de "${targetCourse?.name || 'curso'}"`, () => {
      setStudents(prevStudents);
      saveStudents(prevStudents);
      setAttendance(prevAttendance);
      saveAttendance(prevAttendance);
    });
  };

  // Sync Students changes
  const handleAddStudent = (studentData: Omit<Student, 'id'>) => {
    const prevStudents = [...students];
    const courseStudents = students.filter(s => s.courseId === studentData.courseId);
    const newStudent: Student = {
      ...studentData,
      id: `st-${Date.now()}`,
      genero: studentData.genero || 'indefinido',
      listNumber: courseStudents.length + 1,
    };
    const updated = [...students, newStudent];
    setStudents(updated);
    saveStudents(updated);

    pushUndo(`el alta del estudiante ${newStudent.lastName}, ${newStudent.firstName}`, () => {
      setStudents(prevStudents);
      saveStudents(prevStudents);
    });
  };

  const handleUpdateStudent = (updatedStudent: Student) => {
    const prevStudents = [...students];
    const prevStudent = students.find(s => s.id === updatedStudent.id);
    const courseChanged = prevStudent && prevStudent.courseId !== updatedStudent.courseId;

    let updated: Student[];
    if (courseChanged) {
      const oldCourseId = prevStudent.courseId;
      const newCourseId = updatedStudent.courseId;
      const withoutStudent = students.filter(s => s.id !== updatedStudent.id);

      const oldCourseStudents = withoutStudent
        .filter(s => s.courseId === oldCourseId)
        .map((s, idx) => ({ ...s, listNumber: idx + 1 }));

      const newCourseStudents = [...withoutStudent.filter(s => s.courseId === newCourseId), updatedStudent]
        .map((s, idx) => ({ ...s, listNumber: idx + 1 }));

      const otherStudents = withoutStudent.filter(
        s => s.courseId !== oldCourseId && s.courseId !== newCourseId
      );

      updated = [...otherStudents, ...oldCourseStudents, ...newCourseStudents];
    } else {
      updated = students.map(s => (s.id === updatedStudent.id ? updatedStudent : s));
    }
    setStudents(updated);
    saveStudents(updated);

    pushUndo(`la modificación del estudiante ${prevStudent?.lastName || updatedStudent.lastName}, ${prevStudent?.firstName || updatedStudent.firstName}`, () => {
      setStudents(prevStudents);
      saveStudents(prevStudents);
    });
  };

  const handleDeleteStudent = (studentId: string) => {
    const targetStudent = students.find(s => s.id === studentId);
    const prevStudents = [...students];
    const prevAttendance = { ...attendance };

    const remaining = students.filter(s => s.id !== studentId);
    let updatedStudents = remaining;
    if (targetStudent) {
      const courseId = targetStudent.courseId;
      const renumberedCourseStudents = remaining
        .filter(s => s.courseId === courseId)
        .map((s, idx) => ({ ...s, listNumber: idx + 1 }));

      const otherCourseStudents = remaining.filter(s => s.courseId !== courseId);
      updatedStudents = [...otherCourseStudents, ...renumberedCourseStudents];
    }

    setStudents(updatedStudents);
    saveStudents(updatedStudents);

    let changed = false;
    const nextMap: AttendanceRecordMap = {};
    Object.entries(attendance).forEach(([key, dayRecord]) => {
      if (dayRecord[studentId]) {
        changed = true;
        const { [studentId]: _, ...rest } = dayRecord;
        nextMap[key] = rest;
      } else {
        nextMap[key] = dayRecord;
      }
    });
    if (changed) {
      setAttendance(nextMap);
      saveAttendance(nextMap);
    }

    const studentName = targetStudent ? `${targetStudent.lastName}, ${targetStudent.firstName}` : 'el estudiante';
    pushUndo(`la eliminación de ${studentName}`, () => {
      setStudents(prevStudents);
      saveStudents(prevStudents);
      setAttendance(prevAttendance);
      saveAttendance(prevAttendance);
    });
  };

  const handleReorderStudents = (courseId: string, reorderedCourseStudents: Student[]) => {
    const prevStudents = [...students];
    const normalized = reorderedCourseStudents.map((st, idx) => ({
      ...st,
      listNumber: idx + 1,
    }));

    const otherStudents = students.filter(s => s.courseId !== courseId);
    const updated = [...otherStudents, ...normalized];
    setStudents(updated);
    saveStudents(updated);

    pushUndo(`el reordenamiento de la nómina de estudiantes`, () => {
      setStudents(prevStudents);
      saveStudents(prevStudents);
    });
  };

  const handleBulkAddStudents = (
    courseId: string,
    newStudentsData: { lastName: string; firstName: string; dni?: string; listNumber?: number; genero?: StudentGender }[]
  ) => {
    const prevStudents = [...students];
    const existingCourseStudents = students.filter(s => s.courseId === courseId);
    const startIndex = existingCourseStudents.length;

    const createdStudents: Student[] = newStudentsData.map((d, index) => ({
      id: `st-${Date.now()}-${index}`,
      courseId,
      lastName: d.lastName,
      firstName: d.firstName,
      dni: d.dni,
      genero: d.genero || 'indefinido',
      listNumber: startIndex + index + 1,
      active: true,
    }));

    const otherStudents = students.filter(s => s.courseId !== courseId);
    const filterByGender = getFilterByGender();
    const allCourseStudents = sortAndIndexStudents(
      [...existingCourseStudents, ...createdStudents],
      filterByGender
    );

    const updated = [...otherStudents, ...allCourseStudents];
    setStudents(updated);
    saveStudents(updated);

    pushUndo(`la importación de ${newStudentsData.length} estudiantes`, () => {
      setStudents(prevStudents);
      saveStudents(prevStudents);
    });
  };

  // Attendance Updates
  const handleUpdateAttendance = (
    courseId: string,
    date: string,
    studentId: string,
    status: AttendanceStatus,
    observation?: string,
    isDiscipline?: boolean
  ) => {
    const key = `${courseId}_${date}`;
    const targetStudent = students.find(s => s.id === studentId);
    const studentName = targetStudent ? `${targetStudent.lastName}, ${targetStudent.firstName}` : 'el alumno';

    const currentDay = attendance[key] || {};
    const prevEntry = currentDay[studentId];

    const updatedDay = {
      ...currentDay,
      [studentId]: {
        ...(prevEntry || { status: null }),
        status,
        observation: observation !== undefined ? observation : prevEntry?.observation,
        isDiscipline: isDiscipline !== undefined ? isDiscipline : prevEntry?.isDiscipline,
        updatedAt: new Date().toISOString(),
      },
    };

    const updatedMap = {
      ...attendance,
      [key]: updatedDay,
    };

    setAttendance(updatedMap);
    saveAttendance(updatedMap);

    // Push Undo Action
    const statusText = status === 'P' ? 'Presente' : status === 'A' ? 'Ausente' : status === 'T' ? 'Tardanza' : status === 'J' ? 'Justificada' : 'Sin registrar';
    pushUndo(`el registro de asistencia de ${studentName} (${statusText})`, () => {
      setAttendance(prevMap => {
        const day = prevMap[key] || {};
        let nextDay;
        if (!prevEntry) {
          const { [studentId]: _, ...rest } = day;
          nextDay = rest;
        } else {
          nextDay = { ...day, [studentId]: prevEntry };
        }
        const restoredMap = { ...prevMap, [key]: nextDay };
        saveAttendance(restoredMap);
        return restoredMap;
      });
    });
  };

  const handleBatchUpdateAttendance = (
    courseId: string,
    date: string,
    updates: Record<string, AttendanceStatus>
  ) => {
    const key = `${courseId}_${date}`;
    const prevDay = attendance[key] ? { ...attendance[key] } : {};

    const currentDay = { ...(attendance[key] || {}) };
    Object.entries(updates).forEach(([studentId, status]) => {
      currentDay[studentId] = {
        ...(currentDay[studentId] || {}),
        status,
        updatedAt: new Date().toISOString(),
      };
    });

    const updatedMap = {
      ...attendance,
      [key]: currentDay,
    };

    setAttendance(updatedMap);
    saveAttendance(updatedMap);

    // Determine descriptive batch text
    const statusValues = Object.values(updates);
    let batchDesc = 'el cambio masivo de asistencia';
    if (statusValues.length > 0 && statusValues.every(s => s === 'P')) {
      batchDesc = 'el marcado de todos como Presentes';
    } else if (statusValues.length > 0 && statusValues.every(s => s === 'A')) {
      batchDesc = 'el marcado de todos como Ausentes';
    } else if (statusValues.length > 0 && statusValues.every(s => s === null)) {
      batchDesc = 'el reinicio de asistencia del día';
    }

    pushUndo(batchDesc, () => {
      setAttendance(prevMap => {
        const restoredMap = { ...prevMap, [key]: prevDay };
        saveAttendance(restoredMap);
        return restoredMap;
      });
    });
  };

  const handleUpdateConfig = (newConfig: SchoolConfig) => {
    setConfig(newConfig);
    saveConfig(newConfig);
  };

  // Managed Categories Handlers
  const handleAddCategory = (rawName: string) => {
    const clean = rawName.trim();
    if (
      !clean ||
      clean.toLowerCase() === UNASSIGNED_CATEGORY.toLowerCase() ||
      clean.toLowerCase() === 'todos' ||
      managedCategories.some(c => c.toLowerCase() === clean.toLowerCase())
    ) {
      return;
    }

    const prevCategories = [...managedCategories];
    const nextCategories = sortCourseCategories([...managedCategories, clean]);
    setManagedCategories(nextCategories);
    saveCategories(nextCategories);

    pushUndo(`la creación de la categoría "${clean}"`, () => {
      setManagedCategories(prevCategories);
      saveCategories(prevCategories);
    });
  };

  const handleRenameCategory = (oldName: string, rawNewName: string) => {
    const newName = rawNewName.trim();
    if (
      !newName ||
      newName.toLowerCase() === UNASSIGNED_CATEGORY.toLowerCase() ||
      newName.toLowerCase() === 'todos'
    ) {
      return;
    }
    const collision = managedCategories.some(
      c => c.toLowerCase() === newName.toLowerCase() && c.toLowerCase() !== oldName.toLowerCase()
    );
    if (collision) return;

    const prevCategories = [...managedCategories];
    const prevCourses = [...courses];
    const prevSelectedCategory = selectedCategory;

    const nextCategories = sortCourseCategories(
      managedCategories.map(c => (c === oldName ? newName : c))
    );
    const nextCourses = courses.map(c =>
      getCourseCategory(c) === oldName ? { ...c, yearCategory: newName } : c
    );

    setManagedCategories(nextCategories);
    saveCategories(nextCategories);
    setCourses(nextCourses);
    saveCourses(nextCourses);

    if (selectedCategory === oldName) {
      setSelectedCategory(newName);
      saveSelectedCategory(newName);
    }

    pushUndo(`el renombre de la categoría "${oldName}" a "${newName}"`, () => {
      setManagedCategories(prevCategories);
      saveCategories(prevCategories);
      setCourses(prevCourses);
      saveCourses(prevCourses);
      setSelectedCategory(prevSelectedCategory);
      saveSelectedCategory(prevSelectedCategory);
    });
  };

  const handleDeleteCategory = (categoryName: string, reassignTo: string = UNASSIGNED_CATEGORY) => {
    const targetCategory = reassignTo.trim() || UNASSIGNED_CATEGORY;
    const prevCategories = [...managedCategories];
    const prevCourses = [...courses];
    const prevSelectedCategory = selectedCategory;
    const prevSelectedCourseId = selectedCourseId;

    const nextCategories = managedCategories.filter(
      c => c.toLowerCase() !== categoryName.toLowerCase()
    );

    let hadAffectedCourses = false;
    const nextCourses = courses.map(c => {
      if (getCourseCategory(c) === categoryName) {
        hadAffectedCourses = true;
        return { ...c, yearCategory: targetCategory };
      }
      return c;
    });

    setManagedCategories(nextCategories);
    saveCategories(nextCategories);

    if (hadAffectedCourses) {
      setCourses(nextCourses);
      saveCourses(nextCourses);
    }

    if (selectedCategory === categoryName) {
      if (hadAffectedCourses) {
        setSelectedCategory(targetCategory);
        saveSelectedCategory(targetCategory);
      } else {
        const fallbackCat =
          nextCourses.length > 0
            ? 'todos'
            : nextCategories[0] || 'todos';
        setSelectedCategory(fallbackCat);
        saveSelectedCategory(fallbackCat);
        if (fallbackCat === 'todos' && nextCourses.length > 0 && !selectedCourseId) {
          setSelectedCourseId(nextCourses[0].id);
          saveSelectedCourseId(nextCourses[0].id);
        }
      }
    }

    pushUndo(`la eliminación de la categoría "${categoryName}"`, () => {
      setManagedCategories(prevCategories);
      saveCategories(prevCategories);
      setCourses(prevCourses);
      saveCourses(prevCourses);
      setSelectedCategory(prevSelectedCategory);
      saveSelectedCategory(prevSelectedCategory);
      setSelectedCourseId(prevSelectedCourseId);
      saveSelectedCourseId(prevSelectedCourseId);
    });
  };

  const handleRestoreDefaultCategories = () => {
    const prevCategories = [...managedCategories];
    const restored = resetDefaultCategories(courses);
    setManagedCategories(restored);

    pushUndo('la restauración de las categorías por defecto', () => {
      setManagedCategories(prevCategories);
      saveCategories(prevCategories);
    });
  };

  // Navigation and selection handlers with automatic security lock
  const handleTabChange = (newTab: NavTab) => {
    if (newTab !== currentTab) {
      setIsAttendanceLocked(true);
    }
    setCurrentTab(newTab);
  };

  const handleSelectCourse = useCallback((courseId: string) => {
    if (courseId !== selectedCourseId) {
      setIsAttendanceLocked(true);
    }
    setSelectedCourseId(courseId);
    saveSelectedCourseId(courseId);
  }, [selectedCourseId]);

  const handleSelectCategory = useCallback(
    (category: string) => {
      setSelectedCategory(category);
      saveSelectedCategory(category);

      if (category === 'todos') {
        if (!selectedCourseId && courses.length > 0) {
          const firstId = courses[0].id;
          setIsAttendanceLocked(true);
          setSelectedCourseId(firstId);
          saveSelectedCourseId(firstId);
        }
        return;
      }

      const matchingCourses = courses.filter(c => getCourseCategory(c) === category);
      const currentStillMatches = matchingCourses.some(c => c.id === selectedCourseId);

      if (!currentStillMatches) {
        const nextCourseId = matchingCourses[0]?.id || '';
        if (nextCourseId !== selectedCourseId) {
          setIsAttendanceLocked(true);
        }
        setSelectedCourseId(nextCourseId);
        saveSelectedCourseId(nextCourseId);
      }
    },
    [courses, selectedCourseId]
  );

  const handleDateChange = (date: string) => {
    if (date !== currentDate) {
      setIsAttendanceLocked(true);
    }
    setCurrentDate(date);
  };

  const institutionName = config.nombreInstitucion || config.institutionName || 'Escuela / Instituto';

  return (
    <CourseProvider
      courses={courses}
      managedCategories={managedCategories}
      selectedCourseId={selectedCourseId}
      onSelectCourse={handleSelectCourse}
      selectedCategory={selectedCategory}
      onSelectCategory={handleSelectCategory}
    >
      <div className="min-h-screen bg-slate-100 dark:bg-[#0e1014] text-slate-900 dark:text-slate-100 flex flex-col font-sans selection:bg-amber-500 selection:text-black transition-colors">
        {/* App Splash Screen on Launch */}
        <SplashScreen duration={1800} institutionName={institutionName} />

        {/* Top Institutional Header with Undo button & Dark/Light mode toggle */}
        <Header
          onOpenSettings={() => handleTabChange('settings')}
          theme={theme}
          onToggleTheme={toggleTheme}
          canUndo={undoStack.length > 0}
          onUndoClick={() => {
            if (undoStack.length > 0) {
              setIsUndoConfirmModalOpen(true);
            }
          }}
          lastUndoDescription={undoStack[0]?.description}
          institutionName={institutionName}
        />

        {/* Floating Undo Success Toast Alert */}
        {undoToastMessage && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-emerald-600 text-white px-4 py-2.5 rounded-full font-bold text-xs shadow-2xl flex items-center gap-2 animate-bounce border border-emerald-500/40">
            <CheckCircle2 className="w-4 h-4 text-emerald-200 stroke-[2.5]" />
            <span>{undoToastMessage}</span>
          </div>
        )}

        {/* Offline Toast Banner per PWA skill guidelines */}
        {!isOnline && (
          <div className="bg-amber-500 text-slate-950 px-4 py-1 text-center text-xs font-bold tracking-wide flex items-center justify-center gap-1.5 shadow-md">
            <span className="w-2 h-2 rounded-full bg-slate-950 animate-pulse" />
            <span>Modo Offline Activo — Todos los registros se guardan localmente en tu dispositivo.</span>
          </div>
        )}

        {/* Main View Router */}
        <main className="flex-1 overflow-y-auto">
          {currentTab === 'attendance' && (
            <AttendanceView
              courses={courses}
              selectedCourseId={selectedCourseId}
              onSelectCourse={handleSelectCourse}
              students={students}
              attendanceMap={attendance}
              onUpdateAttendance={handleUpdateAttendance}
              onBatchUpdateAttendance={handleBatchUpdateAttendance}
              currentDate={currentDate}
              onChangeDate={handleDateChange}
              defaultWhatsAppPhone={config.defaultWhatsAppPhone}
              institutionName={institutionName}
              isLocked={isAttendanceLocked}
              onToggleLock={() => setIsAttendanceLocked(prev => !prev)}
              onSetLocked={setIsAttendanceLocked}
            />
          )}

          {currentTab === 'history' && (
            <HistoryAndReports
              courses={courses}
              students={students}
              attendanceMap={attendance}
              selectedCourseId={selectedCourseId}
              onSelectCourse={handleSelectCourse}
              onUpdateAttendance={handleUpdateAttendance}
              config={config}
            />
          )}

          {currentTab === 'courses' && (
            <CoursesManagement
              courses={courses}
              students={students}
              selectedCourseId={selectedCourseId}
              onSelectCourse={handleSelectCourse}
              onAddCourse={handleAddCourse}
              onUpdateCourse={handleUpdateCourse}
              onDeleteCourse={handleDeleteCourse}
              onClearCourseStudents={handleClearCourseStudents}
              onAddStudent={handleAddStudent}
              onUpdateStudent={handleUpdateStudent}
              onDeleteStudent={handleDeleteStudent}
              onBulkAddStudents={handleBulkAddStudents}
              onReorderStudents={handleReorderStudents}
              onAddCategory={handleAddCategory}
              onRenameCategory={handleRenameCategory}
              onDeleteCategory={handleDeleteCategory}
              onRestoreDefaultCategories={handleRestoreDefaultCategories}
            />
          )}

          {currentTab === 'settings' && (
            <SettingsView
              config={config}
              onUpdateConfig={handleUpdateConfig}
              onRestoreData={reloadFromStorage}
              courses={courses}
              students={students}
              attendanceMap={attendance}
              theme={theme}
              onToggleTheme={toggleTheme}
              managedCategories={managedCategories}
              onAddCategory={handleAddCategory}
              onRenameCategory={handleRenameCategory}
              onDeleteCategory={handleDeleteCategory}
              onRestoreDefaultCategories={handleRestoreDefaultCategories}
            />
          )}
        </main>

        {/* Bottom Mobile Navigation Bar */}
        <BottomNav currentTab={currentTab} onChangeTab={handleTabChange} />

        {/* Global Undo Confirmation Dialog Modal */}
        <ConfirmModal
          isOpen={isUndoConfirmModalOpen}
          title="¿Deshacer última acción?"
          message={
            undoStack.length > 0 ? (
              <span>
                Se revertirá{' '}
                <strong className="text-amber-600 dark:text-amber-400 font-bold">
                  {undoStack[0].description}
                </strong>
                . ¿Deseas continuar?
              </span>
            ) : (
              '¿Deseas revertir la última acción realizada?'
            )
          }
          confirmText="Confirmar / Deshacer"
          cancelText="Cancelar"
          variant="undo"
          iconType="undo"
          onConfirm={handleConfirmUndo}
          onClose={() => setIsUndoConfirmModalOpen(false)}
        />
      </div>
    </CourseProvider>
  );
}
