import React, { createContext, useContext, useMemo, ReactNode } from 'react';
import { Course } from '../types';
import { getAvailableCategories, getCourseCategory } from '../utils/courseCategories';

export interface CourseCategoryOption {
  category: string;
  count: number;
}

export interface CourseContextType {
  courses: Course[];
  managedCategories: string[];
  selectedCourseId: string;
  cursoSeleccionado: string; // Alias requerido
  selectedCourse: Course | undefined;
  setSelectedCourseId: (courseId: string) => void;
  setCursoSeleccionado: (courseId: string) => void; // Alias requerido
  selectedCategory: string;
  setSelectedCategory: (category: string) => void;
  categories: CourseCategoryOption[];
  filteredCourses: Course[];
}

const CourseContext = createContext<CourseContextType | undefined>(undefined);

export interface CourseProviderProps {
  courses: Course[];
  managedCategories: string[];
  selectedCourseId: string;
  onSelectCourse: (courseId: string) => void;
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  children: ReactNode;
}

export const CourseProvider: React.FC<CourseProviderProps> = ({
  courses,
  managedCategories,
  selectedCourseId,
  onSelectCourse,
  selectedCategory,
  onSelectCategory,
  children,
}) => {
  const categories = useMemo(
    () => getAvailableCategories(courses, managedCategories),
    [courses, managedCategories]
  );

  const filteredCourses = useMemo(() => {
    if (!selectedCategory || selectedCategory === 'todos') {
      return courses;
    }
    return courses.filter(c => getCourseCategory(c) === selectedCategory);
  }, [courses, selectedCategory]);

  const selectedCourse = useMemo(() => {
    if (selectedCategory === 'todos') {
      return courses.find(c => c.id === selectedCourseId) || courses[0];
    }
    return filteredCourses.find(c => c.id === selectedCourseId) || filteredCourses[0];
  }, [courses, filteredCourses, selectedCategory, selectedCourseId]);

  const value = useMemo<CourseContextType>(
    () => ({
      courses,
      managedCategories,
      selectedCourseId: selectedCourse?.id || '',
      cursoSeleccionado: selectedCourse?.id || '',
      selectedCourse,
      setSelectedCourseId: onSelectCourse,
      setCursoSeleccionado: onSelectCourse,
      selectedCategory,
      setSelectedCategory: onSelectCategory,
      categories,
      filteredCourses,
    }),
    [courses, managedCategories, selectedCourse, onSelectCourse, selectedCategory, onSelectCategory, categories, filteredCourses]
  );

  return <CourseContext.Provider value={value}>{children}</CourseContext.Provider>;
};

export const useCourse = (): CourseContextType => {
  const context = useContext(CourseContext);
  if (!context) {
    throw new Error('useCourse debe ser utilizado dentro de un CourseProvider');
  }
  return context;
};
