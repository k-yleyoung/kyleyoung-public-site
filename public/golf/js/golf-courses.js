export const COUNTRY_CLUB = 'country-club';
export const GREEN_HILLS_COURSE = 'green-hills';

export function courseId(value) {
  return value === GREEN_HILLS_COURSE ? GREEN_HILLS_COURSE : COUNTRY_CLUB;
}

export function golfCourse(atlas, id = COUNTRY_CLUB) {
  if (id === COUNTRY_CLUB) return atlas;
  return atlas?.golfCourses?.find((course) => course.id === id) ?? null;
}

export function teeSet(course, id = course?.defaultTee) {
  return course?.teeSets?.find((set) => set.id === id) ?? null;
}

/** Share the city's measured terrain and collision data with the selected round. */
export function golfWorld(world, id) {
  const selected = golfCourse(world.course, id);
  if (!selected) return null;
  return selected === world.course ? world
    : Object.assign(Object.create(world), { course: { ...world.course, ...selected } });
}
