export function getVideoPreview(lesson) {
  if (!lesson) return '';
  if (lesson.courseThumbnail) return lesson.courseThumbnail;
  if (lesson.thumbnail) return lesson.thumbnail;
  return 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80';
}

/**
 * Public R2 base (e.g. https://pub-xxxx.r2.dev) inferred from a course's
 * thumbnail or any lesson video URL. Key-only lessons can then play straight
 * from the public bucket even when the backend video proxy is unavailable.
 */
export function getR2PublicBase(course) {
  if (!course) return '';
  const candidates = [course.thumbnail];
  (course.curriculum || []).forEach((lesson) => {
    if (lesson && typeof lesson === 'object' && lesson.videoUrl) candidates.push(lesson.videoUrl);
  });
  for (const candidate of candidates) {
    try {
      const url = new URL(String(candidate));
      if (/(^|\.)r2\.dev$/i.test(url.hostname)) return url.origin;
    } catch (_) {}
  }
  return '';
}

/** Direct public video URL for a lesson, deriving it from `videoKey` if needed. */
export function getPublicVideoUrl(lesson, course) {
  if (!lesson) return '';
  if (lesson.videoUrl) return String(lesson.videoUrl);
  const key = String(lesson.videoKey || '').trim().replace(/^\/+/, '');
  if (!key) return '';
  const base = getR2PublicBase(course);
  if (!base) return '';
  return base + '/' + key.split('/').map(encodeURIComponent).join('/');
}

export function getCategoryIcon(category) {
  const name = String(category || '').toLowerCase();
  if (name.includes('ai') || name.includes('artificial')) return 'fa-solid fa-wand-magic-sparkles';
  if (name.includes('design')) return 'fa-solid fa-palette';
  if (name.includes('code') || name.includes('dev') || name.includes('programming')) return 'fa-solid fa-code';
  if (name.includes('business') || name.includes('marketing')) return 'fa-solid fa-briefcase';
  if (name.includes('finance') || name.includes('account') || name.includes('money')) return 'fa-solid fa-wallet';
  if (name.includes('data')) return 'fa-solid fa-chart-line';
  if (name.includes('photo') || name.includes('video')) return 'fa-solid fa-camera';
  if (name.includes('music')) return 'fa-solid fa-music';
  if (name.includes('language')) return 'fa-solid fa-language';
  return 'fa-solid fa-book-open';
}

export function formatCurrency(value) {
  return new Intl.NumberFormat('fr-BI', {
    style: 'currency',
    currency: 'BIF',
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

export function getCategories(courses) {
  const grouped = (courses || []).reduce((accumulator, course) => {
    const key = course.category || 'General';
    if (!accumulator[key]) {
      accumulator[key] = {
        name: key,
        count: 0,
        courseCount: 0,
        spotlight: course.thumbnail,
      };
    }
    accumulator[key].count += 1;
    accumulator[key].courseCount += 1;
    return accumulator;
  }, {});

  return Object.values(grouped).sort((left, right) => right.count - left.count);
}

export function flattenLessons(courses) {
  return (courses || []).flatMap((course) =>
    (course.curriculum || [])
      .filter((lesson) => lesson.type === 'video')
      .map((lesson, index) => ({
        id: `${course.id}-${index}`,
        courseId: course.id,
        courseTitle: course.title,
        courseThumbnail: course.thumbnail,
        category: course.category,
        level: course.level,
        lessonIndex: index,
        lessonTitle: lesson.title,
        duration: lesson.duration,
        youtubeId: lesson.youtubeId || '',
        freePreview: Boolean(lesson.freePreview),
      })),
  );
}

export function getCourseById(courses, id) {
  return (courses || []).find((course) => String(course.id) === String(id)) || null;
}

export function getCourseProgress(course, progressMap) {
  const courseLessons = course?.curriculum || [];
  const courseEntries = Object.values(progressMap || {}).filter(
    (entry) => entry.courseId === course?.id,
  );

  if (!courseEntries.length || !courseLessons.length) {
    return {
      completedLessons: 0,
      progressPercent: 0,
      resumeEntry: null,
    };
  }

  const completedLessons = courseEntries.filter(
    (entry) => Number(entry.progressPercent || 0) >= 95,
  ).length;
  const resumeEntry = [...courseEntries].sort(
    (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
  )[0];

  return {
    completedLessons,
    progressPercent: Math.min(
      100,
      Math.round((completedLessons / Math.max(courseLessons.length, 1)) * 100),
    ),
    resumeEntry,
  };
}

export function buildDiscoverCollections(courses) {
  const categories = getCategories(courses);
  return categories.map((category) => ({
    ...category,
    courses: (courses || []).filter((course) => course.category === category.name),
  }));
}
